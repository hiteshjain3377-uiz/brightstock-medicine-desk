-- Add logo_url column to stores table
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Create storage bucket for store logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('store-logos', 'store-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Create storage policies for store logos
CREATE POLICY "Store logos are publicly accessible"
ON storage.objects FOR SELECT
USING (bucket_id = 'store-logos');

CREATE POLICY "Anyone can upload store logos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'store-logos');

CREATE POLICY "Anyone can update store logos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'store-logos');

CREATE POLICY "Anyone can delete store logos"
ON storage.objects FOR DELETE
USING (bucket_id = 'store-logos');