
ALTER TABLE public.stores
ADD COLUMN menu_link_password text DEFAULT NULL,
ADD COLUMN inventory_link_password text DEFAULT NULL;
