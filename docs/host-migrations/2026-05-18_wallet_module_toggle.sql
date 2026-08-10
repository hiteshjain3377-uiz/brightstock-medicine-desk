-- 2026-05-18 — Virtual Wallet module toggle on store settings
-- Adds wallet_enabled flag on SALEzy_stores. Idempotent.

ALTER TABLE public.SALEzy_stores
  ADD COLUMN IF NOT EXISTS wallet_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.SALEzy_stores.wallet_enabled IS
  'When true, the Virtual Wallet module is active for this store (requires the virtual_wallet add-on).';
