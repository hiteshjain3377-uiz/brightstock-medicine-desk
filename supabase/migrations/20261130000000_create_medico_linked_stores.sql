-- Multi-store links used by MultiStoreManagement / StoreSwitcher / AdminDashboard.
-- Idempotent: safe to re-run on a DB that already has this table.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_linked_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  primary_store_id uuid NOT NULL,
  linked_store_id uuid NOT NULL,
  linked_at timestamptz NOT NULL DEFAULT now()
);

DO $$ BEGIN
  ALTER TABLE public.medico_linked_stores
    ADD CONSTRAINT medico_linked_stores_primary_store_id_linked_store_id_key
    UNIQUE (primary_store_id, linked_store_id);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS medico_linked_stores_primary_idx
  ON public.medico_linked_stores (primary_store_id);
CREATE INDEX IF NOT EXISTS medico_linked_stores_linked_idx
  ON public.medico_linked_stores (linked_store_id);

ALTER TABLE public.medico_linked_stores ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_linked_stores TO anon, authenticated;
GRANT ALL ON public.medico_linked_stores TO service_role;

DROP POLICY IF EXISTS "medico_linked_stores_all" ON public.medico_linked_stores;
CREATE POLICY "medico_linked_stores_all" ON public.medico_linked_stores FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
