-- 2026-06-28 — Order Ticket (Operations Order Ticket) & Daily Token System
--
-- Adds token_number (T-101 .. T-999) per business day per store, plus
-- order ticket_printed / bill_printed booleans. Tokens are assigned by a BEFORE INSERT
-- trigger so EVERY order-creation channel (POS, QR scan, sales associate, platform
-- webhooks, manual) gets a token automatically without any client-side change.
--
-- Business day window uses SALEzy_stores.business_day_reset_time (IST), the
-- same rollover that powers analytics and the cash counter.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.SALEzy_orders
  ADD COLUMN IF NOT EXISTS token_number  integer,
  ADD COLUMN IF NOT EXISTS order ticket_printed   boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS bill_printed  boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_SALEzy_orders_store_token_created
  ON public.SALEzy_orders (store_id, created_at DESC)
  WHERE token_number IS NOT NULL;

-- ---------- Token assignment trigger ----------
CREATE OR REPLACE FUNCTION public.assign_SALEzy_order_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reset_time time := '00:00:00';
  ist_ts     timestamp;
  bd_start   timestamptz;
  bd_end     timestamptz;
  max_token  integer;
BEGIN
  IF NEW.token_number IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Serialize per-store within this transaction so two simultaneous inserts
  -- can't both read the same MAX(token_number).
  IF NEW.store_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.store_id::text, 0));

    BEGIN
      SELECT COALESCE(business_day_reset_time, '00:00:00'::time)
        INTO reset_time
      FROM public.SALEzy_stores
      WHERE id = NEW.store_id;
    EXCEPTION WHEN OTHERS THEN
      reset_time := '00:00:00';
    END;
  END IF;

  IF reset_time IS NULL THEN
    reset_time := '00:00:00';
  END IF;

  ist_ts := (COALESCE(NEW.created_at, now()) AT TIME ZONE 'Asia/Kolkata');

  IF ist_ts::time >= reset_time THEN
    bd_start := ((ist_ts::date)::timestamp + reset_time) AT TIME ZONE 'Asia/Kolkata';
  ELSE
    bd_start := (((ist_ts::date) - 1)::timestamp + reset_time) AT TIME ZONE 'Asia/Kolkata';
  END IF;
  bd_end := bd_start + interval '1 day';

  SELECT COALESCE(MAX(token_number), 100)
    INTO max_token
  FROM public.SALEzy_orders
  WHERE store_id = NEW.store_id
    AND created_at >= bd_start
    AND created_at <  bd_end
    AND token_number IS NOT NULL;

  NEW.token_number := max_token + 1;
  IF NEW.token_number > 999 THEN
    NEW.token_number := 101;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_SALEzy_order_token ON public.SALEzy_orders;
CREATE TRIGGER trg_assign_SALEzy_order_token
  BEFORE INSERT ON public.SALEzy_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.assign_SALEzy_order_token();

-- ---------- Backfill tokens for existing rows (best effort, grouped by IST date) ----------
DO $$
DECLARE
  r record;
  bd_start timestamptz;
  bd_end   timestamptz;
  reset_time time;
  counter int;
BEGIN
  FOR r IN
    SELECT id, store_id, created_at
    FROM public.SALEzy_orders
    WHERE token_number IS NULL
    ORDER BY store_id, created_at
  LOOP
    SELECT COALESCE(business_day_reset_time, '00:00:00'::time)
      INTO reset_time
    FROM public.SALEzy_stores WHERE id = r.store_id;
    reset_time := COALESCE(reset_time, '00:00:00'::time);

    bd_start := date_trunc('day', r.created_at AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
    bd_end   := bd_start + interval '1 day';

    SELECT COALESCE(MAX(token_number), 100) + 1
      INTO counter
    FROM public.SALEzy_orders
    WHERE store_id = r.store_id
      AND created_at >= bd_start AND created_at < bd_end
      AND token_number IS NOT NULL;

    IF counter > 999 THEN counter := 101; END IF;

    UPDATE public.SALEzy_orders SET token_number = counter WHERE id = r.id;
  END LOOP;
END $$;
