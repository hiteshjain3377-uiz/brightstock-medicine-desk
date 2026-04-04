CREATE OR REPLACE FUNCTION public.generate_store_access_code(_store_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefix text;
  candidate text;
  suffix text;
  attempts integer := 0;
BEGIN
  prefix := upper(left(regexp_replace(coalesce(_store_name, ''), '[^A-Za-z]', '', 'g'), 3));

  IF length(prefix) = 0 THEN
    prefix := 'STR';
  END IF;

  prefix := rpad(prefix, 3, 'X');

  LOOP
    suffix := lpad(floor(random() * 1000)::text, 3, '0');
    candidate := prefix || suffix;

    IF NOT EXISTS (
      SELECT 1
      FROM public.stores
      WHERE access_code = candidate
    ) THEN
      RETURN candidate;
    END IF;

    attempts := attempts + 1;
    IF attempts >= 5000 THEN
      RAISE EXCEPTION 'Unable to generate a unique store access code for store %', _store_name;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_store_access_code()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_store_access_code(NEW.name);
  END IF;

  IF NEW.admin_password IS NULL OR btrim(NEW.admin_password) = '' THEN
    NEW.admin_password := NEW.access_code;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validate_store_access_code ON public.stores;