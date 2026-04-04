ALTER TABLE public.manager_external_accesses
ADD COLUMN IF NOT EXISTS branch_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE constraint_schema = 'public'
      AND table_name = 'manager_external_accesses'
      AND constraint_name = 'manager_external_accesses_branch_id_fkey'
  ) THEN
    ALTER TABLE public.manager_external_accesses
    ADD CONSTRAINT manager_external_accesses_branch_id_fkey
    FOREIGN KEY (branch_id) REFERENCES public.branches(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_manager_external_accesses_branch_id
ON public.manager_external_accesses(branch_id);

CREATE INDEX IF NOT EXISTS idx_manager_external_accesses_branch_enabled
ON public.manager_external_accesses(branch_id, is_enabled);