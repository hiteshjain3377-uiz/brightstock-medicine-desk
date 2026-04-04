
ALTER TABLE public.synced_stores ADD COLUMN IF NOT EXISTS created_from_hierarchy boolean DEFAULT false;
ALTER TABLE public.synced_stores ADD COLUMN IF NOT EXISTS created_by_level text DEFAULT NULL;
ALTER TABLE public.synced_stores ADD COLUMN IF NOT EXISTS created_by_id text DEFAULT NULL;

ALTER TABLE public.synced_tickets ADD COLUMN IF NOT EXISTS created_from_hierarchy boolean DEFAULT false;
ALTER TABLE public.synced_tickets ADD COLUMN IF NOT EXISTS created_by_level text DEFAULT NULL;
ALTER TABLE public.synced_tickets ADD COLUMN IF NOT EXISTS created_by_id text DEFAULT NULL;

ALTER TABLE public.synced_leads ADD COLUMN IF NOT EXISTS created_from_hierarchy boolean DEFAULT false;
ALTER TABLE public.synced_leads ADD COLUMN IF NOT EXISTS created_by_level text DEFAULT NULL;
ALTER TABLE public.synced_leads ADD COLUMN IF NOT EXISTS created_by_id text DEFAULT NULL;
