-- ============================================================================
-- HOST BASELINE — Storage buckets (MENUfy)
-- Generated: 2026-05-17 (updated 2026-05-21)
--
-- Idempotent. Run on any Supabase project that should host MENUfy assets.
--
-- NOTE: Buckets are prefixed with `menufy-` so this project can be shared with
-- other softwares (addon1-*, salon-*, expense-*, crm-*, superadmin-*) without
-- bucket-name collisions. The migrate-to-new-host edge function writes into
-- these `menufy-*` bucket names.
--
-- If you previously ran an older version of this file that created
-- unprefixed buckets (store-logos, bills, software-logos, employee-faces),
-- delete those four buckets from the Storage dashboard after running this
-- file. They are not used by anything.
-- ============================================================================

-- Public buckets ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('menufy-store-logos',    'menufy-store-logos',    true),
  ('menufy-bills',          'menufy-bills',          true),
  ('menufy-software-logos', 'menufy-software-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Private bucket ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('menufy-employee-faces', 'menufy-employee-faces', false)
ON CONFLICT (id) DO NOTHING;


-- Public read access for public buckets -------------------------------------
DROP POLICY IF EXISTS "Public read menufy-store-logos"     ON storage.objects;
CREATE POLICY "Public read menufy-store-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menufy-store-logos');

DROP POLICY IF EXISTS "Public read menufy-bills"           ON storage.objects;
CREATE POLICY "Public read menufy-bills"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menufy-bills');

DROP POLICY IF EXISTS "Public read menufy-software-logos"  ON storage.objects;
CREATE POLICY "Public read menufy-software-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'menufy-software-logos');


-- Writable from anon/service for public buckets (MENUfy uploads use anon) ----
DROP POLICY IF EXISTS "Public write menufy-store-logos"    ON storage.objects;
CREATE POLICY "Public write menufy-store-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'menufy-store-logos')
  WITH CHECK (bucket_id = 'menufy-store-logos');

DROP POLICY IF EXISTS "Public write menufy-bills"          ON storage.objects;
CREATE POLICY "Public write menufy-bills"
  ON storage.objects FOR ALL
  USING (bucket_id = 'menufy-bills')
  WITH CHECK (bucket_id = 'menufy-bills');

DROP POLICY IF EXISTS "Public write menufy-software-logos" ON storage.objects;
CREATE POLICY "Public write menufy-software-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'menufy-software-logos')
  WITH CHECK (bucket_id = 'menufy-software-logos');


-- menufy-employee-faces: authenticated-only (service_role bypasses RLS) ------
DROP POLICY IF EXISTS "Auth read menufy-employee-faces"    ON storage.objects;
CREATE POLICY "Auth read menufy-employee-faces"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'menufy-employee-faces');

DROP POLICY IF EXISTS "Auth write menufy-employee-faces"   ON storage.objects;
CREATE POLICY "Auth write menufy-employee-faces"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'menufy-employee-faces')
  WITH CHECK (bucket_id = 'menufy-employee-faces');

-- ============================================================================
-- END BUCKETS
-- ============================================================================
