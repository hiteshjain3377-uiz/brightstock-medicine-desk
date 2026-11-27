-- ==========================================================================
-- MEDIco Local — medicolocal_ platform installation for the shared project
-- Scope: accounts/admin, Local subscriptions & licences, signup payments,
--        public website content, enquiries and support.
-- NOT included (by design): pharmacy bills, stock, batches, customers, dues,
--        cash, expenses, stock movements, bill files. They live in the
--        pharmacy computer's local medicolocal.db file.
-- Safe to re-run. Creates only medicolocal_* objects; never alters medico_,
-- menufy_, salezy_, crm_ or platform-managed objects. No DROP TABLE / DELETE.
-- ==========================================================================

-- PostgreSQL 13+ provides gen_random_uuid(); no shared extension changes needed.

-- ---------- shared helpers ----------
CREATE OR REPLACE FUNCTION public.medicolocal_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END; $$;

-- ---------- Head Admin ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_head_admin_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  access_code text NOT NULL,
  password text NOT NULL,
  admin_name text DEFAULT 'Head Admin',
  registration_fee numeric NOT NULL DEFAULT 0,
  subscription_gst_percent numeric NOT NULL DEFAULT 18,
  gst_tax_type text NOT NULL DEFAULT 'cgst_sgst',
  invoice_sac_code text NOT NULL DEFAULT '998315',
  company_name text, company_address text, company_city text, company_state text,
  company_country text, company_pincode text, company_email text, company_gst_number text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_head_admin_settings TO service_role;
ALTER TABLE public.medicolocal_head_admin_settings ENABLE ROW LEVEL SECURITY;


-- ---------- Countries & plans ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_supported_countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_name text NOT NULL,
  country_code text NOT NULL UNIQUE,
  currency_code text NOT NULL,
  currency_symbol text NOT NULL,
  currency_name text NOT NULL,
  price_step_up_percentage numeric DEFAULT 0,
  price_step_down_percentage numeric DEFAULT 0,
  final_plan_price numeric,
  states text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_supported_countries TO service_role;
ALTER TABLE public.medicolocal_supported_countries ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_key text NOT NULL UNIQUE,
  name text NOT NULL,
  duration_months integer NOT NULL CHECK (duration_months > 0),
  price numeric NOT NULL DEFAULT 0 CHECK (price >= 0),
  plan_tier text NOT NULL DEFAULT 'local' CHECK (plan_tier = 'local'),
  is_active boolean NOT NULL DEFAULT true,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT medicolocal_plans_local_only CHECK (plan_key IN ('local_3','local_6','local_12'))
);
GRANT ALL ON public.medicolocal_subscription_plans TO service_role;
ALTER TABLE public.medicolocal_subscription_plans ENABLE ROW LEVEL SECURITY;


-- Current app Local prices (INR). Existing rows are never overwritten.
INSERT INTO public.medicolocal_subscription_plans (plan_key, name, duration_months, price, plan_tier)
VALUES ('local_3','Local',3,799,'local'), ('local_6','Local',6,1499,'local'), ('local_12','Local',12,2799,'local')
ON CONFLICT (plan_key) DO NOTHING;

-- ---------- Stores (account record only — no pharmacy business data) ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_name text NOT NULL,
  email text NOT NULL,
  access_code text NOT NULL UNIQUE,
  admin_password text,
  status text NOT NULL DEFAULT 'active',
  slug text UNIQUE,
  contact_number text, whatsapp_number text,
  owner_email text, owner_contact_number text, owner_whatsapp_number text,
  second_owner_name text, second_owner_email text,
  second_owner_contact_number text, second_owner_whatsapp_number text,
  address text, address_city text, address_state text, address_country text, address_pincode text,
  gst_number text,
  drug_license_number text,
  logo_url text,
  country_code text, country_name text,
  currency text DEFAULT 'INR', currency_code text DEFAULT 'INR', currency_symbol text DEFAULT '₹',
  storage_mode text NOT NULL DEFAULT 'local' CHECK (storage_mode = 'local'),
  created_via text NOT NULL DEFAULT 'local',
  email_verified boolean NOT NULL DEFAULT false,
  email_verified_at timestamptz,
  is_on_hold boolean NOT NULL DEFAULT false,
  hold_started_at timestamptz,
  legacy_source_store_id uuid UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_stores TO service_role;
ALTER TABLE public.medicolocal_stores ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.medicolocal_stores IS 'MEDIco Local pharmacy accounts. Pharmacy business data is stored on the pharmacy computer, not here.';

CREATE OR REPLACE FUNCTION public.medicolocal_generate_store_access_code(_store_name text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE prefix text; candidate text; attempts int := 0;
BEGIN
  prefix := rpad(coalesce(nullif(upper(left(regexp_replace(coalesce(_store_name,''),'[^A-Za-z]','','g'),3)),''),'MED'),3,'X');
  LOOP
    candidate := prefix || lpad(floor(random()*1000)::text,3,'0');
    IF NOT EXISTS (SELECT 1 FROM public.medicolocal_stores WHERE access_code = candidate) THEN RETURN candidate; END IF;
    attempts := attempts + 1;
    IF attempts >= 5000 THEN RAISE EXCEPTION 'Unable to generate a unique access code'; END IF;
  END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.medicolocal_generate_store_access_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.medicolocal_generate_store_access_code(text) TO service_role;

CREATE OR REPLACE FUNCTION public.medicolocal_prepare_store()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE base text;
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.medicolocal_generate_store_access_code(NEW.name);
  END IF;
  IF NEW.slug IS NULL THEN
    base := trim(both '-' from lower(regexp_replace(NEW.name,'[^a-zA-Z0-9]+','-','g')));
    NEW.slug := coalesce(nullif(base,''),'pharmacy');
    WHILE EXISTS (SELECT 1 FROM public.medicolocal_stores WHERE slug = NEW.slug AND id <> NEW.id) LOOP
      NEW.slug := base || '-' || substr(md5(random()::text),1,4);
    END LOOP;
  END IF;
  RETURN NEW;
END; $$;

-- ---------- Subscriptions / licences ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_store_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.medicolocal_stores(id) ON DELETE CASCADE,
  plan_type text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  start_date timestamptz NOT NULL DEFAULT now(),
  end_date timestamptz,
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending','completed','paid','expired','cancelled')),
  upi_transaction_id text UNIQUE,
  install_id text,
  invoice_snapshot jsonb,
  is_legacy boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_store_subscriptions TO service_role;
ALTER TABLE public.medicolocal_store_subscriptions ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.medicolocal_store_subscriptions.is_legacy IS 'True only for copied historical Starter/Pro/add-on payment rows; never offered for sale.';

-- New sales are Local only; copied historical rows (is_legacy) keep their original plan names.
CREATE OR REPLACE FUNCTION public.medicolocal_validate_subscription()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT NEW.is_legacy AND NEW.plan_type NOT IN ('local_3','local_6','local_12') THEN
    RAISE EXCEPTION 'Only the MEDIco Local plan can be sold';
  END IF;
  IF NEW.end_date IS NOT NULL AND NEW.end_date < NEW.start_date THEN
    RAISE EXCEPTION 'Subscription end date is before its start';
  END IF;
  RETURN NEW;
END; $$;

-- ---------- Signup ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_store_signup_gate_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  password text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_store_signup_gate_settings TO service_role;
ALTER TABLE public.medicolocal_store_signup_gate_settings ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_registration_promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  description text,
  discount_type text NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage','amount','flat','fixed')),
  discount_value numeric NOT NULL DEFAULT 0 CHECK (discount_value >= 0),
  max_discount numeric, min_order_value numeric DEFAULT 0,
  usage_limit integer, used_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  valid_from timestamptz, valid_until timestamptz,
  applies_to text NOT NULL DEFAULT 'registration',
  applicable_plan_ids text[],
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_registration_promo_codes TO service_role;
ALTER TABLE public.medicolocal_registration_promo_codes ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_pending_store_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_email text NOT NULL,
  signup_data jsonb NOT NULL,
  razorpay_payment_link_id text, razorpay_payment_link_url text, razorpay_short_url text,
  razorpay_order_id text,
  amount numeric NOT NULL CHECK (amount >= 0),
  currency text NOT NULL DEFAULT 'INR',
  status text NOT NULL DEFAULT 'pending',
  created_store_id uuid REFERENCES public.medicolocal_stores(id) ON DELETE SET NULL,
  payment_id text UNIQUE,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_pending_store_payments TO service_role;
ALTER TABLE public.medicolocal_pending_store_payments ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_store_registration_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_name text NOT NULL, owner_name text NOT NULL, owner_email text NOT NULL,
  owner_phone text, address text,
  registration_fee numeric NOT NULL DEFAULT 0,
  upi_transaction_id text,
  payment_status text NOT NULL DEFAULT 'pending',
  status text NOT NULL DEFAULT 'pending',
  admin_notes text, reviewed_at timestamptz,
  created_store_id uuid REFERENCES public.medicolocal_stores(id) ON DELETE SET NULL,
  store_email text, store_contact_number text, store_whatsapp_number text,
  owner_contact_number text, owner_whatsapp_number text,
  second_owner_name text, second_owner_email text,
  second_owner_contact_number text, second_owner_whatsapp_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_store_registration_requests TO service_role;
ALTER TABLE public.medicolocal_store_registration_requests ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_store_admin_otp (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  otp_code text NOT NULL,
  store_id uuid REFERENCES public.medicolocal_stores(id) ON DELETE CASCADE,
  verified boolean NOT NULL DEFAULT false,
  attempts integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medicolocal_store_admin_otp TO service_role;
ALTER TABLE public.medicolocal_store_admin_otp ENABLE ROW LEVEL SECURITY;


CREATE TABLE IF NOT EXISTS public.medicolocal_store_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.medicolocal_stores(id) ON DELETE CASCADE,
  session_token text NOT NULL UNIQUE,
  device_name text NOT NULL DEFAULT 'Unknown device',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
GRANT ALL ON public.medicolocal_store_admin_sessions TO service_role;
ALTER TABLE public.medicolocal_store_admin_sessions ENABLE ROW LEVEL SECURITY;


-- ---------- Website content ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_hero_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), image_url text NOT NULL,
  display_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_hero_banners TO service_role;
ALTER TABLE public.medicolocal_hero_banners ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_dashboard_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), image_url text NOT NULL,
  display_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_dashboard_banners TO service_role;
ALTER TABLE public.medicolocal_dashboard_banners ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL,
  sub_name text NOT NULL DEFAULT '', body text NOT NULL DEFAULT '', photo_url text,
  display_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_testimonials TO service_role;
ALTER TABLE public.medicolocal_testimonials ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_trusted_showcase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), heading text NOT NULL DEFAULT 'Trusted by',
  highlight text NOT NULL DEFAULT '', image_url text, logo_urls text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0, is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_trusted_showcase TO service_role;
ALTER TABLE public.medicolocal_trusted_showcase ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), section_key text NOT NULL UNIQUE
    CHECK (section_key IN ('trusted','testimonials')),
  is_visible boolean NOT NULL DEFAULT true, display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_homepage_sections TO service_role;
ALTER TABLE public.medicolocal_homepage_sections ENABLE ROW LEVEL SECURITY;

INSERT INTO public.medicolocal_homepage_sections (section_key, is_visible, display_order)
VALUES ('trusted', true, 1), ('testimonials', true, 2) ON CONFLICT (section_key) DO NOTHING;

-- ---------- Enquiries & support ----------
CREATE TABLE IF NOT EXISTS public.medicolocal_contact_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL, email text NOT NULL, phone_number text NOT NULL,
  city text NOT NULL, business_name text NOT NULL, message text,
  status text NOT NULL DEFAULT 'new', lifecycle_state text NOT NULL DEFAULT 'active',
  lead_stage text NOT NULL DEFAULT 'fresh', first_contacted_at timestamptz,
  closed_outcome text, interest_percentage integer NOT NULL DEFAULT 15,
  interest_updated_at timestamptz, last_comment_preview text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_contact_queries TO service_role;
ALTER TABLE public.medicolocal_contact_queries ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_contact_query_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id uuid NOT NULL REFERENCES public.medicolocal_contact_queries(id) ON DELETE CASCADE,
  comment_text text NOT NULL CHECK (length(comment_text) BETWEEN 1 AND 1000),
  created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_contact_query_comments TO service_role;
ALTER TABLE public.medicolocal_contact_query_comments ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL REFERENCES public.medicolocal_stores(id) ON DELETE CASCADE,
  store_name text NOT NULL, subject text NOT NULL, description text NOT NULL,
  status text NOT NULL DEFAULT 'open', priority text NOT NULL DEFAULT 'medium',
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_support_tickets TO service_role;
ALTER TABLE public.medicolocal_support_tickets ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.medicolocal_ticket_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES public.medicolocal_support_tickets(id) ON DELETE CASCADE,
  message text NOT NULL, is_admin_reply boolean NOT NULL DEFAULT false, image_url text,
  created_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medicolocal_ticket_replies TO service_role;
ALTER TABLE public.medicolocal_ticket_replies ENABLE ROW LEVEL SECURITY;


CREATE OR REPLACE FUNCTION public.medicolocal_validate_contact_query()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.name := btrim(NEW.name); NEW.email := lower(btrim(NEW.email));
  NEW.phone_number := btrim(NEW.phone_number); NEW.city := btrim(NEW.city);
  NEW.business_name := btrim(NEW.business_name);
  NEW.message := nullif(btrim(coalesce(NEW.message,'')),'');
  IF length(NEW.name) NOT BETWEEN 2 AND 100 THEN RAISE EXCEPTION 'Name must be between 2 and 100 characters'; END IF;
  IF NEW.email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' OR length(NEW.email) > 255 THEN RAISE EXCEPTION 'Invalid email address'; END IF;
  IF NEW.phone_number !~ '^[0-9+()\-\s]{7,20}$' THEN RAISE EXCEPTION 'Invalid phone number'; END IF;
  IF length(NEW.city) NOT BETWEEN 2 AND 80 THEN RAISE EXCEPTION 'City must be between 2 and 80 characters'; END IF;
  IF length(NEW.business_name) NOT BETWEEN 2 AND 120 THEN RAISE EXCEPTION 'Business name must be between 2 and 120 characters'; END IF;
  IF NEW.message IS NOT NULL AND length(NEW.message) > 1000 THEN RAISE EXCEPTION 'Message must be 1000 characters or less'; END IF;
  IF NEW.status NOT IN ('new','reviewed','contacted','closed') THEN RAISE EXCEPTION 'Invalid query status'; END IF;
  IF NEW.lifecycle_state NOT IN ('active','hold','inactive') THEN RAISE EXCEPTION 'Invalid lifecycle state'; END IF;
  IF NEW.lead_stage NOT IN ('fresh','contacted','qualified','demo','follow_up','negotiation','closed_won','closed_lost') THEN RAISE EXCEPTION 'Invalid lead stage'; END IF;
  IF NEW.interest_percentage NOT BETWEEN 0 AND 100 THEN RAISE EXCEPTION 'Interest percentage must be between 0 and 100'; END IF;
  RETURN NEW;
END; $$;

CREATE OR REPLACE FUNCTION public.medicolocal_sync_comment_preview()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  UPDATE public.medicolocal_contact_queries q
     SET last_comment_preview = (SELECT c.comment_text FROM public.medicolocal_contact_query_comments c
                                 WHERE c.query_id = q.id ORDER BY c.created_at DESC LIMIT 1)
   WHERE q.id = COALESCE(NEW.query_id, OLD.query_id);
  RETURN NULL;
END; $$;

-- ---------- Triggers (idempotent) ----------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['head_admin_settings','supported_countries','subscription_plans','stores',
    'store_subscriptions','registration_promo_codes','pending_store_payments','hero_banners',
    'dashboard_banners','contact_queries','support_tickets','store_signup_gate_settings'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS medicolocal_touch_%1$s ON public.medicolocal_%1$s', t);
    EXECUTE format('CREATE TRIGGER medicolocal_touch_%1$s BEFORE UPDATE ON public.medicolocal_%1$s FOR EACH ROW EXECUTE FUNCTION public.medicolocal_touch_updated_at()', t);
  END LOOP;
END $$;
DROP TRIGGER IF EXISTS medicolocal_prepare_store ON public.medicolocal_stores;
CREATE TRIGGER medicolocal_prepare_store BEFORE INSERT OR UPDATE ON public.medicolocal_stores
  FOR EACH ROW EXECUTE FUNCTION public.medicolocal_prepare_store();
DROP TRIGGER IF EXISTS medicolocal_validate_subscription ON public.medicolocal_store_subscriptions;
CREATE TRIGGER medicolocal_validate_subscription BEFORE INSERT OR UPDATE ON public.medicolocal_store_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.medicolocal_validate_subscription();
DROP TRIGGER IF EXISTS medicolocal_validate_contact_query ON public.medicolocal_contact_queries;
CREATE TRIGGER medicolocal_validate_contact_query BEFORE INSERT OR UPDATE ON public.medicolocal_contact_queries
  FOR EACH ROW EXECUTE FUNCTION public.medicolocal_validate_contact_query();
DROP TRIGGER IF EXISTS medicolocal_sync_comment_preview ON public.medicolocal_contact_query_comments;
CREATE TRIGGER medicolocal_sync_comment_preview AFTER INSERT OR DELETE ON public.medicolocal_contact_query_comments
  FOR EACH ROW EXECUTE FUNCTION public.medicolocal_sync_comment_preview();

-- ---------- Indexes ----------
CREATE INDEX IF NOT EXISTS medicolocal_store_subscriptions_store_idx ON public.medicolocal_store_subscriptions(store_id, end_date DESC);
CREATE INDEX IF NOT EXISTS medicolocal_store_admin_sessions_store_idx ON public.medicolocal_store_admin_sessions(store_id);
CREATE INDEX IF NOT EXISTS medicolocal_store_admin_otp_email_idx ON public.medicolocal_store_admin_otp(email, created_at DESC);
CREATE INDEX IF NOT EXISTS medicolocal_pending_payments_email_idx ON public.medicolocal_pending_store_payments(store_email, created_at DESC);
CREATE INDEX IF NOT EXISTS medicolocal_support_tickets_store_idx ON public.medicolocal_support_tickets(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS medicolocal_ticket_replies_ticket_idx ON public.medicolocal_ticket_replies(ticket_id, created_at);
CREATE INDEX IF NOT EXISTS medicolocal_contact_comments_query_idx ON public.medicolocal_contact_query_comments(query_id, created_at DESC);

-- ---------- Grants + access rules ----------
-- Every table: server functions (service_role) have full access.
-- Browsers may READ only public website content, active Local prices and countries,
-- and may SUBMIT a contact enquiry. Everything else goes through verified server functions.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['head_admin_settings','supported_countries','subscription_plans','stores',
    'store_subscriptions','store_signup_gate_settings','registration_promo_codes','pending_store_payments',
    'store_registration_requests','store_admin_otp','store_admin_sessions','hero_banners','dashboard_banners',
    'testimonials','trusted_showcase','homepage_sections','contact_queries','contact_query_comments',
    'support_tickets','ticket_replies'] LOOP
    EXECUTE format('REVOKE ALL ON public.medicolocal_%s FROM anon, authenticated', t);
    EXECUTE format('GRANT ALL ON public.medicolocal_%s TO service_role', t);
    EXECUTE format('ALTER TABLE public.medicolocal_%s ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  FOREACH t IN ARRAY ARRAY['hero_banners','dashboard_banners','testimonials','trusted_showcase'] LOOP
    EXECUTE format('GRANT SELECT ON public.medicolocal_%s TO anon, authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS "medicolocal public reads active %1$s" ON public.medicolocal_%1$s', t);
    EXECUTE format('CREATE POLICY "medicolocal public reads active %1$s" ON public.medicolocal_%1$s FOR SELECT TO anon, authenticated USING (is_active)', t);
  END LOOP;
END $$;

GRANT SELECT ON public.medicolocal_homepage_sections TO anon, authenticated;
DROP POLICY IF EXISTS "medicolocal public reads homepage sections" ON public.medicolocal_homepage_sections;
CREATE POLICY "medicolocal public reads homepage sections" ON public.medicolocal_homepage_sections
  FOR SELECT TO anon, authenticated USING (true);

GRANT SELECT ON public.medicolocal_subscription_plans TO anon, authenticated;
DROP POLICY IF EXISTS "medicolocal public reads active local plans" ON public.medicolocal_subscription_plans;
CREATE POLICY "medicolocal public reads active local plans" ON public.medicolocal_subscription_plans
  FOR SELECT TO anon, authenticated USING (is_active AND plan_tier = 'local');

GRANT SELECT ON public.medicolocal_supported_countries TO anon, authenticated;
DROP POLICY IF EXISTS "medicolocal public reads active countries" ON public.medicolocal_supported_countries;
CREATE POLICY "medicolocal public reads active countries" ON public.medicolocal_supported_countries
  FOR SELECT TO anon, authenticated USING (is_active);

GRANT INSERT ON public.medicolocal_contact_queries TO anon, authenticated;
DROP POLICY IF EXISTS "medicolocal visitors submit enquiries" ON public.medicolocal_contact_queries;
CREATE POLICY "medicolocal visitors submit enquiries" ON public.medicolocal_contact_queries
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'new' AND lifecycle_state = 'active' AND lead_stage = 'fresh'
              AND closed_outcome IS NULL AND last_comment_preview IS NULL);

REVOKE ALL ON FUNCTION public.medicolocal_touch_updated_at() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.medicolocal_prepare_store() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.medicolocal_validate_subscription() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.medicolocal_validate_contact_query() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.medicolocal_sync_comment_preview() FROM PUBLIC;

NOTIFY pgrst, 'reload schema';
-- ==========================================================================
-- After running: create the Head Admin row and signup password through the
-- README steps (no default passwords are shipped in this file).
-- ==========================================================================
