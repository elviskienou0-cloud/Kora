-- Indique au client s'il peut publier un avis sur un talent (mêmes règles que create_talent_review).
-- Retourne : 'ok' | 'login' | 'not_client' | 'no_completed_project' | 'already_reviewed'
create or replace function public.can_review_talent(p_talent_id uuid)
returns text
language plpgsql
stable
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    return 'login';
  end if;

  if not exists (select 1 from public.profiles where id = v_user_id and role = 'client') then
    return 'not_client';
  end if;

  if exists (
    select 1 from public.reviews r
    where r.client_id = v_user_id
      and r.talent_id = p_talent_id
      and r.source in ('talent_review', 'project_review')
  ) then
    return 'already_reviewed';
  end if;

  if not exists (
    select 1
    from public.requests r
    join public.projects p on p.id = r.project_id
    where r.client_id = v_user_id
      and r.talent_id = p_talent_id
      and r.status = 'accepted'
      and p.status = 'completed'
  ) then
    return 'no_completed_project';
  end if;

  return 'ok';
end;
$$;

revoke all on function public.can_review_talent(uuid) from public;
grant execute on function public.can_review_talent(uuid) to anon, authenticated;
