
CREATE TABLE public.SALEzy_pending_store_payments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_email TEXT NOT NULL,
  signup_data JSONB NOT NULL,
  razorpay_payment_link_id TEXT,
  razorpay_payment_link_url TEXT,
  razorpay_short_url TEXT,
  amount NUMERIC(12,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'pending',
  created_store_id UUID,
  payment_id TEXT,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.SALEzy_pending_store_payments TO anon;
GRANT SELECT ON public.SALEzy_pending_store_payments TO authenticated;
GRANT ALL ON public.SALEzy_pending_store_payments TO service_role;

ALTER TABLE public.SALEzy_pending_store_payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Pending payments readable by anyone (by id lookup)"
ON public.SALEzy_pending_store_payments
FOR SELECT
USING (true);

CREATE TRIGGER update_SALEzy_pending_store_payments_updated_at
BEFORE UPDATE ON public.SALEzy_pending_store_payments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_SALEzy_pending_store_payments_link_id
ON public.SALEzy_pending_store_payments(razorpay_payment_link_id);

CREATE INDEX idx_SALEzy_pending_store_payments_status
ON public.SALEzy_pending_store_payments(status);
