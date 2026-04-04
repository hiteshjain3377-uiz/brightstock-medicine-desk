CREATE OR REPLACE FUNCTION public.generate_bisionn_access_code(_role_code text, _branch_code text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  normalized_role text;
  normalized_branch text;
  candidate text;
  suffix text;
  attempts integer := 0;
BEGIN
  normalized_role := upper(left(regexp_replace(coalesce(_role_code, ''), '[^A-Za-z]', '', 'g'), 2));
  normalized_branch := upper(left(regexp_replace(coalesce(_branch_code, ''), '[^A-Za-z]', '', 'g'), 2));

  IF length(normalized_role) <> 2 THEN
    RAISE EXCEPTION 'Role code must contain exactly 2 letters';
  END IF;

  IF length(normalized_branch) <> 2 THEN
    RAISE EXCEPTION 'Branch code must contain exactly 2 letters';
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
    IF attempts >= 2000 THEN
      RAISE EXCEPTION 'Unable to generate a unique BISIONN access code for role % and branch %', normalized_role, normalized_branch;
    END IF;
  END LOOP;
END;
$$;