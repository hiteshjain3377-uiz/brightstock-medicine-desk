-- MEDIco: testimonials + trusted showcase tables (safe to re-run)
CREATE TABLE IF NOT EXISTS public.medico_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sub_name text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  photo_url text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_testimonials ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_testimonials TO anon, authenticated;
GRANT ALL ON public.medico_testimonials TO service_role;

DROP POLICY IF EXISTS "Public can read active testimonials" ON public.medico_testimonials;
CREATE POLICY "Public can read active testimonials"
  ON public.medico_testimonials FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE TABLE IF NOT EXISTS public.medico_trusted_showcase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  heading text NOT NULL DEFAULT 'Trusted by',
  highlight text NOT NULL DEFAULT '',
  image_url text,
  logo_urls text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_trusted_showcase
  ADD COLUMN IF NOT EXISTS logo_urls text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.medico_trusted_showcase ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_trusted_showcase TO anon, authenticated;
GRANT ALL ON public.medico_trusted_showcase TO service_role;

DROP POLICY IF EXISTS "Public can read active trusted showcase" ON public.medico_trusted_showcase;
CREATE POLICY "Public can read active trusted showcase"
  ON public.medico_trusted_showcase FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

INSERT INTO public.medico_trusted_showcase (heading, highlight, image_url, display_order)
SELECT 'Trusted by', '1,00,000+ pharmacies', '/trusted-restaurants-showcase.png', 0
WHERE NOT EXISTS (SELECT 1 FROM public.medico_trusted_showcase);

NOTIFY pgrst, 'reload schema';
