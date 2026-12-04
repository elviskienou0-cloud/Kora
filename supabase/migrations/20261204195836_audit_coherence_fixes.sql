-- KORA — corrections de cohérence issues de l'audit du 4 décembre 2026.
-- Décisions produit appliquées :
--   * Paiement SasPay avec activation automatique (inchangé), avec déblocage manuel
--     possible par preuve si le webhook n'arrive pas.
--   * L'essai FREE donne accès aux demandes, notifications et au tableau de bord simple.
--   * Publication libre par le manager ; un rejet de la modération est définitif
--     tant qu'un administrateur ne le lève pas.
--   * Les talents d'un manager dont l'accès a expiré ne sont plus publics.

-- ---------------------------------------------------------------------------
-- R1 — Droits du plan FREE pendant l'essai
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_manager_plan_access()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_user uuid := auth.uid();
  v_sub public.subscriptions%rowtype;
  v_plan public.plans%rowtype;
  v_plan_id text;
  v_active boolean := false;
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p where p.id = v_user and coalesce(p.is_suspended, false)) then
    raise exception 'Compte suspendu' using errcode = '42501';
  end if;
  if public.get_my_role() is distinct from 'manager' then
    raise exception 'Compte manager actif requis' using errcode = '42501';
  end if;

  v_sub := public.ensure_my_manager_subscription();
  v_plan_id := upper(coalesce(v_sub.plan_id, v_sub.plan, 'FREE'));
  v_active := coalesce(
    v_sub.status in ('trialing', 'active')
    and coalesce(
      case when v_sub.status = 'trialing' then v_sub.trial_end end,
      v_sub.current_period_end,
      v_sub.ends_at
    ) > now(),
    false
  );

  select * into v_plan
  from public.plans
  where id = v_plan_id and is_active = true
  limit 1;

  if v_plan.id is null then
    v_plan_id := 'FREE';
    select * into v_plan
    from public.plans
    where id = 'FREE' and is_active = true
    limit 1;
  end if;

  return jsonb_build_object(
    'plan_id', v_plan_id,
    'plan_name', coalesce(v_plan.name, 'Gratuit'),
    'status', coalesce(v_sub.status, 'expired'),
    'active', v_active,
    'talent_limit', v_plan.talent_limit,
    'features', coalesce(v_plan.features, '[]'::jsonb),
    'can_manage_talents', v_active,
    'can_use_messaging', v_active,
    'can_manage_requests', v_active,
    'can_view_notifications', v_active,
    'can_view_simple_dashboard', v_active,
    'can_manage_projects', v_active and v_plan_id = 'BUSINESS',
    'can_view_advanced_analytics', v_active and v_plan_id = 'BUSINESS',
    'can_manage_team', v_active and v_plan_id = 'BUSINESS',
    'can_export_reports', v_active and v_plan_id = 'BUSINESS',
    'business_badge', v_active and v_plan_id = 'BUSINESS'
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.manager_has_feature(p_feature text)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_role text;
  v_suspended boolean := false;
  v_plan_id text;
  v_status text;
  v_expiry timestamptz;
begin
  if auth.uid() is null or nullif(trim(coalesce(p_feature, '')), '') is null then
    return false;
  end if;

  select role, coalesce(is_suspended, false)
  into v_role, v_suspended
  from public.profiles
  where id = auth.uid();

  if v_role is distinct from 'manager' or v_suspended then
    return false;
  end if;

  select
    upper(coalesce(s.plan_id, s.plan, 'FREE')),
    s.status,
    case when s.status = 'trialing'
      then coalesce(s.trial_end, s.current_period_end, s.ends_at)
      else coalesce(s.current_period_end, s.ends_at)
    end
  into v_plan_id, v_status, v_expiry
  from public.subscriptions s
  where s.user_id = auth.uid()
  order by s.created_at desc
  limit 1;

  if v_plan_id is null
     or v_status not in ('trialing', 'active')
     or v_expiry is null
     or v_expiry <= now()
     or not exists (select 1 from public.plans p where p.id = v_plan_id and p.is_active = true) then
    return false;
  end if;

  return case lower(trim(p_feature))
    when 'talents' then true
    when 'messaging' then true
    when 'requests' then true
    when 'notifications' then true
    when 'simple_dashboard' then true
    when 'projects' then v_plan_id = 'BUSINESS'
    when 'analytics' then v_plan_id = 'BUSINESS'
    when 'team' then v_plan_id = 'BUSINESS'
    when 'reports' then v_plan_id = 'BUSINESS'
    else false
  end;
end;
$function$;

-- ---------------------------------------------------------------------------
-- R2 — Un talent n'est public que si son manager a un accès actif
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.manager_access_is_active(p_manager_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT coalesce((
    SELECT s.status IN ('trialing', 'active')
       AND coalesce(
             CASE WHEN s.status = 'trialing' THEN s.trial_end END,
             s.current_period_end,
             s.ends_at
           ) > now()
    FROM public.subscriptions s
    WHERE s.user_id = p_manager_id
    ORDER BY s.created_at DESC
    LIMIT 1
  ), false);
$function$;

REVOKE ALL ON FUNCTION public.manager_access_is_active(uuid) FROM public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.is_talent_public(p_talent_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.talent_profiles tp
    JOIN public.profiles manager_profile
      ON manager_profile.id = tp.managed_by
    WHERE tp.id = p_talent_id
      AND tp.status = 'published'
      AND tp.is_visible = true
      AND coalesce(manager_profile.is_suspended, false) = false
      AND public.manager_access_is_active(tp.managed_by)
  );
$function$;

-- ---------------------------------------------------------------------------
-- M1 — Un rejet de la modération ne peut être levé que par un administrateur
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_talent_profile_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_sub public.subscriptions%rowtype;
begin
  if current_user <> 'authenticated' or auth.uid() is null
     or public.is_super_admin()
     or public.admin_has_permission('talents.manage') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.verified := false;
    new.rating := 0;
    new.reviews_count := 0;
    new.completed_projects := 0;
    new.status := 'pending';
    new.is_visible := false;
    return new;
  end if;

  if new.managed_by is distinct from old.managed_by then
    raise exception 'Le manager d''un talent ne peut pas être modifié'
      using errcode = '42501';
  end if;

  if new.verified is distinct from old.verified
     or new.rating is distinct from old.rating
     or new.reviews_count is distinct from old.reviews_count
     or new.completed_projects is distinct from old.completed_projects then
    raise exception 'Champ réservé à la modération KORA'
      using errcode = '42501';
  end if;

  if new.status is distinct from old.status then
    if old.status in ('suspended', 'rejected') or new.status in ('suspended', 'rejected') then
      raise exception 'Ce statut est géré par la modération KORA'
        using errcode = '42501';
    end if;

    if new.status = 'published' then
      select * into v_sub
      from public.subscriptions
      where user_id = old.managed_by
      order by created_at desc
      limit 1;

      if v_sub.id is null
         or v_sub.status not in ('trialing','active')
         or (v_sub.current_period_end is not null and v_sub.current_period_end <= now()) then
        raise exception 'Un abonnement actif est requis pour publier un talent'
          using errcode = '42501';
      end if;
    end if;
  end if;

  if new.status <> 'published' then
    new.is_visible := false;
  end if;
  return new;
end;
$function$;

-- ---------------------------------------------------------------------------
-- P3 / P12 — Validation manuelle d'un paiement : prolonge la période en cours
-- au lieu de l'écraser quand le même plan est déjà actif.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_validate_payment(p_payment_id uuid, p_status text, p_note text DEFAULT NULL::text)
 RETURNS payments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_payment public.payments%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_old_status text;
  v_status text := lower(trim(coalesce(p_status, '')));
  v_now timestamptz := now();
  v_start timestamptz;
  v_end timestamptz;
BEGIN
  PERFORM public.admin_require_permission('payments.validate');

  IF p_payment_id IS NULL THEN
    RAISE EXCEPTION 'Paiement manquant';
  END IF;

  IF v_status NOT IN ('paid', 'failed', 'cancelled') THEN
    RAISE EXCEPTION 'Statut de paiement invalide ou non pris en charge';
  END IF;

  SELECT * INTO v_payment FROM public.payments WHERE id = p_payment_id FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'Paiement introuvable';
  END IF;

  v_old_status := v_payment.status;

  IF v_status = 'paid'
     AND v_old_status IS DISTINCT FROM 'paid'
     AND v_payment.subscription_id IS NOT NULL
     AND NULLIF(BTRIM(v_payment.proof_url), '') IS NULL THEN
    RAISE EXCEPTION 'Une preuve de paiement est requise avant validation';
  END IF;

  IF v_old_status = 'paid' AND v_status <> 'paid' THEN
    RAISE EXCEPTION 'Un paiement validé ne peut pas être rétrogradé';
  END IF;

  IF v_old_status = 'refunded' THEN
    RAISE EXCEPTION 'Un paiement clôturé ne peut pas être réactivé';
  END IF;

  UPDATE public.payments
     SET status = v_status,
         paid_at = CASE WHEN v_status = 'paid' THEN coalesce(paid_at, v_now) ELSE paid_at END,
         validated_by = auth.uid(),
         validated_at = v_now,
         metadata = coalesce(metadata, '{}'::jsonb)
           || CASE WHEN p_note IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('admin_note', p_note) END
           || CASE WHEN v_status = 'paid' THEN jsonb_build_object('validation_mode', 'manual_admin_with_proof') ELSE '{}'::jsonb END,
         updated_at = v_now
   WHERE id = p_payment_id
   RETURNING * INTO v_payment;

  IF v_status = 'paid'
     AND v_old_status IS DISTINCT FROM 'paid'
     AND v_payment.subscription_id IS NOT NULL THEN
    SELECT * INTO v_subscription
    FROM public.subscriptions
    WHERE id = v_payment.subscription_id AND user_id = v_payment.user_id
    FOR UPDATE;

    IF v_subscription.id IS NULL THEN
      RAISE EXCEPTION 'Abonnement associé au paiement introuvable ou incohérent';
    END IF;

    v_start := CASE
      WHEN v_subscription.status = 'active'
        AND upper(coalesce(v_subscription.plan_id, v_subscription.plan, '')) = upper(coalesce(v_payment.plan_id, ''))
        AND coalesce(v_subscription.current_period_end, v_subscription.ends_at) > v_now
      THEN coalesce(v_subscription.current_period_end, v_subscription.ends_at)
      ELSE v_now
    END;
    v_end := v_start + interval '30 days';

    UPDATE public.subscriptions
       SET status = 'active',
           plan_id = coalesce(v_payment.plan_id, plan_id),
           plan = lower(coalesce(v_payment.plan_id, plan_id)),
           starts_at = v_start,
           ends_at = v_end,
           trial_start = NULL,
           trial_end = NULL,
           current_period_start = v_start,
           current_period_end = v_end,
           updated_at = v_now
     WHERE id = v_subscription.id;
  ELSIF v_status = 'paid'
        AND v_old_status IS DISTINCT FROM 'paid'
        AND v_payment.metadata ->> 'source' = 'kora_subscription' THEN
    RAISE EXCEPTION 'Abonnement manquant pour ce paiement KORA';
  END IF;

  IF v_old_status IS DISTINCT FROM v_status THEN
    INSERT INTO public.notifications (user_id, type, title, message, data, is_read, created_at)
    VALUES (
      v_payment.user_id,
      'payment',
      'Mise à jour du paiement',
      concat('Votre paiement ', coalesce(v_payment.reference, v_payment.id::text), ' est maintenant : ', v_status, '.'),
      jsonb_build_object('payment_id', v_payment.id, 'status', v_status),
      false,
      v_now
    );
  END IF;

  PERFORM public.write_admin_audit_log_internal(
    'payment.status_update',
    'payment',
    v_payment.id,
    v_payment.user_id,
    jsonb_build_object('from', v_old_status, 'to', v_status, 'note', p_note)
  );

  RETURN v_payment;
END;
$function$;

-- ---------------------------------------------------------------------------
-- P4 — Le montant attendu par SasPay est celui du paiement créé (lui-même lu
-- dans la table plans), et non plus un prix écrit en dur.
-- ---------------------------------------------------------------------------
DO $do$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_functiondef(p.oid) INTO v_def
  FROM pg_proc p
  WHERE p.pronamespace = 'public'::regnamespace
    AND p.proname = 'saspay_confirm_subscription_payment';

  IF v_def IS NULL THEN
    RAISE EXCEPTION 'saspay_confirm_subscription_payment introuvable';
  END IF;

  v_def := replace(
    v_def,
    $old$  v_expected_amount := CASE upper(coalesce(v_payment.plan_id, ''))
    WHEN 'PRO' THEN 2500
    WHEN 'BUSINESS' THEN 5000
    ELSE NULL
  END;$old$,
    $new$  v_expected_amount := CASE
    WHEN upper(coalesce(v_payment.plan_id, '')) IN ('PRO', 'BUSINESS')
      AND v_payment.amount > 0
      AND v_payment.amount = round(v_payment.amount)
    THEN v_payment.amount::integer
    ELSE NULL
  END;$new$
  );

  IF position('WHEN ''PRO'' THEN 2500' IN v_def) > 0 THEN
    RAISE EXCEPTION 'Remplacement du montant SasPay non appliqué';
  END IF;

  EXECUTE v_def;
END;
$do$;

-- ---------------------------------------------------------------------------
-- P5 / P11 — Plans éditables par le Super Admin, noms commerciaux lisibles
-- ---------------------------------------------------------------------------
UPDATE public.plans SET name = 'Gratuit', updated_at = now() WHERE id = 'FREE' AND name = 'FREE';
UPDATE public.plans SET name = 'Pro', updated_at = now() WHERE id = 'PRO' AND name = 'PRO';
UPDATE public.plans SET name = 'Business', updated_at = now() WHERE id = 'BUSINESS' AND name = 'BUSINESS';

-- Les droits FREE suivent la nouvelle règle d'essai.
UPDATE public.plans
SET features = features || '["Gestion des demandes", "Notifications", "Tableau de bord simplifié"]'::jsonb,
    updated_at = now()
WHERE id = 'FREE'
  AND NOT features ? 'Gestion des demandes';

CREATE OR REPLACE FUNCTION public.admin_update_plan(
  p_plan_id text,
  p_name text,
  p_price numeric,
  p_talent_limit integer,
  p_trial_days integer,
  p_features jsonb,
  p_is_active boolean
)
 RETURNS public.plans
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
    RAISE EXCEPTION 'Réservé au Super Admin' USING ERRCODE = '42501';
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

REVOKE ALL ON FUNCTION public.admin_update_plan(text, text, numeric, integer, integer, jsonb, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_plan(text, text, numeric, integer, integer, jsonb, boolean) TO authenticated;

-- ---------------------------------------------------------------------------
-- M7 — Donnée de catégorie
-- ---------------------------------------------------------------------------
UPDATE public.categories SET name = btrim(name, E' \n\r\t') WHERE name <> btrim(name, E' \n\r\t');

-- ---------------------------------------------------------------------------
-- D7 — Ancienne surcharge inutilisée de create_manager_talent (sans contrôle
-- d'appartenance explicite). L'interface utilise la version p_managed_by.
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.create_manager_talent(text, text, text, uuid, text, numeric, text);
