-- 002_dues_audit_log.sql
-- Audit trail for every "Clear All" / "Partial Clear" / "Mark Due" action
-- performed from the POS. Insert-only, public read for ops dashboards.
--
-- Run this once on the SharedBackend (anetgvxlfdtyjdtzjmsa) project.
-- POSBilling.tsx writes one row per dues-affecting checkout. Failures are
-- swallowed (console.warn only) so the order itself can never be blocked
-- by an audit-log outage.

CREATE TABLE IF NOT EXISTS public.SALEzy_dues_audit_log (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at             timestamptz NOT NULL DEFAULT now(),
  store_id               uuid NOT NULL,
  order_id               uuid,
  order_number           text,
  customer_phone         text NOT NULL,
  customer_name          text,
  actor_counter          text,              -- which counter/cashier did this
  action                 text NOT NULL,     -- mark_due | clear_all | partial_clear | due_and_clear
  bill_total             numeric(12,2) NOT NULL DEFAULT 0,
  previous_due_balance   numeric(12,2) NOT NULL DEFAULT 0,
  previous_dues_cleared  numeric(12,2) NOT NULL DEFAULT 0,
  new_due_amount         numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid            numeric(12,2) NOT NULL DEFAULT 0,
  remaining_dues_after   numeric(12,2) NOT NULL DEFAULT 0,
  CONSTRAINT SALEzy_dues_audit_action_chk
    CHECK (action IN ('mark_due','clear_all','partial_clear','due_and_clear'))
);

CREATE INDEX IF NOT EXISTS SALEzy_dues_audit_store_phone_idx
  ON public.SALEzy_dues_audit_log (store_id, customer_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS SALEzy_dues_audit_order_idx
  ON public.SALEzy_dues_audit_log (order_id);

ALTER TABLE public.SALEzy_dues_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert dues audit" ON public.SALEzy_dues_audit_log;
CREATE POLICY "Public insert dues audit"
  ON public.SALEzy_dues_audit_log FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "Public read dues audit" ON public.SALEzy_dues_audit_log;
CREATE POLICY "Public read dues audit"
  ON public.SALEzy_dues_audit_log FOR SELECT TO public USING (true);
-- No UPDATE / DELETE policy → log is append-only.
