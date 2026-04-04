-- Add slug column to stores table for clean URLs
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS slug text UNIQUE;

-- Create function to generate slug from store name
CREATE OR REPLACE FUNCTION public.generate_store_slug()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := lower(regexp_replace(NEW.name, '[^a-zA-Z0-9]+', '-', 'g'));
    -- Ensure uniqueness by appending random suffix if needed
    WHILE EXISTS (SELECT 1 FROM stores WHERE slug = NEW.slug AND id != NEW.id) LOOP
      NEW.slug := NEW.slug || '-' || substr(md5(random()::text), 1, 4);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger to auto-generate slug
DROP TRIGGER IF EXISTS generate_store_slug_trigger ON public.stores;
CREATE TRIGGER generate_store_slug_trigger
BEFORE INSERT OR UPDATE ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.generate_store_slug();

-- Update existing stores with slugs
UPDATE public.stores SET slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) WHERE slug IS NULL;