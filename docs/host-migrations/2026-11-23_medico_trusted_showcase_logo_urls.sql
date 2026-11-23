-- MEDIco: Trusted By logo replacement support (safe to re-run)
ALTER TABLE public.medico_trusted_showcase
  ADD COLUMN IF NOT EXISTS logo_urls text[] NOT NULL DEFAULT '{}';

NOTIFY pgrst, 'reload schema';
