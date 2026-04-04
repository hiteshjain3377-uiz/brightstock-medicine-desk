-- Create per-branch manager distribution state for fair round-robin continuation
CREATE TABLE IF NOT EXISTS public.manager_assignment_distribution_state (
  branch_id uuid PRIMARY KEY REFERENCES public.branches(id) ON DELETE CASCADE,
  last_assigned_manager_index integer NOT NULL DEFAULT -1,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.manager_assignment_distribution_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on manager assignment distribution state"
ON public.manager_assignment_distribution_state
FOR SELECT
USING (true);

CREATE POLICY "Allow public insert on manager assignment distribution state"
ON public.manager_assignment_distribution_state
FOR INSERT
WITH CHECK (true);

CREATE POLICY "Allow public update on manager assignment distribution state"
ON public.manager_assignment_distribution_state
FOR UPDATE
USING (true)
WITH CHECK (true);

-- Add explicit manager assignment fields for tickets and leads
ALTER TABLE public.support_tickets
ADD COLUMN IF NOT EXISTS assigned_manager_access_id uuid REFERENCES public.manager_external_accesses(id) ON DELETE SET NULL;

ALTER TABLE public.contact_queries
ADD COLUMN IF NOT EXISTS assigned_manager_access_id uuid REFERENCES public.manager_external_accesses(id) ON DELETE SET NULL;

-- Fair distribution function for manager-level workload within a branch
CREATE OR REPLACE FUNCTION public.distribute_branch_manager_workload(_branch_id uuid, _entity_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  manager_ids uuid[];
  manager_count integer;
  unassigned_ids uuid[];
  item_count integer;
  base_count integer;
  remainder integer;
  state_index integer;
  next_index integer;
  current_position integer;
  base_slot integer;
  extra_slot integer;
  assigned_manager_id uuid;
  item_id uuid;
BEGIN
  IF _entity_type NOT IN ('support_tickets', 'contact_queries') THEN
    RAISE EXCEPTION 'Unsupported entity type: %', _entity_type;
  END IF;

  SELECT array_agg(m.id ORDER BY m.created_at, m.id), count(*)::integer
  INTO manager_ids, manager_count
  FROM public.manager_external_accesses m
  WHERE m.branch_id = _branch_id
    AND m.is_enabled = true;

  IF manager_count IS NULL OR manager_count = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index)
  VALUES (_branch_id, -1)
  ON CONFLICT (branch_id) DO NOTHING;

  SELECT s.last_assigned_manager_index
  INTO state_index
  FROM public.manager_assignment_distribution_state s
  WHERE s.branch_id = _branch_id
  FOR UPDATE;

  IF _entity_type = 'support_tickets' THEN
    SELECT array_agg(t.id ORDER BY t.created_at, t.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.support_tickets t
    WHERE t.branch_id = _branch_id
      AND t.assigned_manager_access_id IS NULL;
  ELSE
    SELECT array_agg(q.id ORDER BY q.created_at, q.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.contact_queries q
    WHERE q.branch_id = _branch_id
      AND q.assigned_manager_access_id IS NULL;
  END IF;

  IF item_count IS NULL OR item_count = 0 THEN
    RETURN;
  END IF;

  base_count := item_count / manager_count;
  remainder := item_count % manager_count;
  next_index := mod(state_index + 1 + manager_count, manager_count);

  IF base_count > 0 THEN
    FOR current_position IN 0..manager_count - 1 LOOP
      assigned_manager_id := manager_ids[current_position + 1];

      FOR base_slot IN 1..base_count LOOP
        EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
        item_id := unassigned_ids[1];
        unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

        IF _entity_type = 'support_tickets' THEN
          UPDATE public.support_tickets t
          SET assigned_manager_access_id = assigned_manager_id,
              updated_at = now()
          WHERE t.id = item_id;
        ELSE
          UPDATE public.contact_queries q
          SET assigned_manager_access_id = assigned_manager_id,
              updated_at = now()
          WHERE q.id = item_id;
        END IF;
      END LOOP;
    END LOOP;
  END IF;

  IF remainder > 0 THEN
    FOR extra_slot IN 0..remainder - 1 LOOP
      EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
      current_position := mod(next_index + extra_slot, manager_count);
      assigned_manager_id := manager_ids[current_position + 1];
      item_id := unassigned_ids[1];
      unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

      IF _entity_type = 'support_tickets' THEN
        UPDATE public.support_tickets t
        SET assigned_manager_access_id = assigned_manager_id,
            updated_at = now()
        WHERE t.id = item_id;
      ELSE
        UPDATE public.contact_queries q
        SET assigned_manager_access_id = assigned_manager_id,
            updated_at = now()
        WHERE q.id = item_id;
      END IF;
    END LOOP;

    state_index := mod(next_index + remainder - 1, manager_count);
  ELSIF item_count > 0 THEN
    state_index := mod(manager_count - 1, manager_count);
  END IF;

  UPDATE public.manager_assignment_distribution_state s
  SET last_assigned_manager_index = state_index,
      updated_at = now()
  WHERE s.branch_id = _branch_id;
END;
$$;

-- Trigger functions for branch manager distribution
CREATE OR REPLACE FUNCTION public.trigger_distribute_branch_manager_tickets()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.branch_id IS NOT NULL THEN
    PERFORM public.distribute_branch_manager_workload(NEW.branch_id, 'support_tickets');
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_branch_manager_queries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.branch_id IS NOT NULL THEN
    PERFORM public.distribute_branch_manager_workload(NEW.branch_id, 'contact_queries');
  END IF;
  RETURN NULL;
END;
$$;

-- Rebalance a branch whenever manager roster changes
CREATE OR REPLACE FUNCTION public.trigger_rebalance_branch_manager_workload()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  target_branch_id uuid;
BEGIN
  target_branch_id := COALESCE(NEW.branch_id, OLD.branch_id);

  IF target_branch_id IS NOT NULL THEN
    UPDATE public.support_tickets
    SET assigned_manager_access_id = NULL,
        updated_at = now()
    WHERE branch_id = target_branch_id;

    UPDATE public.contact_queries
    SET assigned_manager_access_id = NULL,
        updated_at = now()
    WHERE branch_id = target_branch_id;

    INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index)
    VALUES (target_branch_id, -1)
    ON CONFLICT (branch_id)
    DO UPDATE SET
      last_assigned_manager_index = -1,
      updated_at = now();

    PERFORM public.distribute_branch_manager_workload(target_branch_id, 'support_tickets');
    PERFORM public.distribute_branch_manager_workload(target_branch_id, 'contact_queries');
  END IF;

  RETURN NULL;
END;
$$;

-- Install triggers safely
DROP TRIGGER IF EXISTS distribute_branch_manager_tickets_on_insert ON public.support_tickets;
CREATE TRIGGER distribute_branch_manager_tickets_on_insert
AFTER INSERT ON public.support_tickets
FOR EACH ROW
EXECUTE FUNCTION public.trigger_distribute_branch_manager_tickets();

DROP TRIGGER IF EXISTS distribute_branch_manager_tickets_on_branch_change ON public.support_tickets;
CREATE TRIGGER distribute_branch_manager_tickets_on_branch_change
AFTER UPDATE OF branch_id ON public.support_tickets
FOR EACH ROW
WHEN (NEW.branch_id IS DISTINCT FROM OLD.branch_id)
EXECUTE FUNCTION public.trigger_distribute_branch_manager_tickets();

DROP TRIGGER IF EXISTS distribute_branch_manager_queries_on_insert ON public.contact_queries;
CREATE TRIGGER distribute_branch_manager_queries_on_insert
AFTER INSERT ON public.contact_queries
FOR EACH ROW
EXECUTE FUNCTION public.trigger_distribute_branch_manager_queries();

DROP TRIGGER IF EXISTS distribute_branch_manager_queries_on_branch_change ON public.contact_queries;
CREATE TRIGGER distribute_branch_manager_queries_on_branch_change
AFTER UPDATE OF branch_id ON public.contact_queries
FOR EACH ROW
WHEN (NEW.branch_id IS DISTINCT FROM OLD.branch_id)
EXECUTE FUNCTION public.trigger_distribute_branch_manager_queries();

DROP TRIGGER IF EXISTS rebalance_branch_manager_workload_on_manager_change ON public.manager_external_accesses;
CREATE TRIGGER rebalance_branch_manager_workload_on_manager_change
AFTER INSERT OR UPDATE OF branch_id, is_enabled OR DELETE ON public.manager_external_accesses
FOR EACH ROW
EXECUTE FUNCTION public.trigger_rebalance_branch_manager_workload();

-- Backfill current branch-assigned tickets and leads into manager distribution
UPDATE public.support_tickets
SET assigned_manager_access_id = NULL
WHERE branch_id IS NOT NULL;

UPDATE public.contact_queries
SET assigned_manager_access_id = NULL
WHERE branch_id IS NOT NULL;

INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index)
SELECT id, -1
FROM public.branches
ON CONFLICT (branch_id) DO NOTHING;

SELECT public.distribute_branch_manager_workload(id, 'support_tickets')
FROM public.branches;

SELECT public.distribute_branch_manager_workload(id, 'contact_queries')
FROM public.branches;