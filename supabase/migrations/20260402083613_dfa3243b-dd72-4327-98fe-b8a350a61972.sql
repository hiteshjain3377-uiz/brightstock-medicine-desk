CREATE POLICY "Allow public select on super_admin_settings"
ON public.super_admin_settings
FOR SELECT
USING (true);