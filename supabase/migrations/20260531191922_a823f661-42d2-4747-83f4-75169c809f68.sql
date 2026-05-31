ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.stores.business_day_reset_time IS 'Daily IST time when store analytics & cash counter data roll over to a new business day. Default 00:00 = calendar day.';