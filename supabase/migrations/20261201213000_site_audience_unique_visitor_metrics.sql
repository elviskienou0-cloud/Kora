-- Count distinct visitors rather than page-view events for source, device, and country breakdowns.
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
        select source, count(distinct visitor_id) as visits, sum(count(distinct visitor_id)) over () as total
        from (
          select visitor_id, case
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
        select device_type, count(distinct visitor_id) as visits, sum(count(distinct visitor_id)) over () as total
        from public.site_analytics_events
        where created_at >= v_start and created_at < v_end
        group by device_type
      ) devices
    ),
    'countries', (
      select coalesce(jsonb_agg(jsonb_build_object('country_code', country_code, 'visits', visits, 'share', round(visits * 100.0 / nullif(total,0), 1)) order by visits desc), '[]'::jsonb)
      from (
        select country_code, count(distinct visitor_id) as visits, sum(count(distinct visitor_id)) over () as total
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

