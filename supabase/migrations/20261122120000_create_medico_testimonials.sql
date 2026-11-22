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
