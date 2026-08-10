CREATE TABLE IF NOT EXISTS public.store_signup_gate_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  password text NOT NULL DEFAULT 'START-SALEzy',
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON public.store_signup_gate_settings TO service_role;

ALTER TABLE public.store_signup_gate_settings ENABLE ROW LEVEL SECURITY;

-- No policies: only service_role (via edge functions) can access.

INSERT INTO public.store_signup_gate_settings (password)
SELECT 'START-SALEzy'
WHERE NOT EXISTS (SELECT 1 FROM public.store_signup_gate_settings);
