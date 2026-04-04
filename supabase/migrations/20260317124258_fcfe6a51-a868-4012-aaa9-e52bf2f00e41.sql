CREATE TABLE IF NOT EXISTS public.assignment_distribution_state (
  entity_type text PRIMARY KEY,
  last_assigned_branch_index integer NOT NULL DEFAULT -1,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT assignment_distribution_state_entity_type_check CHECK (entity_type IN ('support_tickets', 'contact_queries'))
);

ALTER TABLE public.assignment_distribution_state ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'assignment_distribution_state'
      AND policyname = 'Allow public read on assignment distribution state'
  ) THEN
    CREATE POLICY "Allow public read on assignment distribution state"
    ON public.assignment_distribution_state
    FOR SELECT
    USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'assignment_distribution_state'
      AND policyname = 'Allow public update on assignment distribution state'
  ) THEN
    CREATE POLICY "Allow public update on assignment distribution state"
    ON public.assignment_distribution_state
    FOR UPDATE
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'contact_queries'
      AND column_name = 'branch_id'
  ) THEN
    ALTER TABLE public.contact_queries
    ADD COLUMN branch_id uuid NULL REFERENCES public.branches(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_contact_queries_branch_id ON public.contact_queries(branch_id);
CREATE INDEX IF NOT EXISTS idx_contact_queries_unassigned_created_at ON public.contact_queries(created_at) WHERE branch_id IS NULL;
CREATE INDEX IF NOT EXISTS idx_support_tickets_unassigned_created_at ON public.support_tickets(created_at) WHERE branch_id IS NULL;

INSERT INTO public.assignment_distribution_state (entity_type, last_assigned_branch_index)
VALUES ('support_tickets', -1), ('contact_queries', -1)
ON CONFLICT (entity_type) DO NOTHING;

CREATE OR REPLACE FUNCTION public.distribute_branch_workload(_entity_type text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
  IF _entity_type NOT IN ('support_tickets', 'contact_queries') THEN
    RAISE EXCEPTION 'Unsupported entity type: %', _entity_type;
  END IF;

  SELECT array_agg(b.id ORDER BY b.created_at, b.id), count(*)::integer
  INTO branch_ids, branch_count
  FROM public.branches b;

  IF branch_count IS NULL OR branch_count = 0 THEN
    RETURN;
  END IF;

  INSERT INTO public.assignment_distribution_state (entity_type, last_assigned_branch_index)
  VALUES (_entity_type, -1)
  ON CONFLICT (entity_type) DO NOTHING;

  SELECT s.last_assigned_branch_index
  INTO state_index
  FROM public.assignment_distribution_state s
  WHERE s.entity_type = _entity_type
  FOR UPDATE;

  IF _entity_type = 'support_tickets' THEN
    SELECT array_agg(t.id ORDER BY t.created_at, t.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.support_tickets t
    WHERE t.branch_id IS NULL;
  ELSE
    SELECT array_agg(q.id ORDER BY q.created_at, q.id), count(*)::integer
    INTO unassigned_ids, item_count
    FROM public.contact_queries q
    WHERE q.branch_id IS NULL;
  END IF;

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

        IF _entity_type = 'support_tickets' THEN
          UPDATE public.support_tickets t
          SET branch_id = assigned_branch_id,
              updated_at = now()
          WHERE t.id = item_id;
        ELSE
          UPDATE public.contact_queries q
          SET branch_id = assigned_branch_id,
              updated_at = now()
          WHERE q.id = item_id;
        END IF;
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

      IF _entity_type = 'support_tickets' THEN
        UPDATE public.support_tickets t
        SET branch_id = assigned_branch_id,
            updated_at = now()
        WHERE t.id = item_id;
      ELSE
        UPDATE public.contact_queries q
        SET branch_id = assigned_branch_id,
            updated_at = now()
        WHERE q.id = item_id;
      END IF;
    END LOOP;

    state_index := mod(next_index + remainder - 1, branch_count);
  END IF;

  UPDATE public.assignment_distribution_state s
  SET last_assigned_branch_index = state_index,
      updated_at = now()
  WHERE s.entity_type = _entity_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_support_tickets()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.distribute_branch_workload('support_tickets');
  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_contact_queries()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.distribute_branch_workload('contact_queries');
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS distribute_support_tickets_on_insert ON public.support_tickets;
CREATE TRIGGER distribute_support_tickets_on_insert
AFTER INSERT ON public.support_tickets
FOR EACH STATEMENT
EXECUTE FUNCTION public.trigger_distribute_support_tickets();

DROP TRIGGER IF EXISTS distribute_contact_queries_on_insert ON public.contact_queries;
CREATE TRIGGER distribute_contact_queries_on_insert
AFTER INSERT ON public.contact_queries
FOR EACH STATEMENT
EXECUTE FUNCTION public.trigger_distribute_contact_queries();

SELECT public.distribute_branch_workload('support_tickets');
SELECT public.distribute_branch_workload('contact_queries');