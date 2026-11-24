-- ==========================================================================
-- MEDIco FULL INSTALL (Pharmacy Management Software) for the shared project
-- Every table and function uses the medico_ prefix; every storage folder medico-.
-- Includes all updates up to 2026-11-13: drug license, medicine fields,
-- packing, batches/expiry (FEFO), pack sizes, GST settings, order deletions.
-- Does not touch medico_/menufy_/crm_ items. Safe to re-run. Run once in the SQL Editor.
-- ==========================================================================
-- ==========================================================================


-- ##### from 000_pre_baseline_base_tables.sql #####

-- ============================================================================
-- PRE-BASELINE: Base medico_* table skeletons for NEW host Supabase project
-- Auto-generated from old MEDIco project's public schema.
-- Run this FIRST on the new project, then 000_baseline.sql, then the dated migrations.
-- Fully idempotent: every CREATE TABLE uses IF NOT EXISTS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.medico_addon_plans (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    addon_key text NOT NULL,
    name text NOT NULL,
    description text,
    duration_months integer NOT NULL,
    price numeric DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_bill_records (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id text NOT NULL,
    store_slug text NOT NULL,
    order_number text NOT NULL,
    store_name text NOT NULL,
    store_address text,
    store_phone text,
    logo_url text,
    customer_name text NOT NULL,
    customer_phone text NOT NULL,
    order_total numeric NOT NULL,
    subtotal numeric,
    gst_amount numeric,
    packing_charge numeric,
    discount_amount numeric,
    payment_method text,
    items jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    milestone_discount numeric,
    milestone_percent numeric,
    membership_discount numeric,
    membership_percent numeric,
    membership_label text,
    promo_discount numeric,
    promo_code text,
    stamp_reward_discount numeric,
    stamp_reward_label text,
    order_type text
);

CREATE TABLE IF NOT EXISTS public.medico_store_tables (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    table_number text NOT NULL,
    capacity integer DEFAULT 4,
    status text DEFAULT 'available'::text,
    section text,
    position_x integer DEFAULT 0,
    position_y integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    shape text DEFAULT 'rectangle'::text
);

CREATE TABLE IF NOT EXISTS public.medico_cash_register (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    date date DEFAULT CURRENT_DATE NOT NULL,
    opening_balance numeric(10,2) DEFAULT 0 NOT NULL,
    cash_sales numeric(10,2) DEFAULT 0,
    upi_sales numeric(10,2) DEFAULT 0,
    card_sales numeric(10,2) DEFAULT 0,
    online_sales numeric(10,2) DEFAULT 0,
    cash_in numeric(10,2) DEFAULT 0,
    cash_out numeric(10,2) DEFAULT 0,
    closing_balance numeric(10,2),
    actual_cash numeric(10,2),
    difference numeric(10,2),
    notes text,
    closed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    counter_name text DEFAULT 'Counter 1'::text NOT NULL,
    cashier_name text
);

CREATE TABLE IF NOT EXISTS public.medico_combo_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    combo_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    quantity integer DEFAULT 1,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_combos (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    price numeric(10,2) NOT NULL,
    original_price numeric(10,2),
    image_url text,
    is_active boolean DEFAULT true,
    valid_from timestamp with time zone,
    valid_until timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_contact_queries (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    email text NOT NULL,
    phone_number text NOT NULL,
    city text NOT NULL,
    business_name text NOT NULL,
    message text,
    status text DEFAULT 'new'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    lifecycle_state text DEFAULT 'active'::text NOT NULL,
    lead_stage text DEFAULT 'fresh'::text NOT NULL,
    first_contacted_at timestamp with time zone,
    closed_outcome text,
    interest_percentage integer DEFAULT 15 NOT NULL,
    interest_updated_at timestamp with time zone,
    last_comment_preview text
);

CREATE TABLE IF NOT EXISTS public.medico_contact_query_comments (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    query_id uuid NOT NULL,
    comment_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_customer_memberships (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    customer_name text,
    tier text NOT NULL,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone,
    amount_paid numeric DEFAULT 0 NOT NULL,
    payment_status text DEFAULT 'completed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    birth_date date,
    CONSTRAINT customer_memberships_tier_check CHECK ((tier = ANY (ARRAY['bronze'::text, 'silver'::text, 'gold'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_customer_stamps (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    customer_name text,
    stamps integer DEFAULT 0 NOT NULL,
    total_earned integer DEFAULT 0 NOT NULL,
    total_redeemed integer DEFAULT 0 NOT NULL,
    last_stamp_at timestamp with time zone,
    last_redeemed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT customer_stamps_non_negative CHECK ((stamps >= 0))
);

CREATE TABLE IF NOT EXISTS public.medico_customer_wallet_transactions (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    customer_id uuid NOT NULL,
    type text NOT NULL,
    amount numeric(10,2) NOT NULL,
    balance_after numeric(10,2) NOT NULL,
    order_id uuid,
    payment_method text,
    note text,
    created_by text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT customer_wallet_transactions_amount_check CHECK ((amount > (0)::numeric)),
    CONSTRAINT customer_wallet_transactions_type_check CHECK ((type = ANY (ARRAY['recharge'::text, 'deduct'::text, 'refund'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_customers (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    phone text,
    email text,
    address text,
    loyalty_points integer DEFAULT 0,
    total_orders integer DEFAULT 0,
    total_spent numeric(10,2) DEFAULT 0,
    is_vip boolean DEFAULT false,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    wallet_balance numeric(10,2) DEFAULT 0 NOT NULL,
    wallet_link text
);

CREATE TABLE IF NOT EXISTS public.medico_discount_milestones (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    threshold numeric NOT NULL,
    discount_percentage numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_email_send_log (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    message_id text,
    template_name text NOT NULL,
    recipient_email text NOT NULL,
    status text NOT NULL,
    error_message text,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT email_send_log_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'sent'::text, 'suppressed'::text, 'failed'::text, 'bounced'::text, 'complained'::text, 'dlq'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_email_send_state (

    id integer DEFAULT 1 NOT NULL,
    retry_after_until timestamp with time zone,
    batch_size integer DEFAULT 10 NOT NULL,
    send_delay_ms integer DEFAULT 200 NOT NULL,
    auth_email_ttl_minutes integer DEFAULT 15 NOT NULL,
    transactional_email_ttl_minutes integer DEFAULT 60 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT email_send_state_id_check CHECK ((id = 1))
);

CREATE TABLE IF NOT EXISTS public.medico_email_unsubscribe_tokens (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_at timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.medico_expenses (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    category text NOT NULL,
    description text NOT NULL,
    amount numeric(10,2) NOT NULL,
    payment_method text,
    vendor_name text,
    receipt_url text,
    expense_date date DEFAULT CURRENT_DATE NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    has_gst_bill boolean DEFAULT false NOT NULL,
    gst_rate numeric DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_food_aggregators (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_head_admin_settings (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    access_code text DEFAULT 'MEDICO-BISIONN-008'::text NOT NULL,
    password text DEFAULT 'MEDICO-BISIONN-008'::text NOT NULL,
    admin_name text DEFAULT 'Head Admin'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    registration_fee numeric DEFAULT 789 NOT NULL,
    subscription_gst_percent numeric DEFAULT 18 NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_hero_banners (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    image_url text NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_installed_addons (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    addon_slug text NOT NULL,
    addon_name text NOT NULL,
    addon_base_url text NOT NULL,
    api_key_hash text NOT NULL,
    api_key_prefix text NOT NULL,
    api_key_encrypted text NOT NULL,
    granted_permissions text[] DEFAULT '{}'::text[] NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    last_pushed_at timestamp with time zone,
    last_error text,
    connection_label text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    inbound_key_prefix text,
    inbound_key_hash text,
    inbound_permissions text[] DEFAULT '{}'::text[] NOT NULL,
    inbound_last_used_at timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.medico_item_modifiers (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    name text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    is_available boolean DEFAULT true,
    modifier_type text DEFAULT 'addon'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_item_variants (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    name text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    is_available boolean DEFAULT true,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_linked_stores (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    primary_store_id uuid NOT NULL,
    linked_store_id uuid NOT NULL,
    linked_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_loyalty_discounts (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    visit_threshold integer NOT NULL,
    discount_percentage numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_membership_plans (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    tier text NOT NULL,
    is_enabled boolean DEFAULT true NOT NULL,
    price numeric DEFAULT 0 NOT NULL,
    duration_months integer DEFAULT 12 NOT NULL,
    special_discount_percentage numeric DEFAULT 0 NOT NULL,
    members_only_offer text,
    birthday_reward text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    birthday_discount_percentage numeric DEFAULT 0 NOT NULL,
    CONSTRAINT membership_plans_tier_check CHECK ((tier = ANY (ARRAY['bronze'::text, 'silver'::text, 'gold'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_membership_settings (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_catalog_categories (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    description text,
    display_order integer DEFAULT 0,
    is_active boolean DEFAULT true,
    image_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_catalog_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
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
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    recommended_pairing text[],
    stock integer,
    is_veg boolean DEFAULT true NOT NULL,
    expense_id uuid
);

CREATE TABLE IF NOT EXISTS public.medico_occasion_catalog_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    occasion_catalog_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_occasion_catalogs (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name character varying(255) NOT NULL,
    description text,
    icon character varying(50),
    background_color character varying(50),
    is_active boolean DEFAULT true,
    display_order integer DEFAULT 0,
    valid_from date,
    valid_until date,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_order_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    catalog_item_id uuid,
    variant_id uuid,
    item_name text NOT NULL,
    quantity integer DEFAULT 1 NOT NULL,
    unit_price numeric(10,2) NOT NULL,
    total_price numeric(10,2) NOT NULL,
    modifiers jsonb,
    special_instructions text,
    status text DEFAULT 'pending'::text,
    kot_printed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_orders (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    order_number text NOT NULL,
    table_id uuid,
    customer_name text,
    customer_phone text,
    order_type text DEFAULT 'dine_in'::text NOT NULL,
    status text DEFAULT 'pending'::text,
    subtotal numeric(10,2) DEFAULT 0 NOT NULL,
    tax_amount numeric(10,2) DEFAULT 0,
    discount_amount numeric(10,2) DEFAULT 0,
    total_amount numeric(10,2) DEFAULT 0 NOT NULL,
    payment_method text,
    payment_status text DEFAULT 'pending'::text,
    special_instructions text,
    delivery_address text,
    is_online_order boolean DEFAULT false,
    online_platform text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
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
    stamp_reward_label text
);

CREATE TABLE IF NOT EXISTS public.medico_platform_softwares (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    description text,
    icon_name text DEFAULT 'Box'::text NOT NULL,
    default_url text,
    is_active boolean DEFAULT true NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    logo_url text,
    addon_supabase_url text,
    addon_supabase_anon_key text,
    data_permissions text[] DEFAULT '{}'::text[] NOT NULL,
    webhook_enabled boolean DEFAULT false NOT NULL,
    webhook_endpoint text
);

CREATE TABLE IF NOT EXISTS public.medico_promo_codes (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    code text NOT NULL,
    description text,
    discount_type text DEFAULT 'percentage'::text NOT NULL,
    discount_value numeric(10,2) NOT NULL,
    min_order_value numeric(10,2) DEFAULT 0,
    max_discount numeric(10,2),
    usage_limit integer,
    used_count integer DEFAULT 0,
    valid_from timestamp with time zone,
    valid_until timestamp with time zone,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_registration_promo_codes (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    description text,
    discount_type text DEFAULT 'percentage'::text NOT NULL,
    discount_value numeric DEFAULT 0 NOT NULL,
    max_discount numeric,
    min_order_value numeric DEFAULT 0,
    usage_limit integer,
    used_count integer DEFAULT 0,
    is_active boolean DEFAULT true,
    valid_from timestamp with time zone,
    valid_until timestamp with time zone,
    applies_to text DEFAULT 'registration'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    applicable_plan_ids text[]
);

CREATE TABLE IF NOT EXISTS public.medico_stamp_credit_log (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    credited_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_stamp_reminder_logs (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    customer_name text,
    channel text DEFAULT 'whatsapp'::text NOT NULL,
    stamps_at_send integer,
    stamps_required integer,
    message_preview text,
    sent_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_stamp_revert_log (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    reverted_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_stamp_settings (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    stamps_required integer DEFAULT 10 NOT NULL,
    reward_type text DEFAULT 'flat'::text NOT NULL,
    reward_value numeric DEFAULT 0 NOT NULL,
    reward_max_discount numeric,
    reward_item_id uuid,
    reward_label text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    min_order_value numeric DEFAULT 0 NOT NULL,
    CONSTRAINT stamp_settings_required_check CHECK (((stamps_required >= 1) AND (stamps_required <= 100))),
    CONSTRAINT stamp_settings_reward_type_check CHECK ((reward_type = ANY (ARRAY['flat'::text, 'percentage'::text, 'free_item'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_store_addon_connections (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    software_id uuid NOT NULL,
    api_key_hash text NOT NULL,
    api_key_prefix text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    data_permissions text[] DEFAULT '{}'::text[] NOT NULL,
    connected_at timestamp with time zone DEFAULT now() NOT NULL,
    last_used_at timestamp with time zone,
    revoked_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    connection_label text,
    inbound_key_prefix text,
    inbound_key_hash text,
    inbound_permissions text[] DEFAULT '{}'::text[] NOT NULL,
    inbound_last_used_at timestamp with time zone,
    CONSTRAINT store_addon_connections_status_check CHECK ((status = ANY (ARRAY['active'::text, 'revoked'::text, 'suspended'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_store_addon_subscriptions (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    addon_key text NOT NULL,
    addon_plan_id uuid,
    amount numeric DEFAULT 0 NOT NULL,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone,
    payment_status text DEFAULT 'pending'::text NOT NULL,
    upi_transaction_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_store_admin_otp (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    otp_code text NOT NULL,
    store_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    attempts integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_store_counters (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    counter_name text NOT NULL,
    cashier_name text,
    password text,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    can_sell_membership boolean DEFAULT true NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_store_registration_requests (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_name text NOT NULL,
    owner_name text NOT NULL,
    owner_email text NOT NULL,
    owner_phone text,
    address text,
    registration_fee numeric DEFAULT 898 NOT NULL,
    upi_transaction_id text,
    payment_status text DEFAULT 'pending'::text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    admin_notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    reviewed_at timestamp with time zone,
    created_store_id uuid,
    store_email text,
    store_contact_number text,
    store_whatsapp_number text,
    owner_contact_number text,
    owner_whatsapp_number text,
    second_owner_name text,
    second_owner_email text,
    second_owner_contact_number text,
    second_owner_whatsapp_number text
);

CREATE TABLE IF NOT EXISTS public.medico_store_softwares (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    platform_software_id uuid NOT NULL,
    custom_url text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    custom_name text
);

CREATE TABLE IF NOT EXISTS public.medico_store_subscriptions (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    plan_type text NOT NULL,
    amount integer NOT NULL,
    start_date timestamp with time zone DEFAULT now() NOT NULL,
    end_date timestamp with time zone,
    payment_status text DEFAULT 'pending'::text NOT NULL,
    upi_transaction_id text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    install_id text,
    CONSTRAINT store_subscriptions_payment_status_check CHECK ((payment_status = ANY (ARRAY['pending'::text, 'completed'::text, 'expired'::text, 'cancelled'::text, 'paid'::text]))),
    CONSTRAINT store_subscriptions_plan_type_check CHECK ((plan_type = ANY (ARRAY['1_month'::text, '3_months'::text, '6_months'::text, '12_months'::text, 'lifetime'::text, 'starter_3'::text, 'starter_6'::text, 'starter_12'::text, 'growth_3'::text, 'growth_6'::text, 'growth_12'::text, 'pro_3'::text, 'pro_6'::text, 'pro_12'::text, 'local_3'::text, 'local_6'::text, 'local_12'::text, 'local_lifetime'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_stores (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    name text NOT NULL,
    owner_name text NOT NULL,
    email text NOT NULL,
    access_code text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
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
    takeaway_packing_charge numeric DEFAULT 0,
    upi_id text,
    upi_name text,
    google_review_url text,
    catalog_access_type text DEFAULT 'full_access'::text,
    catalog_access_radius numeric DEFAULT 2,
    catalog_open_time time without time zone,
    catalog_close_time time without time zone,
    wifi_network_name text,
    zomato_api_key text,
    swiggy_api_key text,
    other_platform_name text,
    other_platform_api_key text,
    operations_display_enabled boolean DEFAULT false,
    admin_password text,
    admin_face_data text,
    logo_url text,
    require_customer_details boolean DEFAULT false,
    whatsapp_bill_enabled boolean DEFAULT false,
    business_whatsapp_number text,
    currency text DEFAULT 'INR'::text,
    cash_counters_enabled boolean DEFAULT false,
    catalog_link_password text,
    inventory_link_password text,
    orders_link_password text,
    operations_link_password text,
    catalog_primary_color text,
    catalog_bg_color text,
    catalog_logo_url text,
    catalog_card_color text,
    catalog_text_color text,
    catalog_theme character varying DEFAULT 'default'::character varying,
    catalog_colors_swapped boolean DEFAULT false,
    reservation_link_password text,
    default_bill_format text DEFAULT 'thermal58'::text,
    created_via text DEFAULT 'local'::text NOT NULL,
    country_code text,
    country_name text,
    currency_symbol text DEFAULT '₹'::text,
    currency_code text DEFAULT 'INR'::text,
    email_verified boolean DEFAULT false NOT NULL,
    email_verified_at timestamp with time zone,
    customer_link_password text,
    storage_mode text DEFAULT 'cloud'::text NOT NULL,
    CONSTRAINT stores_storage_mode_check CHECK ((storage_mode = ANY (ARRAY['cloud'::text, 'local'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_subscription_plans (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_key text NOT NULL,
    name text NOT NULL,
    duration_months integer NOT NULL,
    price numeric DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true,
    description text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    plan_tier text DEFAULT 'starter'::text NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_support_tickets (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    store_name text NOT NULL,
    subject text NOT NULL,
    description text NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    priority text DEFAULT 'medium'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    image_url text,
    branch_id uuid,
    last_replied_by_manager_access_id uuid,
    resolved_by_manager_access_id uuid,
    assigned_manager_access_id uuid,
    assigned_executive_id uuid
);

CREATE TABLE IF NOT EXISTS public.medico_supported_countries (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    country_name text NOT NULL,
    country_code text NOT NULL,
    currency_code text NOT NULL,
    currency_symbol text NOT NULL,
    currency_name text NOT NULL,
    price_step_up_percentage numeric DEFAULT 0,
    price_step_down_percentage numeric DEFAULT 0,
    final_plan_price numeric,
    is_active boolean DEFAULT true,
    created_at timestamp with time zone DEFAULT now(),
    updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.medico_suppressed_emails (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    reason text NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT suppressed_emails_reason_check CHECK ((reason = ANY (ARRAY['unsubscribe'::text, 'bounce'::text, 'complaint'::text])))
);

CREATE TABLE IF NOT EXISTS public.medico_table_reservations (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    table_id uuid NOT NULL,
    customer_name text NOT NULL,
    customer_phone text,
    party_size integer NOT NULL,
    reservation_date date NOT NULL,
    reservation_time time without time zone NOT NULL,
    duration_minutes integer DEFAULT 90,
    status text DEFAULT 'confirmed'::text,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.medico_ticket_replies (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    message text NOT NULL,
    is_admin_reply boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    image_url text,
    manager_access_id uuid
);

CREATE TABLE IF NOT EXISTS public.medico_webhook_logs (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid,
    software_id uuid,
    connection_id uuid,
    event text NOT NULL,
    endpoint text NOT NULL,
    request_payload jsonb,
    response_status integer,
    response_body text,
    error text,
    attempt integer DEFAULT 1 NOT NULL,
    delivered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Primary keys
DO $$ BEGIN
  ALTER TABLE public.medico_addon_plans ADD CONSTRAINT medico_addon_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_bill_records ADD CONSTRAINT medico_bill_records_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_tables ADD CONSTRAINT medico_store_tables_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_cash_register ADD CONSTRAINT medico_cash_register_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_combo_items ADD CONSTRAINT medico_combo_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_combos ADD CONSTRAINT medico_combos_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_contact_queries ADD CONSTRAINT medico_contact_queries_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_contact_query_comments ADD CONSTRAINT medico_contact_query_comments_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customer_memberships ADD CONSTRAINT medico_customer_memberships_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customer_stamps ADD CONSTRAINT medico_customer_stamps_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customer_wallet_transactions ADD CONSTRAINT medico_customer_wallet_transactions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customers ADD CONSTRAINT medico_customers_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_discount_milestones ADD CONSTRAINT medico_discount_milestones_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_email_send_log ADD CONSTRAINT medico_email_send_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_email_send_state ADD CONSTRAINT medico_email_send_state_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_email_unsubscribe_tokens ADD CONSTRAINT medico_email_unsubscribe_tokens_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_expenses ADD CONSTRAINT medico_expenses_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_food_aggregators ADD CONSTRAINT medico_food_aggregators_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_head_admin_settings ADD CONSTRAINT medico_head_admin_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_hero_banners ADD CONSTRAINT medico_hero_banners_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_installed_addons ADD CONSTRAINT medico_installed_addons_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_item_modifiers ADD CONSTRAINT medico_item_modifiers_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_item_variants ADD CONSTRAINT medico_item_variants_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_linked_stores ADD CONSTRAINT medico_linked_stores_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_loyalty_discounts ADD CONSTRAINT medico_loyalty_discounts_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_membership_plans ADD CONSTRAINT medico_membership_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_membership_settings ADD CONSTRAINT medico_membership_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_catalog_categories ADD CONSTRAINT medico_catalog_categories_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_catalog_items ADD CONSTRAINT medico_catalog_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_occasion_catalog_items ADD CONSTRAINT medico_occasion_catalog_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_occasion_catalogs ADD CONSTRAINT medico_occasion_catalogs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_order_items ADD CONSTRAINT medico_order_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_orders ADD CONSTRAINT medico_orders_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_platform_softwares ADD CONSTRAINT medico_platform_softwares_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_promo_codes ADD CONSTRAINT medico_promo_codes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_registration_promo_codes ADD CONSTRAINT medico_registration_promo_codes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_credit_log ADD CONSTRAINT medico_stamp_credit_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_reminder_logs ADD CONSTRAINT medico_stamp_reminder_logs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_revert_log ADD CONSTRAINT medico_stamp_revert_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_settings ADD CONSTRAINT medico_stamp_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_addon_connections ADD CONSTRAINT medico_store_addon_connections_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_addon_subscriptions ADD CONSTRAINT medico_store_addon_subscriptions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_admin_otp ADD CONSTRAINT medico_store_admin_otp_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_counters ADD CONSTRAINT medico_store_counters_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_registration_requests ADD CONSTRAINT medico_store_registration_requests_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_softwares ADD CONSTRAINT medico_store_softwares_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_subscriptions ADD CONSTRAINT medico_store_subscriptions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stores ADD CONSTRAINT medico_stores_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_subscription_plans ADD CONSTRAINT medico_subscription_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_support_tickets ADD CONSTRAINT medico_support_tickets_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_supported_countries ADD CONSTRAINT medico_supported_countries_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_suppressed_emails ADD CONSTRAINT medico_suppressed_emails_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_table_reservations ADD CONSTRAINT medico_table_reservations_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_ticket_replies ADD CONSTRAINT medico_ticket_replies_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_webhook_logs ADD CONSTRAINT medico_webhook_logs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;

-- Unique constraints
DO $$ BEGIN
  ALTER TABLE public.medico_addon_plans ADD CONSTRAINT medico_addon_plans_addon_key_duration_months_key UNIQUE (addon_key, duration_months);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_cash_register ADD CONSTRAINT medico_cash_register_store_id_date_counter_name_key UNIQUE (store_id, date, counter_name);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customer_memberships ADD CONSTRAINT medico_customer_memberships_store_id_customer_phone_key UNIQUE (store_id, customer_phone);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_customer_stamps ADD CONSTRAINT medico_customer_stamps_store_phone_unique UNIQUE (store_id, customer_phone);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_email_unsubscribe_tokens ADD CONSTRAINT medico_email_unsubscribe_tokens_email_key UNIQUE (email);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_email_unsubscribe_tokens ADD CONSTRAINT medico_email_unsubscribe_tokens_token_key UNIQUE (token);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_linked_stores ADD CONSTRAINT medico_linked_stores_primary_store_id_linked_store_id_key UNIQUE (primary_store_id, linked_store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_loyalty_discounts ADD CONSTRAINT medico_loyalty_discounts_store_id_visit_threshold_key UNIQUE (store_id, visit_threshold);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_membership_plans ADD CONSTRAINT medico_membership_plans_store_id_tier_key UNIQUE (store_id, tier);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_membership_settings ADD CONSTRAINT medico_membership_settings_store_id_key UNIQUE (store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_occasion_catalog_items ADD CONSTRAINT medico_occasion_catalog_items_occasion_catalog_id_catalog_item_id_key UNIQUE (occasion_catalog_id, catalog_item_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_registration_promo_codes ADD CONSTRAINT medico_registration_promo_codes_code_key UNIQUE (code);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_credit_log ADD CONSTRAINT medico_stamp_credit_log_order_id_key UNIQUE (order_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_revert_log ADD CONSTRAINT medico_stamp_revert_log_order_id_key UNIQUE (order_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stamp_settings ADD CONSTRAINT medico_stamp_settings_store_id_key UNIQUE (store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_store_counters ADD CONSTRAINT medico_store_counters_store_id_counter_name_key UNIQUE (store_id, counter_name);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stores ADD CONSTRAINT medico_stores_access_code_key UNIQUE (access_code);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_stores ADD CONSTRAINT medico_stores_slug_key UNIQUE (slug);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_subscription_plans ADD CONSTRAINT medico_subscription_plans_plan_key_key UNIQUE (plan_key);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_suppressed_emails ADD CONSTRAINT medico_suppressed_emails_email_key UNIQUE (email);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;

-- Enable RLS on all tables (policies added by 000_baseline.sql and later migrations)
ALTER TABLE public.medico_addon_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_bill_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_cash_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_combo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_contact_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_contact_query_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customer_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customer_stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customer_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_discount_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_email_send_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_email_send_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_email_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_food_aggregators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_head_admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_hero_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_installed_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_item_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_linked_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_loyalty_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_membership_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_occasion_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_occasion_catalogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_platform_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_registration_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stamp_credit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stamp_reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stamp_revert_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stamp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_addon_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_addon_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_admin_otp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_registration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_store_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_supported_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_suppressed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_table_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_ticket_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medico_webhook_logs ENABLE ROW LEVEL SECURITY;

-- ##### from 000_baseline.sql #####

-- ============================================================================
-- HOST BASELINE — Consolidated schema for the MEDIco host Supabase project
-- Generated: 2026-05-17
--
-- Run this entire script on ANY Supabase project that should act as the host
-- (current host, or a brand-new one you are migrating to).
--
-- Fully idempotent — safe to re-run.
--
-- Scope of this baseline:
--   * Customer Dues (Khata) feature: tables, RLS, ledger, RPC
--   * medico_bill_records dues addendum
--   * medico_orders dues columns
--
-- NOTE: The base host tables (medico_orders, medico_bill_records,
-- medico_customers, medico_software_*, etc.) were created by earlier
-- bootstrap prompts run directly against the host before this baseline file
-- existed. If you are setting up a TRULY empty Supabase project, run those
-- earlier prompts first (see docs/accountancy-app-bootstrap-prompt.md and the
-- salon/MEDIco bootstrap prompts) and THEN run this file.
--
-- From this date forward, every new backend change is captured as a dated
-- file in docs/host-migrations/ — run them in chronological order after this
-- baseline.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1) medico_orders: dues columns
-- ----------------------------------------------------------------------------
ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.medico_orders.due_amount IS
  'Amount of THIS order put on customer khata (carried forward as dues).';
COMMENT ON COLUMN public.medico_orders.previous_dues_cleared IS
  'Amount of OLD dues settled in this order.';
COMMENT ON COLUMN public.medico_orders.amount_paid IS
  'Cash/UPI/card actually collected = total_amount + previous_dues_cleared - due_amount.';


-- ----------------------------------------------------------------------------
-- 2) medico_bill_records: dues columns (for public BillView)
-- ----------------------------------------------------------------------------
ALTER TABLE public.medico_bill_records
  ADD COLUMN IF NOT EXISTS due_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS previous_dues_cleared numeric(12,2),
  ADD COLUMN IF NOT EXISTS amount_paid numeric(12,2);

COMMENT ON COLUMN public.medico_bill_records.due_amount IS
  'Amount of THIS bill put on customer khata.';
COMMENT ON COLUMN public.medico_bill_records.previous_dues_cleared IS
  'Amount of OLD dues cleared on this bill.';
COMMENT ON COLUMN public.medico_bill_records.amount_paid IS
  'Cash/UPI/card collected = order_total + previous_dues_cleared - due_amount.';


-- ----------------------------------------------------------------------------
-- 3) medico_customer_dues — current khata balance per (store, phone)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_customer_dues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  balance numeric(12,2) NOT NULL DEFAULT 0,
  last_due_at timestamptz,
  last_cleared_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS medico_customer_dues_store_phone_uidx
  ON public.medico_customer_dues (store_id, customer_phone);

ALTER TABLE public.medico_customer_dues ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access medico_customer_dues" ON public.medico_customer_dues;
CREATE POLICY "Public access medico_customer_dues"
  ON public.medico_customer_dues FOR ALL
  USING (true) WITH CHECK (true);


-- ----------------------------------------------------------------------------
-- 4) medico_customer_due_ledger — append-only audit log
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_customer_due_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  order_id uuid,
  order_number text,
  event_type text NOT NULL CHECK (event_type IN ('add','clear_full','clear_partial')),
  amount numeric(12,2) NOT NULL,
  balance_after numeric(12,2) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS medico_customer_due_ledger_lookup_idx
  ON public.medico_customer_due_ledger (store_id, customer_phone, created_at DESC);

ALTER TABLE public.medico_customer_due_ledger ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access medico_customer_due_ledger" ON public.medico_customer_due_ledger;
CREATE POLICY "Public access medico_customer_due_ledger"
  ON public.medico_customer_due_ledger FOR ALL
  USING (true) WITH CHECK (true);


-- ----------------------------------------------------------------------------
-- 5) medico_apply_customer_due — atomic add / clear RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.medico_apply_customer_due(
  _store_id uuid,
  _customer_phone text,
  _customer_name text,
  _order_id uuid,
  _order_number text,
  _add numeric,
  _clear numeric
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.medico_customer_dues%ROWTYPE;
  _prev_balance numeric(12,2) := 0;
  _new_balance numeric(12,2) := 0;
  _add_amt numeric(12,2) := COALESCE(_add, 0);
  _clear_amt numeric(12,2) := COALESCE(_clear, 0);
  _event text;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;

  IF _add_amt < 0 OR _clear_amt < 0 THEN
    RETURN jsonb_build_object('status','invalid_amount');
  END IF;

  SELECT * INTO _row
  FROM public.medico_customer_dues
  WHERE store_id = _store_id AND customer_phone = _customer_phone
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.medico_customer_dues (store_id, customer_phone, customer_name, balance)
    VALUES (_store_id, _customer_phone, _customer_name, 0)
    RETURNING * INTO _row;
  END IF;

  _prev_balance := COALESCE(_row.balance, 0);

  IF _clear_amt > _prev_balance THEN
    _clear_amt := _prev_balance;
  END IF;

  _new_balance := GREATEST(_prev_balance - _clear_amt + _add_amt, 0);

  UPDATE public.medico_customer_dues
  SET balance = _new_balance,
      customer_name = COALESCE(_customer_name, customer_name),
      last_due_at = CASE WHEN _add_amt > 0 THEN now() ELSE last_due_at END,
      last_cleared_at = CASE WHEN _clear_amt > 0 THEN now() ELSE last_cleared_at END,
      updated_at = now()
  WHERE id = _row.id;

  IF _clear_amt > 0 THEN
    _event := CASE WHEN _new_balance = 0 AND _add_amt = 0 THEN 'clear_full' ELSE 'clear_partial' END;
    INSERT INTO public.medico_customer_due_ledger
      (store_id, customer_phone, customer_name, order_id, order_number, event_type, amount, balance_after)
    VALUES
      (_store_id, _customer_phone, _customer_name, _order_id, _order_number, _event, _clear_amt,
       GREATEST(_prev_balance - _clear_amt, 0));
  END IF;

  IF _add_amt > 0 THEN
    INSERT INTO public.medico_customer_due_ledger
      (store_id, customer_phone, customer_name, order_id, order_number, event_type, amount, balance_after)
    VALUES
      (_store_id, _customer_phone, _customer_name, _order_id, _order_number, 'add', _add_amt, _new_balance);
  END IF;

  RETURN jsonb_build_object(
    'status','ok',
    'previous_balance', _prev_balance,
    'cleared', _clear_amt,
    'added', _add_amt,
    'balance', _new_balance
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.medico_apply_customer_due(uuid,text,text,uuid,text,numeric,numeric)
  TO anon, authenticated, service_role;

-- ============================================================================
-- END BASELINE
-- ============================================================================


-- ##### from 000_baseline_buckets.sql #####

-- ============================================================================
-- HOST BASELINE — Storage buckets (MEDIco)
-- Generated: 2026-05-17 (updated 2026-05-21)
--
-- Idempotent. Run on any Supabase project that should host MEDIco assets.
--
-- NOTE: Buckets are prefixed with `medico-` so this project can be shared with
-- other softwares (addon1-*, salon-*, expense-*, crm-*, superadmin-*) without
-- bucket-name collisions. The migrate-to-new-host edge function writes into
-- these `medico-*` bucket names.
--
-- If you previously ran an older version of this file that created
-- unprefixed buckets (store-logos, bills, software-logos, employee-faces),
-- delete those four buckets from the Storage dashboard after running this
-- file. They are not used by anything.
-- ============================================================================

-- Public buckets ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('medico-store-logos',    'medico-store-logos',    true),
  ('medico-bills',          'medico-bills',          true),
  ('medico-software-logos', 'medico-software-logos', true)
ON CONFLICT (id) DO NOTHING;

-- Private bucket ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES
  ('medico-employee-faces', 'medico-employee-faces', false)
ON CONFLICT (id) DO NOTHING;


-- Public read access for public buckets -------------------------------------
DROP POLICY IF EXISTS "Public read medico-store-logos"     ON storage.objects;
CREATE POLICY "Public read medico-store-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'medico-store-logos');

DROP POLICY IF EXISTS "Public read medico-bills"           ON storage.objects;
CREATE POLICY "Public read medico-bills"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'medico-bills');

DROP POLICY IF EXISTS "Public read medico-software-logos"  ON storage.objects;
CREATE POLICY "Public read medico-software-logos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'medico-software-logos');


-- Writable from anon/service for public buckets (MEDIco uploads use anon) ----
DROP POLICY IF EXISTS "Public write medico-store-logos"    ON storage.objects;
CREATE POLICY "Public write medico-store-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'medico-store-logos')
  WITH CHECK (bucket_id = 'medico-store-logos');

DROP POLICY IF EXISTS "Public write medico-bills"          ON storage.objects;
CREATE POLICY "Public write medico-bills"
  ON storage.objects FOR ALL
  USING (bucket_id = 'medico-bills')
  WITH CHECK (bucket_id = 'medico-bills');

DROP POLICY IF EXISTS "Public write medico-software-logos" ON storage.objects;
CREATE POLICY "Public write medico-software-logos"
  ON storage.objects FOR ALL
  USING (bucket_id = 'medico-software-logos')
  WITH CHECK (bucket_id = 'medico-software-logos');


-- medico-employee-faces: authenticated-only (service_role bypasses RLS) ------
DROP POLICY IF EXISTS "Auth read medico-employee-faces"    ON storage.objects;
CREATE POLICY "Auth read medico-employee-faces"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'medico-employee-faces');

DROP POLICY IF EXISTS "Auth write medico-employee-faces"   ON storage.objects;
CREATE POLICY "Auth write medico-employee-faces"
  ON storage.objects FOR ALL
  TO authenticated
  USING (bucket_id = 'medico-employee-faces')
  WITH CHECK (bucket_id = 'medico-employee-faces');

-- ============================================================================
-- END BUCKETS
-- ============================================================================


-- ##### from 002_dues_audit_log.sql #####

-- 002_dues_audit_log.sql
-- Audit trail for every "Clear All" / "Partial Clear" / "Mark Due" action
-- performed from the POS. Insert-only, public read for ops dashboards.
--
-- Run this once on the SharedBackend (anetgvxlfdtyjdtzjmsa) project.
-- POSBilling.tsx writes one row per dues-affecting checkout. Failures are
-- swallowed (console.warn only) so the order itself can never be blocked
-- by an audit-log outage.

CREATE TABLE IF NOT EXISTS public.medico_dues_audit_log (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at             timestamptz NOT NULL DEFAULT now(),
  store_id               uuid NOT NULL,
  order_id               uuid,
  order_number           text,
  customer_phone         text NOT NULL,
  customer_name          text,
  actor_counter          text,              -- which counter/cashier did this
  action                 text NOT NULL,     -- mark_due | clear_all | partial_clear | due_and_clear
  bill_total             numeric(12,2) NOT NULL DEFAULT 0,
  previous_due_balance   numeric(12,2) NOT NULL DEFAULT 0,
  previous_dues_cleared  numeric(12,2) NOT NULL DEFAULT 0,
  new_due_amount         numeric(12,2) NOT NULL DEFAULT 0,
  amount_paid            numeric(12,2) NOT NULL DEFAULT 0,
  remaining_dues_after   numeric(12,2) NOT NULL DEFAULT 0,
  CONSTRAINT medico_dues_audit_action_chk
    CHECK (action IN ('mark_due','clear_all','partial_clear','due_and_clear'))
);

CREATE INDEX IF NOT EXISTS medico_dues_audit_store_phone_idx
  ON public.medico_dues_audit_log (store_id, customer_phone, created_at DESC);
CREATE INDEX IF NOT EXISTS medico_dues_audit_order_idx
  ON public.medico_dues_audit_log (order_id);

ALTER TABLE public.medico_dues_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public insert dues audit" ON public.medico_dues_audit_log;
CREATE POLICY "Public insert dues audit"
  ON public.medico_dues_audit_log FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "Public read dues audit" ON public.medico_dues_audit_log;
CREATE POLICY "Public read dues audit"
  ON public.medico_dues_audit_log FOR SELECT TO public USING (true);
-- No UPDATE / DELETE policy → log is append-only.


-- ##### from 2026-05-18_addon_combo_price.sql #####

-- 2026-05-18 Add-on Combo Discount Price
-- Adds an optional combo price for the full add-on bundle (all 4 add-ons:
-- whatsapp_bill + loyalty_card + membership + virtual_wallet) on the host
-- medico_head_admin_settings row. When set and > 0 and the customer selects
-- ALL active add-ons at checkout, the checkout will replace the sum of the
-- individual add-on prices with this single combo price and show the
-- difference as a "Combo Discount" line in the order summary.
--
-- Idempotent.

ALTER TABLE public.medico_head_admin_settings
  ADD COLUMN IF NOT EXISTS addon_combo_price numeric(10,2);

COMMENT ON COLUMN public.medico_head_admin_settings.addon_combo_price IS
  'Combo price for the full 4-addon bundle (12-month). NULL or 0 disables the combo.';


-- ##### from 2026-05-18_counter_origin_flag.sql #####

-- 2026-05-18 — Mark orders that actually originated from a counter's external
-- link, so per-counter analytics (Counter-wise Contribution, Counter
-- Performance, Sales by Counter, etc.) only reflect those orders.
-- Admin-side POS, wallet recharges and pending-payment settlements must NOT
-- appear under a counter even if they carry a counter_name field.

ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS is_counter_origin boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.medico_orders.is_counter_origin IS
  'True only when the order was created via a counter''s external link (EmployeeCashCounter / POSBilling with hideCounterSelector). Used to scope per-counter analytics.';

-- Backfill: leave existing rows as false. Per-counter analytics will simply
-- ignore historical admin-POS rows that were previously mis-attributed.


-- ##### from 2026-05-18_local_plan_types.sql #####

-- 2026-05-18 — Allow Local plan in medico_store_subscriptions.plan_type
--
-- The legacy CHECK constraint only permitted starter_/pro_/growth_ values, so
-- SuperAdmin → Subscriptions → Assign Plan fails with
--   new row for relation medico_store_subscriptions
--   violates check constraint medico_store_subscriptions_plan_type_check
-- whenever the chosen plan is Local (local_3 / local_6 / local_12).
--
-- This migration drops the old constraint and re-adds it including the Local
-- tier. Idempotent — safe to re-run.

ALTER TABLE public.medico_store_subscriptions
  DROP CONSTRAINT IF EXISTS medico_store_subscriptions_plan_type_check;

ALTER TABLE public.medico_store_subscriptions
  ADD CONSTRAINT medico_store_subscriptions_plan_type_check
  CHECK (plan_type IN (
    'starter_3', 'starter_6', 'starter_12',
    'pro_3',     'pro_6',     'pro_12',
    'local_3',   'local_6',   'local_12',
    'growth_6',
    '3_months'
  ));


-- ##### from 2026-05-18_virtual_wallet.sql #####

-- 2026-05-18 — Virtual Wallet add-on
-- Adds wallet balance + share link on customers, a wallet transactions table,
-- a safe medico_apply_wallet_transaction() function, and seeds 3/6/12 mo addon plans
-- for the `virtual_wallet` add-on.
-- Idempotent: safe to re-run.

-- 1) Customers: wallet columns
ALTER TABLE public.medico_customers
  ADD COLUMN IF NOT EXISTS wallet_balance numeric(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS wallet_link text;

-- 2) Wallet transactions log
CREATE TABLE IF NOT EXISTS public.medico_customer_wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  customer_id uuid NOT NULL REFERENCES public.medico_customers(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('recharge','deduct','refund')),
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  balance_after numeric(10,2) NOT NULL,
  order_id uuid,
  payment_method text,
  note text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_cwt_customer
  ON public.medico_customer_wallet_transactions(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medico_cwt_store
  ON public.medico_customer_wallet_transactions(store_id, created_at DESC);

ALTER TABLE public.medico_customer_wallet_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public access to medico_customer_wallet_transactions"
  ON public.medico_customer_wallet_transactions;
CREATE POLICY "Allow public access to medico_customer_wallet_transactions"
  ON public.medico_customer_wallet_transactions
  FOR ALL USING (true) WITH CHECK (true);

-- 3) Safe recharge / deduct / refund function (row-locked)
CREATE OR REPLACE FUNCTION public.medico_apply_wallet_transaction(
  _customer_id uuid,
  _type text,
  _amount numeric,
  _order_id uuid DEFAULT NULL,
  _payment_method text DEFAULT NULL,
  _note text DEFAULT NULL,
  _created_by text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.medico_customers%ROWTYPE;
  _new_balance numeric(10,2);
BEGIN
  IF _customer_id IS NULL OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _row FROM public.medico_customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status','customer_not_found');
  END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_row.wallet_balance, 0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance',_row.wallet_balance);
    END IF;
    _new_balance := COALESCE(_row.wallet_balance, 0) - _amount;
  ELSE
    _new_balance := COALESCE(_row.wallet_balance, 0) + _amount;
  END IF;

  UPDATE public.medico_customers
     SET wallet_balance = _new_balance,
         updated_at = now()
   WHERE id = _customer_id;

  INSERT INTO public.medico_customer_wallet_transactions
    (store_id, customer_id, type, amount, balance_after, order_id, payment_method, note, created_by)
  VALUES
    (_row.store_id, _customer_id, _type, _amount, _new_balance, _order_id, _payment_method, _note, _created_by);

  RETURN jsonb_build_object('status','ok','balance_after', _new_balance);
END;
$$;

-- 4) Seed default addon plans (3/6/12 mo)
INSERT INTO public.medico_addon_plans (addon_key, name, description, duration_months, price, display_order, is_active)
SELECT * FROM (VALUES
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 3,  599, 30, true),
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 6,  999, 31, true),
  ('virtual_wallet','Virtual Wallet','Let customers prepay and pay from a digital wallet on every visit.', 12, 1799, 32, true)
) AS v(addon_key, name, description, duration_months, price, display_order, is_active)
WHERE NOT EXISTS (
  SELECT 1 FROM public.medico_addon_plans p
  WHERE p.addon_key = v.addon_key AND p.duration_months = v.duration_months
);

-- 5) Realtime
DO $$
BEGIN
  BEGIN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_customer_wallet_transactions';
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;


-- ##### from 2026-05-18_wallet_module_toggle.sql #####

-- 2026-05-18 — Virtual Wallet module toggle on store settings
-- Adds wallet_enabled flag on medico_stores. Idempotent.

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS wallet_enabled boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.medico_stores.wallet_enabled IS
  'When true, the Virtual Wallet module is active for this store (requires the virtual_wallet add-on).';


-- ##### from 2026-05-18_wallet_rpc_v2.sql #####

-- 2026-05-18 — Virtual Wallet RPC v2
-- Replaces medico_apply_wallet_transaction() with the signature the client
-- actually calls: store_id + customer_phone (+ optional customer_name) instead
-- of pre-resolved customer_id. Auto-creates the medico_customers row if missing.
-- Also adds extra audit columns to medico_customer_wallet_transactions.
-- Idempotent: safe to re-run.

-- 1) Extra audit columns on the transactions log
ALTER TABLE public.medico_customer_wallet_transactions
  ADD COLUMN IF NOT EXISTS customer_phone text,
  ADD COLUMN IF NOT EXISTS customer_name text,
  ADD COLUMN IF NOT EXISTS counter_name text,
  ADD COLUMN IF NOT EXISTS order_number text;

-- 2) Drop the old signature if present (different arg list)
DROP FUNCTION IF EXISTS public.medico_apply_wallet_transaction(
  uuid, text, numeric, uuid, text, text, text
);

-- 3) New signature matching client (POSBilling + WalletRechargeDialog)
CREATE OR REPLACE FUNCTION public.medico_apply_wallet_transaction(
  _store_id uuid,
  _customer_phone text,
  _customer_name text DEFAULT NULL,
  _type text DEFAULT 'recharge',
  _amount numeric DEFAULT 0,
  _payment_method text DEFAULT NULL,
  _note text DEFAULT NULL,
  _counter_name text DEFAULT NULL,
  _order_id uuid DEFAULT NULL,
  _order_number text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _cust public.medico_customers%ROWTYPE;
  _new_balance numeric(10,2);
  _phone text;
BEGIN
  _phone := btrim(COALESCE(_customer_phone, ''));
  IF _store_id IS NULL OR _phone = '' OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _cust
  FROM public.medico_customers
  WHERE store_id = _store_id AND phone = _phone
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO public.medico_customers (store_id, phone, name, wallet_balance)
    VALUES (_store_id, _phone, _customer_name, 0)
    RETURNING * INTO _cust;
  ELSIF _customer_name IS NOT NULL AND (COALESCE(_cust.name,'') = '') THEN
    UPDATE public.medico_customers SET name = _customer_name WHERE id = _cust.id;
  END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_cust.wallet_balance, 0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance', _cust.wallet_balance);
    END IF;
    _new_balance := COALESCE(_cust.wallet_balance, 0) - _amount;
  ELSE
    _new_balance := COALESCE(_cust.wallet_balance, 0) + _amount;
  END IF;

  UPDATE public.medico_customers
     SET wallet_balance = _new_balance,
         updated_at = now()
   WHERE id = _cust.id;

  INSERT INTO public.medico_customer_wallet_transactions
    (store_id, customer_id, customer_phone, customer_name, type, amount,
     balance_after, order_id, order_number, payment_method, note, counter_name)
  VALUES
    (_store_id, _cust.id, _phone, COALESCE(_customer_name, _cust.name),
     _type, _amount, _new_balance, _order_id, _order_number,
     _payment_method, _note, _counter_name);

  RETURN jsonb_build_object(
    'status','ok',
    'balance', _new_balance,
    'previous_balance', COALESCE(_cust.wallet_balance, 0),
    'customer_id', _cust.id
  );
END;
$$;


-- ##### from 2026-05-21_menufy_auth_scaffold.sql #####

-- =============================================================================
-- Phase 4 — Per-software auth isolation: MEDIco scaffold
-- =============================================================================
-- Run this in the NEW project (tgvnfnsrmbupoginoyqm) SQL editor AFTER Phase 3
-- cutover. Idempotent — safe to re-run.
--
-- What this does:
--   1. Creates `medico_app_role` enum with three values: head_admin,
--      store_admin, employee.
--   2. Creates `medico_profiles` (1:1 with auth.users for MEDIco members).
--   3. Creates `medico_user_roles` (many-to-many, the ONLY source of truth
--      for roles — never store roles on profiles).
--   4. Creates `public.medico_has_role(uuid, medico_app_role)` security-definer
--      function — use this in every medico_* RLS policy to avoid recursion.
--   5. Adds `medico_handle_new_user` trigger that creates a `medico_profiles`
--      row when an auth.users row is inserted with raw_user_meta_data->>'app'
--      = 'MEDIco'. (No-op for users that belong to other softwares.)
--   6. RLS on the two new tables.
--
-- What this DOES NOT do (intentional — keeps current login flows working):
--   - Does NOT rewrite existing medico_* table RLS to require a
--     medico_profiles row. Today MEDIco auth still uses access_code +
--     admin_password via the `verify-head-admin-login` edge function and the
--     medico_stores table; no rows exist in auth.users for store admins yet.
--   - Does NOT migrate any current admin/employee to Supabase Auth. That is
--     a separate, opt-in future migration.
--
-- Next sibling softwares (superadmin_*, addon1_*, expense_*, crm_*) follow
-- the exact same pattern with their own prefix.
-- =============================================================================

-- 1. Enum -----------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'medico_app_role') THEN
    CREATE TYPE public.medico_app_role AS ENUM ('head_admin', 'store_admin', 'employee');
  END IF;
END$$;

-- 1b. updated_at helper (create if missing — new host project may not have it)
CREATE OR REPLACE FUNCTION public.medico_update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. Profiles -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_profiles (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  email        text,
  store_id     uuid, -- nullable: head_admin has no single store
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS medico_profiles_store_id_idx
  ON public.medico_profiles(store_id);

ALTER TABLE public.medico_profiles ENABLE ROW LEVEL SECURITY;

-- updated_at trigger (reuses existing public.medico_update_updated_at_column)
DROP TRIGGER IF EXISTS trg_medico_profiles_updated_at ON public.medico_profiles;
CREATE TRIGGER trg_medico_profiles_updated_at
  BEFORE UPDATE ON public.medico_profiles
  FOR EACH ROW EXECUTE FUNCTION public.medico_update_updated_at_column();

-- 3. User roles -----------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_user_roles (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role       public.medico_app_role NOT NULL,
  store_id   uuid, -- optional scope: which store this role applies to
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role, store_id)
);

CREATE INDEX IF NOT EXISTS medico_user_roles_user_id_idx
  ON public.medico_user_roles(user_id);

ALTER TABLE public.medico_user_roles ENABLE ROW LEVEL SECURITY;

-- 4. medico_has_role() ----------------------------------------------------
CREATE OR REPLACE FUNCTION public.medico_has_role(_user_id uuid, _role public.medico_app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.medico_user_roles
    WHERE user_id = _user_id
      AND role    = _role
  );
$$;

-- Scoped variant: has this user the given role for this store?
CREATE OR REPLACE FUNCTION public.medico_has_role_for_store(
  _user_id uuid, _role public.medico_app_role, _store_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.medico_user_roles
    WHERE user_id = _user_id
      AND role    = _role
      AND (store_id IS NULL OR store_id = _store_id)
  );
$$;

-- Convenience: is this auth user a MEDIco member at all?
CREATE OR REPLACE FUNCTION public.medico_is_member(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.medico_profiles WHERE user_id = _user_id);
$$;

-- 5. Auto-create profile on signup ---------------------------------------
-- Only fires when the new user's metadata marks them as a MEDIco user
-- (raw_user_meta_data->>'app' = 'MEDIco'). Other softwares' signups are ignored.
CREATE OR REPLACE FUNCTION public.medico_handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF (NEW.raw_user_meta_data->>'app') = 'MEDIco' THEN
    INSERT INTO public.medico_profiles (user_id, email, display_name, store_id)
    VALUES (
      NEW.id,
      NEW.email,
      COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.email),
      NULLIF(NEW.raw_user_meta_data->>'store_id', '')::uuid
    )
    ON CONFLICT (user_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_medico ON auth.users;
CREATE TRIGGER on_auth_user_created_medico
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.medico_handle_new_user();

-- 6. RLS policies for the new tables -------------------------------------

-- medico_profiles: a user can see/update their own row; head_admin sees all.
DROP POLICY IF EXISTS medico_profiles_self_select        ON public.medico_profiles;
DROP POLICY IF EXISTS medico_profiles_self_update        ON public.medico_profiles;
DROP POLICY IF EXISTS medico_profiles_head_admin_select  ON public.medico_profiles;
DROP POLICY IF EXISTS medico_profiles_head_admin_all     ON public.medico_profiles;

CREATE POLICY medico_profiles_self_select
  ON public.medico_profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY medico_profiles_self_update
  ON public.medico_profiles FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY medico_profiles_head_admin_all
  ON public.medico_profiles FOR ALL TO authenticated
  USING (public.medico_has_role(auth.uid(), 'head_admin'))
  WITH CHECK (public.medico_has_role(auth.uid(), 'head_admin'));

-- medico_user_roles: a user can read their own roles; only head_admin writes.
DROP POLICY IF EXISTS medico_user_roles_self_select      ON public.medico_user_roles;
DROP POLICY IF EXISTS medico_user_roles_head_admin_all   ON public.medico_user_roles;

CREATE POLICY medico_user_roles_self_select
  ON public.medico_user_roles FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY medico_user_roles_head_admin_all
  ON public.medico_user_roles FOR ALL TO authenticated
  USING (public.medico_has_role(auth.uid(), 'head_admin'))
  WITH CHECK (public.medico_has_role(auth.uid(), 'head_admin'));

-- =============================================================================
-- Done. To future-proof a medico_* table later, use:
--
--   USING (public.medico_is_member(auth.uid()) AND ...store-scoped check...)
--
-- and remove the current "true / true" public policies once every login flow
-- has been migrated to Supabase Auth.
-- =============================================================================


-- ##### from 2026-05-21_menufy_functions_triggers.sql #####

-- =============================================================================
-- Port DB functions + triggers from old host to new host (medico_* tables)
-- =============================================================================
-- Run this in the NEW project (tgvnfnsrmbupoginoyqm) SQL editor.
-- Idempotent — safe to re-run. All functions are CREATE OR REPLACE; triggers
-- are DROP IF EXISTS + CREATE.
--
-- Fixes: "Could not find the function public.medico_generate_store_access_code"
-- and the same class of missing-function errors for orders, stamps, wallet,
-- and contact queries on the new host.
-- =============================================================================

-- ---------- updated_at helper (already created by auth scaffold; safe to re-declare)
CREATE OR REPLACE FUNCTION public.medico_update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- =============================================================================
-- 1. Store access code generator + autofill trigger
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_generate_store_access_code(_store_name text)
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
  IF length(prefix) = 0 THEN prefix := 'STR'; END IF;
  prefix := rpad(prefix, 3, 'X');

  LOOP
    suffix := lpad(floor(random() * 1000)::text, 3, '0');
    candidate := prefix || suffix;
    IF NOT EXISTS (SELECT 1 FROM public.medico_stores WHERE access_code = candidate) THEN
      RETURN candidate;
    END IF;
    attempts := attempts + 1;
    IF attempts >= 5000 THEN
      RAISE EXCEPTION 'Unable to generate a unique store access code for store %', _store_name;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.medico_autofill_store_access_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.medico_generate_store_access_code(NEW.name);
  END IF;
  IF NEW.admin_password IS NULL OR btrim(NEW.admin_password) = '' THEN
    NEW.admin_password := NEW.access_code;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_medico_stores_autofill_access_code ON public.medico_stores;
CREATE TRIGGER trg_medico_stores_autofill_access_code
  BEFORE INSERT ON public.medico_stores
  FOR EACH ROW EXECUTE FUNCTION public.medico_autofill_store_access_code();

-- =============================================================================
-- 2. Store slug generator
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_generate_store_slug()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := lower(regexp_replace(NEW.name, '[^a-zA-Z0-9]+', '-', 'g'));
    WHILE EXISTS (SELECT 1 FROM public.medico_stores WHERE slug = NEW.slug AND id != NEW.id) LOOP
      NEW.slug := NEW.slug || '-' || substr(md5(random()::text), 1, 4);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_medico_stores_generate_slug ON public.medico_stores;
CREATE TRIGGER trg_medico_stores_generate_slug
  BEFORE INSERT ON public.medico_stores
  FOR EACH ROW EXECUTE FUNCTION public.medico_generate_store_slug();

-- =============================================================================
-- 3. Stock deduction on order items
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_item_id IS NOT NULL THEN
    UPDATE public.medico_catalog_items
    SET stock = GREATEST(stock - NEW.quantity, 0)
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

    UPDATE public.medico_catalog_items
    SET is_available = false
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_medico_order_items_deduct_stock ON public.medico_order_items;
CREATE TRIGGER trg_medico_order_items_deduct_stock
  AFTER INSERT ON public.medico_order_items
  FOR EACH ROW EXECUTE FUNCTION public.medico_deduct_stock_on_order();

-- =============================================================================
-- 4. Loyalty stamps (credit + revert)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_credit_customer_stamp(
  _store_id uuid, _customer_phone text, _order_id uuid,
  _customer_name text DEFAULT NULL::text, _stamps_required integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.medico_customer_stamps%ROWTYPE;
  _new_stamps integer;
  _new_earned integer;
  _reward_earned boolean := false;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' OR _order_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid_input');
  END IF;

  BEGIN
    INSERT INTO public.medico_stamp_credit_log (order_id, store_id, customer_phone)
    VALUES (_order_id, _store_id, _customer_phone);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('status', 'already_credited_for_order');
  END;

  SELECT * INTO _row FROM public.medico_customer_stamps
   WHERE store_id = _store_id AND customer_phone = _customer_phone FOR UPDATE;

  IF NOT FOUND THEN
    _new_stamps := 1;
    _reward_earned := (_new_stamps >= _stamps_required);
    INSERT INTO public.medico_customer_stamps (
      store_id, customer_phone, customer_name, stamps, total_earned, last_stamp_at
    ) VALUES (
      _store_id, _customer_phone, _customer_name,
      CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END, 1, now()
    );
    RETURN jsonb_build_object('status','credited','previous_stamps',0,
      'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      'total_earned',1,'reward_earned',_reward_earned);
  END IF;

  _new_stamps := COALESCE(_row.stamps,0) + 1;
  _new_earned := COALESCE(_row.total_earned,0) + 1;
  _reward_earned := (_new_stamps >= _stamps_required);

  UPDATE public.medico_customer_stamps
  SET stamps = CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      total_earned = _new_earned,
      customer_name = COALESCE(_customer_name, customer_name),
      last_stamp_at = now(),
      updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object('status','credited','previous_stamps',_row.stamps,
    'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
    'total_earned',_new_earned,'reward_earned',_reward_earned);
END;
$$;

CREATE OR REPLACE FUNCTION public.medico_revert_customer_stamp(
  _store_id uuid, _customer_phone text, _order_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.medico_customer_stamps%ROWTYPE;
  _new_stamps integer;
  _new_earned integer;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;

  IF _order_id IS NOT NULL THEN
    BEGIN
      INSERT INTO public.medico_stamp_revert_log (order_id, store_id, customer_phone)
      VALUES (_order_id, _store_id, _customer_phone);
    EXCEPTION WHEN unique_violation THEN
      RETURN jsonb_build_object('status','already_reverted_for_order');
    END;
  END IF;

  SELECT * INTO _row FROM public.medico_customer_stamps
   WHERE store_id = _store_id AND customer_phone = _customer_phone FOR UPDATE;

  IF NOT FOUND THEN RETURN jsonb_build_object('status','no_row'); END IF;

  IF COALESCE(_row.stamps,0) <= 0 AND COALESCE(_row.total_earned,0) <= 0 THEN
    RETURN jsonb_build_object('status','already_zero','stamps',0,'total_earned',0);
  END IF;

  _new_stamps := GREATEST(COALESCE(_row.stamps,0) - 1, 0);
  _new_earned := GREATEST(COALESCE(_row.total_earned,0) - 1, 0);

  UPDATE public.medico_customer_stamps
  SET stamps = _new_stamps, total_earned = _new_earned, updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object('status','reverted','previous_stamps',_row.stamps,
    'previous_total_earned',_row.total_earned,'stamps',_new_stamps,'total_earned',_new_earned);
END;
$$;

-- =============================================================================
-- 5. Virtual wallet transactions
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_apply_wallet_transaction(
  _customer_id uuid, _type text, _amount numeric,
  _order_id uuid DEFAULT NULL::uuid, _payment_method text DEFAULT NULL::text,
  _note text DEFAULT NULL::text, _created_by text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.medico_customers%ROWTYPE;
  _new_balance numeric(10,2);
BEGIN
  IF _customer_id IS NULL OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _row FROM public.medico_customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','customer_not_found'); END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_row.wallet_balance,0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance',_row.wallet_balance);
    END IF;
    _new_balance := COALESCE(_row.wallet_balance,0) - _amount;
  ELSE
    _new_balance := COALESCE(_row.wallet_balance,0) + _amount;
  END IF;

  UPDATE public.medico_customers
  SET wallet_balance = _new_balance, updated_at = now()
  WHERE id = _customer_id;

  INSERT INTO public.medico_customer_wallet_transactions
    (store_id, customer_id, type, amount, balance_after, order_id, payment_method, note, created_by)
  VALUES
    (_row.store_id, _customer_id, _type, _amount, _new_balance, _order_id, _payment_method, _note, _created_by);

  RETURN jsonb_build_object('status','ok','balance_after',_new_balance);
END;
$$;

-- =============================================================================
-- 6. Contact query validation + comment-preview sync
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_validate_contact_query()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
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

  IF length(NEW.name) < 2 OR length(NEW.name) > 100 THEN RAISE EXCEPTION 'Name must be between 2 and 100 characters'; END IF;
  IF NEW.email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' OR length(NEW.email) > 255 THEN RAISE EXCEPTION 'Invalid email address'; END IF;
  IF NEW.phone_number !~ '^[0-9+()\-\s]{7,20}$' THEN RAISE EXCEPTION 'Invalid phone number'; END IF;
  IF length(NEW.city) < 2 OR length(NEW.city) > 80 THEN RAISE EXCEPTION 'City must be between 2 and 80 characters'; END IF;
  IF length(NEW.business_name) < 2 OR length(NEW.business_name) > 120 THEN RAISE EXCEPTION 'Business name must be between 2 and 120 characters'; END IF;
  IF NEW.message IS NOT NULL AND length(NEW.message) > 1000 THEN RAISE EXCEPTION 'Message must be 1000 characters or less'; END IF;
  IF NEW.last_comment_preview IS NOT NULL AND length(NEW.last_comment_preview) > 1000 THEN RAISE EXCEPTION 'Comment preview must be 1000 characters or less'; END IF;
  IF NEW.status NOT IN ('new','reviewed','contacted','closed') THEN RAISE EXCEPTION 'Invalid query status'; END IF;
  IF NEW.lifecycle_state NOT IN ('active','hold','inactive') THEN RAISE EXCEPTION 'Invalid lifecycle state'; END IF;
  IF NEW.lead_stage NOT IN ('fresh','contacted','qualified','demo','follow_up','negotiation','closed_won','closed_lost') THEN RAISE EXCEPTION 'Invalid lead stage'; END IF;
  IF NEW.interest_percentage < 0 OR NEW.interest_percentage > 100 THEN RAISE EXCEPTION 'Interest percentage must be between 0 and 100'; END IF;

  IF TG_OP = 'INSERT' OR NEW.interest_percentage IS DISTINCT FROM OLD.interest_percentage THEN
    NEW.interest_updated_at := now();
  END IF;

  IF NEW.lead_stage IN ('closed_won','closed_lost') THEN
    IF NEW.closed_outcome IS NULL THEN
      NEW.closed_outcome := CASE WHEN NEW.lead_stage = 'closed_won' THEN 'won' ELSE 'lost' END;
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

DROP TRIGGER IF EXISTS trg_medico_contact_queries_validate ON public.medico_contact_queries;
CREATE TRIGGER trg_medico_contact_queries_validate
  BEFORE INSERT OR UPDATE ON public.medico_contact_queries
  FOR EACH ROW EXECUTE FUNCTION public.medico_validate_contact_query();

CREATE OR REPLACE FUNCTION public.medico_sync_contact_query_comment_preview()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.medico_contact_queries
       SET last_comment_preview = NEW.comment_text, updated_at = now()
     WHERE id = NEW.query_id;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    UPDATE public.medico_contact_queries
       SET last_comment_preview = (
         SELECT comment_text FROM public.medico_contact_query_comments
          WHERE query_id = OLD.query_id ORDER BY created_at DESC LIMIT 1
       ), updated_at = now()
     WHERE id = OLD.query_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_medico_contact_query_comments_sync ON public.medico_contact_query_comments;
CREATE TRIGGER trg_medico_contact_query_comments_sync
  AFTER INSERT OR DELETE ON public.medico_contact_query_comments
  FOR EACH ROW EXECUTE FUNCTION public.medico_sync_contact_query_comment_preview();

-- =============================================================================
-- 7. Email queue wrappers (pgmq) — no table-name changes needed
-- =============================================================================
CREATE OR REPLACE FUNCTION public.medico_enqueue_email(queue_name text, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN pgmq.send(queue_name, payload);
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN pgmq.send(queue_name, payload);
END;
$$;

CREATE OR REPLACE FUNCTION public.medico_read_email_batch(queue_name text, batch_size integer, vt integer)
RETURNS TABLE(msg_id bigint, read_ct integer, message jsonb)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY SELECT r.msg_id, r.read_ct, r.message FROM pgmq.read(queue_name, vt, batch_size) r;
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN;
END;
$$;

CREATE OR REPLACE FUNCTION public.medico_delete_email(queue_name text, message_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN pgmq.delete(queue_name, message_id);
EXCEPTION WHEN undefined_table THEN
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.medico_move_to_dlq(source_queue text, dlq_name text, message_id bigint, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE new_id BIGINT;
BEGIN
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  PERFORM pgmq.delete(source_queue, message_id);
  RETURN new_id;
EXCEPTION WHEN undefined_table THEN
  BEGIN PERFORM pgmq.create(dlq_name); EXCEPTION WHEN OTHERS THEN NULL; END;
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  BEGIN PERFORM pgmq.delete(source_queue, message_id); EXCEPTION WHEN undefined_table THEN NULL; END;
  RETURN new_id;
END;
$$;

-- =============================================================================
-- Done. Run, then retry "Add Store" in HeadAdmin — it should succeed.
-- Note: the pgmq email functions require the `pgmq` extension. If the new
-- host doesn't have it enabled yet, enable it once via:
--     CREATE EXTENSION IF NOT EXISTS pgmq;
-- (Skip if you're not using the email queue on the new host yet.)
-- =============================================================================


-- ##### from 2026-05-21_menufy_rls_policies.sql #####

-- =====================================================================
-- MEDIco host RLS policies
-- Run this on the NEW HOST Supabase project (the one whose URL/keys are
-- in NEW_HOST_SUPABASE_URL / NEW_HOST_PUBLISHABLE_KEY).
--
-- Context: HeadAdmin / Store Admin / Counter / Customer portals all use
-- CUSTOM auth (not Supabase Auth). They talk to the host with the
-- publishable (anon) key. The migrated medico_* tables have RLS ENABLED
-- but ZERO policies, so every read/write is denied — including
-- "Add Store" from HeadAdmin (error: 42501 violates RLS).
--
-- This script grants permissive policies to anon + authenticated on
-- every medico_* table, matching how the old project was configured.
-- Idempotent: safe to re-run.
-- =====================================================================

DO $$
DECLARE
  t text;
BEGIN
  FOR t IN
    SELECT tablename
    FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'medico\_%' ESCAPE '\'
  LOOP
    -- Ensure RLS is on (it already is, but harmless)
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated;', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role;', t);

    -- Drop any prior permissive policies we may have created earlier
    EXECUTE format('DROP POLICY IF EXISTS medico_all_select ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_insert ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_update ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_delete ON public.%I;', t);

    -- Permissive policies for anon + authenticated
    EXECUTE format(
      'CREATE POLICY medico_all_select ON public.%I FOR SELECT TO anon, authenticated USING (true);', t);
    EXECUTE format(
      'CREATE POLICY medico_all_insert ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', t);
    EXECUTE format(
      'CREATE POLICY medico_all_update ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t);
    EXECUTE format(
      'CREATE POLICY medico_all_delete ON public.%I FOR DELETE TO anon, authenticated USING (true);', t);
  END LOOP;
END $$;

-- Done. After this runs, HeadAdmin -> Add Store should succeed.


-- ##### from 2026-05-26_realtime_orders.sql #####

-- 2026-05-26 — Enable Supabase Realtime for medico_orders and medico_stores.
-- Without these, the Admin Dashboard and Cash Counter new-order alerts only
-- fire after a manual refresh because the postgres_changes channel never
-- receives the INSERT events.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.medico_orders REPLICA IDENTITY FULL;
ALTER TABLE public.medico_stores REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'medico_orders'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_orders';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'medico_stores'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_stores';
  END IF;
END $$;


-- ##### from 2026-05-30_store_hold.sql #####

-- 2026-05-30 — Store Hold feature
--
-- Adds a "hold" toggle to medico_stores. When a store is on hold:
--   • Every feature (POS, Orders, Digital Catalog, Cash Counter, external links…)
--     is blocked.
--   • Subscription + add-on timelines freeze (we pause the countdown by
--     extending end_date by the held duration when the hold is released).
--
-- Columns:
--   is_on_hold        boolean   — true while the store is paused
--   hold_started_at   timestamp — when the current hold started (NULL otherwise)
--
-- Idempotent — safe to re-run.

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS is_on_hold boolean NOT NULL DEFAULT false;

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS hold_started_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS idx_medico_stores_is_on_hold
  ON public.medico_stores (is_on_hold)
  WHERE is_on_hold = true;


-- ##### from 2026-05-31_business_day_reset_time.sql #####

-- Add per-store daily business-day reset time (IST) to medico_stores.
-- At this time each day, all analytics + cash counter aggregations roll
-- over to a new business day. Default 00:00 behaves like a normal
-- 24-hour calendar day.

ALTER TABLE public.medico_stores
ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.medico_stores.business_day_reset_time IS
  'Daily IST time when store analytics & cash counter data roll over to a new business day. 00:00 = calendar day.';


-- ##### from 2026-05-31_realtime_reservations.sql #####

-- Enable Supabase Realtime for medico_table_reservations.
-- Without this, the Admin Dashboard Reservations tab and new-reservation alerts
-- only update after a manual refresh.
-- Idempotent: safe to re-run.

ALTER TABLE public.medico_table_reservations REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'medico_table_reservations'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_table_reservations';
  END IF;
END $$;


-- ##### from 2026-05-31_wallet_split_payment.sql #####

-- 2026-05-31 — Wallet split-payment support on orders
-- Allows an order to be paid partly from the customer's Virtual Wallet
-- and partly via another method (cash/UPI/card/due). The wallet portion is
-- stored in wallet_paid_amount; the remainder is the existing payment_method.
-- Idempotent.

ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS wallet_paid_amount numeric(10,2) NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.medico_orders.wallet_paid_amount IS
  'Portion of amount_paid that was deducted from the customer Virtual Wallet. '
  'The remainder (amount_paid - wallet_paid_amount) was collected via payment_method.';


-- ##### from 2026-06-07_store_gst_number.sql #####

-- Adds an optional GST registration number to each store.
-- Displayed on all bills (print receipts, A4/A5 invoices, e-bill view).

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS gst_number text;


-- ##### from 2026-06-18_company_gst_number.sql #####

-- Adds an optional company GST number to the Head Admin settings.
-- Configured in HeadAdmin Dashboard → Settings, and printed on every
-- subscription / e-invoice in the FROM block (MEDIco by Bisionn).

ALTER TABLE public.medico_head_admin_settings
  ADD COLUMN IF NOT EXISTS company_gst_number text;


-- ##### from 2026-06-28_kot_token_system.sql #####

-- 2026-06-28 — Order Ticket (Operations Order Ticket) & Daily Token System
--
-- Adds token_number (T-101 .. T-999) per business day per store, plus
-- kot_printed / bill_printed booleans. Tokens are assigned by a BEFORE INSERT
-- trigger so EVERY order-creation channel (POS, QR scan, sales associate, platform
-- webhooks, manual) gets a token automatically without any client-side change.
--
-- Business day window uses medico_stores.business_day_reset_time (IST), the
-- same rollover that powers analytics and the cash counter.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS token_number  integer,
  ADD COLUMN IF NOT EXISTS kot_printed   boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS bill_printed  boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_medico_orders_store_token_created
  ON public.medico_orders (store_id, created_at DESC)
  WHERE token_number IS NOT NULL;

-- ---------- Token assignment trigger ----------
CREATE OR REPLACE FUNCTION public.medico_assign_order_token()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  reset_time time := '00:00:00';
  ist_ts     timestamp;
  bd_start   timestamptz;
  bd_end     timestamptz;
  max_token  integer;
BEGIN
  IF NEW.token_number IS NOT NULL THEN
    RETURN NEW;
  END IF;

  -- Serialize per-store within this transaction so two simultaneous inserts
  -- can't both read the same MAX(token_number).
  IF NEW.store_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.store_id::text, 0));

    BEGIN
      SELECT COALESCE(business_day_reset_time, '00:00:00'::time)
        INTO reset_time
      FROM public.medico_stores
      WHERE id = NEW.store_id;
    EXCEPTION WHEN OTHERS THEN
      reset_time := '00:00:00';
    END;
  END IF;

  IF reset_time IS NULL THEN
    reset_time := '00:00:00';
  END IF;

  ist_ts := (COALESCE(NEW.created_at, now()) AT TIME ZONE 'Asia/Kolkata');

  IF ist_ts::time >= reset_time THEN
    bd_start := ((ist_ts::date)::timestamp + reset_time) AT TIME ZONE 'Asia/Kolkata';
  ELSE
    bd_start := (((ist_ts::date) - 1)::timestamp + reset_time) AT TIME ZONE 'Asia/Kolkata';
  END IF;
  bd_end := bd_start + interval '1 day';

  SELECT COALESCE(MAX(token_number), 100)
    INTO max_token
  FROM public.medico_orders
  WHERE store_id = NEW.store_id
    AND created_at >= bd_start
    AND created_at <  bd_end
    AND token_number IS NOT NULL;

  NEW.token_number := max_token + 1;
  IF NEW.token_number > 999 THEN
    NEW.token_number := 101;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_assign_medico_order_token ON public.medico_orders;
CREATE TRIGGER trg_assign_medico_order_token
  BEFORE INSERT ON public.medico_orders
  FOR EACH ROW
  EXECUTE FUNCTION public.medico_assign_order_token();

-- ---------- Backfill tokens for existing rows (best effort, grouped by IST date) ----------
DO $$
DECLARE
  r record;
  bd_start timestamptz;
  bd_end   timestamptz;
  reset_time time;
  counter int;
BEGIN
  FOR r IN
    SELECT id, store_id, created_at
    FROM public.medico_orders
    WHERE token_number IS NULL
    ORDER BY store_id, created_at
  LOOP
    SELECT COALESCE(business_day_reset_time, '00:00:00'::time)
      INTO reset_time
    FROM public.medico_stores WHERE id = r.store_id;
    reset_time := COALESCE(reset_time, '00:00:00'::time);

    bd_start := date_trunc('day', r.created_at AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata';
    bd_end   := bd_start + interval '1 day';

    SELECT COALESCE(MAX(token_number), 100) + 1
      INTO counter
    FROM public.medico_orders
    WHERE store_id = r.store_id
      AND created_at >= bd_start AND created_at < bd_end
      AND token_number IS NOT NULL;

    IF counter > 999 THEN counter := 101; END IF;

    UPDATE public.medico_orders SET token_number = counter WHERE id = r.id;
  END LOOP;
END $$;


-- ##### from 2026-06-30_order_edit_history.sql #####

-- 2026-06-30 — Order Edit History (Add-Only Edit feature)
--
-- Adds an edit_history JSONB column to medico_orders to track every
-- post-acceptance edit (additional items, increased quantities) made
-- from the Orders tab "Edit Order" action.
--
-- Each entry shape:
-- {
--   "at": "2026-06-30T12:34:56.000Z",
--   "by": "Admin",                       -- staff label if available
--   "added_items": [{ "name": "...", "quantity": 2, "unit_price": 120 }],
--   "incremented_items": [{ "name": "...", "delta": 1, "new_quantity": 3 }],
--   "subtotal_before": 350,
--   "subtotal_after":  590,
--   "total_before":    392.94,
--   "total_after":     660.32
-- }
--
-- Idempotent: safe to re-run.

ALTER TABLE public.medico_orders
  ADD COLUMN IF NOT EXISTS edit_history JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.medico_orders.edit_history IS
  'Append-only audit log of post-acceptance order edits (added items / qty increments) from the Orders tab.';


-- ##### from 2026-07-10_kot_bill_print_delay.sql #####

-- 2026-07-10 — Order Ticket + Bill print delay per store
--
-- Adds a per-store setting controlling how long the browser waits between
-- spooling the operations Order Ticket print job and the customer bill print job when
-- the store's default_bill_format is 'kot_thermal58' or 'kot_thermal80'.
-- Different thermal printer models (BOXP, Epson TM, Xprinter, etc.) need
-- different delays to reliably cut between the two receipts.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS kot_bill_print_delay_ms integer NOT NULL DEFAULT 1800;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'medico_stores_kot_bill_delay_range'
  ) THEN
    ALTER TABLE public.medico_stores
      ADD CONSTRAINT medico_stores_kot_bill_delay_range
      CHECK (kot_bill_print_delay_ms >= 0 AND kot_bill_print_delay_ms <= 10000);
  END IF;
END $$;


-- ##### from 2026-09-17_cash_register_business_day.sql #####

-- 2026-09-17 — Enforce Daily Refresh Time on cash-register reports
--
-- Fixes legacy rows saved with the IST calendar date instead of the store's
-- configured business date, and prevents future inserts from being misdated.
-- Safe to re-run.

-- Included here so this repair can be run by itself. Existing values are kept.
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.medico_stores.business_day_reset_time IS
  'Daily IST time when store analytics and cash reports roll over to a new business day.';

CREATE OR REPLACE FUNCTION public.medico_business_date_for_timestamp(
  _store_id uuid,
  _timestamp timestamptz
)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $function$
DECLARE
  _reset_time time := '00:00:00'::time;
  _local_timestamp timestamp;
BEGIN
  SELECT COALESCE(s.business_day_reset_time, '00:00:00'::time)
    INTO _reset_time
  FROM public.medico_stores s
  WHERE s.id = _store_id;

  _local_timestamp := COALESCE(_timestamp, now()) AT TIME ZONE 'Asia/Kolkata';

  RETURN _local_timestamp::date
    - CASE WHEN _local_timestamp::time < _reset_time THEN 1 ELSE 0 END;
END;
$function$;

REVOKE ALL ON FUNCTION public.medico_business_date_for_timestamp(uuid, timestamptz) FROM PUBLIC;

-- Move already-saved reports to the business date containing their creation
-- time. A row is skipped if that counter already has a report on the target
-- date, avoiding accidental overwrites.
WITH corrected AS (
  SELECT
    cr.id,
    public.medico_business_date_for_timestamp(
      cr.store_id,
      COALESCE(cr.created_at, cr.closed_at, now())
    ) AS correct_date
  FROM public.medico_cash_register cr
)
UPDATE public.medico_cash_register cr
SET date = corrected.correct_date,
    updated_at = now()
FROM corrected
WHERE cr.id = corrected.id
  AND cr.date IS DISTINCT FROM corrected.correct_date
  AND NOT EXISTS (
    SELECT 1
    FROM public.medico_cash_register occupied
    WHERE occupied.store_id = cr.store_id
      AND occupied.counter_name = cr.counter_name
      AND occupied.date = corrected.correct_date
      AND occupied.id <> cr.id
  );

-- Keep expense rows on the same business date as the report.
DO $bf$ BEGIN
  IF to_regclass('public.medico_counter_expenses') IS NOT NULL THEN
    UPDATE public.medico_counter_expenses expense
    SET business_date = public.medico_business_date_for_timestamp(expense.store_id, expense.created_at),
        updated_at = now()
    WHERE expense.business_date IS DISTINCT FROM
      public.medico_business_date_for_timestamp(expense.store_id, expense.created_at);
  END IF;
END $bf$;

CREATE OR REPLACE FUNCTION public.medico_set_cash_register_business_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.date := public.medico_business_date_for_timestamp(
    NEW.store_id,
    COALESCE(NEW.created_at, now())
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_medico_cash_register_business_date
  ON public.medico_cash_register;
CREATE TRIGGER trg_medico_cash_register_business_date
  BEFORE INSERT ON public.medico_cash_register
  FOR EACH ROW
  EXECUTE FUNCTION public.medico_set_cash_register_business_date();

-- ##### from 2026-09-17_counter_cash_expenses.sql #####

-- 2026-09-17 — Counter cash expenses (shared backend)
--
-- Cash paid out of a counter's till, recorded per counter per business day.
-- Everything here is cash by definition — there is no payment-method column.
--
-- Idempotent: safe to re-run.

-- ---------------------------------------------------------------------------
-- 1) Admin-managed categories (seeded per store on first use by the app)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_counter_expense_categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id    uuid NOT NULL,
  name        text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_medico_counter_expense_categories_store_name
  ON public.medico_counter_expense_categories(store_id, lower(name));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expense_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expense_categories TO anon;
GRANT ALL ON public.medico_counter_expense_categories TO service_role;
ALTER TABLE public.medico_counter_expense_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expense categories read" ON public.medico_counter_expense_categories;
CREATE POLICY "counter expense categories read" ON public.medico_counter_expense_categories
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expense categories write" ON public.medico_counter_expense_categories;
CREATE POLICY "counter expense categories write" ON public.medico_counter_expense_categories
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 2) Counter cash expense entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_counter_expenses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id       uuid NOT NULL,
  counter_name   text NOT NULL,
  business_date  date NOT NULL,
  amount         numeric(12,2) NOT NULL DEFAULT 0,
  category       text NOT NULL,
  note           text NOT NULL,
  cashier_name   text,
  created_by_key text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_counter_expenses_store_date
  ON public.medico_counter_expenses(store_id, business_date DESC);
CREATE INDEX IF NOT EXISTS idx_medico_counter_expenses_counter
  ON public.medico_counter_expenses(store_id, counter_name, business_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expenses TO anon;
GRANT ALL ON public.medico_counter_expenses TO service_role;
ALTER TABLE public.medico_counter_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expenses read" ON public.medico_counter_expenses;
CREATE POLICY "counter expenses read" ON public.medico_counter_expenses
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expenses write" ON public.medico_counter_expenses;
CREATE POLICY "counter expenses write" ON public.medico_counter_expenses
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 3) Cash register: store the day's expense total on the saved report
-- ---------------------------------------------------------------------------
ALTER TABLE public.medico_cash_register
  ADD COLUMN IF NOT EXISTS cash_expenses numeric(12,2) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.medico_set_updated_at_counter_expenses()
RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $f$;

DROP TRIGGER IF EXISTS trg_medico_counter_expenses_updated_at ON public.medico_counter_expenses;
CREATE TRIGGER trg_medico_counter_expenses_updated_at
  BEFORE UPDATE ON public.medico_counter_expenses
  FOR EACH ROW EXECUTE FUNCTION public.medico_set_updated_at_counter_expenses();

DROP TRIGGER IF EXISTS trg_medico_counter_expense_categories_updated_at ON public.medico_counter_expense_categories;
CREATE TRIGGER trg_medico_counter_expense_categories_updated_at
  BEFORE UPDATE ON public.medico_counter_expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.medico_set_updated_at_counter_expenses();

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  PERFORM 1 FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'medico_counter_expenses';
  IF NOT FOUND THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_counter_expenses;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;


-- ##### from 2026-09-17_invoice_settings_all.sql #####

-- ============================================================
-- RUN THIS ONCE IN THE HOST SUPABASE SQL EDITOR
-- Fixes: "Could not save invoice details" in Head Admin → Settings
-- Adds every column the Company & Invoice Details card writes to,
-- plus per-invoice snapshots so old invoices keep their old details.
-- Safe to re-run (all statements are IF NOT EXISTS).
-- ============================================================

ALTER TABLE public.medico_head_admin_settings
  ADD COLUMN IF NOT EXISTS company_name        text,
  ADD COLUMN IF NOT EXISTS company_address     text,
  ADD COLUMN IF NOT EXISTS company_city        text,
  ADD COLUMN IF NOT EXISTS company_state       text,
  ADD COLUMN IF NOT EXISTS company_country     text,
  ADD COLUMN IF NOT EXISTS company_pincode     text,
  ADD COLUMN IF NOT EXISTS company_email       text,
  ADD COLUMN IF NOT EXISTS company_gst_number  text,
  ADD COLUMN IF NOT EXISTS subscription_gst_percent numeric NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS gst_tax_type        text NOT NULL DEFAULT 'cgst_sgst',
  ADD COLUMN IF NOT EXISTS invoice_sac_code    text NOT NULL DEFAULT '998315';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'medico_head_admin_settings_gst_tax_type_chk'
  ) THEN
    ALTER TABLE public.medico_head_admin_settings
      ADD CONSTRAINT medico_head_admin_settings_gst_tax_type_chk
      CHECK (gst_tax_type IN ('cgst_sgst', 'igst', 'none'));
  END IF;
END $$;

ALTER TABLE public.medico_store_subscriptions
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

ALTER TABLE public.medico_store_addon_subscriptions
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

-- Make sure the API can read/write the new columns
GRANT SELECT, INSERT, UPDATE ON public.medico_head_admin_settings TO authenticated, anon;
GRANT ALL ON public.medico_head_admin_settings TO service_role;

NOTIFY pgrst, 'reload schema';


-- ##### from 2026-09-17_store_address_breakdown.sql #####

-- ============================================================
-- RUN ONCE IN THE HOST SUPABASE SQL EDITOR
-- Adds the structured address columns used by Store Settings
-- and the "Bill To" block of subscription invoices.
-- Safe to re-run.
-- ============================================================

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS address_city    text,
  ADD COLUMN IF NOT EXISTS address_state   text,
  ADD COLUMN IF NOT EXISTS address_country text,
  ADD COLUMN IF NOT EXISTS address_pincode text;

NOTIFY pgrst, 'reload schema';


-- Extra tables used by the app (from live schema)
CREATE TABLE IF NOT EXISTS public.medico_pending_store_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_email text NOT NULL, signup_data jsonb NOT NULL,
  razorpay_payment_link_id text, razorpay_payment_link_url text, razorpay_short_url text, razorpay_order_id text,
  amount numeric NOT NULL, currency text NOT NULL DEFAULT 'INR', status text NOT NULL DEFAULT 'pending',
  created_store_id uuid, payment_id text, paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS idx_medico_pending_store_payments_order_id ON public.medico_pending_store_payments(razorpay_order_id);
GRANT ALL ON public.medico_pending_store_payments TO service_role;
ALTER TABLE public.medico_pending_store_payments ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS public.medico_dashboard_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), image_url text NOT NULL, display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.medico_dashboard_banners TO anon, authenticated;
GRANT ALL ON public.medico_dashboard_banners TO service_role;
ALTER TABLE public.medico_dashboard_banners ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "medico banners public read" ON public.medico_dashboard_banners;
CREATE POLICY "medico banners public read" ON public.medico_dashboard_banners FOR SELECT USING (true);

-- Data API access for every medico_ table (the app uses its own access-code login)
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'medico\_%' LOOP
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated', r.tablename);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', r.tablename);
  END LOOP;
END $$;


-- Signup gate password (service_role only)
CREATE TABLE IF NOT EXISTS public.medico_store_signup_gate_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  password text NOT NULL DEFAULT 'START-MEDICO',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medico_store_signup_gate_settings TO service_role;
ALTER TABLE public.medico_store_signup_gate_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.medico_store_signup_gate_settings (password)
SELECT 'START-MEDICO' WHERE NOT EXISTS (SELECT 1 FROM public.medico_store_signup_gate_settings);

NOTIFY pgrst, 'reload schema';

-- Head Admin credentials

-- Head Admin credentials
ALTER TABLE public.medico_head_admin_settings
  ALTER COLUMN access_code SET DEFAULT 'MEDICO-BISIONN-008',
  ALTER COLUMN password    SET DEFAULT 'MEDICO-BISIONN-008';

UPDATE public.medico_head_admin_settings
SET access_code = 'MEDICO-BISIONN-008',
    password    = 'MEDICO-BISIONN-008',
    updated_at  = now()
WHERE id IS NOT NULL;

INSERT INTO public.medico_head_admin_settings (access_code, password)
SELECT 'MEDICO-BISIONN-008', 'MEDICO-BISIONN-008'
WHERE NOT EXISTS (SELECT 1 FROM public.medico_head_admin_settings);

NOTIFY pgrst, 'reload schema';
-- MEDIco: Unique Items tab (barcode / SKU / HSN / tax fields on catalog items)
-- Safe to run more than once. Run in the shared project's SQL Editor.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS tax_mode text,
  ADD COLUMN IF NOT EXISTS gst_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE INDEX IF NOT EXISTS medico_catalog_items_barcode_idx ON public.medico_catalog_items (store_id, barcode);
CREATE INDEX IF NOT EXISTS medico_catalog_items_sku_idx ON public.medico_catalog_items (store_id, sku);

-- Live refresh of the Unique Items list
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_catalog_items;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';

-- 2026-09-29 inventory unit
ALTER TABLE public.medico_catalog_items ADD COLUMN IF NOT EXISTS purchase_unit text;
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='medico_catalog_items' AND column_name='stock'
    AND data_type IN ('integer','bigint','smallint')) THEN
    ALTER TABLE public.medico_catalog_items ALTER COLUMN stock TYPE numeric(14,3) USING stock::numeric;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';

-- ===== 2026-09-29_medico_bargain_price.sql =====
-- MEDIco: Bargain Price feature (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.medico_stores      ADD COLUMN IF NOT EXISTS bargain_price_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.medico_orders      ADD COLUMN IF NOT EXISTS bargain_original_total numeric(12,2);
ALTER TABLE public.medico_order_items ADD COLUMN IF NOT EXISTS original_unit_price numeric(12,2);
NOTIFY pgrst, 'reload schema';
-- MEDIco: "Payment QR on Bill" + "Order Receipt Pop-up" module toggles (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS bill_qr_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS receipt_popup_enabled boolean NOT NULL DEFAULT true;
NOTIFY pgrst, 'reload schema';

-- ===== 2026-10-05_medico_label_print_settings.sql =====
-- Per-store barcode label / printer settings (custom size, margins, scale, field toggles).
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS label_print_settings jsonb;
COMMENT ON COLUMN public.medico_stores.label_print_settings IS
  'Barcode sticker settings for this store only (JSON).';
NOTIFY pgrst, 'reload schema';

-- MEDIco: Inventory stock-out history + item expiry date. Safe to re-run. Purely additive.

ALTER TABLE public.medico_catalog_items ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE TABLE IF NOT EXISTS public.medico_inventory_stock_outs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         uuid NOT NULL,
  catalog_item_id  uuid,
  item_name        text NOT NULL,
  quantity         numeric(14,3) NOT NULL DEFAULT 0,
  reason           text NOT NULL,
  note             text,
  performed_by     text,
  stock_before     numeric(14,3),
  stock_after      numeric(14,3),
  unit_price       numeric(12,2) NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_inventory_stock_outs_store_created
  ON public.medico_inventory_stock_outs(store_id, created_at DESC);

GRANT SELECT, INSERT ON public.medico_inventory_stock_outs TO authenticated;
GRANT SELECT, INSERT ON public.medico_inventory_stock_outs TO anon;
GRANT ALL ON public.medico_inventory_stock_outs TO service_role;
ALTER TABLE public.medico_inventory_stock_outs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medico stock outs read" ON public.medico_inventory_stock_outs;
CREATE POLICY "medico stock outs read" ON public.medico_inventory_stock_outs
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "medico stock outs insert" ON public.medico_inventory_stock_outs;
CREATE POLICY "medico stock outs insert" ON public.medico_inventory_stock_outs
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';
-- 2026-10-15 — Stock-out cost snapshot + supplier return money tracking (shared backend)
-- Idempotent and purely additive. Run once after 2026-10-14_medico_inventory_stock_out_expiry.sql.

ALTER TABLE public.medico_inventory_stock_outs
  ADD COLUMN IF NOT EXISTS unit_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS return_type text,
  ADD COLUMN IF NOT EXISTS refund_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS refund_status text,
  ADD COLUMN IF NOT EXISTS refund_mode text,
  ADD COLUMN IF NOT EXISTS supplier_name text,
  ADD COLUMN IF NOT EXISTS vendor_id uuid,
  ADD COLUMN IF NOT EXISTS refund_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_received_by text;

-- Entries stay read/insert only. The single allowed change (marking a
-- pending refund as received) goes through this function.
CREATE OR REPLACE FUNCTION public.mark_medico_stock_out_refund_received(_id uuid, _store_id uuid, _by text DEFAULT NULL, _mode text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _n integer;
BEGIN
  UPDATE public.medico_inventory_stock_outs
     SET refund_status = 'Received',
         refund_mode = COALESCE(NULLIF(btrim(_mode), ''), refund_mode),
         refund_received_at = now(),
         refund_received_by = NULLIF(btrim(COALESCE(_by, '')), '')
   WHERE id = _id AND store_id = _store_id AND refund_status = 'Pending';
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN jsonb_build_object('status', CASE WHEN _n > 0 THEN 'ok' ELSE 'not_pending' END);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_medico_stock_out_refund_received(uuid, uuid, text, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
-- 2026-10-16 — MEDIco customer returns (separate from stock-outs). Safe to re-run. Purely additive.

CREATE TABLE IF NOT EXISTS public.medico_customer_returns (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL,
  return_group_id    uuid,
  credit_note_number text,
  order_id           uuid,
  order_number       text,
  catalog_item_id    uuid,
  item_name          text NOT NULL,
  quantity           numeric(14,3) NOT NULL DEFAULT 0,
  unit_price         numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount         numeric(12,2) NOT NULL DEFAULT 0,
  restocked          boolean NOT NULL DEFAULT true,
  stock_before       numeric(14,3),
  stock_after        numeric(14,3),
  reason             text NOT NULL,
  refund_amount      numeric(12,2) NOT NULL DEFAULT 0,
  refund_mode        text NOT NULL DEFAULT 'Cash',
  customer_name      text,
  customer_phone     text,
  note               text,
  performed_by       text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_customer_returns_store_created
  ON public.medico_customer_returns(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medico_customer_returns_order
  ON public.medico_customer_returns(order_id);

GRANT SELECT, INSERT ON public.medico_customer_returns TO anon, authenticated;
GRANT ALL ON public.medico_customer_returns TO service_role;
ALTER TABLE public.medico_customer_returns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medico customer returns read" ON public.medico_customer_returns;
CREATE POLICY "medico customer returns read" ON public.medico_customer_returns
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "medico customer returns insert" ON public.medico_customer_returns;
CREATE POLICY "medico customer returns insert" ON public.medico_customer_returns
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';


-- ===== 2026-10-16_medico_store_admin_sessions.sql =====
-- MEDIco: logged-in devices for store admins
CREATE TABLE IF NOT EXISTS public.medico_store_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  session_token text NOT NULL UNIQUE,
  device_name text NOT NULL DEFAULT 'Unknown device',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS medico_store_admin_sessions_store_id_idx ON public.medico_store_admin_sessions(store_id);
GRANT ALL ON public.medico_store_admin_sessions TO service_role;
ALTER TABLE public.medico_store_admin_sessions ENABLE ROW LEVEL SECURITY;


-- 2026-10-17_medico_customer_gst_receipts
-- Optional customer GST registration, retained for reprinting and e-receipts.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.medico_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;
COMMENT ON COLUMN public.medico_orders.customer_gst_number IS 'Optional customer GST registration number; does not affect tax calculations.';
NOTIFY pgrst, 'reload schema';

-- 2026-10-17_medico_customer_gstin_validation
-- Includes the optional columns so this can also be run before the GST field update.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.medico_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;

CREATE OR REPLACE FUNCTION public.medico_validate_customer_gstin()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.customer_gst_number := NULLIF(upper(btrim(NEW.customer_gst_number)), '');
  IF NEW.customer_gst_number IS NOT NULL AND
     NEW.customer_gst_number !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' THEN
    RAISE EXCEPTION 'Invalid Customer GST: enter a valid 15-character GSTIN or leave it blank.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.medico_orders
FOR EACH ROW EXECUTE FUNCTION public.medico_validate_customer_gstin();
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.medico_bill_records
FOR EACH ROW EXECUTE FUNCTION public.medico_validate_customer_gstin();
NOTIFY pgrst, 'reload schema';-- 2026-10-23 — Exact GST per sold line and per returned line, so Accountancy can
-- reverse the exact GST on customer returns. Safe to re-run. Purely additive.

ALTER TABLE public.medico_order_items
  ADD COLUMN IF NOT EXISTS gst_rate   numeric(5,2),
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2);
COMMENT ON COLUMN public.medico_order_items.gst_rate   IS 'GST % charged on this line at sale time.';
COMMENT ON COLUMN public.medico_order_items.tax_amount IS 'GST amount charged on this whole line at sale time.';

ALTER TABLE public.medico_customer_returns
  ADD COLUMN IF NOT EXISTS gst_rate        numeric(5,2),
  ADD COLUMN IF NOT EXISTS taxable_amount  numeric(12,2),
  ADD COLUMN IF NOT EXISTS line_tax_amount numeric(12,2);
COMMENT ON COLUMN public.medico_customer_returns.tax_amount      IS 'GST per single returned unit.';
COMMENT ON COLUMN public.medico_customer_returns.line_tax_amount IS 'Total GST reversed for this returned line (tax_amount x quantity).';

-- Old returns: fill the totals from existing data.
UPDATE public.medico_customer_returns
   SET taxable_amount  = round(unit_price * quantity, 2),
       line_tax_amount = round(tax_amount * quantity, 2),
       gst_rate        = CASE WHEN unit_price > 0 THEN round(tax_amount / unit_price * 100, 2) END
 WHERE line_tax_amount IS NULL;

NOTIFY pgrst, 'reload schema';
-- MEDIco: Item prices include / exclude GST (Settings → Modules). Safe to re-run.
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS prices_include_gst boolean NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';

-- Independent variant dates; existing variants retain item-date inheritance.
ALTER TABLE public.medico_item_variants
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS use_item_dates boolean NOT NULL DEFAULT true;
COMMENT ON COLUMN public.medico_item_variants.use_item_dates IS
  'True inherits parent item dates; false uses only variant dates, including null for explicitly undated variants.';
NOTIFY pgrst, 'reload schema';

-- Country-managed signup states. Existing country grants and policies remain unchanged.
ALTER TABLE public.medico_supported_countries ADD COLUMN IF NOT EXISTS states text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.medico_supported_countries.states IS 'HeadAdmin-configured state names offered on both store signup pages for this country.';
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS address_state text,
  ADD COLUMN IF NOT EXISTS address_country text;
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-17_cash_register_business_day.sql #####
-- 2026-09-17 — Enforce Daily Refresh Time on cash-register reports
--
-- Fixes legacy rows saved with the IST calendar date instead of the store's
-- configured business date, and prevents future inserts from being misdated.
-- Safe to re-run.

-- Included here so this repair can be run by itself. Existing values are kept.
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS business_day_reset_time time NOT NULL DEFAULT '00:00:00';

COMMENT ON COLUMN public.medico_stores.business_day_reset_time IS
  'Daily IST time when store analytics and cash reports roll over to a new business day.';

CREATE OR REPLACE FUNCTION public.medico_business_date_for_timestamp(
  _store_id uuid,
  _timestamp timestamptz
)
RETURNS date
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $function$
DECLARE
  _reset_time time := '00:00:00'::time;
  _local_timestamp timestamp;
BEGIN
  SELECT COALESCE(s.business_day_reset_time, '00:00:00'::time)
    INTO _reset_time
  FROM public.medico_stores s
  WHERE s.id = _store_id;

  _local_timestamp := COALESCE(_timestamp, now()) AT TIME ZONE 'Asia/Kolkata';

  RETURN _local_timestamp::date
    - CASE WHEN _local_timestamp::time < _reset_time THEN 1 ELSE 0 END;
END;
$function$;

REVOKE ALL ON FUNCTION public.medico_business_date_for_timestamp(uuid, timestamptz) FROM PUBLIC;

-- Move already-saved reports to the business date containing their creation
-- time. A row is skipped if that counter already has a report on the target
-- date, avoiding accidental overwrites.
WITH corrected AS (
  SELECT
    cr.id,
    public.medico_business_date_for_timestamp(
      cr.store_id,
      COALESCE(cr.created_at, cr.closed_at, now())
    ) AS correct_date
  FROM public.medico_cash_register cr
)
UPDATE public.medico_cash_register cr
SET date = corrected.correct_date,
    updated_at = now()
FROM corrected
WHERE cr.id = corrected.id
  AND cr.date IS DISTINCT FROM corrected.correct_date
  AND NOT EXISTS (
    SELECT 1
    FROM public.medico_cash_register occupied
    WHERE occupied.store_id = cr.store_id
      AND occupied.counter_name = cr.counter_name
      AND occupied.date = corrected.correct_date
      AND occupied.id <> cr.id
  );

-- Keep expense rows on the same business date as the report.
UPDATE public.medico_counter_expenses expense
SET business_date = public.medico_business_date_for_timestamp(
      expense.store_id,
      expense.created_at
    ),
    updated_at = now()
WHERE expense.business_date IS DISTINCT FROM
  public.medico_business_date_for_timestamp(expense.store_id, expense.created_at);

CREATE OR REPLACE FUNCTION public.set_medico_cash_register_business_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $function$
BEGIN
  NEW.date := public.medico_business_date_for_timestamp(
    NEW.store_id,
    COALESCE(NEW.created_at, now())
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_medico_cash_register_business_date
  ON public.medico_cash_register;
CREATE TRIGGER trg_medico_cash_register_business_date
  BEFORE INSERT ON public.medico_cash_register
  FOR EACH ROW
  EXECUTE FUNCTION public.set_medico_cash_register_business_date();
-- ##### from 2026-09-17_counter_cash_expenses.sql #####
-- 2026-09-17 — Counter cash expenses (shared backend)
--
-- Cash paid out of a counter's till, recorded per counter per business day.
-- Everything here is cash by definition — there is no payment-method column.
--
-- Idempotent: safe to re-run.

-- ---------------------------------------------------------------------------
-- 1) Admin-managed categories (seeded per store on first use by the app)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_counter_expense_categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id    uuid NOT NULL,
  name        text NOT NULL,
  is_active   boolean NOT NULL DEFAULT true,
  sort_order  integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_medico_counter_expense_categories_store_name
  ON public.medico_counter_expense_categories(store_id, lower(name));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expense_categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expense_categories TO anon;
GRANT ALL ON public.medico_counter_expense_categories TO service_role;
ALTER TABLE public.medico_counter_expense_categories ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expense categories read" ON public.medico_counter_expense_categories;
CREATE POLICY "counter expense categories read" ON public.medico_counter_expense_categories
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expense categories write" ON public.medico_counter_expense_categories;
CREATE POLICY "counter expense categories write" ON public.medico_counter_expense_categories
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 2) Counter cash expense entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medico_counter_expenses (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id       uuid NOT NULL,
  counter_name   text NOT NULL,
  business_date  date NOT NULL,
  amount         numeric(12,2) NOT NULL DEFAULT 0,
  category       text NOT NULL,
  note           text NOT NULL,
  cashier_name   text,
  created_by_key text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_counter_expenses_store_date
  ON public.medico_counter_expenses(store_id, business_date DESC);
CREATE INDEX IF NOT EXISTS idx_medico_counter_expenses_counter
  ON public.medico_counter_expenses(store_id, counter_name, business_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expenses TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.medico_counter_expenses TO anon;
GRANT ALL ON public.medico_counter_expenses TO service_role;
ALTER TABLE public.medico_counter_expenses ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "counter expenses read" ON public.medico_counter_expenses;
CREATE POLICY "counter expenses read" ON public.medico_counter_expenses
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "counter expenses write" ON public.medico_counter_expenses;
CREATE POLICY "counter expenses write" ON public.medico_counter_expenses
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- ---------------------------------------------------------------------------
-- 3) Cash register: store the day's expense total on the saved report
-- ---------------------------------------------------------------------------
ALTER TABLE public.medico_cash_register
  ADD COLUMN IF NOT EXISTS cash_expenses numeric(12,2) NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.medico_set_updated_at_counter_expenses()
RETURNS trigger LANGUAGE plpgsql AS $f$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $f$;

DROP TRIGGER IF EXISTS trg_medico_counter_expenses_updated_at ON public.medico_counter_expenses;
CREATE TRIGGER trg_medico_counter_expenses_updated_at
  BEFORE UPDATE ON public.medico_counter_expenses
  FOR EACH ROW EXECUTE FUNCTION public.medico_set_updated_at_counter_expenses();

DROP TRIGGER IF EXISTS trg_medico_counter_expense_categories_updated_at ON public.medico_counter_expense_categories;
CREATE TRIGGER trg_medico_counter_expense_categories_updated_at
  BEFORE UPDATE ON public.medico_counter_expense_categories
  FOR EACH ROW EXECUTE FUNCTION public.medico_set_updated_at_counter_expenses();

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  PERFORM 1 FROM pg_publication_tables
   WHERE pubname = 'supabase_realtime'
     AND schemaname = 'public'
     AND tablename = 'medico_counter_expenses';
  IF NOT FOUND THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_counter_expenses;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ##### from 2026-09-17_invoice_settings_all.sql #####
-- ============================================================
-- RUN THIS ONCE IN THE HOST SUPABASE SQL EDITOR
-- Fixes: "Could not save invoice details" in Head Admin → Settings
-- Adds every column the Company & Invoice Details card writes to,
-- plus per-invoice snapshots so old invoices keep their old details.
-- Safe to re-run (all statements are IF NOT EXISTS).
-- ============================================================

ALTER TABLE public.medico_head_admin_settings
  ADD COLUMN IF NOT EXISTS company_name        text,
  ADD COLUMN IF NOT EXISTS company_address     text,
  ADD COLUMN IF NOT EXISTS company_city        text,
  ADD COLUMN IF NOT EXISTS company_state       text,
  ADD COLUMN IF NOT EXISTS company_country     text,
  ADD COLUMN IF NOT EXISTS company_pincode     text,
  ADD COLUMN IF NOT EXISTS company_email       text,
  ADD COLUMN IF NOT EXISTS company_gst_number  text,
  ADD COLUMN IF NOT EXISTS subscription_gst_percent numeric NOT NULL DEFAULT 18,
  ADD COLUMN IF NOT EXISTS gst_tax_type        text NOT NULL DEFAULT 'cgst_sgst',
  ADD COLUMN IF NOT EXISTS invoice_sac_code    text NOT NULL DEFAULT '998315';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'medico_head_admin_settings_gst_tax_type_chk'
  ) THEN
    ALTER TABLE public.medico_head_admin_settings
      ADD CONSTRAINT medico_head_admin_settings_gst_tax_type_chk
      CHECK (gst_tax_type IN ('cgst_sgst', 'igst', 'none'));
  END IF;
END $$;

ALTER TABLE public.medico_store_subscriptions
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

ALTER TABLE public.medico_store_addon_subscriptions
  ADD COLUMN IF NOT EXISTS invoice_snapshot jsonb;

-- Make sure the API can read/write the new columns
GRANT SELECT, INSERT, UPDATE ON public.medico_head_admin_settings TO authenticated, anon;
GRANT ALL ON public.medico_head_admin_settings TO service_role;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-17_store_address_breakdown.sql #####
-- ============================================================
-- RUN ONCE IN THE HOST SUPABASE SQL EDITOR
-- Adds the structured address columns used by Store Settings
-- and the "Bill To" block of subscription invoices.
-- Safe to re-run.
-- ============================================================

ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS address_city    text,
  ADD COLUMN IF NOT EXISTS address_state   text,
  ADD COLUMN IF NOT EXISTS address_country text,
  ADD COLUMN IF NOT EXISTS address_pincode text;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-25_medico_access_rules_fix.sql #####
-- 2026-09-25 — Fix: medico_* tables had security switched on but no access
-- rules (an earlier step looked for mixed-case "MEDIco_" names and matched
-- nothing). Without rules the app reads nothing (e.g. "Invalid store code").
-- Applies the same open rules as before to every lowercase medico_ table.
-- Idempotent: safe to re-run. Touches only medico_* tables.
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables
           WHERE schemaname = 'public' AND tablename LIKE 'medico\_%' ESCAPE '\'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO anon, authenticated;', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_select ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_insert ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_update ON public.%I;', t);
    EXECUTE format('DROP POLICY IF EXISTS medico_all_delete ON public.%I;', t);
    EXECUTE format('CREATE POLICY medico_all_select ON public.%I FOR SELECT TO anon, authenticated USING (true);', t);
    EXECUTE format('CREATE POLICY medico_all_insert ON public.%I FOR INSERT TO anon, authenticated WITH CHECK (true);', t);
    EXECUTE format('CREATE POLICY medico_all_update ON public.%I FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);', t);
    EXECUTE format('CREATE POLICY medico_all_delete ON public.%I FOR DELETE TO anon, authenticated USING (true);', t);
  END LOOP;
END $$;

-- Let the app call the medico_ functions.
DO $$
DECLARE f record;
BEGIN
  FOR f IN SELECT p.oid::regprocedure AS sig FROM pg_proc p
           JOIN pg_namespace n ON n.oid = p.pronamespace
           WHERE n.nspname = 'public' AND p.proname LIKE 'medico\_%' ESCAPE '\'
             AND p.prokind = 'f'
             AND pg_get_function_result(p.oid) <> 'trigger'
  LOOP
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO anon, authenticated, service_role;', f.sig);
  END LOOP;
END $$;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-25_medico_head_admin_credentials.sql #####
-- ============================================================
-- RUN ONCE IN THE SHARED (HOST) PROJECT SQL EDITOR
-- Sets MEDIco Head Admin access code + password. Safe to re-run.
-- ============================================================
ALTER TABLE public.medico_head_admin_settings
  ALTER COLUMN access_code SET DEFAULT 'MEDICO-BISIONN-008',
  ALTER COLUMN password    SET DEFAULT 'MEDICO-BISIONN-008';

UPDATE public.medico_head_admin_settings
SET access_code = 'MEDICO-BISIONN-008',
    password    = 'MEDICO-BISIONN-008',
    updated_at  = now()
WHERE id IS NOT NULL;

INSERT INTO public.medico_head_admin_settings (access_code, password)
SELECT 'MEDICO-BISIONN-008', 'MEDICO-BISIONN-008'
WHERE NOT EXISTS (SELECT 1 FROM public.medico_head_admin_settings);

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-25_medico_unique_items.sql #####
-- MEDIco: Unique Items tab (barcode / SKU / HSN / tax fields on catalog items)
-- Safe to run more than once. Run in the shared project's SQL Editor.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS tax_mode text,
  ADD COLUMN IF NOT EXISTS gst_rate numeric(5,2),
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE INDEX IF NOT EXISTS medico_catalog_items_barcode_idx ON public.medico_catalog_items (store_id, barcode);
CREATE INDEX IF NOT EXISTS medico_catalog_items_sku_idx ON public.medico_catalog_items (store_id, sku);

-- Live refresh of the Unique Items list
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.medico_catalog_items;
EXCEPTION WHEN duplicate_object OR undefined_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-29_medico_bargain_price.sql #####
-- MEDIco: Bargain Price feature (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.medico_stores      ADD COLUMN IF NOT EXISTS bargain_price_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE public.medico_orders      ADD COLUMN IF NOT EXISTS bargain_original_total numeric(12,2);
ALTER TABLE public.medico_order_items ADD COLUMN IF NOT EXISTS original_unit_price numeric(12,2);
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-09-29_medico_inventory_unit.sql #####
-- MEDIco: Add Item dialog (Unit + decimal stock on catalog items). Safe to re-run.
ALTER TABLE public.medico_catalog_items ADD COLUMN IF NOT EXISTS purchase_unit text;
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS barcode text,
  ADD COLUMN IF NOT EXISTS sku text,
  ADD COLUMN IF NOT EXISTS hsn_code text,
  ADD COLUMN IF NOT EXISTS batch_number text,
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='medico_catalog_items' AND column_name='stock'
    AND data_type IN ('integer','bigint','smallint')) THEN
    ALTER TABLE public.medico_catalog_items ALTER COLUMN stock TYPE numeric(14,3) USING stock::numeric;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-05_medico_bill_qr_and_receipt_popup.sql #####
-- MEDIco: "Payment QR on Bill" + "Order Receipt Pop-up" module toggles (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS bill_qr_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS receipt_popup_enabled boolean NOT NULL DEFAULT true;
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-05_medico_label_print_settings.sql #####
-- Per-store barcode label / printer settings (custom size, margins, scale, field toggles).
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS label_print_settings jsonb;
COMMENT ON COLUMN public.medico_stores.label_print_settings IS
  'Barcode sticker settings for this store only (JSON).';
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-14_medico_inventory_stock_out_expiry.sql #####
-- MEDIco: Inventory stock-out history + item expiry date. Safe to re-run. Purely additive.

ALTER TABLE public.medico_catalog_items ADD COLUMN IF NOT EXISTS expiry_date date;

CREATE TABLE IF NOT EXISTS public.medico_inventory_stock_outs (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id         uuid NOT NULL,
  catalog_item_id  uuid,
  item_name        text NOT NULL,
  quantity         numeric(14,3) NOT NULL DEFAULT 0,
  reason           text NOT NULL,
  note             text,
  performed_by     text,
  stock_before     numeric(14,3),
  stock_after      numeric(14,3),
  unit_price       numeric(12,2) NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_inventory_stock_outs_store_created
  ON public.medico_inventory_stock_outs(store_id, created_at DESC);

GRANT SELECT, INSERT ON public.medico_inventory_stock_outs TO authenticated;
GRANT SELECT, INSERT ON public.medico_inventory_stock_outs TO anon;
GRANT ALL ON public.medico_inventory_stock_outs TO service_role;
ALTER TABLE public.medico_inventory_stock_outs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medico stock outs read" ON public.medico_inventory_stock_outs;
CREATE POLICY "medico stock outs read" ON public.medico_inventory_stock_outs
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "medico stock outs insert" ON public.medico_inventory_stock_outs;
CREATE POLICY "medico stock outs insert" ON public.medico_inventory_stock_outs
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-15_medico_stock_out_cost_returns.sql #####
-- 2026-10-15 — Stock-out cost snapshot + supplier return money tracking (shared backend)
-- Idempotent and purely additive. Run once after 2026-10-14_medico_inventory_stock_out_expiry.sql.

ALTER TABLE public.medico_inventory_stock_outs
  ADD COLUMN IF NOT EXISTS unit_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS return_type text,
  ADD COLUMN IF NOT EXISTS refund_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS refund_status text,
  ADD COLUMN IF NOT EXISTS refund_mode text,
  ADD COLUMN IF NOT EXISTS supplier_name text,
  ADD COLUMN IF NOT EXISTS vendor_id uuid,
  ADD COLUMN IF NOT EXISTS refund_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_received_by text;

-- Entries stay read/insert only. The single allowed change (marking a
-- pending refund as received) goes through this function.
CREATE OR REPLACE FUNCTION public.mark_medico_stock_out_refund_received(_id uuid, _store_id uuid, _by text DEFAULT NULL, _mode text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _n integer;
BEGIN
  UPDATE public.medico_inventory_stock_outs
     SET refund_status = 'Received',
         refund_mode = COALESCE(NULLIF(btrim(_mode), ''), refund_mode),
         refund_received_at = now(),
         refund_received_by = NULLIF(btrim(COALESCE(_by, '')), '')
   WHERE id = _id AND store_id = _store_id AND refund_status = 'Pending';
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN jsonb_build_object('status', CASE WHEN _n > 0 THEN 'ok' ELSE 'not_pending' END);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_medico_stock_out_refund_received(uuid, uuid, text, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-16_medico_customer_returns.sql #####
-- 2026-10-16 — MEDIco customer returns (separate from stock-outs). Safe to re-run. Purely additive.

CREATE TABLE IF NOT EXISTS public.medico_customer_returns (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id           uuid NOT NULL,
  return_group_id    uuid,
  credit_note_number text,
  order_id           uuid,
  order_number       text,
  catalog_item_id    uuid,
  item_name          text NOT NULL,
  quantity           numeric(14,3) NOT NULL DEFAULT 0,
  unit_price         numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount         numeric(12,2) NOT NULL DEFAULT 0,
  restocked          boolean NOT NULL DEFAULT true,
  stock_before       numeric(14,3),
  stock_after        numeric(14,3),
  reason             text NOT NULL,
  refund_amount      numeric(12,2) NOT NULL DEFAULT 0,
  refund_mode        text NOT NULL DEFAULT 'Cash',
  customer_name      text,
  customer_phone     text,
  note               text,
  performed_by       text,
  created_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_medico_customer_returns_store_created
  ON public.medico_customer_returns(store_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_medico_customer_returns_order
  ON public.medico_customer_returns(order_id);

GRANT SELECT, INSERT ON public.medico_customer_returns TO anon, authenticated;
GRANT ALL ON public.medico_customer_returns TO service_role;
ALTER TABLE public.medico_customer_returns ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "medico customer returns read" ON public.medico_customer_returns;
CREATE POLICY "medico customer returns read" ON public.medico_customer_returns
  FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "medico customer returns insert" ON public.medico_customer_returns;
CREATE POLICY "medico customer returns insert" ON public.medico_customer_returns
  FOR INSERT TO anon, authenticated WITH CHECK (true);

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-16_medico_store_admin_sessions.sql #####
-- MEDIco: logged-in devices for store admins
CREATE TABLE IF NOT EXISTS public.medico_store_admin_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  session_token text NOT NULL UNIQUE,
  device_name text NOT NULL DEFAULT 'Unknown device',
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS medico_store_admin_sessions_store_id_idx ON public.medico_store_admin_sessions(store_id);
GRANT ALL ON public.medico_store_admin_sessions TO service_role;
ALTER TABLE public.medico_store_admin_sessions ENABLE ROW LEVEL SECURITY;

-- ##### from 2026-10-17_medico_customer_gst_receipts.sql #####
-- Optional customer GST registration, retained for reprinting and e-receipts.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.medico_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;
COMMENT ON COLUMN public.medico_orders.customer_gst_number IS 'Optional customer GST registration number; does not affect tax calculations.';
NOTIFY pgrst, 'reload schema';
-- ##### from 2026-10-17_medico_customer_gstin_validation.sql #####
-- Includes the optional columns so this can also be run before the GST field update.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.medico_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;

CREATE OR REPLACE FUNCTION public.medico_validate_customer_gstin()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.customer_gst_number := NULLIF(upper(btrim(NEW.customer_gst_number)), '');
  IF NEW.customer_gst_number IS NOT NULL AND
     NEW.customer_gst_number !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' THEN
    RAISE EXCEPTION 'Invalid Customer GST: enter a valid 15-character GSTIN or leave it blank.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.medico_orders
FOR EACH ROW EXECUTE FUNCTION public.medico_validate_customer_gstin();
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.medico_bill_records
FOR EACH ROW EXECUTE FUNCTION public.medico_validate_customer_gstin();
NOTIFY pgrst, 'reload schema';
-- ##### from 2026-10-23_medico_prices_include_gst.sql #####
-- MEDIco: Item prices include / exclude GST (Settings → Modules). Safe to re-run.
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS prices_include_gst boolean NOT NULL DEFAULT false;
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-23_medico_return_gst.sql #####
-- 2026-10-23 — Exact GST per sold line and per returned line, so Accountancy can
-- reverse the exact GST on customer returns. Safe to re-run. Purely additive.

ALTER TABLE public.medico_order_items
  ADD COLUMN IF NOT EXISTS gst_rate   numeric(5,2),
  ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2);
COMMENT ON COLUMN public.medico_order_items.gst_rate   IS 'GST % charged on this line at sale time.';
COMMENT ON COLUMN public.medico_order_items.tax_amount IS 'GST amount charged on this whole line at sale time.';

ALTER TABLE public.medico_customer_returns
  ADD COLUMN IF NOT EXISTS gst_rate        numeric(5,2),
  ADD COLUMN IF NOT EXISTS taxable_amount  numeric(12,2),
  ADD COLUMN IF NOT EXISTS line_tax_amount numeric(12,2);
COMMENT ON COLUMN public.medico_customer_returns.tax_amount      IS 'GST per single returned unit.';
COMMENT ON COLUMN public.medico_customer_returns.line_tax_amount IS 'Total GST reversed for this returned line (tax_amount x quantity).';

-- Old returns: fill the totals from existing data.
UPDATE public.medico_customer_returns
   SET taxable_amount  = round(unit_price * quantity, 2),
       line_tax_amount = round(tax_amount * quantity, 2),
       gst_rate        = CASE WHEN unit_price > 0 THEN round(tax_amount / unit_price * 100, 2) END
 WHERE line_tax_amount IS NULL;

NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-31_medico_order_deletions.sql #####
-- Apply ONLY to the connected MEDIco inventory/order host. Existing MEDIco tables required.
-- No anonymous/client access to customer audit snapshots or decisions.
CREATE TABLE IF NOT EXISTS public.medico_order_deletions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL, order_id uuid NOT NULL,
 order_number text, order_amount numeric(12,2) NOT NULL DEFAULT 0, order_created_at timestamptz,
 previous_status text, order_snapshot jsonb NOT NULL DEFAULT '{}', source text NOT NULL DEFAULT 'admin',
 requested_by text NOT NULL, counter_name text, reason text NOT NULL, status text NOT NULL DEFAULT 'pending',
 reviewed_by text, reviewed_at timestamptz, refund_amount numeric(12,2) NOT NULL DEFAULT 0,
 refund_method text, dues_reversed numeric(12,2) NOT NULL DEFAULT 0,
 counter_seen boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medico_order_deletions TO service_role;
ALTER TABLE public.medico_order_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medico_order_deletions FROM anon, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS medico_order_deletions_open_key ON public.medico_order_deletions(order_id) WHERE status IN ('pending','approved');
CREATE INDEX IF NOT EXISTS medico_order_deletions_store_time ON public.medico_order_deletions(store_id,created_at DESC);

-- One atomic, service-only operation. The edge function verifies the password against persisted store/counter records.
CREATE OR REPLACE FUNCTION public.medico_manage_order_deletion(
 _store_id uuid, _action text, _actor text, _counter text DEFAULT NULL,
 _order_id uuid DEFAULT NULL, _request_id uuid DEFAULT NULL, _reason text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.medico_orders%ROWTYPE; d public.medico_order_deletions%ROWTYPE;
 snap jsonb; paid numeric := 0; owed numeric := 0; cut numeric := 0; balance_now numeric := 0;
BEGIN
 IF _action = 'list' THEN
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT * FROM public.medico_order_deletions WHERE store_id=_store_id AND (_counter IS NULL OR counter_name=_counter) ORDER BY created_at DESC LIMIT 500) x),'[]');
 END IF;
 IF _action = 'seen' THEN
  UPDATE public.medico_order_deletions SET counter_seen=true WHERE id=_request_id AND store_id=_store_id AND counter_name=_counter AND status<>'pending'; RETURN '{"ok":true}';
 END IF;
 IF _action NOT IN ('delete','request','approve','reject') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF _action IN ('delete','request') AND (length(trim(COALESCE(_reason,'')))=0 OR length(_reason)>500) THEN RAISE EXCEPTION 'Please enter a reason (up to 500 characters).'; END IF;
 IF _action IN ('approve','reject') THEN
  SELECT * INTO d FROM public.medico_order_deletions WHERE id=_request_id AND store_id=_store_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  _order_id := d.order_id;
 END IF;
 -- Always lock parent before request, including competing direct deletes and decisions.
 SELECT * INTO o FROM public.medico_orders WHERE id=_order_id AND store_id=_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.status='deleted' THEN RAISE EXCEPTION 'This order is already deleted.'; END IF;
 IF _action IN ('approve','reject') THEN
  SELECT * INTO d FROM public.medico_order_deletions WHERE id=_request_id AND store_id=_store_id FOR UPDATE;
  IF d.status<>'pending' THEN RAISE EXCEPTION 'This request was already decided.'; END IF;
 ELSE
  SELECT * INTO d FROM public.medico_order_deletions WHERE order_id=o.id AND store_id=_store_id AND status IN ('pending','approved') FOR UPDATE;
  IF FOUND AND (_action='request' OR d.status='approved') THEN RAISE EXCEPTION 'A deletion request for this order already exists.'; END IF;
 END IF;
 IF _action='reject' THEN
  UPDATE public.medico_order_deletions SET status='rejected',reviewed_by=_actor,reviewed_at=now(),counter_seen=false WHERE id=d.id; RETURN '{"ok":true}';
 END IF;
 snap := to_jsonb(o) || jsonb_build_object('items',COALESCE((SELECT jsonb_agg(to_jsonb(i)) FROM public.medico_order_items i WHERE i.order_id=o.id),'[]'));
 IF _action='request' THEN
  INSERT INTO public.medico_order_deletions(store_id,order_id,order_number,order_amount,order_created_at,previous_status,order_snapshot,source,requested_by,counter_name,reason)
   VALUES(_store_id,o.id,o.order_number,o.total_amount,o.created_at,o.status,snap,'counter',_actor,_counter,trim(_reason)); RETURN '{"ok":true}';
 END IF;
 paid := CASE WHEN lower(o.payment_status) IN ('paid','completed') THEN GREATEST(o.total_amount,0) WHEN lower(o.payment_status)='partial' THEN LEAST(GREATEST(COALESCE((to_jsonb(o)->>'amount_paid')::numeric,0),0),GREATEST(o.total_amount,0)) ELSE 0 END;
 IF lower(o.payment_status) IN ('due','partial') AND COALESCE(o.customer_phone,'')<>'' THEN
  owed := CASE WHEN COALESCE((to_jsonb(o)->>'due_amount')::numeric,0)>0
   THEN (to_jsonb(o)->>'due_amount')::numeric
   ELSE GREATEST(COALESCE(o.total_amount,0)-COALESCE((to_jsonb(o)->>'amount_paid')::numeric,0),0) END;
  SELECT balance INTO balance_now FROM public.medico_customer_dues WHERE store_id=_store_id AND customer_phone=o.customer_phone FOR UPDATE;
  IF FOUND THEN
   cut := LEAST(GREATEST(balance_now,0),owed);
   UPDATE public.medico_customer_dues SET balance=balance-cut,updated_at=now() WHERE store_id=_store_id AND customer_phone=o.customer_phone;
  END IF;
 END IF;
 IF d.id IS NULL THEN
  INSERT INTO public.medico_order_deletions(store_id,order_id,order_number,order_amount,order_created_at,previous_status,order_snapshot,source,requested_by,reason,status,reviewed_by,reviewed_at,refund_amount,refund_method,dues_reversed)
   VALUES(_store_id,o.id,o.order_number,o.total_amount,o.created_at,o.status,snap,'admin',_actor,trim(_reason),'approved',_actor,now(),paid,o.payment_method,cut);
 ELSE
  UPDATE public.medico_order_deletions SET status='approved',reviewed_by=_actor,reviewed_at=now(),order_snapshot=snap,refund_amount=paid,refund_method=o.payment_method,dues_reversed=cut,counter_seen=false WHERE id=d.id;
 END IF;
 UPDATE public.medico_orders SET status='deleted',updated_at=now() WHERE id=o.id;
 RETURN '{"ok":true}';
END $$;
REVOKE ALL ON FUNCTION public.medico_manage_order_deletion(uuid,text,text,text,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_manage_order_deletion(uuid,text,text,text,uuid,uuid,text) TO service_role;
NOTIFY pgrst, 'reload schema';

-- ##### from 2026-10-31_medico_variant_dates.sql #####
-- Apply to the connected MEDIco store service, not the separate app Cloud.
-- Additive and safe to rerun. Existing variants retain item-date inheritance.
ALTER TABLE public.medico_item_variants
  ADD COLUMN IF NOT EXISTS manufacture_date date,
  ADD COLUMN IF NOT EXISTS expiry_date date,
  ADD COLUMN IF NOT EXISTS use_item_dates boolean NOT NULL DEFAULT true;

COMMENT ON COLUMN public.medico_item_variants.use_item_dates IS
  'True: inherit parent item MFG/expiry dates. False: use only this variant dates, including null for explicitly undated variants.';
COMMENT ON COLUMN public.medico_item_variants.manufacture_date IS
  'Independent variant manufacture date, used only when use_item_dates is false.';
COMMENT ON COLUMN public.medico_item_variants.expiry_date IS
  'Independent variant expiry date, used only when use_item_dates is false.';
NOTIFY pgrst, 'reload schema';
-- ##### from 2026-11-01_medico_signup_states.sql #####
-- Apply to the connected MEDIco store service, not the isolated Cloud project.
-- Country-specific state options share the existing country's grants and policies.
ALTER TABLE public.medico_supported_countries
  ADD COLUMN IF NOT EXISTS states text[] NOT NULL DEFAULT '{}';
COMMENT ON COLUMN public.medico_supported_countries.states IS
  'HeadAdmin-configured state names offered on both store signup pages for this country.';

-- These fields already exist in current full installs; ensure older hosts support them.
ALTER TABLE public.medico_stores
  ADD COLUMN IF NOT EXISTS gst_number text,
  ADD COLUMN IF NOT EXISTS address_state text,
  ADD COLUMN IF NOT EXISTS address_country text;
NOTIFY pgrst, 'reload schema';
-- ##### from 2026-11-04_medico_independent_pos_gst.sql #####
-- Apply to the connected store service that owns medico_stores.
-- NULL preserves the prior GST on/off value until explicitly saved.
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS gst_enabled boolean DEFAULT NULL;
COMMENT ON COLUMN public.medico_stores.gst_enabled IS 'Independent POS GST on/off flag. NULL uses legacy prices_include_gst gate; prices_include_gst now controls inclusive/exclusive treatment only.';
-- ##### from 2026-11-12_medico_drug_license.sql #####
-- Apply to the connected store service, not the application's managed Cloud database.
ALTER TABLE public.medico_stores ADD COLUMN IF NOT EXISTS drug_license_number text;
COMMENT ON COLUMN public.medico_stores.drug_license_number IS 'Optional store drug license displayed on customer bills and receipts.';
CREATE OR REPLACE FUNCTION public.validate_medico_store_drug_license()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.drug_license_number := NULLIF(btrim(NEW.drug_license_number), '');
  IF NEW.drug_license_number IS NOT NULL AND
     (length(NEW.drug_license_number) > 200 OR NEW.drug_license_number ~ '[[:cntrl:]<>]') THEN
    RAISE EXCEPTION 'Invalid drug license number: maximum 200 characters; no control characters or angle brackets';
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER validate_medico_store_drug_license
BEFORE INSERT OR UPDATE OF drug_license_number ON public.medico_stores
FOR EACH ROW EXECUTE FUNCTION public.validate_medico_store_drug_license();
-- ##### from 2026-11-12_medico_medicine_inventory.sql #####
-- Apply on the connected store service hosting medico_catalog_items, not Cloud menu_items.
-- Additive: preserve historical brand, item-type and unit values.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS manufacturer text,
  ADD COLUMN IF NOT EXISTS rack_location text;
NOTIFY pgrst, 'reload schema';
-- ##### from 2026-11-13_medico_medicine_batches_pack_sizes.sql #####
-- MEDIco: batch-level expiry and extra pack sizes. Idempotent, additive.
-- medicine_batches: [{id, batch_number, expiry_date (YYYY-MM-DD), qty (base units)}]
-- pack_options:     [{units, price, label}] extra sizes sold from the same base-unit stock.
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS medicine_batches jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pack_options jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Records which batches a bill line used (earliest expiry first).
ALTER TABLE public.medico_order_items
  ADD COLUMN IF NOT EXISTS batch_allocations jsonb;

CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _units integer := COALESCE(NEW.stock_units, NEW.quantity);
  _batches jsonb;
  _left integer;
  _b jsonb;
  _take integer;
  _alloc jsonb := '[]'::jsonb;
  _next jsonb := '[]'::jsonb;
BEGIN
  IF NEW.catalog_item_id IS NULL THEN RETURN NEW; END IF;

  SELECT medicine_batches INTO _batches FROM public.medico_catalog_items
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL FOR UPDATE;

  IF _batches IS NOT NULL AND jsonb_typeof(_batches) = 'array' AND jsonb_array_length(_batches) > 0 AND NEW.variant_id IS NULL THEN
    _left := _units;
    -- First-expiry-first-out over unexpired batches; undated batches last.
    FOR _b IN
      SELECT value FROM jsonb_array_elements(_batches)
      ORDER BY (value->>'expiry_date' IS NULL OR value->>'expiry_date' = ''), value->>'expiry_date'
    LOOP
      IF COALESCE((_b->>'qty')::numeric,0) <> trunc(COALESCE((_b->>'qty')::numeric,0)) THEN
        RAISE EXCEPTION 'Medicine batch stock must contain whole base units';
      END IF;
      _take := 0;
      IF _left > 0 AND COALESCE((_b->>'qty')::numeric, 0)::int > 0
         AND (_b->>'expiry_date' IS NULL OR _b->>'expiry_date' = '' OR (_b->>'expiry_date')::date >= CURRENT_DATE) THEN
        _take := LEAST((_b->>'qty')::numeric::int, _left);
        _left := _left - _take;
        _alloc := _alloc || jsonb_build_object('batch_id', _b->>'id', 'batch_number', _b->>'batch_number', 'expiry_date', _b->>'expiry_date', 'qty', _take);
      END IF;
      _next := _next || jsonb_set(_b, '{qty}', to_jsonb(COALESCE((_b->>'qty')::numeric, 0)::int - _take));
    END LOOP;

    UPDATE public.medico_catalog_items
    SET medicine_batches = _next,
        expiry_date = (SELECT min((value->>'expiry_date')::date) FROM jsonb_array_elements(_next)
                       WHERE COALESCE((value->>'qty')::numeric, 0) > 0 AND COALESCE(value->>'expiry_date', '') <> '')
    WHERE id = NEW.catalog_item_id;

    UPDATE public.medico_order_items SET batch_allocations = _alloc WHERE id = NEW.id;
  END IF;

  UPDATE public.medico_catalog_items
  SET stock = GREATEST(stock - _units, 0)
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

  UPDATE public.medico_catalog_items
  SET is_available = false
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  RETURN NEW;
END;
$$;

-- ##### from 2026-11-13_medico_medicine_packaging.sql #####
-- MEDIco: strip/pack and loose medicine selling. Idempotent, additive.
-- Stock stays in whole BASE units (tablets, bottles...). Existing rows behave exactly as before
-- (units_per_pack = 1, loose sale off).
ALTER TABLE public.medico_catalog_items
  ADD COLUMN IF NOT EXISTS base_unit text,
  ADD COLUMN IF NOT EXISTS pack_unit text,
  ADD COLUMN IF NOT EXISTS units_per_pack integer NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS packs_per_box integer,
  ADD COLUMN IF NOT EXISTS content_size_value numeric,
  ADD COLUMN IF NOT EXISTS content_size_unit text,
  ADD COLUMN IF NOT EXISTS allow_loose_sale boolean NOT NULL DEFAULT false;

DO $$ BEGIN
  ALTER TABLE public.medico_catalog_items ADD CONSTRAINT medico_catalog_items_units_per_pack_chk CHECK (units_per_pack >= 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.medico_catalog_items ADD CONSTRAINT medico_catalog_items_packs_per_box_chk CHECK (packs_per_box IS NULL OR packs_per_box >= 1);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Order lines record how many base units a line consumed (1 strip of 10 = 10).
ALTER TABLE public.medico_order_items
  ADD COLUMN IF NOT EXISTS stock_units integer,
  ADD COLUMN IF NOT EXISTS sell_unit text;

CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_item_id IS NOT NULL THEN
    UPDATE public.medico_catalog_items
    SET stock = GREATEST(stock - COALESCE(NEW.stock_units, NEW.quantity), 0)
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

    UPDATE public.medico_catalog_items
    SET is_available = false
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  END IF;
  RETURN NEW;
END;
$$;

-- Final MEDIco batch transaction and FEFO definition: do not overwrite with plain deduction.
-- Run on the connected operational host, not the separate managed-email Cloud.
-- Additive, MEDIco-only. No existing medicines, bills or batches are deleted.
ALTER TABLE public.medico_inventory_stock_outs
 ADD COLUMN IF NOT EXISTS batch_id text,
 ADD COLUMN IF NOT EXISTS batch_number text,
 ADD COLUMN IF NOT EXISTS expiry_date date,
 ADD COLUMN IF NOT EXISTS debit_note_number text;

CREATE OR REPLACE FUNCTION public.medico_protect_batch_adjustments()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
   IF NEW.batch_id IS NOT NULL AND current_user NOT IN ('postgres', 'service_role') AND COALESCE(auth.role(), '') <> 'service_role' THEN
     RAISE EXCEPTION 'Batch adjustments require verified admin access';
   END IF;
   RETURN NEW;
 END IF;
 IF OLD.batch_id IS NOT NULL THEN RAISE EXCEPTION 'Past batch stock adjustments cannot be edited or deleted'; END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS medico_protect_batch_adjustments ON public.medico_inventory_stock_outs;
CREATE TRIGGER medico_protect_batch_adjustments BEFORE INSERT OR UPDATE OR DELETE
ON public.medico_inventory_stock_outs FOR EACH ROW EXECUTE FUNCTION public.medico_protect_batch_adjustments();

CREATE OR REPLACE FUNCTION public.medico_stock_out_batches(
 _store_id uuid, _removals jsonb, _reason text, _note text, _supplier text, _actor text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 r jsonb; item public.medico_catalog_items%ROWTYPE; batches jsonb; batch jsonb;
 next_batches jsonb; q integer; remaining integer; new_stock integer; cost numeric;
 debit_note text := 'DN-' || to_char(CURRENT_DATE,'YYYYMMDD') || '-' || substr(gen_random_uuid()::text,1,8);
BEGIN
 IF jsonb_typeof(_removals) <> 'array' OR jsonb_array_length(_removals) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Select 1 to 100 batches'; END IF;
 IF _reason NOT IN ('Return','Expired','Damaged','Lost / Stolen','Other') THEN RAISE EXCEPTION 'A valid reason is required'; END IF;
 IF _reason = 'Other' AND COALESCE(trim(_note),'') = '' THEN RAISE EXCEPTION 'A note is required'; END IF;
 IF _reason = 'Return' AND COALESCE(trim(_supplier),'') = '' THEN RAISE EXCEPTION 'Supplier is required'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(_removals) x GROUP BY x->>'item_id', x->>'batch_id' HAVING count(*) > 1) THEN RAISE EXCEPTION 'Duplicate batch selection'; END IF;
 -- Consistent row lock order; the complete request is one atomic transaction.
 FOR r IN SELECT value FROM jsonb_array_elements(_removals) ORDER BY value->>'item_id', value->>'batch_id' LOOP
   IF COALESCE(r->>'quantity','') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Whole quantity required'; END IF;
   q := (r->>'quantity')::integer;
   SELECT * INTO item FROM public.medico_catalog_items WHERE id = (r->>'item_id')::uuid AND store_id = _store_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found in this store'; END IF;
   batches := item.medicine_batches;
   IF batches IS NULL OR batches = '[]'::jsonb THEN
     batches := jsonb_build_array(jsonb_build_object('id','item:' || item.id, 'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',COALESCE(item.stock,0)));
   END IF;
   SELECT value INTO batch FROM jsonb_array_elements(batches) WHERE value->>'id' = r->>'batch_id';
   IF batch IS NULL THEN RAISE EXCEPTION 'Batch no longer exists. Refresh stock'; END IF;
   -- Stock columns are numeric(…,3): JSON can contain 175.000, not just 175.
   -- Validate before converting so genuine fractional tablets are never rounded.
   IF COALESCE((batch->>'qty')::numeric,0) <> trunc(COALESCE((batch->>'qty')::numeric,0))
      OR COALESCE(item.stock,0) <> trunc(COALESCE(item.stock,0)) THEN
     RAISE EXCEPTION 'Medicine batch stock must contain whole base units';
   END IF;
   remaining := COALESCE((batch->>'qty')::numeric,0)::integer;
   IF q <= 0 OR q > remaining OR q > COALESCE(item.stock,0) THEN RAISE EXCEPTION 'Quantity exceeds remaining batch stock. Refresh and retry'; END IF;
   SELECT jsonb_agg(CASE WHEN value->>'id' = r->>'batch_id' THEN jsonb_set(value,'{qty}',to_jsonb(remaining-q)) ELSE value END ORDER BY ord)
   INTO next_batches FROM jsonb_array_elements(batches) WITH ORDINALITY x(value,ord);
   new_stock := item.stock - q;
   cost := item.cost_price / GREATEST(COALESCE(item.units_per_pack,1),1);
   UPDATE public.medico_catalog_items SET medicine_batches = next_batches, stock = new_stock,
     is_available = CASE WHEN new_stock = 0 THEN false ELSE is_available END
   WHERE id = item.id AND store_id = _store_id;
   INSERT INTO public.medico_inventory_stock_outs(store_id,catalog_item_id,item_name,quantity,reason,note,performed_by,stock_before,stock_after,unit_price,unit_cost,batch_id,batch_number,expiry_date,return_type,supplier_name,refund_amount,refund_status,debit_note_number)
   VALUES (_store_id,item.id,item.name,q,_reason,NULLIF(trim(_note),''),_actor,item.stock,new_stock,item.price/GREATEST(COALESCE(item.units_per_pack,1),1),cost,r->>'batch_id',batch->>'batch_number',NULLIF(batch->>'expiry_date','')::date,
     CASE WHEN _reason='Return' THEN 'supplier' END,CASE WHEN _reason='Return' THEN _supplier END,
     CASE WHEN _reason='Return' AND cost IS NOT NULL THEN round(q*cost,2) END,CASE WHEN _reason='Return' THEN 'Pending' END,CASE WHEN _reason='Return' THEN debit_note END);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) TO service_role;

-- Restore FEFO (the older full install ended by overwriting it with a plain deduction).
CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 item public.medico_catalog_items%ROWTYPE; b jsonb; batches jsonb; next_batches jsonb := '[]'::jsonb;
 allocations jsonb := '[]'::jsonb; units integer := COALESCE(NEW.stock_units,NEW.quantity);
 left_units integer; take integer; variant_expiry date;
BEGIN
 IF NEW.catalog_item_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO item FROM public.medico_catalog_items WHERE id = NEW.catalog_item_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found'; END IF;
 IF units <= 0 OR (item.stock IS NOT NULL AND units > item.stock) THEN RAISE EXCEPTION 'Insufficient medicine stock'; END IF;
 IF NEW.variant_id IS NOT NULL THEN
   SELECT CASE WHEN v.use_item_dates IS FALSE THEN v.expiry_date ELSE item.expiry_date END INTO variant_expiry
   FROM public.medico_item_variants v WHERE v.id=NEW.variant_id AND v.catalog_item_id=item.id;
   IF variant_expiry < CURRENT_DATE THEN RAISE EXCEPTION 'Expired medicine cannot be sold'; END IF;
 ELSE
   batches := item.medicine_batches;
   IF batches IS NULL OR batches='[]'::jsonb THEN
     IF item.expiry_date < CURRENT_DATE THEN RAISE EXCEPTION 'Expired medicine cannot be sold'; END IF;
     IF item.expiry_date IS NOT NULL AND item.stock IS NOT NULL THEN
       batches := jsonb_build_array(jsonb_build_object('id','item:' || item.id,'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',item.stock));
     END IF;
   END IF;
   IF batches IS NOT NULL AND jsonb_array_length(batches)>0 THEN
     left_units := units;
     FOR b IN SELECT value FROM jsonb_array_elements(batches) ORDER BY NULLIF(value->>'expiry_date','') NULLS LAST,value->>'id' LOOP
       IF COALESCE((b->>'qty')::numeric,0) <> trunc(COALESCE((b->>'qty')::numeric,0)) THEN
         RAISE EXCEPTION 'Medicine batch stock must contain whole base units';
       END IF;
       take := 0;
       IF left_units>0 AND (NULLIF(b->>'expiry_date','') IS NULL OR (b->>'expiry_date')::date >= CURRENT_DATE) THEN
         take := LEAST(GREATEST(COALESCE((b->>'qty')::numeric,0)::integer,0),left_units);
         left_units := left_units-take;
       END IF;
       IF take>0 THEN allocations := allocations || jsonb_build_object('batch_id',b->>'id','batch_number',b->>'batch_number','expiry_date',b->>'expiry_date','qty',take); END IF;
       next_batches := next_batches || jsonb_set(b,'{qty}',to_jsonb(COALESCE((b->>'qty')::numeric,0)::integer-take));
     END LOOP;
     IF left_units>0 THEN RAISE EXCEPTION 'Insufficient unexpired batch stock'; END IF;
     UPDATE public.medico_catalog_items SET medicine_batches=next_batches WHERE id=item.id;
     UPDATE public.medico_order_items SET batch_allocations=allocations WHERE id=NEW.id;
   END IF;
 END IF;
 UPDATE public.medico_catalog_items SET stock=stock-units,is_available=CASE WHEN stock-units<=0 THEN false ELSE is_available END WHERE id=item.id AND stock IS NOT NULL;
 RETURN NEW;
END $$;
-- Testimonials and trusted showcase (home page)
-- MEDIco: testimonials + trusted showcase tables (safe to re-run)
CREATE TABLE IF NOT EXISTS public.medico_testimonials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sub_name text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  photo_url text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_testimonials ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_testimonials TO anon, authenticated;
GRANT ALL ON public.medico_testimonials TO service_role;

DROP POLICY IF EXISTS "Public can read active testimonials" ON public.medico_testimonials;
CREATE POLICY "Public can read active testimonials"
  ON public.medico_testimonials FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

CREATE TABLE IF NOT EXISTS public.medico_trusted_showcase (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  heading text NOT NULL DEFAULT 'Trusted by',
  highlight text NOT NULL DEFAULT '',
  image_url text,
  logo_urls text[] NOT NULL DEFAULT '{}',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_trusted_showcase
  ADD COLUMN IF NOT EXISTS logo_urls text[] NOT NULL DEFAULT '{}';

ALTER TABLE public.medico_trusted_showcase ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_trusted_showcase TO anon, authenticated;
GRANT ALL ON public.medico_trusted_showcase TO service_role;

DROP POLICY IF EXISTS "Public can read active trusted showcase" ON public.medico_trusted_showcase;
CREATE POLICY "Public can read active trusted showcase"
  ON public.medico_trusted_showcase FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

INSERT INTO public.medico_trusted_showcase (heading, highlight, image_url, display_order)
SELECT 'Trusted by', '1,00,000+ pharmacies', '/trusted-restaurants-showcase.png', 0
WHERE NOT EXISTS (SELECT 1 FROM public.medico_trusted_showcase);

NOTIFY pgrst, 'reload schema';
CREATE TABLE IF NOT EXISTS public.medico_homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_key text NOT NULL UNIQUE,
  is_visible boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.medico_homepage_sections ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.medico_homepage_sections TO anon, authenticated;
GRANT ALL ON public.medico_homepage_sections TO service_role;

DROP POLICY IF EXISTS "Public can read homepage sections" ON public.medico_homepage_sections;
CREATE POLICY "Public can read homepage sections"
  ON public.medico_homepage_sections FOR SELECT
  TO anon, authenticated
  USING (true);

INSERT INTO public.medico_homepage_sections (section_key, is_visible, display_order)
VALUES ('trusted', true, 1), ('testimonials', true, 2)
ON CONFLICT (section_key) DO NOTHING;
