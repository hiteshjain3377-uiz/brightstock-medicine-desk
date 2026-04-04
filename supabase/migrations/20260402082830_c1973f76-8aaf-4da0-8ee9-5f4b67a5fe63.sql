CREATE POLICY "Allow public select on connected_products"
ON public.connected_products
FOR SELECT
USING (true);