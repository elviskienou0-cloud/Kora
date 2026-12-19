-- Renommage du rôle « Super Admin » en « DAN » (demande du 19/12/2026).
-- Valeurs : profiles.role 'superadmin' -> 'dan' ;
--           admin_access_profiles / admin_invitations access_level 'super_admin' -> 'dan'.
-- Les fonctions et la politique concernées sont recréées avec la nouvelle valeur
-- et les nouveaux messages. Les droits accordés restent identiques.

begin;

alter table public.profiles drop constraint profiles_role_check;
alter table public.admin_access_profiles drop constraint admin_access_profiles_access_level_check;
alter table public.admin_invitations drop constraint admin_invitations_access_level_check;

-- Les deux déclencheurs refusent tout changement de rôle hors session admin :
-- ils sont suspendus le temps de la conversion, dans cette transaction.
alter table public.profiles disable trigger trg_prevent_role_escalation;
alter table public.profiles disable trigger trg_protect_profile_identity_and_role;
update public.profiles set role = 'dan' where role = 'superadmin';
alter table public.profiles enable trigger trg_prevent_role_escalation;
alter table public.profiles enable trigger trg_protect_profile_identity_and_role;

update public.admin_access_profiles set access_level = 'dan' where access_level = 'super_admin';
update public.admin_invitations set access_level = 'dan' where access_level = 'super_admin';

alter table public.profiles add constraint profiles_role_check
  check (role = any (array['client'::text, 'manager'::text, 'admin'::text, 'dan'::text]));
alter table public.admin_access_profiles add constraint admin_access_profiles_access_level_check
  check (access_level = any (array['dan'::text, 'associate'::text]));
alter table public.admin_invitations add constraint admin_invitations_access_level_check
  check (access_level = any (array['associate'::text, 'dan'::text]));

CREATE OR REPLACE FUNCTION public.admin_delete_user_data(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_role text;
  v_deleted_invitations integer := 0;
begin
  -- La sécurité d'accès est assurée par :
  -- 1. l'Edge Function admin-users
  -- 2. la restriction EXECUTE à service_role
  --
  -- NE PAS utiliser current_user = 'service_role' ici :
  -- SECURITY DEFINER exécute la fonction avec son rôle propriétaire.

  if p_user_id is null then
    raise exception 'Utilisateur manquant.';
  end if;

  select lower(trim(coalesce(role, '')))
  into v_role
  from public.profiles
  where id = p_user_id;

  if not found then
    raise exception 'Utilisateur introuvable.';
  end if;

  -- Protection absolue du DAN / CEO
  if v_role in (
    'dan',
    'dan',
    'dan'
  ) then
    raise exception 'Un DAN ne peut pas être supprimé.';
  end if;

  -- Seul RESTRICT identifié lors de notre audit
  delete from public.admin_invitations
  where invited_by = p_user_id;

  get diagnostics v_deleted_invitations = row_count;

  -- Les FK CASCADE font le nettoyage automatiquement.
  -- Les FK SET NULL conservent les historiques.
  delete from public.profiles
  where id = p_user_id;

  if not found then
    raise exception 'La suppression du profil a échoué.';
  end if;

  return jsonb_build_object(
    'ok', true,
    'deleted_user_id', p_user_id,
    'deleted_invitation_rows', v_deleted_invitations
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_reactivate_user(p_user_id uuid)
 RETURNS profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile public.profiles%rowtype;
  v_target_role text;
begin

  perform public.admin_require_permission('users.manage');


  if p_user_id is null then
    raise exception 'Utilisateur manquant';
  end if;


  select role
  into v_target_role
  from public.profiles
  where id = p_user_id;


  if v_target_role is null then
    raise exception 'Utilisateur introuvable';
  end if;


  if v_target_role = 'admin'
     and not public.is_super_admin() then

    raise exception
      'La réactivation d''un administrateur est réservée au DAN';

  end if;


  update public.profiles
  set
    is_suspended = false,
    suspended_at = null,
    suspended_reason = null,
    updated_at = now()

  where id = p_user_id

  returning *
  into v_profile;


  perform public.write_admin_audit_log_internal(
    'user.reactivate',
    'profile',
    v_profile.id,
    v_profile.id,
    '{}'::jsonb
  );


  return v_profile;

end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_set_mfa_required(p_required boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'dan' and coalesce(p.is_suspended, false) = false
  ) then
    raise exception 'Réservé au DAN.';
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
$function$;

CREATE OR REPLACE FUNCTION public.admin_suspend_user(p_user_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile public.profiles%rowtype;
  v_target_role text;
begin

  perform public.admin_require_permission('users.manage');


  if p_user_id is null then
    raise exception 'Utilisateur manquant';
  end if;


  if p_user_id = auth.uid() then
    raise exception
      'Un administrateur ne peut pas se suspendre lui-même';
  end if;


  select role
  into v_target_role
  from public.profiles
  where id = p_user_id;


  if v_target_role is null then
    raise exception 'Utilisateur introuvable';
  end if;


  if v_target_role = 'admin'
     and not public.is_super_admin() then

    raise exception
      'La suspension d''un administrateur est réservée au DAN';

  end if;


  update public.profiles
  set
    is_suspended = true,
    suspended_at = now(),
    suspended_reason =
      nullif(
        trim(coalesce(p_reason, '')),
        ''
      ),
    updated_at = now()

  where id = p_user_id

  returning *
  into v_profile;


  perform public.write_admin_audit_log_internal(
    'user.suspend',
    'profile',
    v_profile.id,
    v_profile.id,
    jsonb_build_object(
      'reason',
      v_profile.suspended_reason
    )
  );


  return v_profile;

end;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_plan(p_plan_id text, p_name text, p_price numeric, p_talent_limit integer, p_trial_days integer, p_features jsonb, p_is_active boolean)
 RETURNS plans
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_old public.plans%rowtype;
  v_new public.plans%rowtype;
  v_id text := upper(trim(coalesce(p_plan_id, '')));
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Réservé au DAN' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_old FROM public.plans WHERE id = v_id FOR UPDATE;
  IF v_old.id IS NULL THEN
    RAISE EXCEPTION 'Plan introuvable';
  END IF;

  IF nullif(trim(coalesce(p_name, '')), '') IS NULL OR length(trim(p_name)) > 40 THEN
    RAISE EXCEPTION 'Nom de plan invalide';
  END IF;
  IF p_price IS NULL OR p_price < 0 OR p_price <> round(p_price) OR p_price > 10000000 THEN
    RAISE EXCEPTION 'Prix invalide (montant entier en XOF)';
  END IF;
  IF v_id = 'FREE' AND p_price <> 0 THEN
    RAISE EXCEPTION 'Le plan gratuit doit rester à 0 XOF';
  END IF;
  IF v_id <> 'FREE' AND p_price = 0 THEN
    RAISE EXCEPTION 'Un plan payant doit avoir un prix supérieur à 0';
  END IF;
  IF p_talent_limit IS NOT NULL AND (p_talent_limit < 1 OR p_talent_limit > 10000) THEN
    RAISE EXCEPTION 'Quota de talents invalide';
  END IF;
  IF p_trial_days IS NULL OR p_trial_days < 0 OR p_trial_days > 365 THEN
    RAISE EXCEPTION 'Durée d''essai invalide';
  END IF;
  IF p_features IS NULL OR jsonb_typeof(p_features) <> 'array' THEN
    RAISE EXCEPTION 'La liste des fonctionnalités doit être un tableau';
  END IF;
  IF v_id = 'FREE' AND coalesce(p_is_active, true) = false THEN
    RAISE EXCEPTION 'Le plan gratuit ne peut pas être désactivé';
  END IF;

  UPDATE public.plans
     SET name = trim(p_name),
         price = p_price,
         talent_limit = p_talent_limit,
         trial_days = p_trial_days,
         features = p_features,
         is_active = coalesce(p_is_active, is_active),
         updated_at = now()
   WHERE id = v_id
   RETURNING * INTO v_new;

  PERFORM public.write_admin_audit_log_internal(
    'plan.update',
    'plan',
    NULL,
    NULL,
    jsonb_build_object('plan_id', v_id, 'before', to_jsonb(v_old), 'after', to_jsonb(v_new))
  );

  RETURN v_new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_update_user(p_user_id uuid, p_patch jsonb DEFAULT '{}'::jsonb)
 RETURNS profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_profile public.profiles%ROWTYPE;
  v_current_role text;
  v_requested_role text;
  v_actor_suspended boolean;
  v_actor_is_super_admin boolean;
  v_key text;
  v_value jsonb;
BEGIN
  -- Authentification + permission métier.
  PERFORM public.admin_require_permission('users.manage');

  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentification requise'
      USING ERRCODE = '42501';
  END IF;

  SELECT p.is_suspended
    INTO v_actor_suspended
  FROM public.profiles AS p
  WHERE p.id = auth.uid();

  IF NOT FOUND OR COALESCE(v_actor_suspended, false) THEN
    RAISE EXCEPTION 'Compte administrateur suspendu ou introuvable'
      USING ERRCODE = '42501';
  END IF;

  v_actor_is_super_admin := public.is_super_admin();

  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Utilisateur manquant';
  END IF;

  IF p_patch IS NULL OR jsonb_typeof(p_patch) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Les modifications doivent être fournies sous forme d’objet JSON';
  END IF;

  IF p_patch = '{}'::jsonb THEN
    RAISE EXCEPTION 'Aucune modification fournie';
  END IF;

  -- Liste blanche stricte des champs et validation des types JSON.
  FOR v_key, v_value IN
    SELECT e.key, e.value
    FROM jsonb_each(p_patch) AS e
  LOOP
    IF v_key NOT IN (
      'name', 'avatar', 'role', 'phone',
      'city', 'company', 'bio', 'preferences'
    ) THEN
      RAISE EXCEPTION 'Champ non autorisé : %', v_key;
    END IF;

    IF v_key = 'preferences' THEN
      IF jsonb_typeof(v_value) NOT IN ('object', 'null') THEN
        RAISE EXCEPTION 'Le champ preferences doit être un objet JSON';
      END IF;
    ELSIF jsonb_typeof(v_value) NOT IN ('string', 'null') THEN
      RAISE EXCEPTION 'Type invalide pour le champ : %', v_key;
    END IF;
  END LOOP;

  IF p_patch ? 'name'
     AND NULLIF(BTRIM(p_patch->>'name'), '') IS NULL THEN
    RAISE EXCEPTION 'Le nom ne peut pas être vide';
  END IF;

  IF p_patch ? 'role' THEN
    IF jsonb_typeof(p_patch->'role') IS DISTINCT FROM 'string' THEN
      RAISE EXCEPTION 'Le rôle doit être une chaîne non vide';
    END IF;

    v_requested_role := LOWER(NULLIF(BTRIM(p_patch->>'role'), ''));

    IF v_requested_role IS NULL THEN
      RAISE EXCEPTION 'Le rôle ne peut pas être vide';
    END IF;

    IF v_requested_role NOT IN ('client', 'manager', 'admin') THEN
      RAISE EXCEPTION 'Rôle invalide ou protégé';
    END IF;

    IF NOT v_actor_is_super_admin THEN
      RAISE EXCEPTION 'Seul le DAN peut modifier les rôles'
        USING ERRCODE = '42501';
    END IF;

    IF p_user_id = auth.uid() THEN
      RAISE EXCEPTION 'Vous ne pouvez pas modifier votre propre rôle';
    END IF;
  END IF;

  -- Verrouille la cible pendant la vérification et la modification.
  SELECT p.role
    INTO v_current_role
  FROM public.profiles AS p
  WHERE p.id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Utilisateur introuvable';
  END IF;

  -- Un compte DAN ne peut pas être modifié par un autre compte
  -- via cette RPC. Son propre profil reste modifiable hors changement de rôle.
  IF v_current_role = 'dan' AND p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Compte DAN protégé : modification interdite'
      USING ERRCODE = '42501';
  END IF;

  IF v_current_role = 'dan' AND p_patch ? 'role' THEN
    RAISE EXCEPTION 'Le rôle DAN ne peut pas être modifié par cette fonction'
      USING ERRCODE = '42501';
  END IF;

  -- Un administrateur associé ne peut modifier aucun compte administrateur.
  IF v_current_role = 'admin' AND NOT v_actor_is_super_admin THEN
    RAISE EXCEPTION 'La gestion des comptes administrateurs est réservée au DAN'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.profiles AS p
  SET
    name = CASE
      WHEN p_patch ? 'name' THEN BTRIM(p_patch->>'name')
      ELSE p.name
    END,
    avatar = CASE
      WHEN p_patch ? 'avatar' THEN NULLIF(BTRIM(p_patch->>'avatar'), '')
      ELSE p.avatar
    END,
    role = CASE
      WHEN p_patch ? 'role' THEN v_requested_role
      ELSE p.role
    END,
    phone = CASE
      WHEN p_patch ? 'phone' THEN NULLIF(BTRIM(p_patch->>'phone'), '')
      ELSE p.phone
    END,
    city = CASE
      WHEN p_patch ? 'city' THEN NULLIF(BTRIM(p_patch->>'city'), '')
      ELSE p.city
    END,
    company = CASE
      WHEN p_patch ? 'company' THEN NULLIF(BTRIM(p_patch->>'company'), '')
      ELSE p.company
    END,
    bio = CASE
      WHEN p_patch ? 'bio' THEN NULLIF(BTRIM(p_patch->>'bio'), '')
      ELSE p.bio
    END,
    preferences = CASE
      WHEN NOT (p_patch ? 'preferences') THEN p.preferences
      WHEN p_patch->'preferences' = 'null'::jsonb THEN '{}'::jsonb
      ELSE p_patch->'preferences'
    END,
    updated_at = now()
  WHERE p.id = p_user_id
  RETURNING p.* INTO v_profile;

  PERFORM public.write_admin_audit_log_internal(
    'user.update',
    'profile',
    v_profile.id,
    v_profile.id,
    jsonb_build_object(
      'fields',
      (
        SELECT jsonb_agg(k)
        FROM jsonb_object_keys(p_patch) AS keys(k)
      )
    )
  );

  RETURN v_profile;
END;
$function$;

CREATE OR REPLACE FUNCTION public.attach_payment_proof(p_payment_id uuid, p_path text)
 RETURNS payments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user uuid := auth.uid();
  v_payment public.payments%rowtype;
  v_admin record;
begin
  if v_user is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;
  if public.get_my_role() <> 'manager' then
    raise exception 'Réservé aux managers' using errcode = '42501';
  end if;
  if p_payment_id is null or p_path is null then
    raise exception 'Paiement ou fichier manquant';
  end if;

  select * into v_payment from public.payments where id = p_payment_id for update;
  if v_payment.id is null or v_payment.user_id <> v_user then
    raise exception 'Paiement introuvable' using errcode = '42501';
  end if;
  if v_payment.status <> 'pending' then
    raise exception 'Ce paiement n''accepte plus de preuve';
  end if;
  if p_path !~ ('^' || v_user::text || '/' || p_payment_id::text || '/[A-Za-z0-9._-]{1,120}$') then
    raise exception 'Chemin de preuve invalide';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'payment-proofs' and o.name = p_path) then
    raise exception 'Fichier de preuve introuvable';
  end if;

  update public.payments
  set proof_url = p_path,
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object('proof_uploaded_at', now()),
      updated_at = now()
  where id = p_payment_id
  returning * into v_payment;

  for v_admin in select id from public.profiles where role in ('admin', 'dan', 'dan') loop
    insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
    values (v_admin.id, 'payment', 'Preuve de paiement reçue',
            concat('Une preuve a été ajoutée au paiement ', coalesce(v_payment.reference, v_payment.id::text), '.'),
            jsonb_build_object('payment_id', v_payment.id), false, now());
  end loop;

  return v_payment;
end;
$function$;

CREATE OR REPLACE FUNCTION public.delete_my_account_v2()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user uuid := auth.uid();
  v_table record;
  v_count bigint;
  v_deleted bigint := 0;
  v_sql text;
begin
  if v_user is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  if exists (
    select 1
    from public.profiles
    where id = v_user
      and lower(trim(role)) in ('admin', 'dan')
  ) then
    raise exception 'La suppression d''un compte administrateur doit être effectuée par le processus administrateur sécurisé.';
  end if;

  -- Les consentements référencent auth.users et non profiles.
  delete from public.user_consents where user_id = v_user;
  get diagnostics v_count = row_count;
  v_deleted := v_deleted + coalesce(v_count, 0);

  -- Nettoyage générique des tables métier référencées par profiles.
  for v_table in
    select distinct
      n.nspname as schema_name,
      c.relname as table_name,
      a.attname as column_name
    from pg_constraint fk
    join pg_class c on c.oid = fk.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attnum = fk.conkey[1]
    where fk.contype = 'f'
      and fk.confrelid = 'public.profiles'::regclass
      and array_length(fk.conkey, 1) = 1
      and array_length(fk.confkey, 1) = 1
      and n.nspname = 'public'
      and c.relname not in ('profiles', 'admin_audit_logs')
    order by c.relname, a.attname
  loop
    v_sql := format(
      'delete from %I.%I where %I = $1',
      v_table.schema_name,
      v_table.table_name,
      v_table.column_name
    );

    execute v_sql using v_user;
    get diagnostics v_count = row_count;
    v_deleted := v_deleted + coalesce(v_count, 0);
  end loop;

  delete from public.profiles where id = v_user;

  if not found then
    raise exception 'Profil utilisateur introuvable';
  end if;

  return jsonb_build_object(
    'ok', true,
    'deleted_user_id', v_user,
    'deleted_rows', v_deleted
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.delete_user_data_v3(p_user_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog', 'pg_temp'
AS $function$
declare
  v_count bigint;
  v_deleted bigint := 0;
begin
  -- SECURITY DEFINER changes current_user to the function owner.
  -- auth.role() reads the verified JWT role of the calling request.
  if auth.role() <> 'service_role' then
    raise exception 'Opération réservée au service role'
      using errcode = '42501';
  end if;

  if p_user_id is null then
    raise exception 'Utilisateur manquant';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_user_id
  ) then
    raise exception 'Profil utilisateur introuvable';
  end if;

  if exists (
    select 1 from public.profiles
    where id = p_user_id
      and lower(trim(role)) in ('admin', 'dan')
  ) then
    raise exception 'Un compte administrateur ne peut pas être supprimé par ce processus';
  end if;

  delete from public.user_consents where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.activity_logs where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.conversation_participants where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.favorites where client_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.manager_talent_invitations where manager_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.messages where sender_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.notifications where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.payments where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.projects where client_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.requests where client_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.reviews
  where client_id = p_user_id or reviewer_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.subscriptions where user_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.verification_requests where manager_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.talent_profiles where managed_by = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  delete from public.reports where reporter_id = p_user_id;
  get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;

  if to_regclass('public.admin_access_profiles') is not null then
    delete from public.admin_access_profiles where user_id = p_user_id;
    get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;
  end if;

  if to_regclass('public.admin_invitations') is not null then
    delete from public.admin_invitations where invited_user_id = p_user_id;
    get diagnostics v_count = row_count; v_deleted := v_deleted + v_count;
  end if;

  -- Preserve business history while detaching references to the deleted user.
  update public.payments set validated_by = null where validated_by = p_user_id;
  update public.verification_requests set reviewed_by = null where reviewed_by = p_user_id;
  update public.reports set resolved_by = null where resolved_by = p_user_id;
  update public.activity_logs set user_id = null where user_id = p_user_id;
  update public.admin_access_profiles set created_by = null where created_by = p_user_id;
  update public.admin_access_profiles set updated_by = null where updated_by = p_user_id;
  update public.admin_invitations set invited_user_id = null where invited_user_id = p_user_id;
  update public.announcements set created_by = null where created_by = p_user_id;
  update public.app_settings set updated_by = null where updated_by = p_user_id;

  delete from public.admin_invitations where invited_by = p_user_id;

  delete from public.profiles where id = p_user_id;
  if not found then
    raise exception 'Profil utilisateur introuvable';
  end if;

  return jsonb_build_object(
    'ok', true,
    'deleted_user_id', p_user_id,
    'deleted_rows', v_deleted
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_kora_live_stats()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_project_count bigint := 0;
  v_user_id uuid := auth.uid();
  v_role text;
  v_result jsonb;
begin
  if v_user_id is not null then
    select p.role
      into v_role
    from public.profiles p
    where p.id = v_user_id;

    if v_role = 'client' then
      select count(*) into v_project_count
      from public.projects p
      where p.client_id = v_user_id;
    elsif v_role = 'manager' then
      select count(*) into v_project_count
      from public.projects p
      where p.manager_id = v_user_id;
    elsif v_role in ('admin', 'dan') then
      -- RLS limits this aggregate to DAN or admins with projects.read.
      select count(*) into v_project_count
      from public.projects;
    end if;
  end if;

  with published_talents as (
    select
      tp.id,
      tp.category_id,
      tp.country_id,
      case
        when coalesce(tp.reviews_count, 0) > 0 then tp.rating
        else null
      end as rating
    from public.talent_profiles tp
    where tp.status = 'published'
      and coalesce(tp.is_visible, true) = true
  ),
  category_rows as (
    select
      c.id,
      c.slug,
      c.name,
      count(pt.id)::bigint as count
    from public.categories c
    left join published_talents pt on pt.category_id = c.id
    group by c.id, c.slug, c.name
  ),
  category_json as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'slug', slug,
          'name', name,
          'count', count
        )
        order by name
      ),
      '[]'::jsonb
    ) as value
    from category_rows
  ),
  aggregate_values as (
    select
      count(*)::bigint as talent_count,
      count(distinct country_id)::bigint as country_count,
      coalesce(round(avg(rating), 1), 0)::numeric as average_rating
    from published_talents
  )
  select jsonb_build_object(
    'talent_count', a.talent_count,
    'project_count', v_project_count,
    'country_count', a.country_count,
    'average_rating', a.average_rating,
    'categories', cj.value
  )
  into v_result
  from aggregate_values a
  cross join category_json cj;

  return v_result;
end;
$function$;

CREATE OR REPLACE FUNCTION public.get_my_admin_access()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile public.admin_access_profiles%rowtype;
begin
  if auth.uid() is null or not public.is_admin() then
    raise exception 'Accès administrateur requis';
  end if;

  select *
    into v_profile
  from public.admin_access_profiles
  where user_id = auth.uid();

  if not found then
    -- Seul un véritable DAN conserve l'accès intégral
    -- sans ligne dédiée dans admin_access_profiles.
    if public.is_super_admin() then
      return jsonb_build_object(
        'access_level', 'dan',
        'permissions', jsonb_build_object('*', true),
        'max_users', null,
        'max_payment_validations', null,
        'access_expires_at', null,
        'scope', jsonb_build_object('*', true),
        'is_active', true
      );
    end if;

    -- Refus par défaut : un admin sans profil explicite
    -- ne reçoit aucune permission.
    return jsonb_build_object(
      'access_level', 'associate',
      'permissions', '{}'::jsonb,
      'max_users', null,
      'max_payment_validations', null,
      'access_expires_at', null,
      'scope', '{}'::jsonb,
      'is_active', false
    );
  end if;

  if v_profile.is_active = false
     or (
       v_profile.access_expires_at is not null
       and v_profile.access_expires_at <= now()
     ) then
    return jsonb_build_object(
      'access_level', 'associate',
      'permissions', '{}'::jsonb,
      'max_users', v_profile.max_users,
      'max_payment_validations', v_profile.max_payment_validations,
      'access_expires_at', v_profile.access_expires_at,
      'scope', v_profile.scope,
      'is_active', false
    );
  end if;

  return jsonb_build_object(
    'access_level', v_profile.access_level,
    'permissions', v_profile.permissions,
    'max_users', v_profile.max_users,
    'max_payment_validations', v_profile.max_payment_validations,
    'access_expires_at', v_profile.access_expires_at,
    'scope', v_profile.scope,
    'is_active', v_profile.is_active
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.profiles as p
    where p.id = auth.uid()
      and p.role in ('admin', 'dan')
      and coalesce(p.is_suspended, false) = false
  ) and public.admin_mfa_ok();
$function$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select exists (
    select 1
    from public.profiles as p
    where p.id = auth.uid()
      and coalesce(p.is_suspended, false) = false
      and (
        p.role = 'dan'
        or (
          p.role = 'admin'
          and exists (
            select 1
            from public.admin_access_profiles as a
            where a.user_id = p.id
              and a.access_level = 'dan'
              and a.is_active = true
              and (a.access_expires_at is null or a.access_expires_at > now())
          )
        )
      )
  ) and public.admin_mfa_ok();
$function$;

CREATE OR REPLACE FUNCTION public.list_admin_access_profiles()
 RETURNS TABLE(user_id uuid, name text, email text, access_level text, permissions jsonb, max_users integer, max_payment_validations integer, access_expires_at timestamp with time zone, scope jsonb, is_active boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin

  if not public.is_super_admin() then
    raise exception 'Accès DAN requis';
  end if;

  return query
  select
    p.id::uuid,
    p.name::text,
    au.email::text,
    coalesce(aap.access_level, 'dan')::text,
    coalesce(
      aap.permissions,
      '{"*":true}'::jsonb
    ),
    aap.max_users::integer,
    aap.max_payment_validations::integer,
    aap.access_expires_at::timestamptz,
    coalesce(
      aap.scope,
      '{"*":true}'::jsonb
    ),
    coalesce(aap.is_active, true)::boolean
  from public.profiles p
  left join public.admin_access_profiles aap
    on aap.user_id = p.id
  left join auth.users au
    on au.id = p.id
  where p.role = 'admin'
  order by
    case
      when coalesce(
        aap.access_level,
        'dan'
      ) = 'dan'
      then 0
      else 1
    end,
    p.name;

end;
$function$;

CREATE OR REPLACE FUNCTION public.log_admin_session()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_profile record;
  v_device text;
begin
  begin
    select p.id, p.name, p.role into v_profile
    from public.profiles p
    where p.id = new.user_id and p.role in ('admin', 'dan');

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
         or (r.role = 'dan' and coalesce(r.is_suspended, false) = false);

    elsif tg_op = 'UPDATE' and new.aal::text = 'aal2' and coalesce(old.aal::text, '') <> 'aal2' then
      insert into public.admin_login_events (user_id, session_id, event, user_agent, ip)
      values (new.user_id, new.id, 'code_valide', left(new.user_agent, 300), new.ip);
    end if;
  exception when others then
    raise warning 'log_admin_session: %', sqlerrm;
  end;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.notify_admins_new_report()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
  select p.id, 'system', 'Nouveau signalement',
         concat('Motif : ', new.reason),
         jsonb_build_object('report_id', new.id, 'target_type', new.target_type, 'target_id', new.target_id),
         false, now()
  from public.profiles p
  where p.role in ('admin', 'dan') and coalesce(p.is_suspended, false) = false;
  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.register_admin_invitation(p_invitation_id uuid, p_invited_user_id uuid, p_email text, p_message text, p_access_level text DEFAULT 'associate'::text, p_permissions jsonb DEFAULT '{}'::jsonb, p_max_users integer DEFAULT NULL::integer, p_max_payment_validations integer DEFAULT NULL::integer, p_access_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_scope jsonb DEFAULT '{}'::jsonb)
 RETURNS admin_invitations
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_inv public.admin_invitations;
  v_actor uuid := auth.uid();
  v_actor_suspended boolean;
  v_target_role text;
  v_auth_email text;
  v_invited_at timestamptz;
  v_permissions jsonb := COALESCE(p_permissions, '{}'::jsonb);
  v_scope jsonb := COALESCE(p_scope, '{}'::jsonb);
  v_key text;
  v_value jsonb;
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Accès DAN requis'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(p.is_suspended, false)
    INTO v_actor_suspended
  FROM public.profiles AS p
  WHERE p.id = v_actor;

  IF NOT FOUND OR v_actor_suspended THEN
    RAISE EXCEPTION 'Compte DAN suspendu ou introuvable'
      USING ERRCODE = '42501';
  END IF;

  IF p_invitation_id IS NULL OR p_invited_user_id IS NULL
     OR p_invited_user_id = v_actor THEN
    RAISE EXCEPTION 'Identifiants invalides ou auto-invitation interdite';
  END IF;

  IF p_access_level IS DISTINCT FROM 'associate' THEN
    RAISE EXCEPTION 'Seul le niveau associate peut être attribué par invitation'
      USING ERRCODE = '42501';
  END IF;

  IF p_email IS NULL OR BTRIM(p_email) = ''
     OR POSITION('@' IN BTRIM(p_email)) <= 1 THEN
    RAISE EXCEPTION 'Adresse email invalide';
  END IF;

  IF jsonb_typeof(v_permissions) IS DISTINCT FROM 'object'
     OR jsonb_typeof(v_scope) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Permissions et périmètre doivent être des objets JSON';
  END IF;

  FOR v_key, v_value IN
    SELECT e.key, e.value FROM jsonb_each(v_permissions) AS e
  LOOP
    IF v_key NOT IN (
      'users.read','users.manage','clients.read','managers.read',
      'talents.read','talents.manage','requests.read','projects.read',
      'payments.read','payments.validate','subscriptions.read',
      'subscriptions.manage','moderation.read','moderation.manage',
      'messages.read','logs.read','notifications.write',
      'announcements.write','settings.read'
    ) THEN
      RAISE EXCEPTION 'Permission inconnue ou interdite : %', v_key
        USING ERRCODE = '22023';
    END IF;
    IF jsonb_typeof(v_value) IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'La permission % doit être booléenne', v_key
        USING ERRCODE = '22023';
    END IF;
  END LOOP;

  IF p_max_users IS NOT NULL AND p_max_users < 0 THEN
    RAISE EXCEPTION 'La limite utilisateurs ne peut pas être négative';
  END IF;
  IF p_max_payment_validations IS NOT NULL AND p_max_payment_validations < 0 THEN
    RAISE EXCEPTION 'La limite de validations ne peut pas être négative';
  END IF;
  IF p_access_expires_at IS NOT NULL AND p_access_expires_at <= now() THEN
    RAISE EXCEPTION 'La date d’expiration doit être dans le futur';
  END IF;

  SELECT lower(u.email), u.invited_at
    INTO v_auth_email, v_invited_at
  FROM auth.users AS u
  WHERE u.id = p_invited_user_id;

  IF NOT FOUND OR v_invited_at IS NULL THEN
    RAISE EXCEPTION 'Compte Auth invité introuvable ou non issu du flux d’invitation';
  END IF;
  IF v_auth_email IS DISTINCT FROM lower(BTRIM(p_email)) THEN
    RAISE EXCEPTION 'L’adresse email ne correspond pas au compte invité';
  END IF;

  SELECT p.role
    INTO v_target_role
  FROM public.profiles AS p
  WHERE p.id = p_invited_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_target_role IS DISTINCT FROM 'client' THEN
    RAISE EXCEPTION 'Seul un nouveau compte client peut être invité comme administrateur';
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_access_profiles a WHERE a.user_id = p_invited_user_id)
     OR EXISTS (SELECT 1 FROM public.admin_invitations i WHERE i.id = p_invitation_id) THEN
    RAISE EXCEPTION 'Un profil administrateur ou cet identifiant d’invitation existe déjà';
  END IF;

  INSERT INTO public.admin_invitations (
    id,email,invited_user_id,invited_by,message,access_level,permissions,
    max_users,max_payment_validations,access_expires_at,scope,status
  )
  VALUES (
    p_invitation_id,lower(BTRIM(p_email)),p_invited_user_id,v_actor,p_message,
    'associate',v_permissions,p_max_users,p_max_payment_validations,
    p_access_expires_at,v_scope,'pending'
  )
  RETURNING * INTO v_inv;

  PERFORM public.write_admin_audit_log_internal(
    'admin.invite','admin_invitation',p_invitation_id,p_invited_user_id,
    jsonb_build_object(
      'email',lower(BTRIM(p_email)),
      'access_level','associate',
      'permission_keys',(SELECT COALESCE(jsonb_agg(k),'[]'::jsonb)
                         FROM jsonb_object_keys(v_permissions) AS keys(k))
    )
  );

  RETURN v_inv;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_admin_access_profile(p_user_id uuid, p_access_level text, p_permissions jsonb DEFAULT '{}'::jsonb, p_max_users integer DEFAULT NULL::integer, p_max_payment_validations integer DEFAULT NULL::integer, p_access_expires_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_scope jsonb DEFAULT '{}'::jsonb, p_is_active boolean DEFAULT true)
 RETURNS admin_access_profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_target_role text;
  v_result public.admin_access_profiles;
begin

  if not public.is_super_admin() then
    raise exception
      'Seul le DAN peut gérer les administrateurs';
  end if;

  if p_user_id is null
     or p_user_id = auth.uid() then
    raise exception
      'Le compte DAN actuel ne peut pas être reconfiguré ici';
  end if;

  if p_access_level not in (
    'dan',
    'associate'
  ) then
    raise exception
      'Niveau administrateur invalide';
  end if;

  select role
  into v_target_role
  from public.profiles
  where id = p_user_id;

  if v_target_role is distinct from 'admin' then
    raise exception
      'La cible doit être un compte administrateur';
  end if;

  insert into public.admin_access_profiles (
    user_id,
    access_level,
    permissions,
    max_users,
    max_payment_validations,
    access_expires_at,
    scope,
    is_active,
    created_by,
    updated_by
  )
  values (
    p_user_id,
    p_access_level,
    coalesce(p_permissions, '{}'::jsonb),
    p_max_users,
    p_max_payment_validations,
    p_access_expires_at,
    coalesce(p_scope, '{}'::jsonb),
    coalesce(p_is_active, true),
    auth.uid(),
    auth.uid()
  )
  on conflict (user_id)
  do update set
    access_level = excluded.access_level,
    permissions = excluded.permissions,
    max_users = excluded.max_users,
    max_payment_validations =
      excluded.max_payment_validations,
    access_expires_at =
      excluded.access_expires_at,
    scope = excluded.scope,
    is_active = excluded.is_active,
    updated_by = auth.uid(),
    updated_at = now()
  returning *
  into v_result;

  return v_result;

end;
$function$;

CREATE OR REPLACE FUNCTION public.update_kora_setting(p_key text, p_value jsonb)
 RETURNS app_settings
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_setting public.app_settings;
begin
  if not public.is_super_admin() then
    raise exception 'Accès DAN requis'
      using errcode = '42501';
  end if;

  if p_key = 'commission_rate' then
    raise exception 'KORA ne prélève aucune commission; ce paramètre est interdit';
  end if;

  update public.app_settings
  set value = p_value, updated_by = auth.uid(), updated_at = now()
  where key = p_key
  returning * into v_setting;

  if not found then
    insert into public.app_settings (key, value, description, is_public, updated_by)
    values (p_key, p_value, 'Paramètre KORA', true, auth.uid())
    returning * into v_setting;
  end if;

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(), 'update_setting', 'app_setting', null,
    jsonb_build_object('key', p_key, 'value', p_value)
  );

  return v_setting;
end;
$function$;

drop policy "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  as permissive for select to authenticated
  using (((id = ( SELECT auth.uid() AS uid)) OR is_super_admin() OR admin_has_permission('users.read'::text) OR ((role = 'manager'::text) AND admin_has_permission('managers.read'::text)) OR ((role = 'client'::text) AND admin_has_permission('clients.read'::text)) OR ((role = ANY (ARRAY['admin'::text, 'dan'::text])) AND admin_has_permission('users.read'::text))));

commit;
