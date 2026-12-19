-- Validation manuelle d'un paiement sans preuve obligatoire (demande du 19/12/2026).
-- La preuve reste acceptée et consultable quand le manager l'envoie ; le mode de
-- validation est tracé dans metadata.validation_mode. Seul le contrôle
-- « Une preuve de paiement est requise » est retiré, le reste est inchangé.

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
           || CASE WHEN v_status = 'paid' THEN jsonb_build_object('validation_mode', CASE WHEN NULLIF(BTRIM(v_payment.proof_url), '') IS NULL THEN 'manual_admin_without_proof' ELSE 'manual_admin_with_proof' END) ELSE '{}'::jsonb END,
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
