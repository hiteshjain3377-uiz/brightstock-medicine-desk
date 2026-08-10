-- Unified expenses feed for SALEzy Admin Dashboard "Expenses" tab.
-- The Expense add-on writes one row per spend event (inventory purchase or
-- operational expense) into this table. Storing both in one shape lets the
-- Expenses tab render totals, vendor rollups and trend charts from a single
-- source instead of joining separate tables.

CREATE TABLE IF NOT EXISTS public.SALEzy_expenses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id          uuid NOT NULL,
  source_software   text NOT NULL DEFAULT 'expense-software',
  expense_type      text NOT NULL DEFAULT 'operational',      -- 'inventory' | 'operational'
  expense_date      date NOT NULL DEFAULT (now() AT TIME ZONE 'utc')::date,
  occurred_at       timestamptz NOT NULL DEFAULT now(),
  amount            numeric(14,2) NOT NULL DEFAULT 0,
  category          text,
  -- Vendor context is embedded (no FK) so a single table is enough.
  vendor_id         uuid,
  vendor_name       text,
  vendor_code       text,
  -- Operational-only fields
  description       text,
  payment_method    text,
  has_gst_bill      boolean NOT NULL DEFAULT false,
  gst_rate          numeric(5,2) NOT NULL DEFAULT 0,
  receipt_url       text,
  -- Inventory-only fields
  bill_number       text,
  item_id           uuid,
  item_name         text,
  quantity          numeric(12,3) NOT NULL DEFAULT 0,
  unit_cost         numeric(12,2) NOT NULL DEFAULT 0,
  total_cost        numeric(14,2) NOT NULL DEFAULT 0,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_SALEzy_expenses_store_date
  ON public.SALEzy_expenses(store_id, expense_date DESC);
CREATE INDEX IF NOT EXISTS idx_SALEzy_expenses_store_type
  ON public.SALEzy_expenses(store_id, expense_type);
CREATE INDEX IF NOT EXISTS idx_SALEzy_expenses_vendor
  ON public.SALEzy_expenses(store_id, vendor_name);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.SALEzy_expenses TO authenticated;
GRANT SELECT ON public.SALEzy_expenses TO anon;
GRANT ALL ON public.SALEzy_expenses TO service_role;

ALTER TABLE public.SALEzy_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "SALEzy_expenses read" ON public.SALEzy_expenses;
CREATE POLICY "SALEzy_expenses read" ON public.SALEzy_expenses
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "SALEzy_expenses write" ON public.SALEzy_expenses;
CREATE POLICY "SALEzy_expenses write" ON public.SALEzy_expenses
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER trg_SALEzy_expenses_updated_at
  BEFORE UPDATE ON public.SALEzy_expenses
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.SALEzy_expenses;
EXCEPTION WHEN duplicate_object THEN NULL; WHEN OTHERS THEN NULL; END $$;