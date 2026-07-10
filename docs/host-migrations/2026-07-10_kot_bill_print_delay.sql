-- 2026-07-10 — KOT + Bill print delay per store
--
-- Adds a per-store setting controlling how long the browser waits between
-- spooling the kitchen KOT print job and the customer bill print job when
-- the store's default_bill_format is 'kot_thermal58' or 'kot_thermal80'.
-- Different thermal printer models (BOXP, Epson TM, Xprinter, etc.) need
-- different delays to reliably cut between the two receipts.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.menufy_stores
  ADD COLUMN IF NOT EXISTS kot_bill_print_delay_ms integer NOT NULL DEFAULT 1800;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'menufy_stores_kot_bill_delay_range'
  ) THEN
    ALTER TABLE public.menufy_stores
      ADD CONSTRAINT menufy_stores_kot_bill_delay_range
      CHECK (kot_bill_print_delay_ms >= 0 AND kot_bill_print_delay_ms <= 10000);
  END IF;
END $$;
