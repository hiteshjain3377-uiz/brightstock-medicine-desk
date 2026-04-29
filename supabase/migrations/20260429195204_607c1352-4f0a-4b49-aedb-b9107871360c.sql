-- Atomic, race-safe revoke of one stamp for a customer at a store.
-- Returns a JSON status describing what happened so callers (and tests) can verify.
CREATE OR REPLACE FUNCTION public.revert_customer_stamp(
  _store_id uuid,
  _customer_phone text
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

  -- Lock the row so concurrent rejects can't double-decrement.
  SELECT * INTO _row
  FROM public.customer_stamps
  WHERE store_id = _store_id
    AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'no_row');
  END IF;

  IF COALESCE(_row.stamps, 0) <= 0 AND COALESCE(_row.total_earned, 0) <= 0 THEN
    RETURN jsonb_build_object(
      'status', 'already_zero',
      'stamps', 0,
      'total_earned', 0
    );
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