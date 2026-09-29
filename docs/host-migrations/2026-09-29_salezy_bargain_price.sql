-- SALEzy: Bargain Price feature (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.salezy_stores      ADD COLUMN IF NOT EXISTS bargain_price_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.salezy_orders      ADD COLUMN IF NOT EXISTS bargain_original_total numeric(12,2);
ALTER TABLE public.salezy_order_items ADD COLUMN IF NOT EXISTS original_unit_price numeric(12,2);
NOTIFY pgrst, 'reload schema';
