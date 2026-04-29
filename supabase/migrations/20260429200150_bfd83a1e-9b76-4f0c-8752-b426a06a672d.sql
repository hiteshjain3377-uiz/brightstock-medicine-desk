
-- Per-order idempotency for stamp reverts.
-- Ensures that even under concurrent reject calls for the same order,
-- the stamp is decremented at most once.

CREATE TABLE IF NOT EXISTS public.stamp_revert_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE,
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  reverted_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stamp_revert_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read stamp_revert_log"
  ON public.stamp_revert_log FOR SELECT USING (true);

CREATE POLICY "Public can insert stamp_revert_log"
  ON public.stamp_revert_log FOR INSERT WITH CHECK (true);

-- Replace the RPC with an order-aware version.
-- Backwards-compatible: _order_id is optional. When provided, dedup is enforced.
CREATE OR REPLACE FUNCTION public.revert_customer_stamp(
  _store_id uuid,
  _customer_phone text,
  _order_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.customer_stamps%ROWTYPE;
  _new_stamps integer;
  _new_earned integer;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' THEN
    RETURN jsonb_build_object('status', 'invalid_input');
  END IF;

  -- Per-order dedup: if we've already reverted for this order, no-op.
  IF _order_id IS NOT NULL THEN
    BEGIN
      INSERT INTO public.stamp_revert_log (order_id, store_id, customer_phone)
      VALUES (_order_id, _store_id, _customer_phone);
    EXCEPTION WHEN unique_violation THEN
      RETURN jsonb_build_object('status', 'already_reverted_for_order');
    END;
  END IF;

  SELECT * INTO _row
  FROM public.customer_stamps
  WHERE store_id = _store_id
    AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'no_row');
  END IF;

  IF COALESCE(_row.stamps, 0) <= 0 AND COALESCE(_row.total_earned, 0) <= 0 THEN
    RETURN jsonb_build_object('status', 'already_zero', 'stamps', 0, 'total_earned', 0);
  END IF;

  _new_stamps := GREATEST(COALESCE(_row.stamps, 0) - 1, 0);
  _new_earned := GREATEST(COALESCE(_row.total_earned, 0) - 1, 0);

  UPDATE public.customer_stamps
  SET stamps = _new_stamps,
      total_earned = _new_earned,
      updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object(
    'status', 'reverted',
    'previous_stamps', _row.stamps,
    'previous_total_earned', _row.total_earned,
    'stamps', _new_stamps,
    'total_earned', _new_earned
  );
END;
$$;
