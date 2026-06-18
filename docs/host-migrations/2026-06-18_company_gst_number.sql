-- Adds an optional company GST number to the Head Admin settings.
-- Configured in HeadAdmin Dashboard → Settings, and printed on every
-- subscription / e-invoice in the FROM block (MENUfy by Bisionn).

ALTER TABLE public.menufy_head_admin_settings
  ADD COLUMN IF NOT EXISTS company_gst_number text;
