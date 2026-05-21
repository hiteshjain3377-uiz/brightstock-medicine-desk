-- =============================================================================
-- Phase 4 — Per-software auth isolation: MENUfy scaffold
-- =============================================================================
-- Run this in the NEW project (tgvnfnsrmbupoginoyqm) SQL editor AFTER Phase 3
-- cutover. Idempotent — safe to re-run.
--
-- What this does:
--   1. Creates `menufy_app_role` enum with three values: head_admin,
--      store_admin, employee.
--   2. Creates `menufy_profiles` (1:1 with auth.users for MENUfy members).
--   3. Creates `menufy_user_roles` (many-to-many, the ONLY source of truth
--      for roles — never store roles on profiles).
--   4. Creates `public.has_menufy_role(uuid, menufy_app_role)` security-definer
--      function — use this in every menufy_* RLS policy to avoid recursion.
--   5. Adds `handle_new_menufy_user` trigger that creates a `menufy_profiles`
--      row when an auth.users row is inserted with raw_user_meta_data->>'app'
--      = 'menufy'. (No-op for users that belong to other softwares.)
--   6. RLS on the two new tables.
--
-- What this DOES NOT do (intentional — keeps current login flows working):
--   - Does NOT rewrite existing menufy_* table RLS to require a
--     menufy_profiles row. Today MENUfy auth still uses access_code +
--     admin_password via the `verify-head-admin-login` edge function and the
--     menufy_stores table; no rows exist in auth.users for store admins yet.
--   - Does NOT migrate any current admin/employee to Supabase Auth. That is
--     a separate, opt-in future migration.
--
-- Next sibling softwares (superadmin_*, addon1_*, expense_*, crm_*) follow
-- the exact same pattern with their own prefix.
-- =============================================================================

-- 1. Enum -----------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'menufy_app_role') THEN
    CREATE TYPE public.menufy_app_role AS ENUM ('head_admin', 'store_admin', 'employee');
  END IF;
END$$;

-- 1b. updated_at helper (create if missing — new host project may not have it)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Profiles -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.menufy_profiles (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  email        text,
  store_id     uuid, -- nullable: head_admin has no single store
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS menufy_profiles_store_id_idx
  ON public.menufy_profiles(store_id);

ALTER TABLE public.menufy_profiles ENABLE ROW LEVEL SECURITY;

-- updated_at trigger (reuses existing public.update_updated_at_column)
DROP TRIGGER IF EXISTS trg_menufy_profiles_updated_at ON public.menufy_profiles;
CREATE TRIGGER trg_menufy_profiles_updated_at
  BEFORE UPDATE ON public.menufy_profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 3. User roles -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.menufy_user_roles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role       public.menufy_app_role NOT NULL,
  store_id   uuid, -- optional scope: which store this role applies to
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role, store_id)
);

CREATE INDEX IF NOT EXISTS menufy_user_roles_user_id_idx
  ON public.menufy_user_roles(user_id);

ALTER TABLE public.menufy_user_roles ENABLE ROW LEVEL SECURITY;

-- 4. has_menufy_role() ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_menufy_role(_user_id uuid, _role public.menufy_app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.menufy_user_roles
    WHERE user_id = _user_id
      AND role    = _role
  );
$$;

-- Scoped variant: has this user the given role for this store?
CREATE OR REPLACE FUNCTION public.has_menufy_role_for_store(
  _user_id uuid, _role public.menufy_app_role, _store_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.menufy_user_roles
    WHERE user_id = _user_id
      AND role    = _role
      AND (store_id IS NULL OR store_id = _store_id)
  );
$$;

-- Convenience: is this auth user a MENUfy member at all?
CREATE OR REPLACE FUNCTION public.is_menufy_member(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.menufy_profiles WHERE user_id = _user_id);
$$;

-- 5. Auto-create profile on signup ---------------------------------------
-- Only fires when the new user's metadata marks them as a MENUfy user
-- (raw_user_meta_data->>'app' = 'menufy'). Other softwares' signups are ignored.
CREATE OR REPLACE FUNCTION public.handle_new_menufy_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.raw_user_meta_data->>'app') = 'menufy' THEN
    INSERT INTO public.menufy_profiles (user_id, email, display_name, store_id)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
      NULLIF(NEW.raw_user_meta_data->>'store_id', '')::uuid
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_menufy ON auth.users;
CREATE TRIGGER on_auth_user_created_menufy
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_menufy_user();

-- 6. RLS policies for the new tables -------------------------------------

-- menufy_profiles: a user can see/update their own row; head_admin sees all.
DROP POLICY IF EXISTS "menufy_profiles_self_select"        ON public.menufy_profiles;
DROP POLICY IF EXISTS "menufy_profiles_self_update"        ON public.menufy_profiles;
DROP POLICY IF EXISTS "menufy_profiles_head_admin_select"  ON public.menufy_profiles;
DROP POLICY IF EXISTS "menufy_profiles_head_admin_all"     ON public.menufy_profiles;

CREATE POLICY "menufy_profiles_self_select"
  ON public.menufy_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "menufy_profiles_self_update"
  ON public.menufy_profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "menufy_profiles_head_admin_all"
  ON public.menufy_profiles FOR ALL TO authenticated
  USING (public.has_menufy_role(auth.uid(), 'head_admin'))
  WITH CHECK (public.has_menufy_role(auth.uid(), 'head_admin'));

-- menufy_user_roles: a user can read their own roles; only head_admin writes.
DROP POLICY IF EXISTS "menufy_user_roles_self_select"      ON public.menufy_user_roles;
DROP POLICY IF EXISTS "menufy_user_roles_head_admin_all"   ON public.menufy_user_roles;

CREATE POLICY "menufy_user_roles_self_select"
  ON public.menufy_user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "menufy_user_roles_head_admin_all"
  ON public.menufy_user_roles FOR ALL TO authenticated
  USING (public.has_menufy_role(auth.uid(), 'head_admin'))
  WITH CHECK (public.has_menufy_role(auth.uid(), 'head_admin'));

-- =============================================================================
-- Done. To future-proof a menufy_* table later, use:
--
--   USING (public.is_menufy_member(auth.uid()) AND ...store-scoped check...)
--
-- and remove the current "true / true" public policies once every login flow
-- has been migrated to Supabase Auth.
-- =============================================================================
