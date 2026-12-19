-- Renommage visible : « Super Admin » devient « CEO » dans les messages
-- renvoyés par la base. Seuls les textes des messages changent : rôles,
-- fonctions, permissions et politiques RLS restent identiques (demande du 19/12/2026).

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

  -- Protection absolue du Super Admin / CEO
  if v_role in (
    'superadmin',
    'super_admin',
    'super-admin'
  ) then
    raise exception 'Le compte CEO ne peut pas être supprimé.';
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
      'La réactivation d''un administrateur est réservée au CEO';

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
    where p.id = auth.uid() and p.role = 'superadmin' and coalesce(p.is_suspended, false) = false
  ) then
    raise exception 'Réservé au CEO.';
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
      'La suspension d''un administrateur est réservée au CEO';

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
    RAISE EXCEPTION 'Réservé au CEO' USING ERRCODE = '42501';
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
      RAISE EXCEPTION 'Seul le CEO peut modifier les rôles'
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

  -- Un compte Super Admin ne peut pas être modifié par un autre compte
  -- via cette RPC. Son propre profil reste modifiable hors changement de rôle.
  IF v_current_role = 'superadmin' AND p_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Compte CEO protégé : modification interdite'
      USING ERRCODE = '42501';
  END IF;

  IF v_current_role = 'superadmin' AND p_patch ? 'role' THEN
    RAISE EXCEPTION 'Le rôle CEO ne peut pas être modifié par cette fonction'
      USING ERRCODE = '42501';
  END IF;

  -- Un administrateur associé ne peut modifier aucun compte administrateur.
  IF v_current_role = 'admin' AND NOT v_actor_is_super_admin THEN
    RAISE EXCEPTION 'La gestion des comptes administrateurs est réservée au CEO'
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

CREATE OR REPLACE FUNCTION public.list_admin_access_profiles()
 RETURNS TABLE(user_id uuid, name text, email text, access_level text, permissions jsonb, max_users integer, max_payment_validations integer, access_expires_at timestamp with time zone, scope jsonb, is_active boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin

  if not public.is_super_admin() then
    raise exception 'Accès CEO requis';
  end if;

  return query
  select
    p.id::uuid,
    p.name::text,
    au.email::text,
    coalesce(aap.access_level, 'super_admin')::text,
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
        'super_admin'
      ) = 'super_admin'
      then 0
      else 1
    end,
    p.name;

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
    RAISE EXCEPTION 'Accès CEO requis'
      USING ERRCODE = '42501';
  END IF;

  SELECT COALESCE(p.is_suspended, false)
    INTO v_actor_suspended
  FROM public.profiles AS p
  WHERE p.id = v_actor;

  IF NOT FOUND OR v_actor_suspended THEN
    RAISE EXCEPTION 'Compte CEO suspendu ou introuvable'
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
      'Seul le CEO peut gérer les administrateurs';
  end if;

  if p_user_id is null
     or p_user_id = auth.uid() then
    raise exception
      'Le compte CEO actuel ne peut pas être reconfiguré ici';
  end if;

  if p_access_level not in (
    'super_admin',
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
    raise exception 'Accès CEO requis'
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
