
CREATE TABLE public.head_admin_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  access_code text NOT NULL DEFAULT 'HEADADMIN2024',
  password text NOT NULL DEFAULT 'HEADADMIN2024',
  admin_name text DEFAULT 'Head Admin',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.head_admin_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read for head admin login" ON public.head_admin_settings FOR SELECT TO public USING (true);
CREATE POLICY "Allow public update for head admin settings" ON public.head_admin_settings FOR UPDATE TO public USING (true);

INSERT INTO public.head_admin_settings (access_code, password) VALUES ('HEADADMIN2024', 'HEADADMIN2024');
