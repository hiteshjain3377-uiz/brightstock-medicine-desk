GRANT SELECT ON public.expenses TO anon, authenticated;
GRANT ALL ON public.expenses TO service_role;

DROP POLICY IF EXISTS "expenses dashboard read" ON public.expenses;
CREATE POLICY "expenses dashboard read"
ON public.expenses
FOR SELECT
TO anon, authenticated
USING (store_id IS NOT NULL);