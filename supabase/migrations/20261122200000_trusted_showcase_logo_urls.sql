ALTER TABLE public.medico_trusted_showcase
  ADD COLUMN IF NOT EXISTS logo_urls text[] NOT NULL DEFAULT '{}';
