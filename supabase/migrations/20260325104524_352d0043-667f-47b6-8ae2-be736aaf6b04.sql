
CREATE OR REPLACE FUNCTION public.distribute_branch_workload(_entity_type text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  branch_ids uuid[]; branch_count integer; unassigned_ids uuid[]; item_count integer;
  base_count integer; remainder integer; state_index integer; next_index integer;
  current_position integer; base_slot integer; extra_slot integer; assigned_branch_id uuid; item_id uuid;
BEGIN
  IF _entity_type NOT IN ('support_tickets', 'contact_queries', 'synced_tickets', 'synced_leads') THEN
    RAISE EXCEPTION 'Unsupported entity type: %', _entity_type;
  END IF;
  SELECT array_agg(b.id ORDER BY b.created_at, b.id), count(*)::integer INTO branch_ids, branch_count FROM public.branches b;
  IF branch_count IS NULL OR branch_count = 0 THEN RETURN; END IF;
  INSERT INTO public.assignment_distribution_state (entity_type, last_assigned_branch_index) VALUES (_entity_type, -1) ON CONFLICT (entity_type) DO NOTHING;
  SELECT s.last_assigned_branch_index INTO state_index FROM public.assignment_distribution_state s WHERE s.entity_type = _entity_type FOR UPDATE;
  EXECUTE format('SELECT array_agg(id ORDER BY created_at, id), count(*)::integer FROM public.%I WHERE branch_id IS NULL', _entity_type) INTO unassigned_ids, item_count;
  IF item_count IS NULL OR item_count = 0 THEN RETURN; END IF;
  base_count := item_count / branch_count; remainder := item_count % branch_count;
  next_index := mod(state_index + 1 + branch_count, branch_count);
  IF base_count > 0 THEN
    FOR current_position IN 0..branch_count - 1 LOOP
      assigned_branch_id := branch_ids[current_position + 1];
      FOR base_slot IN 1..base_count LOOP
        EXIT WHEN array_length(unassigned_ids, 1) IS NULL; item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];
        EXECUTE format('UPDATE public.%I SET branch_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_branch_id, item_id;
      END LOOP;
    END LOOP;
  END IF;
  IF remainder > 0 THEN
    FOR extra_slot IN 0..remainder - 1 LOOP
      EXIT WHEN array_length(unassigned_ids, 1) IS NULL;
      current_position := mod(next_index + extra_slot, branch_count); assigned_branch_id := branch_ids[current_position + 1];
      item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)];
      EXECUTE format('UPDATE public.%I SET branch_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_branch_id, item_id;
    END LOOP;
    state_index := mod(next_index + remainder - 1, branch_count);
  END IF;
  UPDATE public.assignment_distribution_state s SET last_assigned_branch_index = state_index, updated_at = now() WHERE s.entity_type = _entity_type;
END;
$$;

CREATE OR REPLACE FUNCTION public.distribute_branch_manager_workload(_branch_id uuid, _entity_type text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  manager_ids uuid[]; manager_count integer; unassigned_ids uuid[]; item_count integer;
  base_count integer; remainder integer; state_index integer; next_index integer;
  current_position integer; base_slot integer; extra_slot integer; assigned_manager_id uuid; item_id uuid;
BEGIN
  IF _entity_type NOT IN ('support_tickets', 'contact_queries', 'synced_tickets', 'synced_leads') THEN RAISE EXCEPTION 'Unsupported: %', _entity_type; END IF;
  SELECT array_agg(m.id ORDER BY m.created_at, m.id), count(*)::integer INTO manager_ids, manager_count FROM public.manager_external_accesses m WHERE m.branch_id = _branch_id AND m.is_enabled = true;
  IF manager_count IS NULL OR manager_count = 0 THEN RETURN; END IF;
  INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index) VALUES (_branch_id, -1) ON CONFLICT (branch_id) DO NOTHING;
  SELECT s.last_assigned_manager_index INTO state_index FROM public.manager_assignment_distribution_state s WHERE s.branch_id = _branch_id FOR UPDATE;
  EXECUTE format('SELECT array_agg(id ORDER BY created_at, id), count(*)::integer FROM public.%I WHERE branch_id = $1 AND assigned_manager_access_id IS NULL', _entity_type) INTO unassigned_ids, item_count USING _branch_id;
  IF item_count IS NULL OR item_count = 0 THEN RETURN; END IF;
  base_count := item_count / manager_count; remainder := item_count % manager_count; next_index := mod(state_index + 1 + manager_count, manager_count);
  IF base_count > 0 THEN FOR current_position IN 0..manager_count - 1 LOOP assigned_manager_id := manager_ids[current_position + 1]; FOR base_slot IN 1..base_count LOOP EXIT WHEN array_length(unassigned_ids, 1) IS NULL; item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)]; EXECUTE format('UPDATE public.%I SET assigned_manager_access_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_manager_id, item_id; END LOOP; END LOOP; END IF;
  IF remainder > 0 THEN FOR extra_slot IN 0..remainder - 1 LOOP EXIT WHEN array_length(unassigned_ids, 1) IS NULL; current_position := mod(next_index + extra_slot, manager_count); assigned_manager_id := manager_ids[current_position + 1]; item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)]; EXECUTE format('UPDATE public.%I SET assigned_manager_access_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_manager_id, item_id; END LOOP; state_index := mod(next_index + remainder - 1, manager_count); ELSIF item_count > 0 THEN state_index := mod(manager_count - 1, manager_count); END IF;
  UPDATE public.manager_assignment_distribution_state s SET last_assigned_manager_index = state_index, updated_at = now() WHERE s.branch_id = _branch_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.distribute_manager_executive_workload(_manager_access_id uuid, _entity_type text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$
DECLARE
  exec_ids uuid[]; exec_count integer; unassigned_ids uuid[]; item_count integer;
  base_count integer; remainder integer; state_index integer; next_index integer;
  current_position integer; base_slot integer; extra_slot integer; assigned_exec_id uuid; item_id uuid;
BEGIN
  IF _entity_type NOT IN ('support_tickets', 'contact_queries', 'synced_tickets', 'synced_leads') THEN RAISE EXCEPTION 'Unsupported: %', _entity_type; END IF;
  SELECT array_agg(e.id ORDER BY e.created_at, e.id), count(*)::integer INTO exec_ids, exec_count FROM public.branch_executives e WHERE e.parent_manager_access_id = _manager_access_id AND e.is_enabled = true;
  IF exec_count IS NULL OR exec_count = 0 THEN RETURN; END IF;
  INSERT INTO public.executive_assignment_distribution_state (manager_access_id, last_assigned_executive_index) VALUES (_manager_access_id, -1) ON CONFLICT (manager_access_id) DO NOTHING;
  SELECT s.last_assigned_executive_index INTO state_index FROM public.executive_assignment_distribution_state s WHERE s.manager_access_id = _manager_access_id FOR UPDATE;
  EXECUTE format('SELECT array_agg(id ORDER BY created_at, id), count(*)::integer FROM public.%I WHERE assigned_manager_access_id = $1 AND assigned_executive_id IS NULL', _entity_type) INTO unassigned_ids, item_count USING _manager_access_id;
  IF item_count IS NULL OR item_count = 0 THEN RETURN; END IF;
  base_count := item_count / exec_count; remainder := item_count % exec_count; next_index := mod(state_index + 1 + exec_count, exec_count);
  IF base_count > 0 THEN FOR current_position IN 0..exec_count - 1 LOOP assigned_exec_id := exec_ids[current_position + 1]; FOR base_slot IN 1..base_count LOOP EXIT WHEN array_length(unassigned_ids, 1) IS NULL; item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)]; EXECUTE format('UPDATE public.%I SET assigned_executive_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_exec_id, item_id; END LOOP; END LOOP; END IF;
  IF remainder > 0 THEN FOR extra_slot IN 0..remainder - 1 LOOP EXIT WHEN array_length(unassigned_ids, 1) IS NULL; current_position := mod(next_index + extra_slot, exec_count); assigned_exec_id := exec_ids[current_position + 1]; item_id := unassigned_ids[1]; unassigned_ids := unassigned_ids[2:array_length(unassigned_ids, 1)]; EXECUTE format('UPDATE public.%I SET assigned_executive_id = $1, updated_at = now() WHERE id = $2', _entity_type) USING assigned_exec_id, item_id; END LOOP; state_index := mod(next_index + remainder - 1, exec_count); ELSIF item_count > 0 THEN state_index := mod(exec_count - 1, exec_count); END IF;
  UPDATE public.executive_assignment_distribution_state s SET last_assigned_executive_index = state_index, updated_at = now() WHERE s.manager_access_id = _manager_access_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_tickets() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN PERFORM public.distribute_branch_workload('synced_tickets'); RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_leads() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN PERFORM public.distribute_branch_workload('synced_leads'); RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_tickets_to_managers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN IF NEW.branch_id IS NOT NULL THEN PERFORM public.distribute_branch_manager_workload(NEW.branch_id, 'synced_tickets'); END IF; RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_leads_to_managers() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN IF NEW.branch_id IS NOT NULL THEN PERFORM public.distribute_branch_manager_workload(NEW.branch_id, 'synced_leads'); END IF; RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_tickets_to_executives() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN IF NEW.assigned_manager_access_id IS NOT NULL THEN PERFORM public.distribute_manager_executive_workload(NEW.assigned_manager_access_id, 'synced_tickets'); END IF; RETURN NULL; END; $$;
CREATE OR REPLACE FUNCTION public.trigger_distribute_synced_leads_to_executives() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$ BEGIN IF NEW.assigned_manager_access_id IS NOT NULL THEN PERFORM public.distribute_manager_executive_workload(NEW.assigned_manager_access_id, 'synced_leads'); END IF; RETURN NULL; END; $$;

CREATE OR REPLACE FUNCTION public.trigger_rebalance_branch_manager_workload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ DECLARE target_branch_id uuid; BEGIN target_branch_id := COALESCE(NEW.branch_id, OLD.branch_id); IF target_branch_id IS NOT NULL THEN
  UPDATE public.support_tickets SET assigned_manager_access_id = NULL, updated_at = now() WHERE branch_id = target_branch_id;
  UPDATE public.contact_queries SET assigned_manager_access_id = NULL, updated_at = now() WHERE branch_id = target_branch_id;
  UPDATE public.synced_tickets SET assigned_manager_access_id = NULL, updated_at = now() WHERE branch_id = target_branch_id;
  UPDATE public.synced_leads SET assigned_manager_access_id = NULL, updated_at = now() WHERE branch_id = target_branch_id;
  INSERT INTO public.manager_assignment_distribution_state (branch_id, last_assigned_manager_index) VALUES (target_branch_id, -1) ON CONFLICT (branch_id) DO UPDATE SET last_assigned_manager_index = -1, updated_at = now();
  PERFORM public.distribute_branch_manager_workload(target_branch_id, 'support_tickets'); PERFORM public.distribute_branch_manager_workload(target_branch_id, 'contact_queries');
  PERFORM public.distribute_branch_manager_workload(target_branch_id, 'synced_tickets'); PERFORM public.distribute_branch_manager_workload(target_branch_id, 'synced_leads');
END IF; RETURN NULL; END; $$;

CREATE OR REPLACE FUNCTION public.trigger_rebalance_manager_executive_workload() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $$ DECLARE target_manager_id uuid; BEGIN target_manager_id := COALESCE(NEW.parent_manager_access_id, OLD.parent_manager_access_id); IF target_manager_id IS NOT NULL THEN
  UPDATE public.support_tickets SET assigned_executive_id = NULL, updated_at = now() WHERE assigned_manager_access_id = target_manager_id;
  UPDATE public.contact_queries SET assigned_executive_id = NULL, updated_at = now() WHERE assigned_manager_access_id = target_manager_id;
  UPDATE public.synced_tickets SET assigned_executive_id = NULL, updated_at = now() WHERE assigned_manager_access_id = target_manager_id;
  UPDATE public.synced_leads SET assigned_executive_id = NULL, updated_at = now() WHERE assigned_manager_access_id = target_manager_id;
  INSERT INTO public.executive_assignment_distribution_state (manager_access_id, last_assigned_executive_index) VALUES (target_manager_id, -1) ON CONFLICT (manager_access_id) DO UPDATE SET last_assigned_executive_index = -1, updated_at = now();
  PERFORM public.distribute_manager_executive_workload(target_manager_id, 'support_tickets'); PERFORM public.distribute_manager_executive_workload(target_manager_id, 'contact_queries');
  PERFORM public.distribute_manager_executive_workload(target_manager_id, 'synced_tickets'); PERFORM public.distribute_manager_executive_workload(target_manager_id, 'synced_leads');
END IF; RETURN NULL; END; $$;

DROP TRIGGER IF EXISTS trg_distribute_synced_tickets_to_branches ON public.synced_tickets;
DROP TRIGGER IF EXISTS trg_distribute_synced_tickets_to_managers ON public.synced_tickets;
DROP TRIGGER IF EXISTS trg_distribute_synced_tickets_to_executives ON public.synced_tickets;
CREATE TRIGGER trg_distribute_synced_tickets_to_branches AFTER INSERT ON public.synced_tickets FOR EACH ROW WHEN (NEW.branch_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_tickets();
CREATE TRIGGER trg_distribute_synced_tickets_to_managers AFTER UPDATE OF branch_id ON public.synced_tickets FOR EACH ROW WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_tickets_to_managers();
CREATE TRIGGER trg_distribute_synced_tickets_to_executives AFTER UPDATE OF assigned_manager_access_id ON public.synced_tickets FOR EACH ROW WHEN (NEW.assigned_manager_access_id IS NOT NULL AND NEW.assigned_executive_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_tickets_to_executives();

DROP TRIGGER IF EXISTS trg_distribute_synced_leads_to_branches ON public.synced_leads;
DROP TRIGGER IF EXISTS trg_distribute_synced_leads_to_managers ON public.synced_leads;
DROP TRIGGER IF EXISTS trg_distribute_synced_leads_to_executives ON public.synced_leads;
CREATE TRIGGER trg_distribute_synced_leads_to_branches AFTER INSERT ON public.synced_leads FOR EACH ROW WHEN (NEW.branch_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_leads();
CREATE TRIGGER trg_distribute_synced_leads_to_managers AFTER UPDATE OF branch_id ON public.synced_leads FOR EACH ROW WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_leads_to_managers();
CREATE TRIGGER trg_distribute_synced_leads_to_executives AFTER UPDATE OF assigned_manager_access_id ON public.synced_leads FOR EACH ROW WHEN (NEW.assigned_manager_access_id IS NOT NULL AND NEW.assigned_executive_id IS NULL) EXECUTE FUNCTION public.trigger_distribute_synced_leads_to_executives();

SELECT public.distribute_branch_workload('synced_tickets');
SELECT public.distribute_branch_workload('synced_leads');
