-- 2026-05-18 — Mark orders that actually originated from a counter's external
-- link, so per-counter analytics (Counter-wise Contribution, Counter
-- Performance, Sales by Counter, etc.) only reflect those orders.
-- Admin-side POS, wallet recharges and pending-payment settlements must NOT
-- appear under a counter even if they carry a counter_name field.

ALTER TABLE public.SALEzy_orders
  ADD COLUMN IF NOT EXISTS is_counter_origin boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.SALEzy_orders.is_counter_origin IS
  'True only when the order was created via a counter''s external link (EmployeeCashCounter / POSBilling with hideCounterSelector). Used to scope per-counter analytics.';

-- Backfill: leave existing rows as false. Per-counter analytics will simply
-- ignore historical admin-POS rows that were previously mis-attributed.
