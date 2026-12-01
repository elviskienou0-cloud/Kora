-- KORA: privacy-conscious first-party audience analytics.
-- No IP address, raw user-agent, account ID, or query string is stored.
create table if not exists public.site_analytics_events (
  id bigint generated always as identity primary key,
  visitor_id uuid not null,
  session_id uuid not null,
  path text not null,
  referrer_host text,
  device_type text not null check (device_type in ('phone','computer','tablet','other')),
  country_code text not null default 'UN' check (country_code ~ '^[A-Z]{2}$'),
  created_at timestamptz not null default now()
);

create table if not exists public.site_analytics_sessions (
  session_id uuid primary key,
  visitor_id uuid not null,
  current_path text not null,
  device_type text not null check (device_type in ('phone','computer','tablet','other')),
  country_code text not null default 'UN' check (country_code ~ '^[A-Z]{2}$'),
  started_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

alter table public.site_analytics_events enable row level security;
alter table public.site_analytics_sessions enable row level security;
revoke all on table public.site_analytics_events from public, anon, authenticated;
revoke all on table public.site_analytics_sessions from public, anon, authenticated;

create index if not exists site_analytics_events_created_at_idx
  on public.site_analytics_events (created_at desc);
create index if not exists site_analytics_events_visitor_created_idx
  on public.site_analytics_events (visitor_id, created_at desc);
create index if not exists site_analytics_events_path_created_idx
  on public.site_analytics_events (path, created_at desc);
create index if not exists site_analytics_sessions_last_seen_idx
  on public.site_analytics_sessions (last_seen desc);

create or replace function public.record_site_analytics(
  p_visitor_id uuid,
  p_session_id uuid,
  p_path text,
  p_referrer_host text default null,
  p_device_type text default 'other',
  p_country_code text default 'UN',
  p_event_type text default 'page_view'
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_path text;
  v_device text;
  v_country text;
  v_referrer text;
  v_last_seen timestamptz;
  v_duplicate boolean;
begin
  if p_visitor_id is null or p_session_id is null then
    raise exception 'Identifiants analytiques invalides' using errcode = '22023';
  end if;
  if p_event_type not in ('page_view', 'heartbeat') then
    raise exception 'Type d’événement invalide' using errcode = '22023';
  end if;

  v_path := left(coalesce(p_path, '/'), 300);
  if v_path !~ '^/' or v_path ~ '[?]|[#]' or v_path ~* '^/(admin|superadmin)(/|$)' then
    raise exception 'Chemin non autorisé' using errcode = '22023';
  end if;

  v_device := case when p_device_type in ('phone','computer','tablet','other') then p_device_type else 'other' end;
  v_country := case when upper(coalesce(p_country_code,'')) ~ '^[A-Z]{2}$' then upper(p_country_code) else 'UN' end;
  v_referrer := nullif(left(lower(regexp_replace(coalesce(p_referrer_host,''), '^www\.', '')), 180), '');

  select last_seen into v_last_seen
  from public.site_analytics_sessions
  where session_id = p_session_id;

  insert into public.site_analytics_sessions (
    session_id, visitor_id, current_path, device_type, country_code, started_at, last_seen
  ) values (
    p_session_id, p_visitor_id, v_path, v_device, v_country, now(), now()
  )
  on conflict (session_id) do update set
    visitor_id = excluded.visitor_id,
    current_path = excluded.current_path,
    device_type = excluded.device_type,
    country_code = case when excluded.country_code = 'UN' then site_analytics_sessions.country_code else excluded.country_code end,
    last_seen = now();

  select exists (
    select 1 from public.site_analytics_events
    where session_id = p_session_id and path = v_path
      and created_at >= now() - interval '2 seconds'
  ) into v_duplicate;

  if p_event_type = 'page_view' and not v_duplicate then
    insert into public.site_analytics_events (
      visitor_id, session_id, path, referrer_host, device_type, country_code
    ) values (
      p_visitor_id, p_session_id, v_path, v_referrer, v_device, v_country
    );
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.record_site_analytics(uuid, uuid, text, text, text, text, text) from public;
grant execute on function public.record_site_analytics(uuid, uuid, text, text, text, text, text) to anon, authenticated;

create or replace function public.admin_site_analytics(
  p_period text default '30d',
  p_start_date timestamptz default null,
  p_end_date timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_now timestamptz := now();
  v_start timestamptz;
  v_end timestamptz := now();
  v_bucket text := 'day';
  v_step interval := interval '1 day';
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Accès administrateur requis' using errcode = '42501';
  end if;

  case p_period
    when 'today' then v_start := date_trunc('day', v_now);
    when '7d' then v_start := date_trunc('day', v_now) - interval '6 days';
    when '30d' then v_start := date_trunc('day', v_now) - interval '29 days';
    when '12m' then
      v_start := date_trunc('month', v_now) - interval '11 months';
      v_bucket := 'month';
      v_step := interval '1 month';
    when 'custom' then
      if p_start_date is null or p_end_date is null or p_start_date > p_end_date then
        raise exception 'Période personnalisée invalide' using errcode = '22023';
      end if;
      v_start := date_trunc('day', p_start_date);
      v_end := least(date_trunc('day', p_end_date) + interval '1 day', v_now);
      if v_end - v_start > interval '45 days' then
        v_bucket := 'month';
        v_step := interval '1 month';
      end if;
    else
      raise exception 'Période inconnue' using errcode = '22023';
  end case;

  select jsonb_build_object(
    'period', p_period,
    'generated_at', v_now,
    'summary', jsonb_build_object(
      'unique_visitors', (select count(distinct visitor_id) from public.site_analytics_events where created_at >= v_start and created_at < v_end),
      'page_views', (select count(*) from public.site_analytics_events where created_at >= v_start and created_at < v_end),
      'live_visitors', (select count(distinct visitor_id) from public.site_analytics_sessions where last_seen >= v_now - interval '2 minutes'),
      'sessions', (select count(distinct session_id) from public.site_analytics_events where created_at >= v_start and created_at < v_end)
    ),
    'series', (
      with buckets as (
        select generate_series(date_trunc(v_bucket, v_start), date_trunc(v_bucket, greatest(v_start, v_end - interval '1 second')), v_step) as bucket
      )
      select coalesce(jsonb_agg(jsonb_build_object(
        'label', case when v_bucket = 'month' then to_char(b.bucket, 'MM/YY') else to_char(b.bucket, 'DD Mon') end,
        'visitors', coalesce(x.visitors, 0),
        'page_views', coalesce(x.page_views, 0)
      ) order by b.bucket), '[]'::jsonb)
      from buckets b
      left join lateral (
        select count(distinct e.visitor_id) as visitors, count(*) as page_views
        from public.site_analytics_events e
        where date_trunc(v_bucket, e.created_at) = b.bucket
          and e.created_at >= v_start and e.created_at < v_end
      ) x on true
    ),
    'top_pages', (
      select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', views, 'share', round(views * 100.0 / nullif(total,0), 1)) order by views desc), '[]'::jsonb)
      from (
        select path, count(*) as views, sum(count(*)) over () as total
        from public.site_analytics_events
        where created_at >= v_start and created_at < v_end
        group by path order by count(*) desc limit 6
      ) pages
    ),
    'sources', (
      select coalesce(jsonb_agg(jsonb_build_object('source', source, 'visits', visits, 'share', round(visits * 100.0 / nullif(total,0), 1)) order by visits desc), '[]'::jsonb)
      from (
        select source, count(*) as visits, sum(count(*)) over () as total
        from (
          select case
            when referrer_host is null then 'Accès direct'
            when referrer_host like '%google.%' or referrer_host like '%bing.%' or referrer_host like '%yahoo.%' then 'Moteurs de recherche'
            when referrer_host like '%facebook.%' or referrer_host like '%fb.%' then 'Facebook'
            when referrer_host like '%tiktok.%' then 'TikTok'
            when referrer_host like '%instagram.%' then 'Instagram'
            when referrer_host like '%youtube.%' then 'YouTube'
            else 'Autres sites'
          end as source
          from public.site_analytics_events
          where created_at >= v_start and created_at < v_end
        ) classified
        group by source order by count(*) desc
      ) sources
    ),
    'devices', (
      select coalesce(jsonb_agg(jsonb_build_object('device', device_type, 'visits', visits, 'share', round(visits * 100.0 / nullif(total,0), 1)) order by visits desc), '[]'::jsonb)
      from (
        select device_type, count(*) as visits, sum(count(*)) over () as total
        from public.site_analytics_events
        where created_at >= v_start and created_at < v_end
        group by device_type
      ) devices
    ),
    'countries', (
      select coalesce(jsonb_agg(jsonb_build_object('country_code', country_code, 'visits', visits, 'share', round(visits * 100.0 / nullif(total,0), 1)) order by visits desc), '[]'::jsonb)
      from (
        select country_code, count(*) as visits, sum(count(*)) over () as total
        from public.site_analytics_events
        where created_at >= v_start and created_at < v_end and country_code <> 'UN'
        group by country_code order by count(*) desc limit 8
      ) countries
    ),
    'live_pages', (
      select coalesce(jsonb_agg(jsonb_build_object('path', current_path, 'visitors', visitors) order by visitors desc), '[]'::jsonb)
      from (
        select current_path, count(distinct visitor_id) as visitors
        from public.site_analytics_sessions
        where last_seen >= v_now - interval '2 minutes'
        group by current_path order by count(distinct visitor_id) desc limit 5
      ) live
    ),
    'recent_events', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'created_at', created_at, 'path', path, 'country_code', country_code,
        'device_type', device_type, 'source', case
          when referrer_host is null then 'Direct'
          when referrer_host like '%google.%' then 'Google'
          when referrer_host like '%facebook.%' then 'Facebook'
          when referrer_host like '%tiktok.%' then 'TikTok'
          else referrer_host end
      ) order by created_at desc), '[]'::jsonb)
      from (
        select created_at, path, country_code, device_type, referrer_host
        from public.site_analytics_events
        where created_at >= v_start and created_at < v_end
        order by created_at desc limit 8
      ) recent
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.admin_site_analytics(text, timestamptz, timestamptz) from public, anon;
grant execute on function public.admin_site_analytics(text, timestamptz, timestamptz) to authenticated;

comment on table public.site_analytics_events is 'Anonymous first-party page views, only after analytics consent. No IP or raw user-agent.';
comment on table public.site_analytics_sessions is 'Short-lived anonymous active-site sessions; last_seen used for 2-minute live visitor count.';
