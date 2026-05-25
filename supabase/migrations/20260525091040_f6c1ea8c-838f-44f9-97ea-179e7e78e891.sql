CREATE TABLE IF NOT EXISTS public.menufy_dashboard_banners (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  image_url text NOT NULL,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.menufy_dashboard_banners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active dashboard banners"
ON public.menufy_dashboard_banners FOR SELECT
USING (is_active = true);

CREATE POLICY "Anyone can view all dashboard banners (admin)"
ON public.menufy_dashboard_banners FOR SELECT
USING (true);

CREATE POLICY "Anyone can insert dashboard banners"
ON public.menufy_dashboard_banners FOR INSERT
WITH CHECK (true);

CREATE POLICY "Anyone can update dashboard banners"
ON public.menufy_dashboard_banners FOR UPDATE
USING (true);

CREATE POLICY "Anyone can delete dashboard banners"
ON public.menufy_dashboard_banners FOR DELETE
USING (true);

CREATE TRIGGER update_menufy_dashboard_banners_updated_at
BEFORE UPDATE ON public.menufy_dashboard_banners
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();