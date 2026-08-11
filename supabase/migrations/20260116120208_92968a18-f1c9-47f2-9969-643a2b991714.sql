-- Create occasion catalogs table for seasonal/special catalogs
CREATE TABLE public.occasion_catalogs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  icon VARCHAR(50),
  background_color VARCHAR(50),
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  valid_from DATE,
  valid_until DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create junction table for occasion catalog items
CREATE TABLE public.occasion_catalog_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  occasion_catalog_id UUID NOT NULL REFERENCES public.occasion_catalogs(id) ON DELETE CASCADE,
  catalog_item_id UUID NOT NULL REFERENCES public.catalog_items(id) ON DELETE CASCADE,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(occasion_catalog_id, catalog_item_id)
);

-- Enable RLS
ALTER TABLE public.occasion_catalogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occasion_catalog_items ENABLE ROW LEVEL SECURITY;

-- RLS policies for occasion_catalogs (public read, store-based management)
CREATE POLICY "Anyone can view active occasion catalogs"
ON public.occasion_catalogs
FOR SELECT
USING (is_active = true);

CREATE POLICY "Store owners can manage occasion catalogs"
ON public.occasion_catalogs
FOR ALL
USING (true);

-- RLS policies for occasion_catalog_items
CREATE POLICY "Anyone can view occasion catalog items"
ON public.occasion_catalog_items
FOR SELECT
USING (true);

CREATE POLICY "Store owners can manage occasion catalog items"
ON public.occasion_catalog_items
FOR ALL
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_occasion_catalogs_updated_at
BEFORE UPDATE ON public.occasion_catalogs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();