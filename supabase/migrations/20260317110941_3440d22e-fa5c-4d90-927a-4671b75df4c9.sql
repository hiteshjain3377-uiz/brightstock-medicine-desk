ALTER TABLE public.contact_queries
ADD COLUMN IF NOT EXISTS interest_percentage integer NOT NULL DEFAULT 15,
ADD COLUMN IF NOT EXISTS interest_updated_at timestamp with time zone,
ADD COLUMN IF NOT EXISTS last_comment_preview text;

CREATE TABLE IF NOT EXISTS public.contact_query_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id uuid NOT NULL REFERENCES public.contact_queries(id) ON DELETE CASCADE,
  comment_text text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_query_comments ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'contact_query_comments' AND policyname = 'Anyone can read contact query comments'
  ) THEN
    CREATE POLICY "Anyone can read contact query comments"
    ON public.contact_query_comments
    FOR SELECT
    USING (true);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'contact_query_comments' AND policyname = 'Anyone can insert contact query comments'
  ) THEN
    CREATE POLICY "Anyone can insert contact query comments"
    ON public.contact_query_comments
    FOR INSERT
    WITH CHECK (true);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_contact_query_comments_query_created_at
ON public.contact_query_comments(query_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.sync_contact_query_comment_preview()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.contact_queries
    SET last_comment_preview = NEW.comment_text,
        updated_at = now()
    WHERE id = NEW.query_id;
    RETURN NEW;
  END IF;

  IF TG_OP = 'DELETE' THEN
    UPDATE public.contact_queries
    SET last_comment_preview = (
      SELECT comment_text
      FROM public.contact_query_comments
      WHERE query_id = OLD.query_id
      ORDER BY created_at DESC
      LIMIT 1
    ),
    updated_at = now()
    WHERE id = OLD.query_id;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS sync_contact_query_comment_preview_on_insert ON public.contact_query_comments;
CREATE TRIGGER sync_contact_query_comment_preview_on_insert
AFTER INSERT ON public.contact_query_comments
FOR EACH ROW
EXECUTE FUNCTION public.sync_contact_query_comment_preview();

DROP TRIGGER IF EXISTS sync_contact_query_comment_preview_on_delete ON public.contact_query_comments;
CREATE TRIGGER sync_contact_query_comment_preview_on_delete
AFTER DELETE ON public.contact_query_comments
FOR EACH ROW
EXECUTE FUNCTION public.sync_contact_query_comment_preview();

CREATE OR REPLACE FUNCTION public.validate_contact_query()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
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
  NEW.last_comment_preview := NULLIF(btrim(COALESCE(NEW.last_comment_preview, '')), '');
  NEW.interest_percentage := COALESCE(NEW.interest_percentage, 15);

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

  IF NEW.last_comment_preview IS NOT NULL AND length(NEW.last_comment_preview) > 1000 THEN
    RAISE EXCEPTION 'Comment preview must be 1000 characters or less';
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

  IF NEW.interest_percentage < 0 OR NEW.interest_percentage > 100 THEN
    RAISE EXCEPTION 'Interest percentage must be between 0 and 100';
  END IF;

  IF TG_OP = 'INSERT' OR NEW.interest_percentage IS DISTINCT FROM OLD.interest_percentage THEN
    NEW.interest_updated_at := now();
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
$$;

UPDATE public.contact_queries
SET interest_percentage = CASE lead_stage
  WHEN 'fresh' THEN 15
  WHEN 'contacted' THEN 30
  WHEN 'qualified' THEN 50
  WHEN 'demo' THEN 65
  WHEN 'follow_up' THEN 75
  WHEN 'negotiation' THEN 90
  WHEN 'closed_won' THEN 100
  WHEN 'closed_lost' THEN 0
  ELSE 15
END,
interest_updated_at = COALESCE(interest_updated_at, now())
WHERE interest_percentage IS NULL;