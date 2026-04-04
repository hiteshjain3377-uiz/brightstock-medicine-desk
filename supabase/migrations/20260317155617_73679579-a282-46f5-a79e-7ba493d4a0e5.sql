CREATE OR REPLACE FUNCTION public.get_bisionn_branch_code(_branch_name text, _fallback text DEFAULT 'HQ')
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  normalized text;
  fallback_normalized text;
BEGIN
  normalized := upper(left(regexp_replace(coalesce(_branch_name, ''), '[^A-Za-z]', '', 'g'), 2));
  fallback_normalized := upper(left(regexp_replace(coalesce(_fallback, 'HQ'), '[^A-Za-z]', '', 'g'), 2));

  IF length(normalized) < 2 THEN
    normalized := fallback_normalized;
  END IF;

  IF length(normalized) < 2 THEN
    normalized := 'HQ';
  END IF;

  RETURN rpad(normalized, 2, 'X');
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_bisionn_branch_code(_branch_id uuid, _fallback text DEFAULT 'HQ')
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  branch_name text;
BEGIN
  IF _branch_id IS NULL THEN
    RETURN public.get_bisionn_branch_code(NULL, _fallback);
  END IF;

  SELECT b.name
  INTO branch_name
  FROM public.branches b
  WHERE b.id = _branch_id;

  RETURN public.get_bisionn_branch_code(branch_name, _fallback);
END;
$$;

CREATE OR REPLACE FUNCTION public.generate_bisionn_access_code(_role_code text, _branch_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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

CREATE OR REPLACE FUNCTION public.ensure_bisionn_access_code_format()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.access_code := upper(coalesce(NEW.access_code, ''));

  IF NEW.access_code !~ '^B(SA|DR|BR|MG|TL|EX)[A-Z]{2}[0-9]{3}$' THEN
    RAISE EXCEPTION 'Access code must follow B[Role][Branch][Unique], e.g. BMGKL482';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_branch_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_bisionn_access_code('BR', public.get_bisionn_branch_code(NEW.name, 'HQ'));
  END IF;

  IF NEW.external_access_password IS NULL OR btrim(NEW.external_access_password) = '' THEN
    NEW.external_access_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_manager_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_bisionn_access_code('MG', public.resolve_bisionn_branch_code(NEW.branch_id, 'HQ'));
  END IF;

  IF NEW.access_password IS NULL OR btrim(NEW.access_password) = '' THEN
    NEW.access_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_store_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_bisionn_access_code('EX', public.resolve_bisionn_branch_code(NEW.branch_id, 'HQ'));
  END IF;

  IF NEW.admin_password IS NULL OR btrim(NEW.admin_password) = '' THEN
    NEW.admin_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_director_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_bisionn_access_code('DR', 'HQ');
  END IF;

  IF NEW.ticket_link_password IS NULL OR btrim(NEW.ticket_link_password) = '' THEN
    NEW.ticket_link_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_autofill_branch_access_code ON public.branches;
CREATE TRIGGER trg_autofill_branch_access_code
BEFORE INSERT ON public.branches
FOR EACH ROW
EXECUTE FUNCTION public.autofill_branch_access_code();

DROP TRIGGER IF EXISTS trg_validate_branch_access_code ON public.branches;
CREATE TRIGGER trg_validate_branch_access_code
BEFORE INSERT OR UPDATE OF access_code ON public.branches
FOR EACH ROW
EXECUTE FUNCTION public.ensure_bisionn_access_code_format();

DROP TRIGGER IF EXISTS trg_autofill_manager_access_code ON public.manager_external_accesses;
CREATE TRIGGER trg_autofill_manager_access_code
BEFORE INSERT ON public.manager_external_accesses
FOR EACH ROW
EXECUTE FUNCTION public.autofill_manager_access_code();

DROP TRIGGER IF EXISTS trg_validate_manager_access_code ON public.manager_external_accesses;
CREATE TRIGGER trg_validate_manager_access_code
BEFORE INSERT OR UPDATE OF access_code ON public.manager_external_accesses
FOR EACH ROW
EXECUTE FUNCTION public.ensure_bisionn_access_code_format();

DROP TRIGGER IF EXISTS trg_autofill_store_access_code ON public.stores;
CREATE TRIGGER trg_autofill_store_access_code
BEFORE INSERT ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.autofill_store_access_code();

DROP TRIGGER IF EXISTS trg_validate_store_access_code ON public.stores;
CREATE TRIGGER trg_validate_store_access_code
BEFORE INSERT OR UPDATE OF access_code ON public.stores
FOR EACH ROW
EXECUTE FUNCTION public.ensure_bisionn_access_code_format();

DROP TRIGGER IF EXISTS trg_autofill_director_access_code ON public.super_admin_settings;
CREATE TRIGGER trg_autofill_director_access_code
BEFORE INSERT OR UPDATE OF access_code, ticket_link_password ON public.super_admin_settings
FOR EACH ROW
EXECUTE FUNCTION public.autofill_director_access_code();

DROP TRIGGER IF EXISTS trg_validate_director_access_code ON public.super_admin_settings;
CREATE TRIGGER trg_validate_director_access_code
BEFORE INSERT OR UPDATE OF access_code ON public.super_admin_settings
FOR EACH ROW
EXECUTE FUNCTION public.ensure_bisionn_access_code_format();