-- Audit quotidien 2026-12-06 — catalogue partagé des compétences (public.skills)
--
-- Constat : les politiques skills_manager_update et skills_manager_delete
-- autorisaient TOUT manager ayant un abonnement actif à renommer ou supprimer
-- n'importe quelle compétence du catalogue commun, sans condition de propriété.
-- Une suppression efface en cascade (talent_profile_skills_skill_id_fkey
-- ON DELETE CASCADE) les compétences des talents des AUTRES managers ;
-- un renommage modifie l'affichage public de leurs talents.
--
-- L'interface n'utilise que SELECT et INSERT sur skills
-- (src/pages/manager/Talents.jsx > resolveSkill, src/hooks/queries/useTalentsQuery.js) :
-- réserver UPDATE / DELETE aux administrateurs ne casse aucune fonctionnalité.
--
-- Hygiène : admin_login_events avait un GRANT SELECT pour anon sans politique
-- anon (aucune fuite, RLS bloque) ; on retire le privilège inutile.

begin;

drop policy if exists skills_manager_update on public.skills;
drop policy if exists skills_manager_delete on public.skills;

create policy skills_admin_update on public.skills
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create policy skills_admin_delete on public.skills
  for delete to authenticated
  using (public.is_admin());

revoke all on table public.admin_login_events from anon;

commit;
