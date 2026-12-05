-- Audit du 5 décembre 2026

-- 1) Pas de réservation dans le passé (toutes les voies d'insertion).
create or replace function public.reject_past_request_dates()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.project_date_start is not null and new.project_date_start < current_date then
    raise exception 'La date de début ne peut pas être dans le passé.' using errcode = '22007';
  end if;
  if new.project_date_end is not null and new.project_date_end < current_date then
    raise exception 'La date de fin ne peut pas être dans le passé.' using errcode = '22007';
  end if;
  if new.project_date_start is not null and new.project_date_end is not null
     and new.project_date_end < new.project_date_start then
    raise exception 'La date de fin doit suivre la date de début.' using errcode = '22007';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_reject_past_request_dates on public.requests;
create trigger trg_reject_past_request_dates
  before insert on public.requests
  for each row execute function public.reject_past_request_dates();

-- 2) Messages : corps non vide, longueur raisonnable.
alter table public.messages
  add constraint messages_body_not_blank check (length(btrim(body)) > 0 and length(body) <= 5000);

-- 3) Projets : budgets cohérents.
alter table public.projects
  add constraint projects_budget_coherent check (
    (budget_min is null or budget_min >= 0)
    and (budget_max is null or budget_max >= 0)
    and (budget_min is null or budget_max is null or budget_min <= budget_max)
  );

-- 4) Catégories : création réservée aux administrateurs.
create or replace function public.create_custom_category(p_name text, p_slug text)
returns public.categories
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_category public.categories;
begin
  if auth.uid() is null then
    raise exception 'Utilisateur non authentifié';
  end if;
  if not public.is_admin() then
    raise exception 'La création de catégories est réservée à l''équipe KORA.';
  end if;
  if trim(coalesce(p_name, '')) = '' or length(trim(p_name)) > 80 then
    raise exception 'Nom de catégorie invalide';
  end if;
  if trim(coalesce(p_slug, '')) = '' then
    raise exception 'Le slug du métier est obligatoire';
  end if;

  insert into public.categories (name, slug)
  values (trim(p_name), lower(trim(p_slug)))
  returning * into v_category;
  return v_category;
exception
  when unique_violation then
    select * into v_category from public.categories
    where lower(name) = lower(trim(p_name)) or lower(slug) = lower(trim(p_slug))
    limit 1;
    if v_category.id is not null then return v_category; end if;
    raise;
end;
$function$;

-- 5) Signalements : contrôle des champs, anti-spam, statut imposé.
alter table public.reports
  add constraint reports_reason_length check (length(btrim(reason)) between 3 and 120),
  add constraint reports_description_length check (description is null or length(description) <= 2000);

create or replace function public.prepare_user_report()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
declare
  v_recent int;
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.';
  end if;
  new.reporter_id := auth.uid();
  new.status := 'open';
  new.admin_note := null;
  new.resolved_by := null;
  new.resolved_at := null;
  new.reason := btrim(new.reason);
  new.description := nullif(btrim(coalesce(new.description, '')), '');

  if exists (
    select 1 from public.reports r
    where r.reporter_id = new.reporter_id
      and r.target_type = new.target_type
      and r.target_id = new.target_id
      and r.status in ('open', 'reviewing')
  ) then
    raise exception 'Vous avez déjà signalé cet élément. L''équipe KORA l''examine.';
  end if;

  select count(*) into v_recent from public.reports r
  where r.reporter_id = new.reporter_id and r.created_at > now() - interval '24 hours';
  if v_recent >= 10 then
    raise exception 'Trop de signalements envoyés aujourd''hui. Réessayez demain.';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prepare_user_report on public.reports;
create trigger trg_prepare_user_report
  before insert on public.reports
  for each row execute function public.prepare_user_report();

-- Prévenir les administrateurs d'un nouveau signalement.
create or replace function public.notify_admins_new_report()
returns trigger
language plpgsql
security definer
set search_path to 'public', 'pg_temp'
as $$
begin
  insert into public.notifications (user_id, type, title, message, data, is_read, created_at)
  select p.id, 'system', 'Nouveau signalement',
         concat('Motif : ', new.reason),
         jsonb_build_object('report_id', new.id, 'target_type', new.target_type, 'target_id', new.target_id),
         false, now()
  from public.profiles p
  where p.role in ('admin', 'superadmin') and coalesce(p.is_suspended, false) = false;
  return new;
end;
$$;

drop trigger if exists trg_notify_admins_new_report on public.reports;
create trigger trg_notify_admins_new_report
  after insert on public.reports
  for each row execute function public.notify_admins_new_report();
