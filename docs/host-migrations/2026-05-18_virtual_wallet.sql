-- 2026-05-18 — Virtual Wallet add-on
-- Adds wallet balance + share link on customers, a wallet transactions table,
-- a safe apply_wallet_transaction() function, and seeds 3/6/12 mo addon plans
-- for the `virtual_wallet` add-on.
-- Idempotent: safe to re-run.

-- 1) Customers: wallet columns
ALTER TABLE public.menufy_customers
  ADD COLUMN IF NOT EXISTS wallet_balance numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wallet_link text;

-- 2) Wallet transactions log
CREATE TABLE IF NOT EXISTS public.menufy_customer_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL REFERENCES public.menufy_customers(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('recharge','deduct','refund')),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  balance_after numeric(10,2) NOT NULL,
  order_id uuid,
  payment_method text,
  note text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_menufy_cwt_customer
  ON public.menufy_customer_wallet_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_menufy_cwt_store
  ON public.menufy_customer_wallet_transactions(store_id, created_at DESC);

ALTER TABLE public.menufy_customer_wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public access to menufy_customer_wallet_transactions"
  ON public.menufy_customer_wallet_transactions;
CREATE POLICY "Allow public access to menufy_customer_wallet_transactions"
  ON public.menufy_customer_wallet_transactions
  FOR ALL USING (true) WITH CHECK (true);

-- 3) Safe recharge / deduct / refund function (row-locked)
CREATE OR REPLACE FUNCTION public.apply_menufy_wallet_transaction(
  _customer_id uuid,
  _type text,
  _amount numeric,
  _order_id uuid DEFAULT NULL,
  _payment_method text DEFAULT NULL,
  _note text DEFAULT NULL,
  _created_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.menufy_customers%ROWTYPE;
  _new_balance numeric(10,2);
BEGIN
  IF _customer_id IS NULL OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _row FROM public.menufy_customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status','customer_not_found');
  END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_row.wallet_balance, 0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance',_row.wallet_balance);
    END IF;
    _new_balance := COALESCE(_row.wallet_balance, 0) - _amount;
  ELSE
    _new_balance := COALESCE(_row.wallet_balance, 0) + _amount;
  END IF;

  UPDATE public.menufy_customers
     SET wallet_balance = _new_balance,
         updated_at = now()
   WHERE id = _customer_id;

  INSERT INTO public.menufy_customer_wallet_transactions
    (store_id, customer_id, type, amount, balance_after, order_id, payment_method, note, created_by)
  VALUES
    (_row.store_id, _customer_id, _type, _amount, _new_balance, _order_id, _payment_method, _note, _created_by);

  RETURN jsonb_build_object('status','ok','balance_after', _new_balance);
END;
$$;

-- 4) Seed default addon plans (3/6/12 mo)
INSERT INTO public.menufy_addon_plans (addon_key, name, description, duration_months, price, display_order, is_active)
SELECT * FROM (VALUES
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 3,  599, 30, true),
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 6,  999, 31, true),
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 12, 1799, 32, true)
) AS v(addon_key, name, description, duration_months, price, display_order, is_active)
WHERE NOT EXISTS (
  SELECT 1 FROM public.menufy_addon_plans p
  WHERE p.addon_key = v.addon_key AND p.duration_months = v.duration_months
);

-- 5) Realtime
DO $$
BEGIN
  BEGIN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.menufy_customer_wallet_transactions';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
