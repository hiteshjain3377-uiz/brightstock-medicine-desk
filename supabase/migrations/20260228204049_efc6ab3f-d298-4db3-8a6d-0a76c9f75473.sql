
ALTER TABLE public.stores
ADD COLUMN orders_link_password text DEFAULT NULL,
ADD COLUMN operations_link_password text DEFAULT NULL;
