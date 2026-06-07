-- Adds an optional GST registration number to each store.
-- Displayed on all bills (print receipts, A4/A5 invoices, e-bill view).

ALTER TABLE public.menufy_stores
  ADD COLUMN IF NOT EXISTS gst_number text;
