// Source public has no FKs but host schema does — insert parents first.
export const TABLES = [
  // L0 — no dependencies
  "stores",
  "platform_softwares",
  "addon_plans",
  "subscription_plans",
  "supported_countries",
  "head_admin_settings",
  "hero_banners",
  "contact_queries",
  "registration_promo_codes",
  "suppressed_emails",
  "email_send_log",
  "email_send_state",
  "email_unsubscribe_tokens",
  "bill_records",
  "store_registration_requests",

  // L1 — depend on stores / platform_softwares / addon_plans / contact_queries
  "store_tables",
  "cash_register",
  "combos",
  "customers",
  "customer_memberships",
  "customer_stamps",
  "discount_milestones",
  "expenses",
  "food_aggregators",
  "installed_addons",
  "linked_stores",
  "loyalty_discounts",
  "membership_plans",
  "membership_settings",
  "catalog_categories",
  "occasion_catalogs",
  "promo_codes",
  "stamp_reminder_logs",
  "store_addon_connections",
  "store_addon_subscriptions",
  "store_admin_otp",
  "store_counters",
  "store_softwares",
  "store_subscriptions",
  "support_tickets",
  "table_reservations",
  "webhook_logs",
  "contact_query_comments",

  // L2 — depend on L1
  "catalog_items",          // -> catalog_categories, stores
  "combo_items",         // -> combos, catalog_items
  "orders",              // -> stores, customers, tables, memberships
  "item_variants",       // -> catalog_items
  "item_modifiers",      // -> catalog_items
  "occasion_catalog_items", // -> occasion_catalogs, catalog_items
  "ticket_replies",      // -> support_tickets
  "stamp_settings",      // -> stores, catalog_items
  "stamp_credit_log",    // -> orders, stores
  "stamp_revert_log",    // -> orders, stores

  // L3 — depend on L2
  "order_items",         // -> orders, catalog_items, item_variants
];

export const BUCKETS: Array<{ src: string; dst: string }> = [
  { src: "store-logos", dst: "medico-store-logos" },
  { src: "bills", dst: "medico-bills" },
  { src: "employee-faces", dst: "medico-employee-faces" },
  { src: "software-logos", dst: "medico-software-logos" },
];
