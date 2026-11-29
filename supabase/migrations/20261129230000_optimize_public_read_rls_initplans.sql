-- Keep the same authorization rules while evaluating auth.uid() once per statement.
-- This avoids per-row auth function evaluation on the public talent read paths.
BEGIN;

DROP POLICY IF EXISTS talent_authenticated_select ON public.talent_profiles;
CREATE POLICY talent_authenticated_select
ON public.talent_profiles
FOR SELECT
TO authenticated
USING (
  public.is_talent_public(id)
  OR managed_by = (SELECT auth.uid())
  OR public.is_super_admin()
  OR public.admin_has_permission('talents.read')
);

DROP POLICY IF EXISTS talent_skills_public_select_authenticated ON public.talent_profile_skills;
CREATE POLICY talent_skills_public_select_authenticated
ON public.talent_profile_skills
FOR SELECT
TO authenticated
USING (
  public.is_talent_public(talent_id)
  OR EXISTS (
    SELECT 1
    FROM public.talent_profiles tp
    WHERE tp.id = talent_profile_skills.talent_id
      AND tp.managed_by = (SELECT auth.uid())
  )
  OR public.is_admin()
);

DROP POLICY IF EXISTS portfolio_public_select_authenticated ON public.portfolio_items;
CREATE POLICY portfolio_public_select_authenticated
ON public.portfolio_items
FOR SELECT
TO authenticated
USING (
  public.is_talent_public(talent_id)
  OR EXISTS (
    SELECT 1
    FROM public.talent_profiles tp
    WHERE tp.id = portfolio_items.talent_id
      AND tp.managed_by = (SELECT auth.uid())
  )
  OR public.is_admin()
);

DROP POLICY IF EXISTS reviews_authenticated_select ON public.reviews;
CREATE POLICY reviews_authenticated_select
ON public.reviews
FOR SELECT
TO authenticated
USING (
  (
    is_visible = true
    AND source = 'project_review'
    AND client_id IS NOT NULL
    AND talent_id IS NOT NULL
    AND project_id IS NOT NULL
    AND public.is_talent_public(talent_id)
  )
  OR client_id = (SELECT auth.uid())
  OR public.is_admin()
);

COMMIT;
