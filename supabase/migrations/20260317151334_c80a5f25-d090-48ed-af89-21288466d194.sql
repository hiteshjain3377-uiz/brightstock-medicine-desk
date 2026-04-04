ALTER TABLE public.branches
ADD COLUMN IF NOT EXISTS access_code text;

ALTER TABLE public.manager_external_accesses
ADD COLUMN IF NOT EXISTS access_code text;

UPDATE public.branches
SET access_code = COALESCE(NULLIF(btrim(access_code), ''), NULLIF(btrim(external_access_password), ''), upper(regexp_replace(name, '[^A-Za-z0-9]+', '', 'g')))
WHERE access_code IS NULL OR btrim(access_code) = '';

UPDATE public.manager_external_accesses
SET access_code = COALESCE(NULLIF(btrim(access_code), ''), NULLIF(btrim(access_password), ''), upper(regexp_replace(name, '[^A-Za-z0-9]+', '', 'g')))
WHERE access_code IS NULL OR btrim(access_code) = '';

ALTER TABLE public.branches
ALTER COLUMN access_code SET NOT NULL;

ALTER TABLE public.manager_external_accesses
ALTER COLUMN access_code SET NOT NULL;