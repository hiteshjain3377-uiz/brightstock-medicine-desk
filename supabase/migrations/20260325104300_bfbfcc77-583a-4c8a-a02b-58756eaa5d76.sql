
ALTER TABLE public.synced_tickets
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_manager_access_id uuid REFERENCES public.manager_external_accesses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_executive_id uuid REFERENCES public.branch_executives(id) ON DELETE SET NULL;

ALTER TABLE public.synced_leads
  ADD COLUMN IF NOT EXISTS branch_id uuid REFERENCES public.branches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_manager_access_id uuid REFERENCES public.manager_external_accesses(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assigned_executive_id uuid REFERENCES public.branch_executives(id) ON DELETE SET NULL;
