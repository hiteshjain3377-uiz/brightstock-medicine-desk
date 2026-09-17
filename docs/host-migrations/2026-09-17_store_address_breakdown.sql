-- ============================================================
-- RUN ONCE IN THE HOST SUPABASE SQL EDITOR
-- Adds the structured address columns used by Store Settings
-- and the "Bill To" block of subscription invoices.
-- Safe to re-run.
-- ============================================================

ALTER TABLE public."SALEzy_stores"
  ADD COLUMN IF NOT EXISTS address_city    text,
  ADD COLUMN IF NOT EXISTS address_state   text,
  ADD COLUMN IF NOT EXISTS address_country text,
  ADD COLUMN IF NOT EXISTS address_pincode text;

NOTIFY pgrst, 'reload schema';
