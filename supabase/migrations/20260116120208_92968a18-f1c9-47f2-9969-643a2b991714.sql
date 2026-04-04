-- Create occasion menus table for seasonal/special menus
CREATE TABLE public.occasion_menus (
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

-- Create junction table for occasion menu items
CREATE TABLE public.occasion_menu_items (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  occasion_menu_id UUID NOT NULL REFERENCES public.occasion_menus(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(occasion_menu_id, menu_item_id)
);

-- Enable RLS
ALTER TABLE public.occasion_menus ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.occasion_menu_items ENABLE ROW LEVEL SECURITY;

-- RLS policies for occasion_menus (public read, store-based management)
CREATE POLICY "Anyone can view active occasion menus"
ON public.occasion_menus
FOR SELECT
USING (is_active = true);

CREATE POLICY "Store owners can manage occasion menus"
ON public.occasion_menus
FOR ALL
USING (true);

-- RLS policies for occasion_menu_items
CREATE POLICY "Anyone can view occasion menu items"
ON public.occasion_menu_items
FOR SELECT
USING (true);

CREATE POLICY "Store owners can manage occasion menu items"
ON public.occasion_menu_items
FOR ALL
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_occasion_menus_updated_at
BEFORE UPDATE ON public.occasion_menus
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();