CREATE OR REPLACE FUNCTION public.validate_contact_query()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.name := btrim(COALESCE(NEW.name, ''));
  NEW.email := lower(btrim(COALESCE(NEW.email, '')));
  NEW.phone_number := btrim(COALESCE(NEW.phone_number, ''));
  NEW.city := btrim(COALESCE(NEW.city, ''));
  NEW.business_name := btrim(COALESCE(NEW.business_name, ''));
  NEW.message := NULLIF(btrim(COALESCE(NEW.message, '')), '');
  NEW.status := COALESCE(NULLIF(btrim(COALESCE(NEW.status, '')), ''), 'new');

  IF length(NEW.name) < 2 OR length(NEW.name) > 100 THEN
    RAISE EXCEPTION 'Name must be between 2 and 100 characters';
  END IF;

  IF NEW.email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' OR length(NEW.email) > 255 THEN
    RAISE EXCEPTION 'Invalid email address';
  END IF;

  IF NEW.phone_number !~ '^[0-9+()\-\s]{7,20}$' THEN
    RAISE EXCEPTION 'Invalid phone number';
  END IF;

  IF length(NEW.city) < 2 OR length(NEW.city) > 80 THEN
    RAISE EXCEPTION 'City must be between 2 and 80 characters';
  END IF;

  IF length(NEW.business_name) < 2 OR length(NEW.business_name) > 120 THEN
    RAISE EXCEPTION 'Business name must be between 2 and 120 characters';
  END IF;

  IF NEW.message IS NOT NULL AND length(NEW.message) > 1000 THEN
    RAISE EXCEPTION 'Message must be 1000 characters or less';
  END IF;

  IF NEW.status NOT IN ('new', 'reviewed', 'contacted', 'closed') THEN
    RAISE EXCEPTION 'Invalid query status';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_contact_query_trigger ON public.contact_queries;
CREATE TRIGGER validate_contact_query_trigger
BEFORE INSERT OR UPDATE ON public.contact_queries
FOR EACH ROW
EXECUTE FUNCTION public.validate_contact_query();