ALTER TABLE public.synced_transactions ADD COLUMN IF NOT EXISTS payment_status text DEFAULT 'pending';

-- Update existing rows: use payment_method as payment_status if it looks like a status
UPDATE public.synced_transactions 
SET payment_status = payment_method 
WHERE payment_method IN ('approved', 'completed', 'paid', 'pending', 'rejected', 'cancelled');