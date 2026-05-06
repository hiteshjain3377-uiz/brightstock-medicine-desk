ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS membership_tier text,
  ADD COLUMN IF NOT EXISTS membership_id uuid;