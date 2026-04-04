

# Separating the Monolith into Hub (SuperAdmin) and Spoke (MENUfy Software)

## Overview

You will create two remixes of the current project. Each remix will then be pruned to keep only its relevant parts, and each will get its own Lovable Cloud backend.

---

## Side A: Hub (SuperAdmin + Hierarchy)

**Purpose**: Your internal management platform — SuperAdmin, Director, Branch, Manager, Executive dashboards.

### Routes to KEEP
- `/` (landing page — optional, or replace with a Hub-specific landing)
- `/super-admin/login`, `/super-admin/dashboard`
- `/director`, `/shared/tickets`, `/shared/tickets/:branchSlug`, `/shared/management`

### Routes to DELETE
- `/admin/*`, `/menu/:slug`, `/bill/*`, `/create-store`, `/subscription/*`, `/checkout/*`
- `/head-admin/*`
- `/cash-counter/*`, `/reserve/*`, `/loyalty-benefits`
- All `/shared/menu|inventory|orders|kitchen|accounting|reservations/*`

### Database Tables to KEEP
- `super_admin_settings`, `super_admin_otp`
- `branches`, `manager_external_accesses`, `branch_executives`
- `assignment_distribution_state`, `manager_assignment_distribution_state`, `executive_assignment_distribution_state`, `store_assignment_distribution_state`
- `connected_products`, `product_sync_logs`
- `synced_stores`, `synced_subscriptions`, `synced_transactions`, `synced_analytics`, `synced_tickets`, `synced_leads`
- `contact_queries`, `contact_query_comments` (Hub-local leads)
- `support_tickets`, `ticket_replies` (Hub-local tickets)
- `stores` (Hub-local stores created by hierarchy)
- `store_subscriptions`, `subscription_plans`, `registration_promo_codes`
- `store_registration_requests`

### Database Tables to DELETE
- `cafe_tables`, `menu_items`, `menu_categories`, `item_variants`, `item_modifiers`
- `orders`, `order_items`, `combos`, `combo_items`
- `occasion_menus`, `occasion_menu_items`
- `customers`, `discount_milestones`, `loyalty_discounts`, `promo_codes`
- `expenses`, `cash_register`, `store_counters`
- `bill_records`, `table_reservations`, `linked_stores`
- `store_admin_otp`
- `head_admin_settings`

### Edge Functions to KEEP
- `product-sync` (receives data from Spokes)
- `send-notification-email` (if used for Hub notifications)
- `send-store-otp`, `verify-store-otp` (if used for SuperAdmin OTP)

### Edge Functions to DELETE
- `receive-hierarchy-data` (this is a Spoke-side function)
- `receive-platform-order`

### Code Directories to KEEP
- `src/components/superadmin/*`
- `src/components/admin/CreateStoreDialog.tsx` (used for hierarchy store creation)
- `src/hooks/useSuperAdminAutoSync.ts` — DELETE this (Hub doesn't auto-sync to itself)
- `src/lib/hierarchy-sync.ts` — KEEP (Hub pushes to Spokes)
- `src/lib/superadmin-sync.ts` — DELETE (this is the Spoke-to-Hub push utility)

### Code Directories to DELETE
- `src/components/cafe/*`, `src/components/counter/*`, `src/components/digital-menu/*`
- `src/components/head-admin/*`
- `src/components/shared/SubscriptionInvoice.tsx` — keep if used in Hub subscription views
- `src/lib/offline-db.ts`, `src/lib/offline-sync.ts`, `src/lib/whatsapp-bill.ts`

### Storage Buckets
- Keep: `store-logos` (if used for directory)
- Delete: `bills`, `employee-faces`

---

## Side B: Spoke (MENUfy Software + HeadAdmin)

**Purpose**: The actual restaurant software — Admin/Store dashboard, digital menu, POS, kitchen, inventory, HeadAdmin.

### Routes to KEEP
- `/` (landing page)
- `/admin/login`, `/admin/dashboard`
- `/head-admin/login`, `/head-admin/dashboard`
- `/menu/:slug`, `/bill/:storeSlug/:orderNumber`
- `/create-store`, `/subscription`, `/subscription/checkout`, `/checkout/subscription`
- `/loyalty-benefits`, `/reserve/:storeSlug`
- `/cash-counter/:storeId/:counterName`
- All `/shared/menu|inventory|orders|kitchen|accounting|reservations/*`

### Routes to DELETE
- `/super-admin/login`, `/super-admin/dashboard`
- `/director`, `/shared/tickets*`, `/shared/management`

### Database Tables to KEEP
- ALL operational tables: `stores`, `menu_items`, `menu_categories`, `orders`, `order_items`, `cafe_tables`, `customers`, etc.
- `head_admin_settings`
- `store_subscriptions`, `subscription_plans`, `registration_promo_codes`
- `contact_queries`, `contact_query_comments` (local leads)
- `store_admin_otp`
- `store_counters`, `cash_register`, `expenses`
- `bill_records`, `table_reservations`, `linked_stores`
- `promo_codes`, `discount_milestones`, `loyalty_discounts`
- `combos`, `combo_items`, `occasion_menus`, `occasion_menu_items`
- `item_variants`, `item_modifiers`
- `support_tickets`, `ticket_replies` (local tickets)

### Database Tables to DELETE
- `synced_stores`, `synced_subscriptions`, `synced_transactions`, `synced_analytics`, `synced_tickets`, `synced_leads`
- `connected_products`, `product_sync_logs`
- `branches`, `manager_external_accesses`, `branch_executives`
- `assignment_distribution_state`, `manager_assignment_distribution_state`, `executive_assignment_distribution_state`, `store_assignment_distribution_state`
- `super_admin_settings`, `super_admin_otp`

### Edge Functions to KEEP
- `receive-hierarchy-data` (receives stores/tickets/leads from Hub)
- `receive-platform-order`
- `send-notification-email`, `send-store-otp`, `verify-store-otp`

### Edge Functions to DELETE
- `product-sync` (this is a Hub-side function)

### Code Directories to KEEP
- `src/components/cafe/*`, `src/components/counter/*`, `src/components/digital-menu/*`
- `src/components/head-admin/*`
- `src/components/shared/*`
- `src/lib/superadmin-sync.ts` — KEEP (pushes data to Hub)
- `src/hooks/useSuperAdminAutoSync.ts` — KEEP (auto-sync to Hub)

### Code Directories to DELETE
- `src/components/superadmin/*`
- `src/lib/hierarchy-sync.ts` — DELETE (Hub-side utility)

### Storage Buckets
- Keep all: `store-logos`, `bills`, `employee-faces`

---

## Critical Cross-Cutting Concerns

### 1. Federation API Connection
- The Spoke's HeadAdmin stores the Hub's Supabase URL + API key in `head_admin_settings` (or localStorage via `parent_integration_${storeId}`)
- The Hub's `connected_products` table stores each Spoke's API key + webhook URL
- After separation, you must update these connection configs with the NEW Supabase URLs from each project

### 2. Shared Tables (exist on BOTH sides independently)
These tables exist on both sides but with independent data:
- `stores` — Hub has hierarchy-created stores; Spoke has actual operational stores
- `contact_queries` / `contact_query_comments` — Hub has Hub-local + synced; Spoke has Spoke-local
- `support_tickets` / `ticket_replies` — same pattern
- `store_subscriptions`, `subscription_plans`, `registration_promo_codes`

### 3. Database Functions and Triggers
- **Hub keeps**: All `distribute_*` workload functions, `trigger_distribute_*`, `generate_bisionn_access_code`, `autofill_*_access_code`, `ensure_bisionn_access_code_format`, rebalance triggers
- **Spoke keeps**: `generate_store_slug`, `generate_store_access_code`, `autofill_store_access_code`, `deduct_stock_on_order`, `update_updated_at_column`, `validate_contact_query`, `sync_contact_query_comment_preview`
- **Both keep**: `update_updated_at_column`

### 4. Columns to Clean from Spoke's `stores` Table
The Spoke's `stores` table has hierarchy columns (`branch_id`, `assigned_manager_access_id`, `created_by_manager_access_id`, `created_by_executive_id`, `created_via`) — these should remain because `receive-hierarchy-data` still writes to them and the auto-sync reads them to exclude `created_via: hierarchy` records.

### 5. Shared UI Components
- `src/components/ui/*` — keep on both sides (shared design system)
- `src/components/admin/CreateStoreDialog.tsx` — keep on both (Hub uses for hierarchy creation, Spoke uses for normal creation)

---

## Step-by-Step Separation Process

### Phase 1: Preparation (before remix)
1. Document current Hub Supabase URL and Spoke Supabase URL (both will be new after remix)
2. Export any important data from the current unified database

### Phase 2: Create Two Remixes
1. Remix the project twice — name one "SuperAdmin Hub" and the other "MENUfy Software"

### Phase 3: Clean Up Hub Project
Prompt sequence for the Hub remix:
1. "Remove all restaurant operational pages and components: delete all files in `src/components/cafe/`, `src/components/counter/`, `src/components/digital-menu/`, `src/components/head-admin/`. Remove pages: AdminDashboard, AdminLogin, DigitalMenu, BillView, CreateStore, SubscriptionCheckout, SubscriptionPage, LoyaltyBenefits, EmployeeCashCounter, CustomerReservation, and all SharedMenuManagement/SharedInventoryManagement/SharedOrderManagement/SharedKitchenDisplay/SharedFinancialAccounting/SharedReservationManagement pages. Remove their routes from App.tsx. Delete `src/lib/superadmin-sync.ts`, `src/hooks/useSuperAdminAutoSync.ts`, `src/lib/offline-db.ts`, `src/lib/offline-sync.ts`, `src/lib/whatsapp-bill.ts`."
2. "Delete the `receive-hierarchy-data` and `receive-platform-order` edge functions from `supabase/functions/`."
3. "Create a database migration to drop these tables: `cafe_tables`, `menu_categories`, `menu_items`, `item_variants`, `item_modifiers`, `orders`, `order_items`, `combos`, `combo_items`, `occasion_menus`, `occasion_menu_items`, `customers`, `discount_milestones`, `loyalty_discounts`, `promo_codes`, `expenses`, `cash_register`, `store_counters`, `bill_records`, `table_reservations`, `linked_stores`, `store_admin_otp`, `head_admin_settings`, `employee-faces` storage bucket, `bills` storage bucket."
4. "Remove any broken imports or dead references across the remaining codebase."

### Phase 4: Clean Up Spoke Project
Prompt sequence for the Spoke remix:
1. "Remove all SuperAdmin and hierarchy components: delete all files in `src/components/superadmin/`. Remove pages: SuperAdminDashboard, SuperAdminLogin, SharedTicketManagement. Remove their routes from App.tsx (`/super-admin/*`, `/director`, `/shared/tickets*`, `/shared/management`). Delete `src/lib/hierarchy-sync.ts`."
2. "Delete the `product-sync` edge function from `supabase/functions/`."
3. "Create a database migration to drop these tables: `synced_stores`, `synced_subscriptions`, `synced_transactions`, `synced_analytics`, `synced_tickets`, `synced_leads`, `connected_products`, `product_sync_logs`, `branches`, `manager_external_accesses`, `branch_executives`, `assignment_distribution_state`, `manager_assignment_distribution_state`, `executive_assignment_distribution_state`, `store_assignment_distribution_state`, `super_admin_settings`, `super_admin_otp`. Also drop all `distribute_*` and `trigger_distribute_*` database functions and `generate_bisionn_access_code`, `autofill_branch_access_code`, `autofill_director_access_code`, `autofill_manager_access_code`, `autofill_executive_access_code`, `ensure_bisionn_access_code_format`, `get_bisionn_branch_code`, `resolve_bisionn_branch_code`, and all `trigger_rebalance_*` functions."
4. "Remove any broken imports or dead references across the remaining codebase."

### Phase 5: Re-establish Federation
1. In the Hub project, go to Connected Softwares and create a new product entry for MENUfy with a fresh API key
2. In the Spoke project's HeadAdmin settings, enter the Hub's NEW Supabase URL + the API key from step 1
3. Test the connection using the "Test Connection" heartbeat
4. Run a full sync from HeadAdmin to verify stores/subscriptions/tickets/leads flow correctly

### Phase 6: Verify
- Hub: SuperAdmin login works, Director portal works, synced data appears
- Spoke: Admin login works, store dashboard works, digital menu works, HeadAdmin auto-sync pushes to Hub

