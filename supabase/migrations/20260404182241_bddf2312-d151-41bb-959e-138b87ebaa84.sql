
-- Drop foreign keys on stores referencing tables being dropped
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_branch_id_fkey;
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_assigned_manager_access_id_fkey;
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_created_by_manager_access_id_fkey;
ALTER TABLE public.stores DROP CONSTRAINT IF EXISTS stores_created_by_executive_id_fkey;

-- Drop foreign keys on contact_queries referencing tables being dropped
ALTER TABLE public.contact_queries DROP CONSTRAINT IF EXISTS contact_queries_branch_id_fkey;
ALTER TABLE public.contact_queries DROP CONSTRAINT IF EXISTS contact_queries_assigned_manager_access_id_fkey;
ALTER TABLE public.contact_queries DROP CONSTRAINT IF EXISTS contact_queries_assigned_executive_id_fkey;

-- Drop Hub-only tables (CASCADE handles dependent views/triggers)
DROP TABLE IF EXISTS public.synced_stores CASCADE;
DROP TABLE IF EXISTS public.synced_subscriptions CASCADE;
DROP TABLE IF EXISTS public.synced_transactions CASCADE;
DROP TABLE IF EXISTS public.synced_analytics CASCADE;
DROP TABLE IF EXISTS public.synced_tickets CASCADE;
DROP TABLE IF EXISTS public.synced_leads CASCADE;
DROP TABLE IF EXISTS public.connected_products CASCADE;
DROP TABLE IF EXISTS public.product_sync_logs CASCADE;
DROP TABLE IF EXISTS public.executive_assignment_distribution_state CASCADE;
DROP TABLE IF EXISTS public.manager_assignment_distribution_state CASCADE;
DROP TABLE IF EXISTS public.store_assignment_distribution_state CASCADE;
DROP TABLE IF EXISTS public.assignment_distribution_state CASCADE;
DROP TABLE IF EXISTS public.branch_executives CASCADE;
DROP TABLE IF EXISTS public.manager_external_accesses CASCADE;
DROP TABLE IF EXISTS public.branches CASCADE;
DROP TABLE IF EXISTS public.super_admin_settings CASCADE;
DROP TABLE IF EXISTS public.super_admin_otp CASCADE;

-- Drop Hub-only functions (CASCADE to drop dependent triggers)
DROP FUNCTION IF EXISTS public.distribute_branch_workload(text) CASCADE;
DROP FUNCTION IF EXISTS public.distribute_branch_manager_workload(uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.distribute_branch_manager_stores(uuid) CASCADE;
DROP FUNCTION IF EXISTS public.distribute_manager_executive_workload(uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.distribute_store_workload() CASCADE;
DROP FUNCTION IF EXISTS public.generate_bisionn_access_code(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.get_bisionn_branch_code(text, text) CASCADE;
DROP FUNCTION IF EXISTS public.resolve_bisionn_branch_code(uuid, text) CASCADE;
DROP FUNCTION IF EXISTS public.ensure_bisionn_access_code_format() CASCADE;
DROP FUNCTION IF EXISTS public.autofill_branch_access_code() CASCADE;
DROP FUNCTION IF EXISTS public.autofill_director_access_code() CASCADE;
DROP FUNCTION IF EXISTS public.autofill_manager_access_code() CASCADE;
DROP FUNCTION IF EXISTS public.autofill_executive_access_code() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_stores() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_support_tickets() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_contact_queries() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_branch_manager_tickets() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_branch_manager_queries() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_branch_manager_stores() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_manager_executive_tickets() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_manager_executive_queries() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_tickets() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_leads() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_tickets_to_managers() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_leads_to_managers() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_tickets_to_executives() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_distribute_synced_leads_to_executives() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_rebalance_branch_manager_workload() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_rebalance_branch_manager_store_workload() CASCADE;
DROP FUNCTION IF EXISTS public.trigger_rebalance_manager_executive_workload() CASCADE;

-- Drop orphaned columns on stores
ALTER TABLE public.stores DROP COLUMN IF EXISTS branch_id;
ALTER TABLE public.stores DROP COLUMN IF EXISTS assigned_manager_access_id;
ALTER TABLE public.stores DROP COLUMN IF EXISTS created_by_manager_access_id;
ALTER TABLE public.stores DROP COLUMN IF EXISTS created_by_executive_id;

-- Drop orphaned columns on contact_queries
ALTER TABLE public.contact_queries DROP COLUMN IF EXISTS branch_id;
ALTER TABLE public.contact_queries DROP COLUMN IF EXISTS assigned_manager_access_id;
ALTER TABLE public.contact_queries DROP COLUMN IF EXISTS assigned_executive_id;
