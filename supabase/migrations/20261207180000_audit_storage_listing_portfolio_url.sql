-- Audit quotidien 2026-12-07
-- 1) portfolio_items.url : seuls les liens http(s) ou le chemin de stockage du fichier sont acceptés.
--    Empêche un manager d'enregistrer « javascript:… » affiché en lien cliquable sur la fiche
--    publique du talent (XSS stocké visant visiteurs et administrateurs).
-- 2) Buckets publics avatars / profile-media : la lecture publique des fichiers passe par
--    l'URL publique (/storage/v1/object/public/…), qui n'utilise PAS les politiques RLS.
--    La politique SELECT ouverte à tous ne servait qu'à LISTER le bucket (identifiants des
--    utilisateurs, fichiers de comptes supprimés). On la remplace par une lecture limitée
--    au propriétaire (nécessaire à remove()/upload côté client).


-- 1) portfolio_items
alter table public.portfolio_items
  drop constraint if exists portfolio_items_url_safe;

alter table public.portfolio_items
  add constraint portfolio_items_url_safe check (
    url is null
    or url ~* '^https?://'
    or (storage_path is not null and url = storage_path)
  );

-- 2) Listing des buckets publics
drop policy if exists "KORA profile media public read" on storage.objects;
drop policy if exists "avatars_public_read" on storage.objects;

drop policy if exists "profile_media_owner_select" on storage.objects;
create policy "profile_media_owner_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'profile-media'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "avatars_owner_select" on storage.objects;
create policy "avatars_owner_select"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

