-- ============================================================================
-- HOST BASELINE — Consolidated schema for the SALEzy host Supabase project
-- Generated: 2026-05-17
--
-- Run this entire script on ANY Supabase project that should act as the host
-- (current host, or a brand-new one you are migrating to).
--
-- Fully idempotent — safe to re-run.
--
-- Scope of this baseline:
--   * Customer Dues (Khata) feature: tables, RLS, ledger, RPC
--   * SALEzy_bill_records dues addendum
--   * SALEzy_orders dues columns
--
-- NOTE: The base host tables (SALEzy_orders, SALEzy_bill_records,
-- SALEzy_customers, SALEzy_software_*, etc.) were created by earlier
-- bootstrap prompts run directly against the host before this baseline file
-- existed. If you are setting up a TRULY empty Supabase project, run those
-- earlier prompts first (see docs/accountancy-app-bootstrap-prompt.md and the
-- salon/SALEzy bootstrap prompts) and THEN run this file.
--
-- From this date forward, every new backend change is captured as a dated
-- file in docs/host-migrations/ — run them in chronological order after this
-- baseline.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1) SALEzy_orders: dues columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.SALEzy_orders
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.SALEzy_orders.due_amount IS
  'Amount of THIS order put on customer khata (carried forward as dues).';
COMMENT ON COLUMN public.SALEzy_orders.previous_dues_cleared IS
  'Amount of OLD dues settled in this order.';
COMMENT ON COLUMN public.SALEzy_orders.amount_paid IS
  'Cash/UPI/card actually collected = total_amount + previous_dues_cleared - due_amount.';


-- ----------------------------------------------------------------------------
-- 2) SALEzy_bill_records: dues columns (for public BillView)
-- ----------------------------------------------------------------------------
ALTER TABLE public.SALEzy_bill_records
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2),
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.SALEzy_bill_records.due_amount IS
  'Amount of THIS bill put on customer khata.';
COMMENT ON COLUMN public.SALEzy_bill_records.previous_dues_cleared IS
  'Amount of OLD dues cleared on this bill.';
COMMENT ON COLUMN public.SALEzy_bill_records.amount_paid IS
  'Cash/UPI/card collected = order_total + previous_dues_cleared - due_amount.';


-- ----------------------------------------------------------------------------
-- 3) SALEzy_customer_dues — current khata balance per (store, phone)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.SALEzy_customer_dues (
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

CREATE UNIQUE INDEX IF NOT EXISTS SALEzy_customer_dues_store_phone_uidx
  ON public.SALEzy_customer_dues (store_id, customer_phone);

ALTER TABLE public.SALEzy_customer_dues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access SALEzy_customer_dues" ON public.SALEzy_customer_dues;
CREATE POLICY "Public access SALEzy_customer_dues"
  ON public.SALEzy_customer_dues FOR ALL
  USING (true) WITH CHECK (true);


-- ----------------------------------------------------------------------------
-- 4) SALEzy_customer_due_ledger — append-only audit log
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.SALEzy_customer_due_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  order_id uuid,
  order_number text,
  event_type text NOT NULL CHECK (event_type IN ('add','clear_full','clear_partial')),
  amount numeric(12,2) NOT NULL,
  balance_after numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS SALEzy_customer_due_ledger_lookup_idx
  ON public.SALEzy_customer_due_ledger (store_id, customer_phone, created_at DESC);

ALTER TABLE public.SALEzy_customer_due_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access SALEzy_customer_due_ledger" ON public.SALEzy_customer_due_ledger;
CREATE POLICY "Public access SALEzy_customer_due_ledger"
  ON public.SALEzy_customer_due_ledger FOR ALL
  USING (true) WITH CHECK (true);


-- ----------------------------------------------------------------------------
-- 5) apply_SALEzy_customer_due — atomic add / clear RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_SALEzy_customer_due(
  _store_id uuid,
  _customer_phone text,
  _customer_name text,
  _order_id uuid,
  _order_number text,
  _add numeric,
  _clear numeric
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.SALEzy_customer_dues%ROWTYPE;
  _prev_balance numeric(12,2) := 0;
  _new_balance numeric(12,2) := 0;
  _add_amt numeric(12,2) := COALESCE(_add, 0);
  _clear_amt numeric(12,2) := COALESCE(_clear, 0);
  _event text;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;

  IF _add_amt < 0 OR _clear_amt < 0 THEN
    RETURN jsonb_build_object('status','invalid_amount');
  END IF;

  SELECT * INTO _row
  FROM public.SALEzy_customer_dues
  WHERE store_id = _store_id AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.SALEzy_customer_dues (store_id, customer_phone, customer_name, balance)
    VALUES (_store_id, _customer_phone, _customer_name, 0)
    RETURNING * INTO _row;
  END IF;

  _prev_balance := COALESCE(_row.balance, 0);

  IF _clear_amt > _prev_balance THEN
    _clear_amt := _prev_balance;
  END IF;

  _new_balance := GREATEST(_prev_balance - _clear_amt + _add_amt, 0);

  UPDATE public.SALEzy_customer_dues
  SET balance = _new_balance,
      customer_name = COALESCE(_customer_name, customer_name),
      last_due_at = CASE WHEN _add_amt > 0 THEN now() ELSE last_due_at END,
      last_cleared_at = CASE WHEN _clear_amt > 0 THEN now() ELSE last_cleared_at END,
      updated_at = now()
  WHERE id = _row.id;

  IF _clear_amt > 0 THEN
    _event := CASE WHEN _new_balance = 0 AND _add_amt = 0 THEN 'clear_full' ELSE 'clear_partial' END;
    INSERT INTO public.SALEzy_customer_due_ledger
      (store_id, customer_phone, customer_name, order_id, order_number, event_type, amount, balance_after)
    VALUES
      (_store_id, _customer_phone, _customer_name, _order_id, _order_number, _event, _clear_amt,
       GREATEST(_prev_balance - _clear_amt, 0));
  END IF;

  IF _add_amt > 0 THEN
    INSERT INTO public.SALEzy_customer_due_ledger
      (store_id, customer_phone, customer_name, order_id, order_number, event_type, amount, balance_after)
    VALUES
      (_store_id, _customer_phone, _customer_name, _order_id, _order_number, 'add', _add_amt, _new_balance);
  END IF;

  RETURN jsonb_build_object(
    'status','ok',
    'previous_balance', _prev_balance,
    'cleared', _clear_amt,
    'added', _add_amt,
    'balance', _new_balance
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.apply_SALEzy_customer_due(uuid,text,text,uuid,text,numeric,numeric)
  TO anon, authenticated, service_role;

-- ============================================================================
-- END BASELINE
-- ============================================================================
