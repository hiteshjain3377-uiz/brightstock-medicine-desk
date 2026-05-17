-- ============================================================================
-- Customer Dues — bill_records addendum
-- Project: anetgvxlfdtyjdtzjmsa  (SharedBackend / Host)
--
-- Run AFTER docs/customer-dues-host-migration.sql.
-- Adds the three dues columns to the bill snapshot table so BillView (the
-- public bill link) can render the "Previous Dues Cleared / New Dues on Khata
-- / Total Paid / Outstanding" block.
--
-- Idempotent.
-- ============================================================================

ALTER TABLE public.menufy_bill_records
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2),
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.menufy_bill_records.due_amount IS
  'Amount of THIS bill put on customer khata.';
COMMENT ON COLUMN public.menufy_bill_records.previous_dues_cleared IS
  'Amount of OLD dues cleared on this bill.';
COMMENT ON COLUMN public.menufy_bill_records.amount_paid IS
  'Cash/UPI/card collected = order_total + previous_dues_cleared - due_amount.';
