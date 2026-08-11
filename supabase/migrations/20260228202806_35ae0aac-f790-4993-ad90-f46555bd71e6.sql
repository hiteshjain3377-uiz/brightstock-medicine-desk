
ALTER TABLE public.stores
ADD COLUMN catalog_link_password text DEFAULT NULL,
ADD COLUMN inventory_link_password text DEFAULT NULL;
