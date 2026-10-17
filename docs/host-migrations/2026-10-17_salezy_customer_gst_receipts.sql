-- Optional customer GST registration, retained for reprinting and e-receipts.
ALTER TABLE public.salezy_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.salezy_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;
COMMENT ON COLUMN public.salezy_orders.customer_gst_number IS 'Optional customer GST registration number; does not affect tax calculations.';
NOTIFY pgrst, 'reload schema';