-- 2026-10-23 — Exact GST per sold line and per returned line, so Accountancy can
-- reverse the exact GST on customer returns. Safe to re-run. Purely additive.

ALTER TABLE public.salezy_order_items
  ADD COLUMN IF NOT EXISTS gst_rate   numeric(5,2),
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2);
COMMENT ON COLUMN public.salezy_order_items.gst_rate   IS 'GST % charged on this line at sale time.';
COMMENT ON COLUMN public.salezy_order_items.tax_amount IS 'GST amount charged on this whole line at sale time.';

ALTER TABLE public.salezy_customer_returns
  ADD COLUMN IF NOT EXISTS gst_rate        numeric(5,2),
  ADD COLUMN IF NOT EXISTS taxable_amount  numeric(12,2),
  ADD COLUMN IF NOT EXISTS line_tax_amount numeric(12,2);
COMMENT ON COLUMN public.salezy_customer_returns.tax_amount      IS 'GST per single returned unit.';
COMMENT ON COLUMN public.salezy_customer_returns.line_tax_amount IS 'Total GST reversed for this returned line (tax_amount x quantity).';

-- Old returns: fill the totals from existing data.
UPDATE public.salezy_customer_returns
   SET taxable_amount  = round(unit_price * quantity, 2),
       line_tax_amount = round(tax_amount * quantity, 2),
       gst_rate        = CASE WHEN unit_price > 0 THEN round(tax_amount / unit_price * 100, 2) END
 WHERE line_tax_amount IS NULL;

NOTIFY pgrst, 'reload schema';
