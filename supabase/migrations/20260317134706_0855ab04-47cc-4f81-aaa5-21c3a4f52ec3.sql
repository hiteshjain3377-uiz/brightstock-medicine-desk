-- Dedicated pointer state for store distribution across branches
CREATE TABLE IF NOT EXISTS public.store_assignment_distribution_state (
  state_key text PRIMARY KEY DEFAULT 'stores',
  last_assigned_branch_index integer NOT NULL DEFAULT -1,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.store_assignment_distribution_state ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_assignment_distribution_state'
      AND policyname = 'Allow public read on store assignment distribution state'
  ) THEN
    CREATE POLICY "Allow public read on store assignment distribution state"
    ON public.store_assignment_distribution_state
    FOR SELECT
    USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_assignment_distribution_state'
      AND policyname = 'Allow public insert on store assignment distribution state'
  ) THEN
    CREATE POLICY "Allow public insert on store assignment distribution state"
    ON public.store_assignment_distribution_state
    FOR INSERT
    WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'store_assignment_distribution_state'
      AND policyname = 'Allow public update on store assignment distribution state'
  ) THEN
    CREATE POLICY "Allow public update on store assignment distribution state"
    ON public.store_assignment_distribution_state
    FOR UPDATE
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;

ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS assigned_manager_access_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'stores_assigned_manager_access_id_fkey'
  ) THEN
    ALTER TABLE public.stores
    ADD CONSTRAINT stores_assigned_manager_access_id_fkey
    FOREIGN KEY (assigned_manager_access_id)
    REFERENCES public.manager_external_accesses(id)
    ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_stores_branch_unassigned_manager
ON public.stores (branch_id, assigned_manager_access_id, created_at);

CREATE OR REPLACE FUNCTION public.distribute_branch_manager_stores(_branch_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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

  SELECT array_agg(st.id ORDER BY st.created_at, st.id), count(*)::integer
  INTO unassigned_ids, item_count
  FROM public.stores st
  WHERE st.branch_id = _branch_id
    AND st.assigned_manager_access_id IS NULL;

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

        UPDATE public.stores st
        SET assigned_manager_access_id = assigned_manager_id,
            updated_at = now()
        WHERE st.id = item_id;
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

      UPDATE public.stores st
      SET assigned_manager_access_id = assigned_manager_id,
          updated_at = now()
      WHERE st.id = item_id;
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

CREATE OR REPLACE FUNCTION public.distribute_store_workload()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  branch_ids uuid[];
  branch_count integer;
  unassigned_ids uuid[];
  item_count integer;
  base_count integer;
  remainder integer;
  state_index integer;
  next_index integer;
  current_position integer;
  base_slot integer;
  extra_slot integer;
  assigned_branch_id uuid;
  item_id uuid;
BEGIN
  SELECT array_agg(b.id ORDER BY b.created_at, b.id), count(*)::integer
  INTO branch_ids, branch_count
  FROM public.branches b;

  IF branch_count IS NULL OR branch_count = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.store_assignment_distribution_state (state_key, last_assigned_branch_index)
  VALUES ('stores', -1)
  ON CONFLICT (state_key) DO NOTHING;

  SELECT s.last_assigned_branch_index
  INTO state_index
  FROM public.store_assignment_distribution_state s
  WHERE s.state_key = 'stores'
  FOR UPDATE;

  SELECT array_agg(st.id ORDER BY st.created_at, st.id), count(*)::integer
  INTO unassigned_ids, item_count
  FROM public.stores st
  WHERE st.branch_id IS NULL;

  IF item_count IS NULL OR item_count = 0 THEN
    RETURN;
  END IF;

  base_count := item_count / branch_count;
  remainder := item_count % branch_count;
  next_index := mod(state_index + 1 + branch_count, branch_count);

  IF base_count > 0 THEN
    FOR current_position IN 0..branch_count - 1 LOOP
      assigned_branch_id := branch_ids[current_position + 1];

      FOR base_slot IN 1..base_count LOOP
        EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
        item_id := unassigned_ids[1];
        unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

        UPDATE public.stores st
        SET branch_id = assigned_branch_id,
            updated_at = now()
        WHERE st.id = item_id;

        PERFORM public.distribute_branch_manager_stores(assigned_branch_id);
      END LOOP;
    END LOOP;
  END IF;

  IF remainder > 0 THEN
    FOR extra_slot IN 0..remainder - 1 LOOP
      EXIT WHEN array_length(unassigned_ids, 1) IS NULL OR unassigned_ids[1] IS NULL;
      current_position := mod(next_index + extra_slot, branch_count);
      assigned_branch_id := branch_ids[current_position + 1];
      item_id := unassigned_ids[1];
      unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];

      UPDATE public.stores st
      SET branch_id = assigned_branch_id,
          updated_at = now()
      WHERE st.id = item_id;

      PERFORM public.distribute_branch_manager_stores(assigned_branch_id);
    END LOOP;

    state_index := mod(next_index + remainder - 1, branch_count);
  END IF;

  UPDATE public.store_assignment_distribution_state s
  SET last_assigned_branch_index = state_index,
      updated_at = now()
  WHERE s.state_key = 'stores';
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_stores()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.distribute_store_workload();
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_branch_manager_stores()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.branch_id IS NOT NULL THEN
    PERFORM public.distribute_branch_manager_stores(NEW.branch_id);
  END IF;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_rebalance_branch_manager_store_workload()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  target_branch_id uuid;
BEGIN
  target_branch_id := COALESCE(NEW.branch_id, OLD.branch_id);

  IF target_branch_id IS NOT NULL THEN
    UPDATE public.stores
    SET assigned_manager_access_id = NULL,
        updated_at = now()
    WHERE branch_id = target_branch_id
      AND created_by_manager_access_id IS DISTINCT FROM assigned_manager_access_id;

    INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index)
    VALUES (target_branch_id, -1)
    ON CONFLICT (branch_id)
    DO UPDATE SET
      last_assigned_manager_index = -1,
      updated_at = now();

    PERFORM public.distribute_branch_manager_stores(target_branch_id);
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS distribute_stores_after_insert ON public.stores;
CREATE TRIGGER distribute_stores_after_insert
AFTER INSERT ON public.stores
FOR EACH STATEMENT
EXECUTE FUNCTION public.trigger_distribute_stores();

DROP TRIGGER IF EXISTS distribute_stores_after_branch_unassign ON public.stores;
CREATE TRIGGER distribute_stores_after_branch_unassign
AFTER UPDATE OF branch_id ON public.stores
FOR EACH ROW
WHEN (NEW.branch_id IS NULL)
EXECUTE FUNCTION public.trigger_distribute_stores();

DROP TRIGGER IF EXISTS distribute_branch_manager_stores_after_branch_assign ON public.stores;
CREATE TRIGGER distribute_branch_manager_stores_after_branch_assign
AFTER INSERT OR UPDATE OF branch_id, assigned_manager_access_id ON public.stores
FOR EACH ROW
WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL)
EXECUTE FUNCTION public.trigger_distribute_branch_manager_stores();

DROP TRIGGER IF EXISTS rebalance_branch_manager_stores_on_manager_change ON public.manager_external_accesses;
CREATE TRIGGER rebalance_branch_manager_stores_on_manager_change
AFTER INSERT OR UPDATE OR DELETE ON public.manager_external_accesses
FOR EACH ROW
EXECUTE FUNCTION public.trigger_rebalance_branch_manager_store_workload();

UPDATE public.stores st
SET assigned_manager_access_id = st.created_by_manager_access_id
WHERE st.created_by_manager_access_id IS NOT NULL
  AND st.assigned_manager_access_id IS NULL;

SELECT public.distribute_store_workload();