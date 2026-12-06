-- =====================================================================
-- Sécurité admin : code à 6 chiffres (MFA TOTP) imposé par la base
-- + journal et alertes de connexion des comptes admin.
--
-- Phase 1 (cette migration) : tout est en place mais le verrou est OFF
-- (app_settings.admin_mfa_required = false). Il ne s'active qu'avec
-- admin_set_mfa_required(true), appelable uniquement par un superadmin
-- qui a lui-même validé son code dans la session en cours.
-- =====================================================================

-- 1. Réglage du verrou -------------------------------------------------
insert into public.app_settings (key, value, description, is_public, updated_at)
values ('admin_mfa_required', 'false'::jsonb,
        'Exige le code à 6 chiffres (MFA) pour toute action administrateur.', false, now())
on conflict (key) do nothing;

-- 2. Le code a-t-il été validé dans cette session ? -------------------
create or replace function public.admin_mfa_ok()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select
    coalesce((select (s.value)::text = 'true' from public.app_settings s where s.key = 'admin_mfa_required'), false) = false
    or coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

-- 3. Les contrôles admin exigent désormais le code (quand le verrou est ON)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1
    from public.profiles as p
    where p.id = auth.uid()
      and p.role in ('admin', 'superadmin')
      and coalesce(p.is_suspended, false) = false
  ) and public.admin_mfa_ok();
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path to ''
as $$
  select exists (
    select 1
    from public.profiles as p
    where p.id = auth.uid()
      and coalesce(p.is_suspended, false) = false
      and (
        p.role = 'superadmin'
        or (
          p.role = 'admin'
          and exists (
            select 1
            from public.admin_access_profiles as a
            where a.user_id = p.id
              and a.access_level = 'super_admin'
              and a.is_active = true
              and (a.access_expires_at is null or a.access_expires_at > now())
          )
        )
      )
  ) and public.admin_mfa_ok();
$$;
-- admin_has_permission() appelle is_admin()/is_super_admin() : couvert.

-- 4. Le déclencheur des projets utilisait le rôle brut : on passe par is_admin()
do $$
declare
  v_def text := pg_get_functiondef('public.enforce_project_workflow()'::regprocedure);
  v_new text;
begin
  v_new := replace(v_def, $q$if v_role in ('admin', 'superadmin') then$q$, $q$if public.is_admin() then$q$);
  if v_new = v_def then
    raise notice 'enforce_project_workflow : branche admin introuvable, inchangée.';
  else
    execute v_new;
  end if;
end $$;

-- 5. État MFA pour l'interface -----------------------------------------
create or replace function public.get_admin_mfa_status()
returns jsonb
language sql
stable
security definer
set search_path to ''
as $$
  select jsonb_build_object(
    'required', coalesce((select (s.value)::text = 'true' from public.app_settings s where s.key = 'admin_mfa_required'), false),
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'has_verified_factor', exists (
      select 1 from auth.mfa_factors f
      where f.user_id = auth.uid() and f.status = 'verified'
    )
  );
$$;

-- 6. Activer / désactiver le verrou (superadmin + code validé + facteur actif)
create or replace function public.admin_set_mfa_required(p_required boolean)
returns jsonb
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'superadmin' and coalesce(p.is_suspended, false) = false
  ) then
    raise exception 'Réservé au Super Admin.';
  end if;
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'Validez d''abord votre code à 6 chiffres dans cette session.';
  end if;
  if not exists (select 1 from auth.mfa_factors f where f.user_id = auth.uid() and f.status = 'verified') then
    raise exception 'Activez d''abord le code à 6 chiffres sur votre compte.';
  end if;

  update public.app_settings
     set value = to_jsonb(coalesce(p_required, false)), updated_by = auth.uid(), updated_at = now()
   where key = 'admin_mfa_required';

  insert into public.admin_audit_logs (actor_id, action, entity_type, metadata, created_at)
  values (auth.uid(), case when p_required then 'admin_mfa_enforced' else 'admin_mfa_disabled' end,
          'security', jsonb_build_object('required', p_required), now());

  return public.get_admin_mfa_status();
end;
$$;

revoke all on function public.admin_mfa_ok() from public, anon;
revoke all on function public.get_admin_mfa_status() from public, anon;
revoke all on function public.admin_set_mfa_required(boolean) from public, anon;
grant execute on function public.admin_mfa_ok() to authenticated;
grant execute on function public.get_admin_mfa_status() to authenticated;
grant execute on function public.admin_set_mfa_required(boolean) to authenticated;

-- 7. Journal des connexions admin --------------------------------------
create table if not exists public.admin_login_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  session_id uuid,
  event text not null check (event in ('password', 'code_valide')),
  user_agent text,
  ip inet,
  created_at timestamptz not null default now()
);
create index if not exists admin_login_events_user_created_idx
  on public.admin_login_events (user_id, created_at desc);

alter table public.admin_login_events enable row level security;

drop policy if exists admin_login_events_select on public.admin_login_events;
create policy admin_login_events_select on public.admin_login_events
  for select to authenticated
  using (user_id = (select auth.uid()) or public.is_super_admin());

revoke insert, update, delete on public.admin_login_events from anon, authenticated;
grant select on public.admin_login_events to authenticated;

-- 8. Déclencheur sur les sessions Supabase : ne bloque JAMAIS une connexion
create or replace function public.log_admin_session()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_profile record;
  v_device text;
begin
  begin
    select p.id, p.name, p.role into v_profile
    from public.profiles p
    where p.id = new.user_id and p.role in ('admin', 'superadmin');

    if not found then
      return new;
    end if;

    if tg_op = 'INSERT' then
      insert into public.admin_login_events (user_id, session_id, event, user_agent, ip)
      values (new.user_id, new.id, 'password', left(new.user_agent, 300), new.ip);

      v_device := case
        when new.user_agent ilike '%android%' then 'Android'
        when new.user_agent ilike '%iphone%' or new.user_agent ilike '%ipad%' then 'iPhone/iPad'
        when new.user_agent ilike '%windows%' then 'Windows'
        when new.user_agent ilike '%mac os%' then 'Mac'
        when new.user_agent ilike '%linux%' then 'Linux'
        else 'appareil inconnu'
      end;

      insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
      select distinct r.id, 'system', 'Connexion à un compte admin',
             concat(coalesce(v_profile.name, 'Un administrateur'), ' vient de se connecter depuis ', v_device,
                    coalesce(' (IP ' || host(new.ip) || ')', ''),
                    '. Si ce n''est pas vous, changez le mot de passe et coupez les sessions.'),
             jsonb_build_object('kind', 'admin_login', 'admin_id', new.user_id, 'session_id', new.id),
             false, now()
      from public.profiles r
      where r.id = new.user_id
         or (r.role = 'superadmin' and coalesce(r.is_suspended, false) = false);

    elsif tg_op = 'UPDATE' and new.aal::text = 'aal2' and coalesce(old.aal::text, '') <> 'aal2' then
      insert into public.admin_login_events (user_id, session_id, event, user_agent, ip)
      values (new.user_id, new.id, 'code_valide', left(new.user_agent, 300), new.ip);
    end if;
  exception when others then
    -- Ne jamais empêcher la connexion à cause du journal.
    raise warning 'log_admin_session: %', sqlerrm;
  end;
  return new;
end;
$$;

revoke all on function public.log_admin_session() from public, anon, authenticated;

drop trigger if exists trg_log_admin_session on auth.sessions;
create trigger trg_log_admin_session
  after insert or update of aal on auth.sessions
  for each row execute function public.log_admin_session();

-- 9. Les fonctions de déclencheur ne doivent pas être appelables en RPC
revoke execute on function public.notify_admins_new_report() from public, anon, authenticated;
revoke execute on function public.prepare_user_report() from public, anon, authenticated;
