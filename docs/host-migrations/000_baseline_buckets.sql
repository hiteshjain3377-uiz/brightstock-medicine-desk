-- ============================================================================
-- HOST BASELINE — Storage buckets (SALEzy)
-- Generated: 2026-05-17 (updated 2026-05-21)
--
-- Idempotent. Run on any Supabase project that should host SALEzy assets.
--
-- NOTE: Buckets are prefixed with `SALEzy-` so this project can be shared with
-- other softwares (addon1-*, salon-*, expense-*, crm-*, superadmin-*) without
-- bucket-name collisions. The migrate-to-new-host edge function writes into
-- these `SALEzy-*` bucket names.
--
-- If you previously ran an older version of this file that created
-- unprefixed buckets (store-logos, bills, software-logos, employee-faces),
-- delete those four buckets from the Storage dashboard after running this
-- file. They are not used by anything.
-- ============================================================================

-- Public buckets ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('SALEzy-store-logos',    'SALEzy-store-logos',    true),
  ('SALEzy-bills',          'SALEzy-bills',          true),
  ('SALEzy-software-logos', 'SALEzy-software-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Private bucket ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('SALEzy-employee-faces', 'SALEzy-employee-faces', false)
ON CONFLICT (id) DO NOTHING;


-- Public read access for public buckets -------------------------------------
DROP POLICY IF EXISTS "Public read SALEzy-store-logos"     ON storage.objects;
CREATE POLICY "Public read SALEzy-store-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'SALEzy-store-logos');

DROP POLICY IF EXISTS "Public read SALEzy-bills"           ON storage.objects;
CREATE POLICY "Public read SALEzy-bills"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'SALEzy-bills');

DROP POLICY IF EXISTS "Public read SALEzy-software-logos"  ON storage.objects;
CREATE POLICY "Public read SALEzy-software-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'SALEzy-software-logos');


-- Writable from anon/service for public buckets (SALEzy uploads use anon) ----
DROP POLICY IF EXISTS "Public write SALEzy-store-logos"    ON storage.objects;
CREATE POLICY "Public write SALEzy-store-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'SALEzy-store-logos')
  WITH CHECK (bucket_id = 'SALEzy-store-logos');

DROP POLICY IF EXISTS "Public write SALEzy-bills"          ON storage.objects;
CREATE POLICY "Public write SALEzy-bills"
  ON storage.objects FOR ALL
  USING (bucket_id = 'SALEzy-bills')
  WITH CHECK (bucket_id = 'SALEzy-bills');

DROP POLICY IF EXISTS "Public write SALEzy-software-logos" ON storage.objects;
CREATE POLICY "Public write SALEzy-software-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'SALEzy-software-logos')
  WITH CHECK (bucket_id = 'SALEzy-software-logos');


-- SALEzy-employee-faces: authenticated-only (service_role bypasses RLS) ------
DROP POLICY IF EXISTS "Auth read SALEzy-employee-faces"    ON storage.objects;
CREATE POLICY "Auth read SALEzy-employee-faces"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'SALEzy-employee-faces');

DROP POLICY IF EXISTS "Auth write SALEzy-employee-faces"   ON storage.objects;
CREATE POLICY "Auth write SALEzy-employee-faces"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'SALEzy-employee-faces')
  WITH CHECK (bucket_id = 'SALEzy-employee-faces');

-- ============================================================================
-- END BUCKETS
-- ============================================================================
