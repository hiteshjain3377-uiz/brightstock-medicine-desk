CREATE TABLE IF NOT EXISTS public.medico_hero_banners (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_hero_banners ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'medico_hero_banners'
      AND policyname = 'Anyone can view active hero banners'
  ) THEN
    CREATE POLICY "Anyone can view active hero banners"
      ON public.medico_hero_banners
      FOR SELECT
      TO anon, authenticated
      USING (is_active = true);
  END IF;
END $$;
