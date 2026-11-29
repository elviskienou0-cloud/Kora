-- Activate KORA subscriptions automatically only after an authenticated SasPay success webhook.
-- This RPC is callable only by the Supabase service role used by the webhook Edge Function.
CREATE OR REPLACE FUNCTION public.saspay_confirm_subscription_payment(
  p_payment_id uuid,
  p_amount integer,
  p_currency text,
  p_event_id text,
  p_provider_transaction_id text DEFAULT NULL,
  p_provider_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_payment public.payments%rowtype;
  v_subscription public.subscriptions%rowtype;
  v_expected_amount integer;
  v_now timestamptz := now();
  v_start timestamptz;
  v_end timestamptz;
  v_role text;
BEGIN
  v_role := coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role'),
    ''
  );
  IF v_role <> 'service_role' THEN
    RAISE EXCEPTION 'Accès réservé au service de paiement'
      USING ERRCODE = '42501';
  END IF;

  IF p_payment_id IS NULL OR nullif(trim(coalesce(p_event_id, '')), '') IS NULL THEN
    RAISE EXCEPTION 'Référence de paiement ou événement manquant';
  END IF;
  IF p_currency IS DISTINCT FROM 'XOF' THEN
    RAISE EXCEPTION 'Devise de paiement invalide';
  END IF;

  SELECT * INTO v_payment
  FROM public.payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'Paiement KORA introuvable';
  END IF;
  IF v_payment.provider IS DISTINCT FROM 'saspay'
     OR v_payment.metadata ->> 'source' IS DISTINCT FROM 'kora_subscription' THEN
    RAISE EXCEPTION 'Ce paiement ne correspond pas à un abonnement SasPay KORA';
  END IF;

  v_expected_amount := CASE upper(coalesce(v_payment.plan_id, ''))
    WHEN 'PRO' THEN 2500
    WHEN 'BUSINESS' THEN 5000
    ELSE NULL
  END;
  IF v_expected_amount IS NULL
     OR v_payment.amount <> v_expected_amount
     OR p_amount <> v_expected_amount
     OR v_payment.currency <> 'XOF' THEN
    RAISE EXCEPTION 'Montant, forfait ou devise non conformes';
  END IF;

  IF v_payment.status = 'paid' THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_paid', true,
      'payment_id', v_payment.id,
      'subscription_id', v_payment.subscription_id
    );
  END IF;
  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Le paiement KORA n’est plus en attente';
  END IF;
  IF v_payment.subscription_id IS NULL THEN
    RAISE EXCEPTION 'Abonnement associé au paiement introuvable';
  END IF;

  SELECT * INTO v_subscription
  FROM public.subscriptions
  WHERE id = v_payment.subscription_id
    AND user_id = v_payment.user_id
  FOR UPDATE;

  IF v_subscription.id IS NULL THEN
    RAISE EXCEPTION 'Abonnement incohérent ou introuvable';
  END IF;

  v_start := CASE
    WHEN v_subscription.status = 'active'
      AND upper(coalesce(v_subscription.plan_id, v_subscription.plan, '')) = upper(v_payment.plan_id)
      AND coalesce(v_subscription.current_period_end, v_subscription.ends_at) > v_now
    THEN coalesce(v_subscription.current_period_end, v_subscription.ends_at)
    ELSE v_now
  END;
  v_end := v_start + interval '30 days';

  UPDATE public.payments
  SET status = 'paid',
      paid_at = coalesce(paid_at, v_now),
      metadata = coalesce(metadata, '{}'::jsonb) || jsonb_build_object(
        'saspay_payment_received', true,
        'saspay_status', 'SUCCESS',
        'saspay_event_id', p_event_id,
        'saspay_transaction_id', nullif(p_provider_transaction_id, ''),
        'saspay_transaction_reference', nullif(p_provider_reference, ''),
        'payment_received_at', v_now,
        'validation_mode', 'automatic_saspay_webhook',
        'manual_admin_validation_required', false
      ),
      updated_at = v_now
  WHERE id = v_payment.id;

  UPDATE public.subscriptions
  SET status = 'active',
      plan_id = v_payment.plan_id,
      plan = lower(v_payment.plan_id),
      starts_at = v_start,
      ends_at = v_end,
      trial_start = NULL,
      trial_end = NULL,
      current_period_start = v_start,
      current_period_end = v_end,
      provider = 'saspay',
      updated_at = v_now
  WHERE id = v_subscription.id
    AND user_id = v_payment.user_id;

  INSERT INTO public.notifications (
    user_id, type, title, message, data, is_read, created_at
  )
  VALUES (
    v_payment.user_id,
    'payment',
    'Abonnement activé automatiquement',
    concat('Votre abonnement ', v_payment.plan_id, ' est actif pour 30 jours après confirmation de votre paiement SasPay.'),
    jsonb_build_object(
      'payment_id', v_payment.id,
      'subscription_id', v_subscription.id,
      'plan_id', v_payment.plan_id,
      'status', 'paid',
      'activation_mode', 'automatic_saspay_webhook'
    ),
    false,
    v_now
  );

  RETURN jsonb_build_object(
    'success', true,
    'already_paid', false,
    'payment_id', v_payment.id,
    'subscription_id', v_subscription.id,
    'plan_id', v_payment.plan_id,
    'status', 'active',
    'ends_at', v_end
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.saspay_confirm_subscription_payment(uuid, integer, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.saspay_confirm_subscription_payment(uuid, integer, text, text, text, text) FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.saspay_confirm_subscription_payment(uuid, integer, text, text, text, text) TO service_role;
