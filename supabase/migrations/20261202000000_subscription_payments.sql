-- Local plan renewal payments (Razorpay).
-- Rows are written only by the server (edge functions using the service role).
-- Store owners can read their own store's payment rows; nobody can write from the browser.

CREATE TABLE IF NOT EXISTS public.subscription_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.medico_stores(id) ON DELETE CASCADE,
  plan_key text NOT NULL,
  duration_months integer NOT NULL CHECK (duration_months > 0),
  amount numeric NOT NULL CHECK (amount > 0),
  razorpay_order_id text NOT NULL,
  razorpay_payment_id text NOT NULL,
  razorpay_signature text NOT NULL,
  subscription_start timestamptz NOT NULL,
  subscription_end timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT subscription_payments_razorpay_payment_id_key UNIQUE (razorpay_payment_id)
);

ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Store owners read their subscription payments" ON public.subscription_payments;
CREATE POLICY "Store owners read their subscription payments"
ON public.subscription_payments
FOR SELECT
TO authenticated
USING (
  store_id IN (
    SELECT s.id FROM public.medico_stores s
    WHERE lower(s.owner_email) = lower(auth.jwt() ->> 'email')
  )
);

REVOKE ALL ON public.subscription_payments FROM anon, authenticated;
GRANT SELECT ON public.subscription_payments TO authenticated;

-- Records one verified payment and extends the store subscription in the same transaction.
-- A repeated razorpay_payment_id fails on the unique constraint, so it cannot extend twice.
CREATE OR REPLACE FUNCTION public.record_subscription_payment(
  p_store_id uuid,
  p_plan_key text,
  p_duration_months integer,
  p_amount numeric,
  p_razorpay_order_id text,
  p_razorpay_payment_id text,
  p_razorpay_signature text
)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now timestamptz := now();
  v_base timestamptz;
  v_end timestamptz;
BEGIN
  -- Renewals stack on top of the latest period still running.
  SELECT GREATEST(v_now, COALESCE(MAX(m.end_date), v_now))
    INTO v_base
  FROM public.medico_store_subscriptions m
  WHERE m.store_id = p_store_id
    AND m.payment_status IN ('completed', 'paid')
    AND m.end_date > v_now;

  v_end := v_base + make_interval(months => p_duration_months);

  INSERT INTO public.subscription_payments (
    store_id, plan_key, duration_months, amount,
    razorpay_order_id, razorpay_payment_id, razorpay_signature,
    subscription_start, subscription_end
  ) VALUES (
    p_store_id, p_plan_key, p_duration_months, p_amount,
    p_razorpay_order_id, p_razorpay_payment_id, p_razorpay_signature,
    v_now, v_end
  );

  INSERT INTO public.medico_store_subscriptions (
    store_id, plan_type, amount, payment_status, upi_transaction_id, start_date, end_date
  ) VALUES (
    p_store_id, p_plan_key, round(p_amount), 'completed', p_razorpay_payment_id, v_now, v_end
  );

  RETURN v_end;
END;
$$;

REVOKE ALL ON FUNCTION public.record_subscription_payment(uuid, text, integer, numeric, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_subscription_payment(uuid, text, integer, numeric, text, text, text) TO service_role;
