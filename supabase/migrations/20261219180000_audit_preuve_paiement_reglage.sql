-- Audit quotidien 2026-12-13 : le réglage « Preuve de paiement (recours manuel) »
-- (#167, clé app_settings payment_proof_enabled) n'était appliqué que dans
-- l'interface web. attach_payment_proof acceptait toujours une preuve envoyée
-- directement par l'API (et l'app mobile affichait encore le bouton).
--
-- Correctif : attach_payment_proof refuse une nouvelle preuve quand le réglage
-- vaut false. Clé absente = activé (défaut du site). Les preuves déjà jointes
-- restent validables par un admin. Aucune politique RLS modifiée.
--
-- Mise à jour du 19/12 : fichier renuméroté pour passer APRÈS 20261219123000_renommage_role_dan
-- (qui recrée aussi attach_payment_proof sans le réglage). Les notifications visent
-- 'admin' et 'dan', plus 'superadmin' tant que le renommage n'est pas appliqué en base.

create or replace function public.attach_payment_proof(p_payment_id uuid, p_path text)
 returns payments
 language plpgsql
 security definer
 set search_path to 'public', 'pg_temp'
as $function$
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
  if coalesce((select s.value #>> '{}' from public.app_settings s where s.key = 'payment_proof_enabled'), 'true') = 'false' then
    raise exception 'L''envoi de preuve de paiement est désactivé. Utilisez le paiement SasPay.' using errcode = '42501';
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

  for v_admin in select id from public.profiles where role in ('admin', 'dan', 'superadmin') loop
    insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
    values (v_admin.id, 'payment', 'Preuve de paiement reçue',
            concat('Une preuve a été ajoutée au paiement ', coalesce(v_payment.reference, v_payment.id::text), '.'),
            jsonb_build_object('payment_id', v_payment.id), false, now());
  end loop;

  return v_payment;
end;
$function$;

revoke all on function public.attach_payment_proof(uuid, text) from public, anon;
grant execute on function public.attach_payment_proof(uuid, text) to authenticated;
