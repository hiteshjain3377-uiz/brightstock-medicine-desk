-- 2026-05-31 — Wallet split-payment support on orders
-- Allows an order to be paid partly from the customer's Virtual Wallet
-- and partly via another method (cash/UPI/card/due). The wallet portion is
-- stored in wallet_paid_amount; the remainder is the existing payment_method.
-- Idempotent.

ALTER TABLE public.SALEzy_orders
  ADD COLUMN IF NOT EXISTS wallet_paid_amount numeric(10,2) NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.SALEzy_orders.wallet_paid_amount IS
  'Portion of amount_paid that was deducted from the customer Virtual Wallet. '
  'The remainder (amount_paid - wallet_paid_amount) was collected via payment_method.';
