DROP POLICY IF EXISTS "Anyone can read the barcode catalog" ON public.barcode_catalog;
REVOKE SELECT ON public.barcode_catalog FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.lookup_barcode_catalog(_barcode text)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT item_name FROM public.barcode_catalog
  WHERE _barcode IS NOT NULL AND length(btrim(_barcode)) BETWEEN 1 AND 64
    AND lower(barcode) = lower(btrim(_barcode))
  LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.lookup_barcode_catalog(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lookup_barcode_catalog(text) TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Store logos are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Software logos are publicly accessible" ON storage.objects;