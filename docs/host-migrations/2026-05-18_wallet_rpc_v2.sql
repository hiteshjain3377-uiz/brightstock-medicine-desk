-- 2026-05-18 — Virtual Wallet RPC v2
-- Replaces apply_menufy_wallet_transaction() with the signature the client
-- actually calls: store_id + customer_phone (+ optional customer_name) instead
-- of pre-resolved customer_id. Auto-creates the menufy_customers row if missing.
-- Also adds extra audit columns to menufy_customer_wallet_transactions.
-- Idempotent: safe to re-run.

-- 1) Extra audit columns on the transactions log
ALTER TABLE public.menufy_customer_wallet_transactions
  ADD COLUMN IF NOT EXISTS customer_phone text,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS counter_name text,
  ADD COLUMN IF NOT EXISTS order_number text;

-- 2) Drop the old signature if present (different arg list)
DROP FUNCTION IF EXISTS public.apply_menufy_wallet_transaction(
  uuid, text, numeric, uuid, text, text, text
);

-- 3) New signature matching client (POSBilling + WalletRechargeDialog)
CREATE OR REPLACE FUNCTION public.apply_menufy_wallet_transaction(
  _store_id uuid,
  _customer_phone text,
  _customer_name text DEFAULT NULL,
  _type text DEFAULT 'recharge',
  _amount numeric DEFAULT 0,
  _payment_method text DEFAULT NULL,
  _note text DEFAULT NULL,
  _counter_name text DEFAULT NULL,
  _order_id uuid DEFAULT NULL,
  _order_number text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _cust public.menufy_customers%ROWTYPE;
  _new_balance numeric(10,2);
  _phone text;
BEGIN
  _phone := btrim(COALESCE(_customer_phone, ''));
  IF _store_id IS NULL OR _phone = '' OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _cust
  FROM public.menufy_customers
  WHERE store_id = _store_id AND phone = _phone
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.menufy_customers (store_id, phone, name, wallet_balance)
    VALUES (_store_id, _phone, _customer_name, 0)
    RETURNING * INTO _cust;
  ELSIF _customer_name IS NOT NULL AND (COALESCE(_cust.name,'') = '') THEN
    UPDATE public.menufy_customers SET name = _customer_name WHERE id = _cust.id;
  END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_cust.wallet_balance, 0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance', _cust.wallet_balance);
    END IF;
    _new_balance := COALESCE(_cust.wallet_balance, 0) - _amount;
  ELSE
    _new_balance := COALESCE(_cust.wallet_balance, 0) + _amount;
  END IF;

  UPDATE public.menufy_customers
     SET wallet_balance = _new_balance,
         updated_at = now()
   WHERE id = _cust.id;

  INSERT INTO public.menufy_customer_wallet_transactions
    (store_id, customer_id, customer_phone, customer_name, type, amount,
     balance_after, order_id, order_number, payment_method, note, counter_name)
  VALUES
    (_store_id, _cust.id, _phone, COALESCE(_customer_name, _cust.name),
     _type, _amount, _new_balance, _order_id, _order_number,
     _payment_method, _note, _counter_name);

  RETURN jsonb_build_object(
    'status','ok',
    'balance', _new_balance,
    'previous_balance', COALESCE(_cust.wallet_balance, 0),
    'customer_id', _cust.id
  );
END;
$$;
