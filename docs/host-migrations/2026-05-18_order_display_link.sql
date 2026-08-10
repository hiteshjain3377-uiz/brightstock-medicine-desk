-- Adds password field for the new Order Display shared link.
ALTER TABLE public.SALEzy_stores
  ADD COLUMN IF NOT EXISTS order_display_link_password text;
