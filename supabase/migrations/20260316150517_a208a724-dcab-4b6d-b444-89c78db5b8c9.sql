CREATE TABLE public.manager_external_accesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  access_password TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.manager_external_accesses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to manager_external_accesses"
ON public.manager_external_accesses
FOR ALL
USING (true)
WITH CHECK (true);

CREATE TRIGGER update_manager_external_accesses_updated_at
BEFORE UPDATE ON public.manager_external_accesses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();