ALTER TABLE public.stores
DROP COLUMN IF EXISTS accounting_enabled,
DROP COLUMN IF EXISTS accounting_link_password;