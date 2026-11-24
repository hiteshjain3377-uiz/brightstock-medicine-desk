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
