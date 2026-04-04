-- Create branches table for branch-specific external management links
CREATE TABLE IF NOT EXISTS public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  external_access_enabled BOOLEAN NOT NULL DEFAULT false,
  external_access_password TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public access to branches"
ON public.branches
FOR ALL
USING (true)
WITH CHECK (true);

CREATE TRIGGER update_branches_updated_at
BEFORE UPDATE ON public.branches
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Assign stores to an optional branch so each branch can manage its own store set
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_stores_branch_id ON public.stores(branch_id);

-- Backfill a default branch for existing stores so current data continues to work
INSERT INTO public.branches (name, slug, description, external_access_enabled)
SELECT 'Main Branch', 'main-branch', 'Default branch for existing stores', false
WHERE NOT EXISTS (
  SELECT 1 FROM public.branches WHERE slug = 'main-branch'
);

UPDATE public.stores
SET branch_id = (SELECT id FROM public.branches WHERE slug = 'main-branch' LIMIT 1)
WHERE branch_id IS NULL;

-- Keep branch assignment available on support tickets for branch-specific external views
ALTER TABLE public.support_tickets
ADD COLUMN IF NOT EXISTS branch_id UUID REFERENCES public.branches(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_support_tickets_branch_id ON public.support_tickets(branch_id);

UPDATE public.support_tickets st
SET branch_id = s.branch_id
FROM public.stores s
WHERE st.store_id = s.id
  AND st.branch_id IS NULL;