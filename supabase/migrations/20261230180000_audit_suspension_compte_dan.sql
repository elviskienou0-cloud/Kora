-- Audit quotidien 2026-12-30 : protéger le compte DAN contre la suspension.
--
-- admin_suspend_user ne réservait au DAN que la suspension d'un compte « admin ».
-- Un administrateur délégué avec la permission users.manage pouvait donc suspendre
-- le compte DAN lui-même : is_admin() et is_super_admin() renvoient alors faux,
-- le DAN perd tout accès et ne peut plus se réactiver (admin_reactivate_user exige
-- is_admin()). Seule une intervention SQL le rétablirait.
-- L'Edge Function admin-users protège déjà le DAN ; la RPC appelée par l'écran
-- Utilisateurs et par « Couper l'accès » (#198) ne le faisait pas.

create or replace function public.admin_suspend_user(p_user_id uuid, p_reason text default null::text)
returns public.profiles
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_profile public.profiles%rowtype;
  v_target_role text;
begin
  perform public.admin_require_permission('users.manage');

  if p_user_id is null then
    raise exception 'Utilisateur manquant';
  end if;

  if p_user_id = auth.uid() then
    raise exception 'Un administrateur ne peut pas se suspendre lui-même';
  end if;

  select role into v_target_role from public.profiles where id = p_user_id;

  if v_target_role is null then
    raise exception 'Utilisateur introuvable';
  end if;

  if v_target_role = 'dan' then
    raise exception 'Le compte DAN ne peut pas être suspendu' using errcode = '42501';
  end if;

  if v_target_role = 'admin' and not public.is_super_admin() then
    raise exception 'La suspension d''un administrateur est réservée au DAN';
  end if;

  update public.profiles
  set
    is_suspended = true,
    suspended_at = now(),
    suspended_reason = nullif(trim(coalesce(p_reason, '')), ''),
    updated_at = now()
  where id = p_user_id
  returning * into v_profile;

  perform public.write_admin_audit_log_internal(
    'user.suspend', 'profile', v_profile.id, v_profile.id,
    jsonb_build_object('reason', v_profile.suspended_reason)
  );

  return v_profile;
end;
$function$;

-- Même règle pour la réactivation : seul le DAN touche au statut d'un compte
-- admin ou DAN.
create or replace function public.admin_reactivate_user(p_user_id uuid)
returns public.profiles
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_profile public.profiles%rowtype;
  v_target_role text;
begin
  perform public.admin_require_permission('users.manage');

  if p_user_id is null then
    raise exception 'Utilisateur manquant';
  end if;

  select role into v_target_role from public.profiles where id = p_user_id;

  if v_target_role is null then
    raise exception 'Utilisateur introuvable';
  end if;

  if v_target_role in ('admin', 'dan') and not public.is_super_admin() then
    raise exception 'La réactivation d''un administrateur est réservée au DAN';
  end if;

  update public.profiles
  set
    is_suspended = false,
    suspended_at = null,
    suspended_reason = null,
    updated_at = now()
  where id = p_user_id
  returning * into v_profile;

  perform public.write_admin_audit_log_internal(
    'user.reactivate', 'profile', v_profile.id, v_profile.id, '{}'::jsonb
  );

  return v_profile;
end;
$function$;
