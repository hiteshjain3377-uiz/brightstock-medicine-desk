-- SALEzy: Inventory stock-out history + item expiry date. Safe to re-run. Purely additive.

ALTER TABLE public.salezy_catalog_items ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE TABLE IF NOT EXISTS public.salezy_inventory_stock_outs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         uuid NOT NULL,
  catalog_item_id  uuid,
  item_name        text NOT NULL,
  quantity         numeric(14,3) NOT NULL DEFAULT 0,
  reason           text NOT NULL,
  note             text,
  performed_by     text,
  stock_before     numeric(14,3),
  stock_after      numeric(14,3),
  unit_price       numeric(12,2) NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salezy_inventory_stock_outs_store_created
  ON public.salezy_inventory_stock_outs(store_id, created_at DESC);

GRANT SELECT, INSERT ON public.salezy_inventory_stock_outs TO authenticated;
GRANT SELECT, INSERT ON public.salezy_inventory_stock_outs TO anon;
GRANT ALL ON public.salezy_inventory_stock_outs TO service_role;
ALTER TABLE public.salezy_inventory_stock_outs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "salezy stock outs read" ON public.salezy_inventory_stock_outs;
CREATE POLICY "salezy stock outs read" ON public.salezy_inventory_stock_outs
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "salezy stock outs insert" ON public.salezy_inventory_stock_outs;
CREATE POLICY "salezy stock outs insert" ON public.salezy_inventory_stock_outs
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
