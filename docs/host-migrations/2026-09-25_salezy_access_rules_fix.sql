-- 2026-09-25 — Fix: salezy_* tables had security switched on but no access
-- rules (an earlier step looked for mixed-case "SALEzy_" names and matched
-- nothing). Without rules the app reads nothing (e.g. "Invalid store code").
-- Applies the same open rules as before to every lowercase salezy_ table.
-- Idempotent: safe to re-run. Touches only salezy_* tables.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tablename LIKE 'salezy\_%' ESCAPE '\'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated;', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role;', t);
    EXECUTE format('DROP POLICY IF EXISTS salezy_all_select ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS salezy_all_insert ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS salezy_all_update ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS salezy_all_delete ON public.%I;', t);
    EXECUTE format('CREATE POLICY salezy_all_select ON public.%I FOR SELECT TO anon, authenticated USING (true);', t);
    EXECUTE format('CREATE POLICY salezy_all_insert ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', t);
    EXECUTE format('CREATE POLICY salezy_all_update ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t);
    EXECUTE format('CREATE POLICY salezy_all_delete ON public.%I FOR DELETE TO anon, authenticated USING (true);', t);
  END LOOP;
END $$;

-- Let the app call the salezy_ functions.
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname LIKE 'salezy\_%' ESCAPE '\'
             AND p.prokind = 'f'
             AND pg_get_function_result(p.oid) <> 'trigger'
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role;', f.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';
