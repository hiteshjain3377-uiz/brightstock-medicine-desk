-- Current khata (dues) balance per (store, phone), read by POSBilling and
-- CustomerManagement / StoreAnalytics. Idempotent: safe to re-run.
-- Shape mirrors docs/host-migrations/medico_full_install.sql section 3.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_customer_dues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  balance numeric(12,2) NOT NULL DEFAULT 0,
  last_due_at timestamptz,
  last_cleared_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS medico_customer_dues_store_phone_uidx
  ON public.medico_customer_dues (store_id, customer_phone);

ALTER TABLE public.medico_customer_dues ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_customer_dues TO anon, authenticated;
GRANT ALL ON public.medico_customer_dues TO service_role;

DROP POLICY IF EXISTS "medico_customer_dues_all" ON public.medico_customer_dues;
CREATE POLICY "medico_customer_dues_all" ON public.medico_customer_dues FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
