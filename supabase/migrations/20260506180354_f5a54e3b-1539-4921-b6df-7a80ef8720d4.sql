CREATE TABLE IF NOT EXISTS public.membership_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL UNIQUE,
  is_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.membership_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to membership_settings"
  ON public.membership_settings FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_membership_settings_updated_at
  BEFORE UPDATE ON public.membership_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();