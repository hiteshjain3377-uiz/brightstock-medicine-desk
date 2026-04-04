CREATE TABLE IF NOT EXISTS public.contact_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone_number TEXT NOT NULL,
  city TEXT NOT NULL,
  business_name TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_queries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit contact queries"
ON public.contact_queries
FOR INSERT
TO public
WITH CHECK (true);

CREATE POLICY "Anyone can read contact queries"
ON public.contact_queries
FOR SELECT
TO public
USING (true);

CREATE POLICY "Anyone can update contact queries"
ON public.contact_queries
FOR UPDATE
TO public
USING (true)
WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_contact_queries_created_at ON public.contact_queries(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_queries_status ON public.contact_queries(status);
CREATE INDEX IF NOT EXISTS idx_contact_queries_email ON public.contact_queries(email);

DROP TRIGGER IF EXISTS update_contact_queries_updated_at ON public.contact_queries;
CREATE TRIGGER update_contact_queries_updated_at
BEFORE UPDATE ON public.contact_queries
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();