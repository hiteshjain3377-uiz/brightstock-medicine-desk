ALTER TABLE public.super_admin_settings 
ADD COLUMN IF NOT EXISTS ticket_link_password text DEFAULT NULL,
ADD COLUMN IF NOT EXISTS ticket_link_enabled boolean DEFAULT false;