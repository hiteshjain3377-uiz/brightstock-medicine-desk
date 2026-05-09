
-- Per-order idempotency for stamp credits (mirrors stamp_revert_log).
CREATE TABLE IF NOT EXISTS public.stamp_credit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE,
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  credited_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stamp_credit_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read stamp_credit_log"
  ON public.stamp_credit_log FOR SELECT USING (true);

CREATE POLICY "Public can insert stamp_credit_log"
  ON public.stamp_credit_log FOR INSERT WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.credit_customer_stamp(
  _store_id uuid,
  _customer_phone text,
  _order_id uuid,
  _customer_name text DEFAULT NULL,
  _stamps_required integer DEFAULT 10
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
  _reward_earned boolean := false;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' OR _order_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid_input');
  END IF;

  -- Per-order dedup: if we've already credited this order, no-op.
  BEGIN
    INSERT INTO public.stamp_credit_log (order_id, store_id, customer_phone)
    VALUES (_order_id, _store_id, _customer_phone);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('status', 'already_credited_for_order');
  END;

  SELECT * INTO _row
  FROM public.customer_stamps
  WHERE store_id = _store_id
    AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    _new_stamps := 1;
    _reward_earned := (_new_stamps >= _stamps_required);
    INSERT INTO public.customer_stamps (
      store_id, customer_phone, customer_name, stamps, total_earned, last_stamp_at
    ) VALUES (
      _store_id,
      _customer_phone,
      _customer_name,
      CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      1,
      now()
    );
    RETURN jsonb_build_object(
      'status', 'credited',
      'previous_stamps', 0,
      'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      'total_earned', 1,
      'reward_earned', _reward_earned
    );
  END IF;

  _new_stamps := COALESCE(_row.stamps, 0) + 1;
  _new_earned := COALESCE(_row.total_earned, 0) + 1;
  _reward_earned := (_new_stamps >= _stamps_required);

  UPDATE public.customer_stamps
  SET stamps = CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      total_earned = _new_earned,
      customer_name = COALESCE(_customer_name, customer_name),
      last_stamp_at = now(),
      updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object(
    'status', 'credited',
    'previous_stamps', _row.stamps,
    'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
    'total_earned', _new_earned,
    'reward_earned', _reward_earned
  );
END;
$$;
