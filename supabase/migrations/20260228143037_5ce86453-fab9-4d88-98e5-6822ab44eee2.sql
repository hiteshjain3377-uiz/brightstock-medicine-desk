-- Drop the old unique constraint that only allows one record per store per day
ALTER TABLE public.cash_register DROP CONSTRAINT IF EXISTS cash_register_store_id_date_key;

-- Ensure the composite unique constraint exists for multi-counter support
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'cash_register_store_id_date_counter_name_key'
  ) THEN
    ALTER TABLE public.cash_register 
    ADD CONSTRAINT cash_register_store_id_date_counter_name_key 
    UNIQUE (store_id, date, counter_name);
  END IF;
END $$;

-- Add counter_name to orders table for independent sales tracking per counter
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS counter_name text DEFAULT NULL;