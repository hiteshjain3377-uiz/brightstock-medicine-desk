-- ============================================================================
-- PRE-BASELINE: Base SALEzy_* table skeletons for NEW host Supabase project
-- Auto-generated from old SALEzy project's public schema.
-- Run this FIRST on the new project, then 000_baseline.sql, then the dated migrations.
-- Fully idempotent: every CREATE TABLE uses IF NOT EXISTS.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.SALEzy_addon_plans (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_bill_records (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_tables (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_cash_register (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_combo_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    combo_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    quantity integer DEFAULT 1,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_combos (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_contact_queries (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_contact_query_comments (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    query_id uuid NOT NULL,
    comment_text text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_customer_memberships (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_customer_stamps (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_customer_wallet_transactions (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_customers (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_discount_milestones (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    threshold numeric NOT NULL,
    discount_percentage numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_email_send_log (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_email_send_state (

    id integer DEFAULT 1 NOT NULL,
    retry_after_until timestamp with time zone,
    batch_size integer DEFAULT 10 NOT NULL,
    send_delay_ms integer DEFAULT 200 NOT NULL,
    auth_email_ttl_minutes integer DEFAULT 15 NOT NULL,
    transactional_email_ttl_minutes integer DEFAULT 60 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT email_send_state_id_check CHECK ((id = 1))
);

CREATE TABLE IF NOT EXISTS public.SALEzy_email_unsubscribe_tokens (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    token text NOT NULL,
    email text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    used_at timestamp with time zone
);

CREATE TABLE IF NOT EXISTS public.SALEzy_expenses (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_food_aggregators (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    name text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_head_admin_settings (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    access_code text DEFAULT 'HEADADMIN2024'::text NOT NULL,
    password text DEFAULT 'HEADADMIN2024'::text NOT NULL,
    admin_name text DEFAULT 'Head Admin'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    registration_fee numeric DEFAULT 789 NOT NULL,
    subscription_gst_percent numeric DEFAULT 18 NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_hero_banners (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    image_url text NOT NULL,
    display_order integer DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_installed_addons (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_item_modifiers (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    name text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    is_available boolean DEFAULT true,
    modifier_type text DEFAULT 'addon'::text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_item_variants (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    name text NOT NULL,
    price numeric(10,2) DEFAULT 0 NOT NULL,
    is_available boolean DEFAULT true,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_linked_stores (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    primary_store_id uuid NOT NULL,
    linked_store_id uuid NOT NULL,
    linked_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_loyalty_discounts (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    visit_threshold integer NOT NULL,
    discount_percentage numeric NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_membership_plans (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_membership_settings (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    is_enabled boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_catalog_categories (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_catalog_items (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_occasion_catalog_items (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    occasion_catalog_id uuid NOT NULL,
    catalog_item_id uuid NOT NULL,
    display_order integer DEFAULT 0,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_occasion_catalogs (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_order_items (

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
    order ticket_printed boolean DEFAULT false,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_orders (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_platform_softwares (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_promo_codes (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_registration_promo_codes (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_stamp_credit_log (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    credited_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_stamp_reminder_logs (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_stamp_revert_log (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    order_id uuid NOT NULL,
    store_id uuid NOT NULL,
    customer_phone text NOT NULL,
    reverted_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_stamp_settings (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_addon_connections (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_addon_subscriptions (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_admin_otp (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    otp_code text NOT NULL,
    store_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:10:00'::interval) NOT NULL,
    verified boolean DEFAULT false NOT NULL,
    attempts integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS public.SALEzy_store_counters (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_registration_requests (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_store_softwares (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    store_id uuid NOT NULL,
    platform_software_id uuid NOT NULL,
    custom_url text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    custom_name text
);

CREATE TABLE IF NOT EXISTS public.SALEzy_store_subscriptions (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_stores (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_subscription_plans (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_support_tickets (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_supported_countries (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_suppressed_emails (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    reason text NOT NULL,
    metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT suppressed_emails_reason_check CHECK ((reason = ANY (ARRAY['unsubscribe'::text, 'bounce'::text, 'complaint'::text])))
);

CREATE TABLE IF NOT EXISTS public.SALEzy_table_reservations (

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

CREATE TABLE IF NOT EXISTS public.SALEzy_ticket_replies (

    id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket_id uuid NOT NULL,
    message text NOT NULL,
    is_admin_reply boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    image_url text,
    manager_access_id uuid
);

CREATE TABLE IF NOT EXISTS public.SALEzy_webhook_logs (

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
  ALTER TABLE public.SALEzy_addon_plans ADD CONSTRAINT SALEzy_addon_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_bill_records ADD CONSTRAINT SALEzy_bill_records_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_tables ADD CONSTRAINT SALEzy_store_tables_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_cash_register ADD CONSTRAINT SALEzy_cash_register_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_combo_items ADD CONSTRAINT SALEzy_combo_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_combos ADD CONSTRAINT SALEzy_combos_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_contact_queries ADD CONSTRAINT SALEzy_contact_queries_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_contact_query_comments ADD CONSTRAINT SALEzy_contact_query_comments_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customer_memberships ADD CONSTRAINT SALEzy_customer_memberships_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customer_stamps ADD CONSTRAINT SALEzy_customer_stamps_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customer_wallet_transactions ADD CONSTRAINT SALEzy_customer_wallet_transactions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customers ADD CONSTRAINT SALEzy_customers_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_discount_milestones ADD CONSTRAINT SALEzy_discount_milestones_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_email_send_log ADD CONSTRAINT SALEzy_email_send_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_email_send_state ADD CONSTRAINT SALEzy_email_send_state_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_email_unsubscribe_tokens ADD CONSTRAINT SALEzy_email_unsubscribe_tokens_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_expenses ADD CONSTRAINT SALEzy_expenses_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_food_aggregators ADD CONSTRAINT SALEzy_food_aggregators_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_head_admin_settings ADD CONSTRAINT SALEzy_head_admin_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_hero_banners ADD CONSTRAINT SALEzy_hero_banners_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_installed_addons ADD CONSTRAINT SALEzy_installed_addons_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_item_modifiers ADD CONSTRAINT SALEzy_item_modifiers_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_item_variants ADD CONSTRAINT SALEzy_item_variants_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_linked_stores ADD CONSTRAINT SALEzy_linked_stores_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_loyalty_discounts ADD CONSTRAINT SALEzy_loyalty_discounts_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_membership_plans ADD CONSTRAINT SALEzy_membership_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_membership_settings ADD CONSTRAINT SALEzy_membership_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_catalog_categories ADD CONSTRAINT SALEzy_catalog_categories_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_catalog_items ADD CONSTRAINT SALEzy_catalog_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_occasion_catalog_items ADD CONSTRAINT SALEzy_occasion_catalog_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_occasion_catalogs ADD CONSTRAINT SALEzy_occasion_catalogs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_order_items ADD CONSTRAINT SALEzy_order_items_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_orders ADD CONSTRAINT SALEzy_orders_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_platform_softwares ADD CONSTRAINT SALEzy_platform_softwares_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_promo_codes ADD CONSTRAINT SALEzy_promo_codes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_registration_promo_codes ADD CONSTRAINT SALEzy_registration_promo_codes_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_credit_log ADD CONSTRAINT SALEzy_stamp_credit_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_reminder_logs ADD CONSTRAINT SALEzy_stamp_reminder_logs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_revert_log ADD CONSTRAINT SALEzy_stamp_revert_log_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_settings ADD CONSTRAINT SALEzy_stamp_settings_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_addon_connections ADD CONSTRAINT SALEzy_store_addon_connections_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_addon_subscriptions ADD CONSTRAINT SALEzy_store_addon_subscriptions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_admin_otp ADD CONSTRAINT SALEzy_store_admin_otp_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_counters ADD CONSTRAINT SALEzy_store_counters_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_registration_requests ADD CONSTRAINT SALEzy_store_registration_requests_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_softwares ADD CONSTRAINT SALEzy_store_softwares_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_subscriptions ADD CONSTRAINT SALEzy_store_subscriptions_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stores ADD CONSTRAINT SALEzy_stores_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_subscription_plans ADD CONSTRAINT SALEzy_subscription_plans_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_support_tickets ADD CONSTRAINT SALEzy_support_tickets_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_supported_countries ADD CONSTRAINT SALEzy_supported_countries_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_suppressed_emails ADD CONSTRAINT SALEzy_suppressed_emails_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_table_reservations ADD CONSTRAINT SALEzy_table_reservations_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_ticket_replies ADD CONSTRAINT SALEzy_ticket_replies_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_webhook_logs ADD CONSTRAINT SALEzy_webhook_logs_pkey PRIMARY KEY (id);
EXCEPTION WHEN duplicate_table OR duplicate_object OR invalid_table_definition THEN NULL; END $$;

-- Unique constraints
DO $$ BEGIN
  ALTER TABLE public.SALEzy_addon_plans ADD CONSTRAINT SALEzy_addon_plans_addon_key_duration_months_key UNIQUE (addon_key, duration_months);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_cash_register ADD CONSTRAINT SALEzy_cash_register_store_id_date_counter_name_key UNIQUE (store_id, date, counter_name);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customer_memberships ADD CONSTRAINT SALEzy_customer_memberships_store_id_customer_phone_key UNIQUE (store_id, customer_phone);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_customer_stamps ADD CONSTRAINT SALEzy_customer_stamps_store_phone_unique UNIQUE (store_id, customer_phone);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_email_unsubscribe_tokens ADD CONSTRAINT SALEzy_email_unsubscribe_tokens_email_key UNIQUE (email);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_email_unsubscribe_tokens ADD CONSTRAINT SALEzy_email_unsubscribe_tokens_token_key UNIQUE (token);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_linked_stores ADD CONSTRAINT SALEzy_linked_stores_primary_store_id_linked_store_id_key UNIQUE (primary_store_id, linked_store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_loyalty_discounts ADD CONSTRAINT SALEzy_loyalty_discounts_store_id_visit_threshold_key UNIQUE (store_id, visit_threshold);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_membership_plans ADD CONSTRAINT SALEzy_membership_plans_store_id_tier_key UNIQUE (store_id, tier);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_membership_settings ADD CONSTRAINT SALEzy_membership_settings_store_id_key UNIQUE (store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_occasion_catalog_items ADD CONSTRAINT SALEzy_occasion_catalog_items_occasion_catalog_id_catalog_item_id_key UNIQUE (occasion_catalog_id, catalog_item_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_registration_promo_codes ADD CONSTRAINT SALEzy_registration_promo_codes_code_key UNIQUE (code);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_credit_log ADD CONSTRAINT SALEzy_stamp_credit_log_order_id_key UNIQUE (order_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_revert_log ADD CONSTRAINT SALEzy_stamp_revert_log_order_id_key UNIQUE (order_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stamp_settings ADD CONSTRAINT SALEzy_stamp_settings_store_id_key UNIQUE (store_id);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_store_counters ADD CONSTRAINT SALEzy_store_counters_store_id_counter_name_key UNIQUE (store_id, counter_name);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stores ADD CONSTRAINT SALEzy_stores_access_code_key UNIQUE (access_code);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_stores ADD CONSTRAINT SALEzy_stores_slug_key UNIQUE (slug);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_subscription_plans ADD CONSTRAINT SALEzy_subscription_plans_plan_key_key UNIQUE (plan_key);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE public.SALEzy_suppressed_emails ADD CONSTRAINT SALEzy_suppressed_emails_email_key UNIQUE (email);
EXCEPTION WHEN duplicate_table OR duplicate_object THEN NULL; END $$;

-- Enable RLS on all tables (policies added by 000_baseline.sql and later migrations)
ALTER TABLE public.SALEzy_addon_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_bill_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_cash_register ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_combo_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_combos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_contact_queries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_contact_query_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_customer_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_customer_stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_customer_wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_discount_milestones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_email_send_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_email_send_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_email_unsubscribe_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_food_aggregators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_head_admin_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_hero_banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_installed_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_item_modifiers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_item_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_linked_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_loyalty_discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_membership_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_membership_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_catalog_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_occasion_catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_occasion_catalogs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_platform_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_registration_promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_stamp_credit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_stamp_reminder_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_stamp_revert_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_stamp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_addon_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_addon_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_admin_otp ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_registration_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_softwares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_store_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_supported_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_suppressed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_table_reservations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_ticket_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_webhook_logs ENABLE ROW LEVEL SECURITY;