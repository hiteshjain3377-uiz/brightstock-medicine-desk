
-- 1. Add assigned_executive_id to support_tickets
ALTER TABLE public.support_tickets
  ADD COLUMN IF NOT EXISTS assigned_executive_id uuid REFERENCES public.branch_executives(id) ON DELETE SET NULL;

-- 2. Add assigned_executive_id to contact_queries
ALTER TABLE public.contact_queries
  ADD COLUMN IF NOT EXISTS assigned_executive_id uuid REFERENCES public.branch_executives(id) ON DELETE SET NULL;

-- 3. Create executive assignment distribution state table
CREATE TABLE IF NOT EXISTS public.executive_assignment_distribution_state (
  manager_access_id uuid NOT NULL REFERENCES public.manager_external_accesses(id) ON DELETE CASCADE PRIMARY KEY,
  last_assigned_executive_index integer NOT NULL DEFAULT -1,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.executive_assignment_distribution_state ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow public read on executive assignment distribution state"
  ON public.executive_assignment_distribution_state FOR SELECT TO public USING (true);

CREATE POLICY "Allow public insert on executive assignment distribution state"
  ON public.executive_assignment_distribution_state FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "Allow public update on executive assignment distribution state"
  ON public.executive_assignment_distribution_state FOR UPDATE TO public USING (true) WITH CHECK (true);

-- 4. Create the distribution function
CREATE OR REPLACE FUNCTION public.distribute_manager_executive_workload(_manager_access_id uuid, _entity_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  exec_ids uuid[];
  exec_count integer;
  unassigned_ids uuid[];
  item_count integer;
  base_count integer;
  remainder integer;
  state_index integer;
  next_index integer;
  current_position integer;
  base_slot integer;
  extra_slot integer;
  assigned_exec_id uuid;
  item_id uuid;
BEGIN
  IF _entity_type NOT IN ('support_tickets', 'contact_queries') THEN
    RAISE EXCEPTION 'Unsupported entity type: %', _entity_type;
  END IF;

  -- Get all enabled executives under this manager
  SELECT array_agg(e.id ORDER BY e.created_at, e.id), count(*)::integer
  INTO exec_ids, exec_count
  FROM public.branch_executives e
  WHERE e.parent_manager_access_id = _manager_access_id
    AND e.is_enabled = true;

  IF exec_count IS NULL OR exec_count = 0 THEN
    RETURN;
  END IF;

  -- Initialize state if not exists
  INSERT INTO public.executive_assignment_distribution_state (manager_access_id, last_assigned_executive_index)
  VALUES (_manager_access_id, -1)
  ON CONFLICT (manager_access_id) DO NOTHING;

  SELECT s.last_assigned_executive_index
  INTO state_index
  FROM public.executive_assignment_distribution_state s
  WHERE s.manager_access_id = _manager_access_id
  FOR UPDATE;

  -- Get unassigned items for this manager
  IF _entity_type = 'support_tickets' THEN
    SELECT array_agg(t.id ORDER BY t.created_at, t.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.support_tickets t
    WHERE t.assigned_manager_access_id = _manager_access_id
      AND t.assigned_executive_id IS NULL;
  ELSE
    SELECT array_agg(q.id ORDER BY q.created_at, q.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.contact_queries q
    WHERE q.assigned_manager_access_id = _manager_access_id
      AND q.assigned_executive_id IS NULL;
  END IF;

  IF item_count IS NULL OR item_count = 0 THEN
    RETURN;
  END IF;

  base_count := item_count / exec_count;
  remainder := item_count % exec_count;
  next_index := mod(state_index + 1 + exec_count, exec_count);

  -- Distribute base count
  IF base_count > 0 THEN
    FOR current_position IN 0..exec_count - 1 LOOP
      assigned_exec_id := exec_ids[current_position + 1];

      FOR base_slot IN 1..base_count LOOP
        EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
        item_id := unassigned_ids[1];
        unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

        IF _entity_type = 'support_tickets' THEN
          UPDATE public.support_tickets t
          SET assigned_executive_id = assigned_exec_id,
              updated_at = now()
          WHERE t.id = item_id;
        ELSE
          UPDATE public.contact_queries q
          SET assigned_executive_id = assigned_exec_id,
              updated_at = now()
          WHERE q.id = item_id;
        END IF;
      END LOOP;
    END LOOP;
  END IF;

  -- Distribute remainder via round-robin
  IF remainder > 0 THEN
    FOR extra_slot IN 0..remainder - 1 LOOP
      EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
      current_position := mod(next_index + extra_slot, exec_count);
      assigned_exec_id := exec_ids[current_position + 1];
      item_id := unassigned_ids[1];
      unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

      IF _entity_type = 'support_tickets' THEN
        UPDATE public.support_tickets t
        SET assigned_executive_id = assigned_exec_id,
            updated_at = now()
        WHERE t.id = item_id;
      ELSE
        UPDATE public.contact_queries q
        SET assigned_executive_id = assigned_exec_id,
            updated_at = now()
        WHERE q.id = item_id;
      END IF;
    END LOOP;

    state_index := mod(next_index + remainder - 1, exec_count);
  ELSIF item_count > 0 THEN
    state_index := mod(exec_count - 1, exec_count);
  END IF;

  UPDATE public.executive_assignment_distribution_state s
  SET last_assigned_executive_index = state_index,
      updated_at = now()
  WHERE s.manager_access_id = _manager_access_id;
END;
$$;

-- 5. Trigger function: when a ticket/query gets assigned to a manager, distribute to executives
CREATE OR REPLACE FUNCTION public.trigger_distribute_manager_executive_tickets()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.assigned_manager_access_id IS NOT NULL THEN
    PERFORM public.distribute_manager_executive_workload(NEW.assigned_manager_access_id, 'support_tickets');
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_manager_executive_queries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.assigned_manager_access_id IS NOT NULL THEN
    PERFORM public.distribute_manager_executive_workload(NEW.assigned_manager_access_id, 'contact_queries');
  END IF;
  RETURN NULL;
END;
$$;

-- 6. Rebalance function: when executives are added/removed/toggled
CREATE OR REPLACE FUNCTION public.trigger_rebalance_manager_executive_workload()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target_manager_id uuid;
BEGIN
  target_manager_id := COALESCE(NEW.parent_manager_access_id, OLD.parent_manager_access_id);

  IF target_manager_id IS NOT NULL THEN
    -- Clear all executive assignments for this manager's items
    UPDATE public.support_tickets
    SET assigned_executive_id = NULL,
        updated_at = now()
    WHERE assigned_manager_access_id = target_manager_id;

    UPDATE public.contact_queries
    SET assigned_executive_id = NULL,
        updated_at = now()
    WHERE assigned_manager_access_id = target_manager_id;

    -- Reset pointer
    INSERT INTO public.executive_assignment_distribution_state (manager_access_id, last_assigned_executive_index)
    VALUES (target_manager_id, -1)
    ON CONFLICT (manager_access_id)
    DO UPDATE SET
      last_assigned_executive_index = -1,
      updated_at = now();

    -- Redistribute
    PERFORM public.distribute_manager_executive_workload(target_manager_id, 'support_tickets');
    PERFORM public.distribute_manager_executive_workload(target_manager_id, 'contact_queries');
  END IF;

  RETURN NULL;
END;
$$;

-- 7. Create triggers
CREATE TRIGGER trg_distribute_executive_tickets
  AFTER UPDATE OF assigned_manager_access_id ON public.support_tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_distribute_manager_executive_tickets();

CREATE TRIGGER trg_distribute_executive_queries
  AFTER UPDATE OF assigned_manager_access_id ON public.contact_queries
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_distribute_manager_executive_queries();

CREATE TRIGGER trg_rebalance_executive_workload
  AFTER INSERT OR UPDATE OF is_enabled, parent_manager_access_id OR DELETE ON public.branch_executives
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_rebalance_manager_executive_workload();

-- 8. Enable realtime for executive_assignment_distribution_state
ALTER PUBLICATION supabase_realtime ADD TABLE public.executive_assignment_distribution_state;
