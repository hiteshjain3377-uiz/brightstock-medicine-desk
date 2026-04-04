ALTER TABLE public.branches
ADD COLUMN IF NOT EXISTS manager_name text;