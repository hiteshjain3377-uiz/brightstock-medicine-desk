
ALTER TABLE public.connected_products
  ADD COLUMN IF NOT EXISTS total_analytics_synced integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_transactions_synced integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_plans_synced integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_promo_codes_synced integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_leads_synced integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_store_directory_synced integer NOT NULL DEFAULT 0;
