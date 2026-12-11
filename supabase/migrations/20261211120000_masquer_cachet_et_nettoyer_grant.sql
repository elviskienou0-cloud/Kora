-- Durcissement issu du test d'intrusion.
--
-- F2 — Cachet « sur demande » : jusqu'ici, si un manager choisissait de
-- masquer son cachet (show_daily_rate = false), le montant restait quand
-- même renvoyé par l'API. L'app ne l'affichait pas, mais un lecteur de l'API
-- brute le voyait. On ne stocke plus de montant quand il est masqué : il n'y
-- a donc plus rien à exposer. Le formulaire manager n'autorise déjà
-- l'affichage que lorsqu'un montant est saisi, donc aucun changement visible.
create or replace function public.mask_hidden_daily_rate()
returns trigger
language plpgsql
set search_path to 'public', 'pg_temp'
as $$
begin
  if new.show_daily_rate is not true then
    new.daily_rate := null;
  end if;
  return new;
end;
$$;

drop trigger if exists mask_hidden_daily_rate on public.talent_profiles;
create trigger mask_hidden_daily_rate
  before insert or update on public.talent_profiles
  for each row execute function public.mask_hidden_daily_rate();

-- Nettoyage des lignes existantes où un montant masqué était encore stocké.
update public.talent_profiles
set daily_rate = null
where show_daily_rate is not true and daily_rate is not null;

-- F3 — admin_login_events : le rôle anonyme avait un droit de lecture inutile
-- (la RLS renvoyait déjà 0 ligne). On retire ce droit superflu.
revoke select on public.admin_login_events from anon;
