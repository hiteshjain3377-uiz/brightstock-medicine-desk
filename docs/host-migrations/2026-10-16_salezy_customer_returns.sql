-- 2026-10-16 — SALEzy customer returns (separate from stock-outs). Safe to re-run. Purely additive.

CREATE TABLE IF NOT EXISTS public.salezy_customer_returns (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL,
  return_group_id    uuid,
  credit_note_number text,
  order_id           uuid,
  order_number       text,
  catalog_item_id    uuid,
  item_name          text NOT NULL,
  quantity           numeric(14,3) NOT NULL DEFAULT 0,
  unit_price         numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount         numeric(12,2) NOT NULL DEFAULT 0,
  restocked          boolean NOT NULL DEFAULT true,
  stock_before       numeric(14,3),
  stock_after        numeric(14,3),
  reason             text NOT NULL,
  refund_amount      numeric(12,2) NOT NULL DEFAULT 0,
  refund_mode        text NOT NULL DEFAULT 'Cash',
  customer_name      text,
  customer_phone     text,
  note               text,
  performed_by       text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_salezy_customer_returns_store_created
  ON public.salezy_customer_returns(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_salezy_customer_returns_order
  ON public.salezy_customer_returns(order_id);

GRANT SELECT, INSERT ON public.salezy_customer_returns TO anon, authenticated;
GRANT ALL ON public.salezy_customer_returns TO service_role;
ALTER TABLE public.salezy_customer_returns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "salezy customer returns read" ON public.salezy_customer_returns;
CREATE POLICY "salezy customer returns read" ON public.salezy_customer_returns
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "salezy customer returns insert" ON public.salezy_customer_returns;
CREATE POLICY "salezy customer returns insert" ON public.salezy_customer_returns
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
