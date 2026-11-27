-- MEDIco Local storage access rules. Create the two buckets first (see README).
-- Public can open individual files by URL; uploads only through the verified
-- medicolocal-upload-public-asset server function. No listing, no browser writes.
-- Public bucket direct URLs do not require a SELECT policy on storage.objects.
-- Intentionally no SELECT or write policy: browsers cannot list or modify files.
-- If reapplying, remove only this product's prior policy, never other products'.
DROP POLICY IF EXISTS "medicolocal public read website assets" ON storage.objects;
