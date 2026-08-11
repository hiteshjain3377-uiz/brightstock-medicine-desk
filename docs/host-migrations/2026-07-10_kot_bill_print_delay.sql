-- 2026-07-10 — Order Ticket + Bill print delay per store
--
-- Adds a per-store setting controlling how long the browser waits between
-- spooling the operations Order Ticket print job and the customer bill print job when
-- the store's default_bill_format is 'order ticket_thermal58' or 'order ticket_thermal80'.
-- Different thermal printer models (BOXP, Epson TM, Xprinter, etc.) need
-- different delays to reliably cut between the two receipts.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.SALEzy_stores
  ADD COLUMN IF NOT EXISTS order ticket_bill_print_delay_ms integer NOT NULL DEFAULT 1800;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'SALEzy_stores_order ticket_bill_delay_range'
  ) THEN
    ALTER TABLE public.SALEzy_stores
      ADD CONSTRAINT SALEzy_stores_order ticket_bill_delay_range
      CHECK (order ticket_bill_print_delay_ms >= 0 AND order ticket_bill_print_delay_ms <= 10000);
  END IF;
END $$;
