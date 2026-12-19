-- Score de sécurité du tableau de bord DAN (accord du 19/12/2026).
-- Lecture seule : la fonction compte des réglages et des états, elle ne modifie rien.
-- Réservée au DAN (is_super_admin), exécutable par les comptes connectés uniquement.

create or replace function public.admin_security_score()
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_tables_no_rls integer;
  v_definer_no_path integer;
  v_private_buckets_public integer;
  v_expired_admin_access integer;
  v_inactive_admins integer;
  v_old_reports integer;
  v_old_payments integer;
  v_checks jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'Accès DAN requis' using errcode = '42501';
  end if;

  select count(*) into v_tables_no_rls
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity;

  select count(*) into v_definer_no_path
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public' and p.prosecdef
    and not exists (select 1 from unnest(coalesce(p.proconfig, '{}')) cfg where cfg like 'search_path=%');

  select count(*) into v_private_buckets_public
  from storage.buckets
  where id in ('payment-proofs', 'talent-portfolio', 'talent-profile-media') and public;

  select count(*) into v_expired_admin_access
  from public.admin_access_profiles
  where is_active and access_expires_at is not null and access_expires_at <= now();

  select count(*) into v_inactive_admins
  from public.profiles p
  where p.role = 'admin' and coalesce(p.is_suspended, false) = false
    and not exists (
      select 1 from public.admin_login_events e
      where e.user_id = p.id and e.created_at > now() - interval '90 days'
    );

  select count(*) into v_old_reports
  from public.reports
  where coalesce(status, 'open') not in ('resolved', 'dismissed', 'closed', 'rejected')
    and created_at < now() - interval '7 days';

  select count(*) into v_old_payments
  from public.payments
  where status = 'pending' and created_at < now() - interval '48 hours';

  v_checks := jsonb_build_array(
    jsonb_build_object('id', 'rls', 'points', 20, 'value', v_tables_no_rls, 'ok', v_tables_no_rls = 0,
      'label', 'Toutes les tables protégées par des règles d''accès'),
    jsonb_build_object('id', 'definer', 'points', 15, 'value', v_definer_no_path, 'ok', v_definer_no_path = 0,
      'label', 'Fonctions sensibles verrouillées'),
    jsonb_build_object('id', 'buckets', 'points', 15, 'value', v_private_buckets_public, 'ok', v_private_buckets_public = 0,
      'label', 'Preuves de paiement et médias privés non publics'),
    jsonb_build_object('id', 'expired_access', 'points', 10, 'value', v_expired_admin_access, 'ok', v_expired_admin_access = 0,
      'label', 'Aucun accès admin expiré encore actif'),
    jsonb_build_object('id', 'inactive_admins', 'points', 10, 'value', v_inactive_admins, 'ok', v_inactive_admins = 0,
      'label', 'Aucun admin inactif depuis 90 jours'),
    jsonb_build_object('id', 'old_reports', 'points', 15, 'value', v_old_reports, 'ok', v_old_reports = 0,
      'label', 'Aucun signalement ouvert depuis plus de 7 jours'),
    jsonb_build_object('id', 'old_payments', 'points', 15, 'value', v_old_payments, 'ok', v_old_payments = 0,
      'label', 'Aucun paiement en attente depuis plus de 48 h')
  );

  return jsonb_build_object(
    'score', (select coalesce(sum((c->>'points')::int), 0) from jsonb_array_elements(v_checks) c where (c->>'ok')::boolean),
    'checks', v_checks,
    'checked_at', now()
  );
end;
$function$;

revoke all on function public.admin_security_score() from public, anon;
grant execute on function public.admin_security_score() to authenticated;
