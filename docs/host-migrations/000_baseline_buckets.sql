-- ============================================================================
-- HOST BASELINE — Storage buckets
-- Generated: 2026-05-17
--
-- Idempotent. Run on any Supabase project that should host MENUfy assets.
-- ============================================================================

-- Public buckets ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('store-logos',    'store-logos',    true),
  ('bills',          'bills',          true),
  ('software-logos', 'software-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Private bucket ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('employee-faces', 'employee-faces', false)
ON CONFLICT (id) DO NOTHING;


-- Public read access for public buckets -------------------------------------
DROP POLICY IF EXISTS "Public read store-logos"     ON storage.objects;
CREATE POLICY "Public read store-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'store-logos');

DROP POLICY IF EXISTS "Public read bills"           ON storage.objects;
CREATE POLICY "Public read bills"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'bills');

DROP POLICY IF EXISTS "Public read software-logos"  ON storage.objects;
CREATE POLICY "Public read software-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'software-logos');


-- Writable from anon/service for public buckets (MENUfy uploads use anon) ----
DROP POLICY IF EXISTS "Public write store-logos"    ON storage.objects;
CREATE POLICY "Public write store-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'store-logos')
  WITH CHECK (bucket_id = 'store-logos');

DROP POLICY IF EXISTS "Public write bills"          ON storage.objects;
CREATE POLICY "Public write bills"
  ON storage.objects FOR ALL
  USING (bucket_id = 'bills')
  WITH CHECK (bucket_id = 'bills');

DROP POLICY IF EXISTS "Public write software-logos" ON storage.objects;
CREATE POLICY "Public write software-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'software-logos')
  WITH CHECK (bucket_id = 'software-logos');


-- employee-faces: authenticated-only (service_role bypasses RLS) -------------
DROP POLICY IF EXISTS "Auth read employee-faces"    ON storage.objects;
CREATE POLICY "Auth read employee-faces"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'employee-faces');

DROP POLICY IF EXISTS "Auth write employee-faces"   ON storage.objects;
CREATE POLICY "Auth write employee-faces"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'employee-faces')
  WITH CHECK (bucket_id = 'employee-faces');

-- ============================================================================
-- END BUCKETS
-- ============================================================================
