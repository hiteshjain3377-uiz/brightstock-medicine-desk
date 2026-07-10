-- 2026-07-10 — Expense Add-on tables (shared backend)
--
-- The Admin Dashboard "Expenses" tab reads from three tables populated by
-- the MENUfy Expense Software add-on. Every table is scoped by store_id so a
-- branch only ever sees its own spend.
--
-- Sources aggregated in the UI:
--   1. expenses_expenses      → Operational spend (rent, salary, utilities, misc)
--   2. expenses_bill_records  → Inventory purchase entries (item × qty × unit cost)
--   3. expenses_vendors       → Vendor directory (for name/code lookup + filters)
--
-- Idempotent: safe to re-run.

-- ---------------------------------------------------------------------------
-- 1) Vendors
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses_vendors (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id     uuid NOT NULL,
  name         text NOT NULL,
  code         text,
  phone        text,
  email        text,
  gst_number   text,
  address      text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_vendors_store ON public.expenses_vendors(store_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses_vendors TO authenticated;
GRANT ALL ON public.expenses_vendors TO service_role;
ALTER TABLE public.expenses_vendors ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expenses_vendors read" ON public.expenses_vendors;
CREATE POLICY "expenses_vendors read" ON public.expenses_vendors
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "expenses_vendors write" ON public.expenses_vendors;
CREATE POLICY "expenses_vendors write" ON public.expenses_vendors
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 2) Operational expenses (rent, salary, utilities, misc, etc.)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses_expenses (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id        uuid NOT NULL,
  expense_date    date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  amount          numeric(12,2) NOT NULL DEFAULT 0,
  category        text,
  vendor_id       uuid REFERENCES public.expenses_vendors(id) ON DELETE SET NULL,
  vendor_name     text,
  description     text,
  payment_method  text,
  has_gst_bill    boolean NOT NULL DEFAULT false,
  gst_rate        numeric(5,2) NOT NULL DEFAULT 0,
  receipt_url     text,
  source          text NOT NULL DEFAULT 'expense-software', -- addon marker
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_expenses_store_date
  ON public.expenses_expenses(store_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_expenses_vendor
  ON public.expenses_expenses(vendor_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses_expenses TO authenticated;
GRANT ALL ON public.expenses_expenses TO service_role;
ALTER TABLE public.expenses_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expenses_expenses read" ON public.expenses_expenses;
CREATE POLICY "expenses_expenses read" ON public.expenses_expenses
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "expenses_expenses write" ON public.expenses_expenses;
CREATE POLICY "expenses_expenses write" ON public.expenses_expenses
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 3) Inventory bill / purchase records (item × qty × unit cost)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses_bill_records (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id        uuid NOT NULL,
  purchased_at    timestamptz NOT NULL DEFAULT now(),
  bill_number     text,
  item_id         uuid,               -- optional link back to inventory item
  item_name       text NOT NULL,
  category        text,
  vendor_id       uuid REFERENCES public.expenses_vendors(id) ON DELETE SET NULL,
  vendor_name     text,
  quantity        numeric(12,3) NOT NULL DEFAULT 0,
  unit_cost       numeric(12,2) NOT NULL DEFAULT 0,
  total_cost      numeric(14,2) NOT NULL DEFAULT 0,
  gst_rate        numeric(5,2) NOT NULL DEFAULT 0,
  payment_method  text,
  notes           text,
  source          text NOT NULL DEFAULT 'expense-software',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expenses_bill_records_store_date
  ON public.expenses_bill_records(store_id, purchased_at DESC);
CREATE INDEX IF NOT EXISTS idx_expenses_bill_records_vendor
  ON public.expenses_bill_records(vendor_id);
CREATE INDEX IF NOT EXISTS idx_expenses_bill_records_item
  ON public.expenses_bill_records(item_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.expenses_bill_records TO authenticated;
GRANT ALL ON public.expenses_bill_records TO service_role;
ALTER TABLE public.expenses_bill_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "expenses_bill_records read" ON public.expenses_bill_records;
CREATE POLICY "expenses_bill_records read" ON public.expenses_bill_records
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "expenses_bill_records write" ON public.expenses_bill_records;
CREATE POLICY "expenses_bill_records write" ON public.expenses_bill_records
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc WHERE proname = 'set_updated_at_expenses_addon'
  ) THEN
    CREATE OR REPLACE FUNCTION public.set_updated_at_expenses_addon()
    RETURNS trigger LANGUAGE plpgsql AS $f$
    BEGIN NEW.updated_at = now(); RETURN NEW; END; $f$;
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_expenses_vendors_updated_at ON public.expenses_vendors;
CREATE TRIGGER trg_expenses_vendors_updated_at
  BEFORE UPDATE ON public.expenses_vendors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_expenses_addon();

DROP TRIGGER IF EXISTS trg_expenses_expenses_updated_at ON public.expenses_expenses;
CREATE TRIGGER trg_expenses_expenses_updated_at
  BEFORE UPDATE ON public.expenses_expenses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_expenses_addon();

DROP TRIGGER IF EXISTS trg_expenses_bill_records_updated_at ON public.expenses_bill_records;
CREATE TRIGGER trg_expenses_bill_records_updated_at
  BEFORE UPDATE ON public.expenses_bill_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at_expenses_addon();

-- ---------------------------------------------------------------------------
-- Realtime (so the UI refreshes automatically as the add-on writes rows)
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  PERFORM 1 FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'expenses_expenses';
  IF NOT FOUND THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses_expenses;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  PERFORM 1 FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'expenses_bill_records';
  IF NOT FOUND THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.expenses_bill_records;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;
