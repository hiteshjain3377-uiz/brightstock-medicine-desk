-- Pre-defined software products
CREATE TABLE public.platform_softwares (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  description text,
  icon_name text NOT NULL DEFAULT 'Box',
  default_url text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_softwares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view platform softwares"
ON public.platform_softwares FOR SELECT
USING (true);

CREATE POLICY "Anyone can manage platform softwares"
ON public.platform_softwares FOR ALL
USING (true)
WITH CHECK (true);

-- Store-level software assignments
CREATE TABLE public.store_softwares (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  platform_software_id uuid NOT NULL REFERENCES public.platform_softwares(id) ON DELETE CASCADE,
  custom_url text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(store_id, platform_software_id)
);

ALTER TABLE public.store_softwares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can manage store softwares"
ON public.store_softwares FOR ALL
USING (true)
WITH CHECK (true);

-- Timestamp triggers
CREATE TRIGGER update_platform_softwares_updated_at
BEFORE UPDATE ON public.platform_softwares
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_store_softwares_updated_at
BEFORE UPDATE ON public.store_softwares
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();