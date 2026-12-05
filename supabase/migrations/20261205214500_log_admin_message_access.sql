-- Journalise chaque consultation des messages privés par un administrateur
-- (la politique de confidentialité l'annonce).
create or replace function public.admin_log_messages_access(p_message_count integer default null, p_conversation_id uuid default null)
returns void
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.' using errcode = '42501';
  end if;
  if not (public.is_super_admin() or public.admin_has_permission('messages.read')) then
    raise exception 'Accès administrateur requis.' using errcode = '42501';
  end if;

  insert into public.admin_audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    auth.uid(),
    'messages.read',
    'message',
    p_conversation_id,
    jsonb_build_object('message_count', p_message_count, 'source', 'admin-messages-view')
  );
end;
$$;

revoke all on function public.admin_log_messages_access(integer, uuid) from public, anon;
grant execute on function public.admin_log_messages_access(integer, uuid) to authenticated;
