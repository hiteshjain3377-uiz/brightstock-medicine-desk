-- Add Medicine: payment status, payment mode, purchase totals, vendor and receipt details.
-- Every column is nullable so existing medicines keep working unchanged.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS payment_status text,
  ADD COLUMN IF NOT EXISTS payment_mode text,
  ADD COLUMN IF NOT EXISTS payment_reference text,
  ADD COLUMN IF NOT EXISTS payment_notes text,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12, 2),
  ADD COLUMN IF NOT EXISTS purchase_total numeric(12, 2),
  ADD COLUMN IF NOT EXISTS vendor_name text,
  ADD COLUMN IF NOT EXISTS vendor_type text,
  ADD COLUMN IF NOT EXISTS receipt_number text,
  ADD COLUMN IF NOT EXISTS receipt_date date;
