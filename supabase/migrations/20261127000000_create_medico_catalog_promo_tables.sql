-- Catalog / promo tables used by POS billing, inventory, digital menu and promotions.
-- Idempotent: safe to re-run on a DB that already has these tables.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_catalog_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  display_order integer DEFAULT 0,
  is_active boolean DEFAULT true,
  image_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_catalog_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  category_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  price numeric(10,2) DEFAULT 0 NOT NULL,
  cost_price numeric(10,2),
  image_url text,
  is_available boolean DEFAULT true,
  is_vegetarian boolean DEFAULT false,
  is_bestseller boolean DEFAULT false,
  preparation_time integer DEFAULT 15,
  display_order integer DEFAULT 0,
  tax_percentage numeric(5,2) DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  recommended_pairing text[],
  stock integer,
  is_veg boolean DEFAULT true NOT NULL,
  expense_id uuid,
  barcode text,
  batch_number text,
  manufacture_date date,
  expiry_date date,
  medicine_batches jsonb NOT NULL DEFAULT '[]'::jsonb,
  pack_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  manufacturer text,
  rack_location text,
  base_unit text,
  pack_unit text,
  units_per_pack integer NOT NULL DEFAULT 1,
  packs_per_box integer,
  content_size_value numeric,
  content_size_unit text,
  allow_loose_sale boolean NOT NULL DEFAULT false,
  minimum_stock numeric DEFAULT NULL,
  minimum_stock_unit text DEFAULT 'pack'
);

-- Catch up columns when the table already existed with an older shape.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS cost_price numeric(10,2),
  ADD COLUMN IF NOT EXISTS recommended_pairing text[],
  ADD COLUMN IF NOT EXISTS stock integer,
  ADD COLUMN IF NOT EXISTS is_veg boolean DEFAULT true NOT NULL,
  ADD COLUMN IF NOT EXISTS expense_id uuid,
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS medicine_batches jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pack_options jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS rack_location text,
  ADD COLUMN IF NOT EXISTS base_unit text,
  ADD COLUMN IF NOT EXISTS pack_unit text,
  ADD COLUMN IF NOT EXISTS units_per_pack integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS packs_per_box integer,
  ADD COLUMN IF NOT EXISTS content_size_value numeric,
  ADD COLUMN IF NOT EXISTS content_size_unit text,
  ADD COLUMN IF NOT EXISTS allow_loose_sale boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS minimum_stock numeric DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS minimum_stock_unit text DEFAULT 'pack';

CREATE TABLE IF NOT EXISTS public.medico_item_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  catalog_item_id uuid NOT NULL,
  name text NOT NULL,
  price numeric(10,2) DEFAULT 0 NOT NULL,
  is_available boolean DEFAULT true,
  display_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  manufacture_date date,
  expiry_date date,
  use_item_dates boolean NOT NULL DEFAULT true
);

ALTER TABLE public.medico_item_variants
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS use_item_dates boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS public.medico_item_modifiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  catalog_item_id uuid NOT NULL,
  name text NOT NULL,
  price numeric(10,2) DEFAULT 0 NOT NULL,
  is_available boolean DEFAULT true,
  modifier_type text DEFAULT 'addon'::text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_discount_milestones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  threshold numeric NOT NULL,
  discount_percentage numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  code text NOT NULL,
  description text,
  discount_type text DEFAULT 'percentage'::text NOT NULL,
  discount_value numeric(10,2) NOT NULL,
  min_order_value numeric(10,2) DEFAULT 0,
  max_discount numeric(10,2),
  usage_limit integer,
  used_count integer DEFAULT 0,
  valid_from timestamptz,
  valid_until timestamptz,
  is_active boolean DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_loyalty_discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  visit_threshold integer NOT NULL,
  discount_percentage numeric NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_membership_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  tier text NOT NULL,
  is_enabled boolean DEFAULT true NOT NULL,
  price numeric DEFAULT 0 NOT NULL,
  duration_months integer DEFAULT 12 NOT NULL,
  special_discount_percentage numeric DEFAULT 0 NOT NULL,
  members_only_offer text,
  birthday_reward text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  birthday_discount_percentage numeric DEFAULT 0 NOT NULL
);

DO $$ BEGIN
  ALTER TABLE public.medico_membership_plans
    ADD CONSTRAINT medico_membership_plans_tier_check
    CHECK (tier = ANY (ARRAY['bronze'::text, 'silver'::text, 'gold'::text]));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE public.medico_catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_item_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_discount_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_loyalty_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_membership_plans ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_catalog_categories TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_catalog_items TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_item_variants TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_item_modifiers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_discount_milestones TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_promo_codes TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_loyalty_discounts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_membership_plans TO anon, authenticated;
GRANT ALL ON public.medico_catalog_categories TO service_role;
GRANT ALL ON public.medico_catalog_items TO service_role;
GRANT ALL ON public.medico_item_variants TO service_role;
GRANT ALL ON public.medico_item_modifiers TO service_role;
GRANT ALL ON public.medico_discount_milestones TO service_role;
GRANT ALL ON public.medico_promo_codes TO service_role;
GRANT ALL ON public.medico_loyalty_discounts TO service_role;
GRANT ALL ON public.medico_membership_plans TO service_role;

DROP POLICY IF EXISTS "medico_catalog_categories_all" ON public.medico_catalog_categories;
CREATE POLICY "medico_catalog_categories_all" ON public.medico_catalog_categories FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_catalog_items_all" ON public.medico_catalog_items;
CREATE POLICY "medico_catalog_items_all" ON public.medico_catalog_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_item_variants_all" ON public.medico_item_variants;
CREATE POLICY "medico_item_variants_all" ON public.medico_item_variants FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_item_modifiers_all" ON public.medico_item_modifiers;
CREATE POLICY "medico_item_modifiers_all" ON public.medico_item_modifiers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_discount_milestones_all" ON public.medico_discount_milestones;
CREATE POLICY "medico_discount_milestones_all" ON public.medico_discount_milestones FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_promo_codes_all" ON public.medico_promo_codes;
CREATE POLICY "medico_promo_codes_all" ON public.medico_promo_codes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_loyalty_discounts_all" ON public.medico_loyalty_discounts;
CREATE POLICY "medico_loyalty_discounts_all" ON public.medico_loyalty_discounts FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_membership_plans_all" ON public.medico_membership_plans;
CREATE POLICY "medico_membership_plans_all" ON public.medico_membership_plans FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
