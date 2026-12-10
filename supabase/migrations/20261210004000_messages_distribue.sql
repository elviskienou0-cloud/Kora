-- Accusé « distribué » des messages : rempli quand le destinataire ouvre l'app.
alter table public.messages add column if not exists delivered_at timestamptz;

grant select (delivered_at) on public.messages to authenticated;

-- Les messages déjà lus sont forcément distribués.
update public.messages set delivered_at = read_at where read_at is not null and delivered_at is null;

create or replace function public.mark_messages_delivered()
returns integer
language plpgsql
security definer
set search_path to 'pg_catalog', 'public', 'pg_temp'
as $function$
declare
  v_user uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Connexion requise' using errcode = '42501';
  end if;

  begin
    update public.messages m
    set delivered_at = now()
    where m.delivered_at is null
      and m.sender_id <> v_user
      and exists (
        select 1 from public.conversation_participants cp
        where cp.conversation_id = m.conversation_id and cp.user_id = v_user
      );
    get diagnostics v_count = row_count;
  exception when insufficient_privilege then
    -- Compte manager en lecture seule (abonnement expiré) : pas d'accusé, sans erreur.
    v_count := 0;
  end;

  return v_count;
end;
$function$;

revoke all on function public.mark_messages_delivered() from public, anon;
grant execute on function public.mark_messages_delivered() to authenticated;

-- Lire un message le marque aussi distribué.
create or replace function public.mark_messages_read(p_conversation_id uuid)
returns integer
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_user uuid := auth.uid();
  v_count integer := 0;
begin
  if v_user is null then
    raise exception 'Connexion requise';
  end if;

  if p_conversation_id is null then
    raise exception 'Conversation manquante';
  end if;

  if not (
    public.is_conversation_member(p_conversation_id)
    or public.is_super_admin()
    or public.admin_has_permission('moderation.manage')
  ) then
    raise exception 'Accès refusé à cette conversation';
  end if;

  update public.messages
  set read_at = coalesce(read_at, now()),
      delivered_at = coalesce(delivered_at, now())
  where conversation_id = p_conversation_id
    and sender_id <> v_user
    and read_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end;
$function$;
