-- ============================================================
-- RUN ONCE IN THE SHARED (HOST) PROJECT SQL EDITOR
-- Sets SALEzy Head Admin access code + password. Safe to re-run.
-- ============================================================
ALTER TABLE public.salezy_head_admin_settings
  ALTER COLUMN access_code SET DEFAULT 'SALEZY-BISIONN-008',
  ALTER COLUMN password    SET DEFAULT 'SALEZY-BISIONN-008';

UPDATE public.salezy_head_admin_settings
SET access_code = 'SALEZY-BISIONN-008',
    password    = 'SALEZY-BISIONN-008',
    updated_at  = now()
WHERE id IS NOT NULL;

INSERT INTO public.salezy_head_admin_settings (access_code, password)
SELECT 'SALEZY-BISIONN-008', 'SALEZY-BISIONN-008'
WHERE NOT EXISTS (SELECT 1 FROM public.salezy_head_admin_settings);

NOTIFY pgrst, 'reload schema';
