-- Store detail columns used by Settings, Your Details, bills and receipts.
-- Older MEDIco Local host tables were created without them, which made reads
-- fail with "column medicolocal_stores.wallet_enabled does not exist".
-- The table only exists on the MEDIco Local host database, so the change is
-- applied only when the table is present (safe to run anywhere, safe to re-run).
DO $$
BEGIN
  IF to_regclass('public.medicolocal_stores') IS NOT NULL THEN
    ALTER TABLE public.medicolocal_stores
      ADD COLUMN IF NOT EXISTS tagline text,
      ADD COLUMN IF NOT EXISTS address_city text,
      ADD COLUMN IF NOT EXISTS address_state text,
      ADD COLUMN IF NOT EXISTS address_country text,
      ADD COLUMN IF NOT EXISTS address_pincode text,
      ADD COLUMN IF NOT EXISTS country_name text,
      ADD COLUMN IF NOT EXISTS business_whatsapp_number text,
      ADD COLUMN IF NOT EXISTS google_location_url text,
      ADD COLUMN IF NOT EXISTS google_review_url text,
      ADD COLUMN IF NOT EXISTS gst_number text,
      ADD COLUMN IF NOT EXISTS gst_percentage numeric DEFAULT 0,
      ADD COLUMN IF NOT EXISTS drug_license_number text,
      ADD COLUMN IF NOT EXISTS takeaway_packing_charge numeric DEFAULT 0,
      ADD COLUMN IF NOT EXISTS upi_id text,
      ADD COLUMN IF NOT EXISTS upi_name text,
      ADD COLUMN IF NOT EXISTS latitude double precision,
      ADD COLUMN IF NOT EXISTS longitude double precision,
      ADD COLUMN IF NOT EXISTS logo_url text,
      ADD COLUMN IF NOT EXISTS currency text DEFAULT 'INR',
      ADD COLUMN IF NOT EXISTS require_customer_details boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS whatsapp_bill_enabled boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS wallet_enabled boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS bargain_price_enabled boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS cash_counters_enabled boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS operations_display_enabled boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS default_bill_format text DEFAULT 'thermal58',
      ADD COLUMN IF NOT EXISTS kot_bill_print_delay_ms integer;
  END IF;
END
$$;
