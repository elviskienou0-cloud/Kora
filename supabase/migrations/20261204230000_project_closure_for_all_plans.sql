-- Audit E2E 2026-12-04
-- 1) Un client ne pouvait pas annuler son propre projet (bouton « Annuler » en échec).
-- 2) Seuls les managers BUSINESS pouvaient terminer un projet : les clients des
--    managers Gratuit/Pro ne pouvaient donc jamais laisser d'avis.
-- Correctif : clôturer une réservation (terminer / annuler) est possible pour tout
-- manager actif ; le client peut annuler son projet ou confirmer qu'il est terminé.

create or replace function public.manager_update_project_status(p_project_id uuid, p_status text)
returns public.projects
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_manager_id uuid := auth.uid();
  v_project public.projects%rowtype;
  v_request public.requests%rowtype;
begin
  if v_manager_id is null then
    raise exception 'Utilisateur non authentifié' using errcode = '42501';
  end if;

  if public.get_my_role() is distinct from 'manager' and not public.is_admin() then
    raise exception 'Accès manager requis' using errcode = '42501';
  end if;

  if public.get_my_role() = 'manager' and not public.manager_has_active_plan() then
    raise exception 'Votre abonnement a expiré. Renouvelez-le pour effectuer cette action.' using errcode = '42501';
  end if;

  if p_project_id is null then
    raise exception 'Projet manquant';
  end if;

  if p_status is null or p_status not in ('active', 'completed', 'cancelled') then
    raise exception 'Statut de projet invalide';
  end if;

  select * into v_project
  from public.projects
  where id = p_project_id and manager_id = v_manager_id
  for update;

  if v_project.id is null then
    raise exception 'Projet introuvable ou non assigné à ce manager';
  end if;

  select * into v_request
  from public.requests
  where project_id = p_project_id
    and manager_id = v_manager_id
    and status = 'accepted'
  order by created_at desc
  limit 1;

  if v_request.id is null then
    raise exception 'Le projet doit provenir d''une demande acceptée';
  end if;

  if v_project.status = 'completed' and p_status <> 'completed' then
    raise exception 'Un projet terminé ne peut pas être réactivé ou annulé';
  end if;

  if v_project.status = 'cancelled' and p_status <> 'cancelled' then
    raise exception 'Un projet annulé ne peut pas être réactivé';
  end if;

  update public.projects
  set status = p_status, updated_at = now()
  where id = p_project_id
  returning * into v_project;

  if p_status in ('completed', 'cancelled') then
    insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
    values (
      v_project.client_id,
      'request',
      case when p_status = 'completed' then 'Projet terminé' else 'Projet annulé' end,
      case when p_status = 'completed'
        then concat('Le projet « ', v_project.title, ' » a été marqué comme terminé. Vous pouvez laisser un avis.')
        else concat('Le projet « ', v_project.title, ' » a été annulé par le manager.')
      end,
      jsonb_build_object('project_id', v_project.id),
      false,
      now()
    );
  end if;

  return v_project;
end;
$function$;

create or replace function public.enforce_project_workflow()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $function$
declare
  v_role text := public.get_my_role();
  v_has_accepted_request boolean;
  v_workflow_context text := current_setting('kora.workflow_context', true);
begin
  if v_workflow_context in ('accept_request', 'repair_project') then
    return new;
  end if;

  if v_role = 'client' then
    if tg_op = 'INSERT' then
      new.client_id := auth.uid();
      new.manager_id := null;
      new.status := 'pending';
    else
      if new.client_id <> old.client_id then
        raise exception 'Le propriétaire du projet ne peut pas être modifié';
      end if;
      if new.manager_id is distinct from old.manager_id then
        raise exception 'Le manager du projet est défini par une demande acceptée';
      end if;
      if new.status is distinct from old.status then
        if old.status in ('completed', 'cancelled') then
          raise exception 'Un projet terminé ou annulé ne peut plus changer de statut';
        end if;
        if new.status = 'cancelled' then
          null; -- le client peut annuler son propre projet
        elsif new.status = 'completed' then
          select exists (
            select 1 from public.requests r
            where r.project_id = new.id and r.client_id = auth.uid() and r.status = 'accepted'
          ) into v_has_accepted_request;
          if old.status <> 'active' or not v_has_accepted_request then
            raise exception 'Seul un projet actif avec une demande acceptée peut être terminé';
          end if;
        else
          raise exception 'Le statut du projet est géré par le workflow KORA';
        end if;
      end if;
    end if;
    return new;
  end if;

  if v_role = 'manager' then
    if tg_op = 'UPDATE' and new.manager_id is distinct from old.manager_id then
      raise exception 'Le manager du projet ne peut pas être modifié directement';
    end if;

    if tg_op = 'UPDATE' and new.status is distinct from old.status then
      if new.status not in ('active', 'completed', 'cancelled') then
        raise exception 'Transition de statut invalide';
      end if;
      if old.status = 'completed' and new.status <> 'completed' then
        raise exception 'Un projet terminé ne peut pas être réactivé';
      end if;
      if old.status = 'cancelled' and new.status <> 'cancelled' then
        raise exception 'Un projet annulé ne peut pas être réactivé';
      end if;
      select exists (
        select 1 from public.requests r
        where r.project_id = new.id and r.manager_id = auth.uid() and r.status = 'accepted'
      ) into v_has_accepted_request;
      if not v_has_accepted_request then
        raise exception 'Le projet doit provenir d''une demande acceptée';
      end if;
      if new.status = 'completed' and old.status <> 'active' then
        raise exception 'Seul un projet actif peut être terminé';
      end if;
      if new.status = 'active' and old.status not in ('pending', 'open', 'in_progress', 'review', 'active') then
        raise exception 'Transition vers actif invalide';
      end if;
    end if;
    return new;
  end if;

  if v_role in ('admin', 'superadmin') then
    return new;
  end if;

  raise exception 'Accès non autorisé';
end;
$function$;
