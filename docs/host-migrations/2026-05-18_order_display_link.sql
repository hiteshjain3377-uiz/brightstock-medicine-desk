-- Adds password field for the new Order Display shared link.
ALTER TABLE public.menufy_stores
  ADD COLUMN IF NOT EXISTS order_display_link_password text;
