-- 2026-09-17 — Counter cash expenses (shared backend)
--
-- Cash paid out of a counter's till, recorded per counter per business day.
-- Everything here is cash by definition — there is no payment-method column.
--
-- Idempotent: safe to re-run.

-- ---------------------------------------------------------------------------
-- 1) Admin-managed categories (seeded per store on first use by the app)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.SALEzy_counter_expense_categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id    uuid NOT NULL,
  name        text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_SALEzy_counter_expense_categories_store_name
  ON public.SALEzy_counter_expense_categories(store_id, lower(name));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.SALEzy_counter_expense_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.SALEzy_counter_expense_categories TO anon;
GRANT ALL ON public.SALEzy_counter_expense_categories TO service_role;
ALTER TABLE public.SALEzy_counter_expense_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expense categories read" ON public.SALEzy_counter_expense_categories;
CREATE POLICY "counter expense categories read" ON public.SALEzy_counter_expense_categories
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expense categories write" ON public.SALEzy_counter_expense_categories;
CREATE POLICY "counter expense categories write" ON public.SALEzy_counter_expense_categories
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 2) Counter cash expense entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.SALEzy_counter_expenses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id       uuid NOT NULL,
  counter_name   text NOT NULL,
  business_date  date NOT NULL,
  amount         numeric(12,2) NOT NULL DEFAULT 0,
  category       text NOT NULL,
  note           text NOT NULL,
  cashier_name   text,
  created_by_key text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_SALEzy_counter_expenses_store_date
  ON public.SALEzy_counter_expenses(store_id, business_date DESC);
CREATE INDEX IF NOT EXISTS idx_SALEzy_counter_expenses_counter
  ON public.SALEzy_counter_expenses(store_id, counter_name, business_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.SALEzy_counter_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.SALEzy_counter_expenses TO anon;
GRANT ALL ON public.SALEzy_counter_expenses TO service_role;
ALTER TABLE public.SALEzy_counter_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expenses read" ON public.SALEzy_counter_expenses;
CREATE POLICY "counter expenses read" ON public.SALEzy_counter_expenses
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expenses write" ON public.SALEzy_counter_expenses;
CREATE POLICY "counter expenses write" ON public.SALEzy_counter_expenses
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 3) Cash register: store the day's expense total on the saved report
-- ---------------------------------------------------------------------------
ALTER TABLE public.SALEzy_cash_register
  ADD COLUMN IF NOT EXISTS cash_expenses numeric(12,2) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at_counter_expenses()
RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $f$;

DROP TRIGGER IF EXISTS trg_SALEzy_counter_expenses_updated_at ON public.SALEzy_counter_expenses;
CREATE TRIGGER trg_SALEzy_counter_expenses_updated_at
  BEFORE UPDATE ON public.SALEzy_counter_expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_counter_expenses();

DROP TRIGGER IF EXISTS trg_SALEzy_counter_expense_categories_updated_at ON public.SALEzy_counter_expense_categories;
CREATE TRIGGER trg_SALEzy_counter_expense_categories_updated_at
  BEFORE UPDATE ON public.SALEzy_counter_expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_counter_expenses();

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  PERFORM 1 FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'SALEzy_counter_expenses';
  IF NOT FOUND THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.SALEzy_counter_expenses;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;
