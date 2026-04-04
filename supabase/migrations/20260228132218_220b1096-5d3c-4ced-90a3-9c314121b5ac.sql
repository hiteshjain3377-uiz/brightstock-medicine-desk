
-- Drop existing unique constraint on store_id,date if exists
DO $$ 
BEGIN
  -- Try to drop any existing unique index/constraint on store_id,date
  IF EXISTS (SELECT 1 FROM pg_indexes WHERE tablename = 'cash_register' AND indexdef LIKE '%store_id%date%') THEN
    DROP INDEX IF EXISTS cash_register_store_id_date_key;
    DROP INDEX IF EXISTS cash_register_store_id_date_idx;
  END IF;
EXCEPTION WHEN OTHERS THEN
  NULL;
END $$;

-- Create new unique constraint including counter_name
CREATE UNIQUE INDEX IF NOT EXISTS cash_register_store_counter_date_key 
ON public.cash_register (store_id, date, counter_name);
