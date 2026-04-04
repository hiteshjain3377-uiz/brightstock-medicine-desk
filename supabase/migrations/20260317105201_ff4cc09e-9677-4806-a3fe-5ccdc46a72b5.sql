ALTER TABLE public.contact_queries
ADD COLUMN IF NOT EXISTS lifecycle_state text NOT NULL DEFAULT 'active',
ADD COLUMN IF NOT EXISTS lead_stage text NOT NULL DEFAULT 'fresh',
ADD COLUMN IF NOT EXISTS first_contacted_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS closed_outcome text;

CREATE OR REPLACE FUNCTION public.validate_contact_query()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.name := btrim(COALESCE(NEW.name, ''));
  NEW.email := lower(btrim(COALESCE(NEW.email, '')));
  NEW.phone_number := btrim(COALESCE(NEW.phone_number, ''));
  NEW.city := btrim(COALESCE(NEW.city, ''));
  NEW.business_name := btrim(COALESCE(NEW.business_name, ''));
  NEW.message := NULLIF(btrim(COALESCE(NEW.message, '')), '');
  NEW.status := COALESCE(NULLIF(btrim(COALESCE(NEW.status, '')), ''), 'new');
  NEW.lifecycle_state := lower(COALESCE(NULLIF(btrim(COALESCE(NEW.lifecycle_state, '')), ''), 'active'));
  NEW.lead_stage := lower(COALESCE(NULLIF(btrim(COALESCE(NEW.lead_stage, '')), ''), 'fresh'));
  NEW.closed_outcome := lower(NULLIF(btrim(COALESCE(NEW.closed_outcome, '')), ''));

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

  IF NEW.lifecycle_state NOT IN ('active', 'hold', 'inactive') THEN
    RAISE EXCEPTION 'Invalid lifecycle state';
  END IF;

  IF NEW.lead_stage NOT IN ('fresh', 'contacted', 'qualified', 'demo', 'follow_up', 'negotiation', 'closed_won', 'closed_lost') THEN
    RAISE EXCEPTION 'Invalid lead stage';
  END IF;

  IF NEW.lead_stage IN ('closed_won', 'closed_lost') THEN
    IF NEW.closed_outcome IS NULL THEN
      NEW.closed_outcome := CASE
        WHEN NEW.lead_stage = 'closed_won' THEN 'won'
        ELSE 'lost'
      END;
    END IF;
    NEW.lifecycle_state := 'inactive';
  ELSIF NEW.closed_outcome IS NOT NULL THEN
    RAISE EXCEPTION 'Closed outcome can only be set when lead stage is closed_won or closed_lost';
  END IF;

  IF NEW.first_contacted_at IS NULL AND NEW.lead_stage <> 'fresh' THEN
    NEW.first_contacted_at := now();
  END IF;

  RETURN NEW;
END;
$function$;

UPDATE public.contact_queries
SET lifecycle_state = CASE
      WHEN status = 'closed' THEN 'inactive'
      ELSE 'active'
    END,
    lead_stage = CASE
      WHEN status = 'contacted' THEN 'contacted'
      WHEN status = 'closed' THEN 'closed_lost'
      WHEN status = 'reviewed' THEN 'qualified'
      ELSE 'fresh'
    END,
    first_contacted_at = CASE
      WHEN status IN ('contacted', 'closed') THEN COALESCE(first_contacted_at, updated_at, created_at)
      ELSE first_contacted_at
    END,
    closed_outcome = CASE
      WHEN status = 'closed' THEN COALESCE(closed_outcome, 'lost')
      ELSE closed_outcome
    END
WHERE lifecycle_state IS NULL
   OR lead_stage IS NULL
   OR (status IN ('contacted', 'closed') AND first_contacted_at IS NULL)
   OR (status = 'closed' AND closed_outcome IS NULL);