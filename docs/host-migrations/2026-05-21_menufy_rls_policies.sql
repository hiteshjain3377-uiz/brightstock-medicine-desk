-- =====================================================================
-- SALEzy host RLS policies
-- Run this on the NEW HOST Supabase project (the one whose URL/keys are
-- in NEW_HOST_SUPABASE_URL / NEW_HOST_PUBLISHABLE_KEY).
--
-- Context: HeadAdmin / Store Admin / Counter / Customer portals all use
-- CUSTOM auth (not Supabase Auth). They talk to the host with the
-- publishable (anon) key. The migrated SALEzy_* tables have RLS ENABLED
-- but ZERO policies, so every read/write is denied — including
-- "Add Store" from HeadAdmin (error: 42501 violates RLS).
--
-- This script grants permissive policies to anon + authenticated on
-- every SALEzy_* table, matching how the old project was configured.
-- Idempotent: safe to re-run.
-- =====================================================================

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'SALEzy\_%' ESCAPE '\'
  LOOP
    -- Ensure RLS is on (it already is, but harmless)
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);

    -- Drop any prior permissive policies we may have created earlier
    EXECUTE format('DROP POLICY IF EXISTS "SALEzy_all_select" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "SALEzy_all_insert" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "SALEzy_all_update" ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS "SALEzy_all_delete" ON public.%I;', t);

    -- Permissive policies for anon + authenticated
    EXECUTE format(
      'CREATE POLICY "SALEzy_all_select" ON public.%I FOR SELECT TO anon, authenticated USING (true);', t);
    EXECUTE format(
      'CREATE POLICY "SALEzy_all_insert" ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', t);
    EXECUTE format(
      'CREATE POLICY "SALEzy_all_update" ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t);
    EXECUTE format(
      'CREATE POLICY "SALEzy_all_delete" ON public.%I FOR DELETE TO anon, authenticated USING (true);', t);
  END LOOP;
END $$;

-- Done. After this runs, HeadAdmin -> Add Store should succeed.
