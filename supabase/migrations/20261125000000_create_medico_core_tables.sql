-- Core medico tables used by OrderManagement / counter / store flows.
-- Idempotent: safe to re-run on a DB that already has these tables.
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.medico_stores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  owner_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  access_code text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  latitude numeric(10,8),
  longitude numeric(11,8),
  geo_fence_radius integer DEFAULT 100,
  contact_number text,
  whatsapp_number text,
  owner_email text,
  owner_contact_number text,
  owner_whatsapp_number text,
  second_owner_name text,
  second_owner_email text,
  second_owner_contact_number text,
  second_owner_whatsapp_number text,
  slug text,
  tagline text,
  address text,
  google_location_url text,
  gst_percentage numeric DEFAULT 0,
  gst_number text,
  drug_license_number text,
  takeaway_packing_charge numeric DEFAULT 0,
  upi_id text,
  upi_name text,
  google_review_url text,
  logo_url text,
  wallet_enabled boolean DEFAULT false NOT NULL,
  bargain_price_enabled boolean DEFAULT false NOT NULL,
  default_bill_format text DEFAULT 'thermal58',
  kot_bill_print_delay_ms integer DEFAULT 1800,
  currency text DEFAULT 'INR',
  currency_symbol text DEFAULT '₹',
  currency_code text DEFAULT 'INR',
  email_verified boolean DEFAULT false NOT NULL,
  email_verified_at timestamptz,
  storage_mode text DEFAULT 'cloud' NOT NULL
);

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS drug_license_number text,
  ADD COLUMN IF NOT EXISTS wallet_enabled boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS bargain_price_enabled boolean DEFAULT false NOT NULL,
  ADD COLUMN IF NOT EXISTS kot_bill_print_delay_ms integer DEFAULT 1800,
  ADD COLUMN IF NOT EXISTS logo_url text,
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS tagline text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS contact_number text,
  ADD COLUMN IF NOT EXISTS gst_percentage numeric DEFAULT 0,
  ADD COLUMN IF NOT EXISTS upi_id text,
  ADD COLUMN IF NOT EXISTS upi_name text,
  ADD COLUMN IF NOT EXISTS default_bill_format text DEFAULT 'thermal58';

CREATE TABLE IF NOT EXISTS public.medico_stamp_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  is_enabled boolean DEFAULT false NOT NULL,
  stamps_required integer DEFAULT 10 NOT NULL,
  reward_type text DEFAULT 'flat' NOT NULL,
  reward_value numeric DEFAULT 0 NOT NULL,
  reward_max_discount numeric,
  reward_item_id uuid,
  reward_label text,
  min_order_value numeric DEFAULT 0 NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_membership_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  is_enabled boolean DEFAULT false NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  order_number text NOT NULL,
  table_id uuid,
  customer_name text,
  customer_phone text,
  order_type text DEFAULT 'dine_in' NOT NULL,
  status text DEFAULT 'pending',
  subtotal numeric(10,2) DEFAULT 0 NOT NULL,
  tax_amount numeric(10,2) DEFAULT 0,
  discount_amount numeric(10,2) DEFAULT 0,
  total_amount numeric(10,2) DEFAULT 0 NOT NULL,
  payment_method text,
  payment_status text DEFAULT 'pending',
  special_instructions text,
  delivery_address text,
  is_online_order boolean DEFAULT false,
  online_platform text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  customer_id uuid,
  counter_name text,
  membership_tier text,
  membership_id uuid,
  milestone_discount numeric DEFAULT 0 NOT NULL,
  milestone_percent numeric DEFAULT 0 NOT NULL,
  membership_discount numeric DEFAULT 0 NOT NULL,
  membership_percent numeric DEFAULT 0 NOT NULL,
  membership_label text,
  promo_discount numeric DEFAULT 0 NOT NULL,
  promo_code text,
  packing_charge numeric DEFAULT 0 NOT NULL,
  stamp_reward_discount numeric DEFAULT 0 NOT NULL,
  stamp_reward_label text,
  due_amount numeric(12,2) NOT NULL DEFAULT 0,
  previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid numeric(12,2),
  batch_commit boolean NOT NULL DEFAULT false
);

ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2),
  ADD COLUMN IF NOT EXISTS batch_commit boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_online_order boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS online_platform text,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.medico_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL,
  catalog_item_id uuid,
  variant_id uuid,
  item_name text NOT NULL,
  quantity integer DEFAULT 1 NOT NULL,
  unit_price numeric(10,2) NOT NULL,
  total_price numeric(10,2) NOT NULL,
  modifiers jsonb,
  special_instructions text,
  status text DEFAULT 'pending',
  kot_printed boolean DEFAULT false,
  stock_units integer,
  batch_allocations jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_order_items
  ADD COLUMN IF NOT EXISTS catalog_item_id uuid,
  ADD COLUMN IF NOT EXISTS variant_id uuid,
  ADD COLUMN IF NOT EXISTS stock_units integer,
  ADD COLUMN IF NOT EXISTS batch_allocations jsonb,
  ADD COLUMN IF NOT EXISTS kot_printed boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';

ALTER TABLE public.medico_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stamp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_membership_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_order_items ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_stores TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_stamp_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_membership_settings TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_orders TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_order_items TO anon, authenticated;
GRANT ALL ON public.medico_stores TO service_role;
GRANT ALL ON public.medico_stamp_settings TO service_role;
GRANT ALL ON public.medico_membership_settings TO service_role;
GRANT ALL ON public.medico_orders TO service_role;
GRANT ALL ON public.medico_order_items TO service_role;

DROP POLICY IF EXISTS "medico_stores_all" ON public.medico_stores;
CREATE POLICY "medico_stores_all" ON public.medico_stores FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_stamp_settings_all" ON public.medico_stamp_settings;
CREATE POLICY "medico_stamp_settings_all" ON public.medico_stamp_settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_membership_settings_all" ON public.medico_membership_settings;
CREATE POLICY "medico_membership_settings_all" ON public.medico_membership_settings FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_orders_all" ON public.medico_orders;
CREATE POLICY "medico_orders_all" ON public.medico_orders FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "medico_order_items_all" ON public.medico_order_items;
CREATE POLICY "medico_order_items_all" ON public.medico_order_items FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
