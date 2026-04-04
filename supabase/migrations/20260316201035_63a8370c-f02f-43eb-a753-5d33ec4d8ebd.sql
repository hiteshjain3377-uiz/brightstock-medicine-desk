-- Track branch-manager performance attribution
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS created_by_manager_access_id uuid;

ALTER TABLE public.support_tickets
ADD COLUMN IF NOT EXISTS last_replied_by_manager_access_id uuid,
ADD COLUMN IF NOT EXISTS resolved_by_manager_access_id uuid;

ALTER TABLE public.ticket_replies
ADD COLUMN IF NOT EXISTS manager_access_id uuid;

-- Add foreign keys to manager access profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'stores_created_by_manager_access_id_fkey'
  ) THEN
    ALTER TABLE public.stores
    ADD CONSTRAINT stores_created_by_manager_access_id_fkey
    FOREIGN KEY (created_by_manager_access_id)
    REFERENCES public.manager_external_accesses(id)
    ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_last_replied_by_manager_access_id_fkey'
  ) THEN
    ALTER TABLE public.support_tickets
    ADD CONSTRAINT support_tickets_last_replied_by_manager_access_id_fkey
    FOREIGN KEY (last_replied_by_manager_access_id)
    REFERENCES public.manager_external_accesses(id)
    ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'support_tickets_resolved_by_manager_access_id_fkey'
  ) THEN
    ALTER TABLE public.support_tickets
    ADD CONSTRAINT support_tickets_resolved_by_manager_access_id_fkey
    FOREIGN KEY (resolved_by_manager_access_id)
    REFERENCES public.manager_external_accesses(id)
    ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'ticket_replies_manager_access_id_fkey'
  ) THEN
    ALTER TABLE public.ticket_replies
    ADD CONSTRAINT ticket_replies_manager_access_id_fkey
    FOREIGN KEY (manager_access_id)
    REFERENCES public.manager_external_accesses(id)
    ON DELETE SET NULL;
  END IF;
END $$;

-- Indexes for branch-manager performance queries
CREATE INDEX IF NOT EXISTS idx_stores_created_by_manager_access_id
ON public.stores(created_by_manager_access_id);

CREATE INDEX IF NOT EXISTS idx_support_tickets_last_replied_by_manager_access_id
ON public.support_tickets(last_replied_by_manager_access_id);

CREATE INDEX IF NOT EXISTS idx_support_tickets_resolved_by_manager_access_id
ON public.support_tickets(resolved_by_manager_access_id);

CREATE INDEX IF NOT EXISTS idx_ticket_replies_manager_access_id
ON public.ticket_replies(manager_access_id);