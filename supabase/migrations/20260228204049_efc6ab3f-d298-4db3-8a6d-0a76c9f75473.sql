
ALTER TABLE public.stores
ADD COLUMN orders_link_password text DEFAULT NULL,
ADD COLUMN kitchen_link_password text DEFAULT NULL;
