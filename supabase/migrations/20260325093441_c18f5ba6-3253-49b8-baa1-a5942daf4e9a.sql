
-- ═══════════════════════════════════════════════════════
-- LEVEL 1: Distribute new tickets/leads to BRANCHES
-- ═══════════════════════════════════════════════════════

-- When a new ticket is inserted (with no branch), distribute to branches
CREATE TRIGGER trg_distribute_tickets_to_branches
  AFTER INSERT ON public.support_tickets
  FOR EACH ROW
  WHEN (NEW.branch_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_support_tickets();

-- When a new lead is inserted (with no branch), distribute to branches
CREATE TRIGGER trg_distribute_queries_to_branches
  AFTER INSERT ON public.contact_queries
  FOR EACH ROW
  WHEN (NEW.branch_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_contact_queries();

-- ═══════════════════════════════════════════════════════
-- LEVEL 2: Distribute branch-assigned tickets/leads to MANAGERS
-- ═══════════════════════════════════════════════════════

-- When a ticket gets a branch_id assigned, distribute to managers in that branch
CREATE TRIGGER trg_distribute_tickets_to_managers
  AFTER UPDATE OF branch_id ON public.support_tickets
  FOR EACH ROW
  WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_branch_manager_tickets();

-- When a lead gets a branch_id assigned, distribute to managers in that branch
CREATE TRIGGER trg_distribute_queries_to_managers
  AFTER UPDATE OF branch_id ON public.contact_queries
  FOR EACH ROW
  WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_branch_manager_queries();

-- ═══════════════════════════════════════════════════════
-- LEVEL 3: Distribute manager-assigned tickets/leads to EXECUTIVES
-- ═══════════════════════════════════════════════════════

-- When a ticket gets a manager assigned, distribute to executives under that manager
CREATE TRIGGER trg_distribute_tickets_to_executives
  AFTER UPDATE OF assigned_manager_access_id ON public.support_tickets
  FOR EACH ROW
  WHEN (NEW.assigned_manager_access_id IS NOT NULL AND NEW.assigned_executive_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_manager_executive_tickets();

-- When a lead gets a manager assigned, distribute to executives under that manager
CREATE TRIGGER trg_distribute_queries_to_executives
  AFTER UPDATE OF assigned_manager_access_id ON public.contact_queries
  FOR EACH ROW
  WHEN (NEW.assigned_manager_access_id IS NOT NULL AND NEW.assigned_executive_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_manager_executive_queries();

-- ═══════════════════════════════════════════════════════
-- STORE DISTRIBUTION: Distribute new stores to BRANCHES
-- ═══════════════════════════════════════════════════════

CREATE TRIGGER trg_distribute_stores_to_branches
  AFTER INSERT ON public.stores
  FOR EACH ROW
  WHEN (NEW.branch_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_stores();

-- When a store gets a branch, distribute to managers in that branch
CREATE TRIGGER trg_distribute_stores_to_managers
  AFTER UPDATE OF branch_id ON public.stores
  FOR EACH ROW
  WHEN (NEW.branch_id IS NOT NULL AND NEW.assigned_manager_access_id IS NULL)
  EXECUTE FUNCTION public.trigger_distribute_branch_manager_stores();

-- ═══════════════════════════════════════════════════════
-- REBALANCE: When managers are added/removed, rebalance workload
-- ═══════════════════════════════════════════════════════

CREATE TRIGGER trg_rebalance_manager_workload_on_change
  AFTER INSERT OR DELETE OR UPDATE OF is_enabled, branch_id ON public.manager_external_accesses
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_rebalance_branch_manager_workload();

CREATE TRIGGER trg_rebalance_manager_stores_on_change
  AFTER INSERT OR DELETE OR UPDATE OF is_enabled, branch_id ON public.manager_external_accesses
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_rebalance_branch_manager_store_workload();

-- When executives are added/removed, rebalance workload
CREATE TRIGGER trg_rebalance_executive_workload_on_change
  AFTER INSERT OR DELETE OR UPDATE OF is_enabled, parent_manager_access_id ON public.branch_executives
  FOR EACH ROW
  EXECUTE FUNCTION public.trigger_rebalance_manager_executive_workload();
