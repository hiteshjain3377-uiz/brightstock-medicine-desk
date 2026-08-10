
-- Lock down legacy 'bills' bucket: remove public read/write, make private.
-- The app uses 'SALEzy-bills' on the host project; this local bucket is residual.
DROP POLICY IF EXISTS "Anyone can read bills" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload bills" ON storage.objects;
UPDATE storage.buckets SET public = false WHERE id = 'bills';

-- Remove sensitive customer tables from Realtime publication.
-- No client code subscribes to these channels; service-role/edge-function access only.
ALTER PUBLICATION supabase_realtime DROP TABLE public.customer_stamps;
ALTER PUBLICATION supabase_realtime DROP TABLE public.customer_wallet_transactions;
