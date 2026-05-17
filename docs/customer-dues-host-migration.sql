-- ============================================================================
-- Customer Dues (Khata) — Host Supabase migration
-- Project: anetgvxlfdtyjdtzjmsa  (SharedBackend / Host)
--
-- Run this entire script ONCE on the HOST Supabase project (the one MENUfy
-- frontend reads from via src/lib/supabase.ts).
--
-- Idempotent: safe to re-run.
-- ============================================================================

-- 1) New columns on menufy_orders ---------------------------------------------
ALTER TABLE public.menufy_orders
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.menufy_orders.due_amount IS
  'Amount of THIS order put on customer khata (carried forward as dues).';
COMMENT ON COLUMN public.menufy_orders.previous_dues_cleared IS
  'Amount of OLD dues settled in this order.';
COMMENT ON COLUMN public.menufy_orders.amount_paid IS
  'Cash/UPI/card actually collected = total_amount + previous_dues_cleared - due_amount.';

-- 2) menufy_customer_dues -----------------------------------------------------
CREATE TABLE IF NOT EXISTS public.menufy_customer_dues (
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

CREATE UNIQUE INDEX IF NOT EXISTS menufy_customer_dues_store_phone_uidx
  ON public.menufy_customer_dues (store_id, customer_phone);

ALTER TABLE public.menufy_customer_dues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access menufy_customer_dues" ON public.menufy_customer_dues;
CREATE POLICY "Public access menufy_customer_dues"
  ON public.menufy_customer_dues FOR ALL
  USING (true) WITH CHECK (true);

-- 3) menufy_customer_due_ledger ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.menufy_customer_due_ledger (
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

CREATE INDEX IF NOT EXISTS menufy_customer_due_ledger_lookup_idx
  ON public.menufy_customer_due_ledger (store_id, customer_phone, created_at DESC);

ALTER TABLE public.menufy_customer_due_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access menufy_customer_due_ledger" ON public.menufy_customer_due_ledger;
CREATE POLICY "Public access menufy_customer_due_ledger"
  ON public.menufy_customer_due_ledger FOR ALL
  USING (true) WITH CHECK (true);

-- 4) Atomic RPC: apply_menufy_customer_due ------------------------------------
-- _add   = amount to ADD to dues (today's order put on khata, full or partial)
-- _clear = amount to CLEAR from existing dues (collected today)
-- Both can be > 0 in the same call only if today's bill simultaneously settles
--   some old dues AND carries a fresh remainder forward (rare but allowed).
CREATE OR REPLACE FUNCTION public.apply_menufy_customer_due(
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
  _row public.menufy_customer_dues%ROWTYPE;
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

  -- Lock or create the dues row.
  SELECT * INTO _row
  FROM public.menufy_customer_dues
  WHERE store_id = _store_id AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.menufy_customer_dues (store_id, customer_phone, customer_name, balance)
    VALUES (_store_id, _customer_phone, _customer_name, 0)
    RETURNING * INTO _row;
  END IF;

  _prev_balance := COALESCE(_row.balance, 0);

  -- Cap clear at current balance to avoid going negative.
  IF _clear_amt > _prev_balance THEN
    _clear_amt := _prev_balance;
  END IF;

  _new_balance := GREATEST(_prev_balance - _clear_amt + _add_amt, 0);

  UPDATE public.menufy_customer_dues
  SET balance = _new_balance,
      customer_name = COALESCE(_customer_name, customer_name),
      last_due_at = CASE WHEN _add_amt > 0 THEN now() ELSE last_due_at END,
      last_cleared_at = CASE WHEN _clear_amt > 0 THEN now() ELSE last_cleared_at END,
      updated_at = now()
  WHERE id = _row.id;

  -- Ledger entries (one for clear, one for add, in that order).
  IF _clear_amt > 0 THEN
    _event := CASE WHEN _new_balance = 0 AND _add_amt = 0 THEN 'clear_full' ELSE 'clear_partial' END;
    INSERT INTO public.menufy_customer_due_ledger
      (store_id, customer_phone, customer_name, order_id, order_number, event_type, amount, balance_after)
    VALUES
      (_store_id, _customer_phone, _customer_name, _order_id, _order_number, _event, _clear_amt,
       GREATEST(_prev_balance - _clear_amt, 0));
  END IF;

  IF _add_amt > 0 THEN
    INSERT INTO public.menufy_customer_due_ledger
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

GRANT EXECUTE ON FUNCTION public.apply_menufy_customer_due(uuid,text,text,uuid,text,numeric,numeric) TO anon, authenticated, service_role;

-- ============================================================================
-- DONE. Verify with:
--   SELECT * FROM public.menufy_customer_dues LIMIT 1;
--   SELECT * FROM public.menufy_customer_due_ledger LIMIT 1;
--   SELECT public.apply_menufy_customer_due(
--     '00000000-0000-0000-0000-000000000000'::uuid,
--     '+9199999TEST','Test', NULL, NULL, 100, 0);
-- ============================================================================
