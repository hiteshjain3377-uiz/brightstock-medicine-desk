-- 2026-09-17 — Enforce Daily Refresh Time on cash-register reports
--
-- Fixes legacy rows saved with the IST calendar date instead of the store's
-- configured business date, and prevents future inserts from being misdated.
-- Safe to re-run.

-- Included here so this repair can be run by itself. Existing values are kept.
ALTER TABLE public.salezy_stores
  ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.salezy_stores.business_day_reset_time IS
  'Daily IST time when store analytics and cash reports roll over to a new business day.';

CREATE OR REPLACE FUNCTION public.salezy_business_date_for_timestamp(
  _store_id uuid,
  _timestamp timestamptz
)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $function$
DECLARE
  _reset_time time := '00:00:00'::time;
  _local_timestamp timestamp;
BEGIN
  SELECT COALESCE(s.business_day_reset_time, '00:00:00'::time)
    INTO _reset_time
  FROM public.salezy_stores s
  WHERE s.id = _store_id;

  _local_timestamp := COALESCE(_timestamp, now()) AT TIME ZONE 'Asia/Kolkata';

  RETURN _local_timestamp::date
    - CASE WHEN _local_timestamp::time < _reset_time THEN 1 ELSE 0 END;
END;
$function$;

REVOKE ALL ON FUNCTION public.salezy_business_date_for_timestamp(uuid, timestamptz) FROM PUBLIC;

-- Move already-saved reports to the business date containing their creation
-- time. A row is skipped if that counter already has a report on the target
-- date, avoiding accidental overwrites.
WITH corrected AS (
  SELECT
    cr.id,
    public.salezy_business_date_for_timestamp(
      cr.store_id,
      COALESCE(cr.created_at, cr.closed_at, now())
    ) AS correct_date
  FROM public.salezy_cash_register cr
)
UPDATE public.salezy_cash_register cr
SET date = corrected.correct_date,
    updated_at = now()
FROM corrected
WHERE cr.id = corrected.id
  AND cr.date IS DISTINCT FROM corrected.correct_date
  AND NOT EXISTS (
    SELECT 1
    FROM public.salezy_cash_register occupied
    WHERE occupied.store_id = cr.store_id
      AND occupied.counter_name = cr.counter_name
      AND occupied.date = corrected.correct_date
      AND occupied.id <> cr.id
  );

-- Keep expense rows on the same business date as the report.
UPDATE public.salezy_counter_expenses expense
SET business_date = public.salezy_business_date_for_timestamp(
      expense.store_id,
      expense.created_at
    ),
    updated_at = now()
WHERE expense.business_date IS DISTINCT FROM
  public.salezy_business_date_for_timestamp(expense.store_id, expense.created_at);

CREATE OR REPLACE FUNCTION public.set_salezy_cash_register_business_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.date := public.salezy_business_date_for_timestamp(
    NEW.store_id,
    COALESCE(NEW.created_at, now())
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_salezy_cash_register_business_date
  ON public.salezy_cash_register;
CREATE TRIGGER trg_salezy_cash_register_business_date
  BEFORE INSERT ON public.salezy_cash_register
  FOR EACH ROW
  EXECUTE FUNCTION public.set_salezy_cash_register_business_date();