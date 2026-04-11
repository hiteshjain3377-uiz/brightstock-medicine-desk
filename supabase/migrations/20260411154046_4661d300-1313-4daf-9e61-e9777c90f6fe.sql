INSERT INTO storage.buckets (id, name, public) VALUES ('software-logos', 'software-logos', true);

CREATE POLICY "Anyone can view software logos"
ON storage.objects FOR SELECT
USING (bucket_id = 'software-logos');

CREATE POLICY "Anyone can upload software logos"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'software-logos');

CREATE POLICY "Anyone can update software logos"
ON storage.objects FOR UPDATE
USING (bucket_id = 'software-logos');

CREATE POLICY "Anyone can delete software logos"
ON storage.objects FOR DELETE
USING (bucket_id = 'software-logos');