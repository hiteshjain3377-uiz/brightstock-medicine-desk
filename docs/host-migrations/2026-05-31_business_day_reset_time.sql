-- Add per-store daily business-day reset time (IST) to SALEzy_stores.
-- At this time each day, all analytics + cash counter aggregations roll
-- over to a new business day. Default 00:00 behaves like a normal
-- 24-hour calendar day.

ALTER TABLE public.SALEzy_stores
ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.SALEzy_stores.business_day_reset_time IS
  'Daily IST time when store analytics & cash counter data roll over to a new business day. 00:00 = calendar day.';
