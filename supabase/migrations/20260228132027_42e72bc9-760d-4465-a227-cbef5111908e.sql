
-- Add counter/cashier tracking to cash_register
ALTER TABLE public.cash_register 
ADD COLUMN counter_name TEXT NOT NULL DEFAULT 'Counter 1',
ADD COLUMN cashier_name TEXT;
