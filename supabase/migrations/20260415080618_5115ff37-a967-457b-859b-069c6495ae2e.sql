
-- Add currency_symbol and currency_code columns to stores
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS currency_symbol TEXT DEFAULT '₹';
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS currency_code TEXT DEFAULT 'INR';

-- Backfill existing stores: set currency_symbol based on existing currency column
UPDATE public.stores SET currency_symbol = '₹', currency_code = 'INR' WHERE currency_symbol IS NULL;
