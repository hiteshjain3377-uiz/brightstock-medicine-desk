
-- Create branch_executives table (mirrors manager_external_accesses structure)
CREATE TABLE public.branch_executives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id uuid REFERENCES public.branches(id) ON DELETE CASCADE,
  parent_manager_access_id uuid REFERENCES public.manager_external_accesses(id) ON DELETE CASCADE,
  name text NOT NULL,
  access_code text NOT NULL,
  access_password text NOT NULL,
  is_enabled boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.branch_executives ENABLE ROW LEVEL SECURITY;

-- RLS policies (same pattern as manager_external_accesses)
CREATE POLICY "Allow public access to branch_executives" ON public.branch_executives FOR ALL TO public USING (true) WITH CHECK (true);

-- Auto-fill access code trigger
CREATE OR REPLACE FUNCTION public.autofill_executive_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_bisionn_access_code('EX', public.resolve_bisionn_branch_code(NEW.branch_id, 'HQ'));
  END IF;

  IF NEW.access_password IS NULL OR btrim(NEW.access_password) = '' THEN
    NEW.access_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER tr_autofill_executive_access_code
  BEFORE INSERT ON public.branch_executives
  FOR EACH ROW EXECUTE FUNCTION public.autofill_executive_access_code();

-- Validate format trigger
CREATE TRIGGER tr_validate_executive_access_code
  BEFORE INSERT OR UPDATE ON public.branch_executives
  FOR EACH ROW EXECUTE FUNCTION public.ensure_bisionn_access_code_format();

-- Updated_at trigger
CREATE TRIGGER tr_update_executive_updated_at
  BEFORE UPDATE ON public.branch_executives
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Update generate_bisionn_access_code to also check branch_executives for uniqueness
CREATE OR REPLACE FUNCTION public.generate_bisionn_access_code(_role_code text, _branch_code text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $$
DECLARE
  allowed_roles constant text[] := array['SA', 'DR', 'BR', 'MG', 'TL', 'EX'];
  normalized_role text;
  normalized_branch text;
  candidate text;
  suffix text;
  attempts integer := 0;
BEGIN
  normalized_role := upper(left(regexp_replace(coalesce(_role_code, ''), '[^A-Za-z]', '', 'g'), 2));
  normalized_branch := public.get_bisionn_branch_code(_branch_code, 'HQ');

  IF normalized_role <> ALL (allowed_roles) THEN
    RAISE EXCEPTION 'Unsupported role code: %', normalized_role;
  END IF;

  LOOP
    suffix := lpad(floor(random() * 1000)::text, 3, '0');
    candidate := 'B' || normalized_role || normalized_branch || suffix;

    IF NOT EXISTS (
      SELECT 1
      FROM (
        SELECT access_code FROM public.branches
        UNION ALL
        SELECT access_code FROM public.manager_external_accesses
        UNION ALL
        SELECT access_code FROM public.branch_executives
        UNION ALL
        SELECT access_code FROM public.stores
        UNION ALL
        SELECT access_code FROM public.super_admin_settings
      ) existing_codes
      WHERE access_code = candidate
    ) THEN
      RETURN candidate;
    END IF;

    attempts := attempts + 1;
    IF attempts >= 5000 THEN
      RAISE EXCEPTION 'Unable to generate a unique BISIONN access code for role % and branch %', normalized_role, normalized_branch;
    END IF;
  END LOOP;
END;
$$;
