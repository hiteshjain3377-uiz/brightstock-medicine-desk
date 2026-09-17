-- ============================================================
-- RUN THIS ONCE IN THE HOST SUPABASE SQL EDITOR
-- Fixes: "Could not save invoice details" in Head Admin → Settings
-- Adds every column the Company & Invoice Details card writes to,
-- plus per-invoice snapshots so old invoices keep their old details.
-- Safe to re-run (all statements are IF NOT EXISTS).
-- ============================================================

ALTER TABLE public."SALEzy_head_admin_settings"
  ADD COLUMN IF NOT EXISTS company_name        text,
  ADD COLUMN IF NOT EXISTS company_address     text,
  ADD COLUMN IF NOT EXISTS company_city        text,
  ADD COLUMN IF NOT EXISTS company_state       text,
  ADD COLUMN IF NOT EXISTS company_country     text,
  ADD COLUMN IF NOT EXISTS company_pincode     text,
  ADD COLUMN IF NOT EXISTS company_email       text,
  ADD COLUMN IF NOT EXISTS company_gst_number  text,
  ADD COLUMN IF NOT EXISTS subscription_gst_percent numeric NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS gst_tax_type        text NOT NULL DEFAULT 'cgst_sgst',
  ADD COLUMN IF NOT EXISTS invoice_sac_code    text NOT NULL DEFAULT '998315';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'salezy_head_admin_settings_gst_tax_type_chk'
  ) THEN
    ALTER TABLE public."SALEzy_head_admin_settings"
      ADD CONSTRAINT salezy_head_admin_settings_gst_tax_type_chk
      CHECK (gst_tax_type IN ('cgst_sgst', 'igst', 'none'));
  END IF;
END $$;

ALTER TABLE public."SALEzy_store_subscriptions"
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

ALTER TABLE public."SALEzy_store_addon_subscriptions"
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

-- Make sure the API can read/write the new columns
GRANT SELECT, INSERT, UPDATE ON public."SALEzy_head_admin_settings" TO authenticated, anon;
GRANT ALL ON public."SALEzy_head_admin_settings" TO service_role;

NOTIFY pgrst, 'reload schema';
