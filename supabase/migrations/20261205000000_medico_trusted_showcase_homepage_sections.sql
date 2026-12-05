-- Trusted showcase + homepage sections (safe to re-run)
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

CREATE TABLE IF NOT EXISTS public.medico_homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL UNIQUE,
  is_visible boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_homepage_sections ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_homepage_sections TO anon, authenticated;
GRANT ALL ON public.medico_homepage_sections TO service_role;

DROP POLICY IF EXISTS "Public can read homepage sections" ON public.medico_homepage_sections;
CREATE POLICY "Public can read homepage sections"
  ON public.medico_homepage_sections FOR SELECT
  TO anon, authenticated
  USING (true);

INSERT INTO public.medico_homepage_sections (section_key, is_visible, display_order)
VALUES ('trusted', true, 1), ('testimonials', true, 2)
ON CONFLICT (section_key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
