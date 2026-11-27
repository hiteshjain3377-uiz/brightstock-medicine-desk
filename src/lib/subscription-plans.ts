// Centralized subscription plan definitions for 3-tier model (Starter / Pro / Local)

export type PlanTier = "starter" | "pro" | "local";

/** Stock-tracked inventory variants are available on cloud retail plans only. */
export const canUseInventoryVariants = (tier: PlanTier | null): boolean =>
  tier === "starter" || tier === "pro";

/** Purchases fail closed while the active store entitlement is loading. */
export const canPurchaseStoreAddons = (tier: PlanTier | null, loading = false): boolean =>
  tier === "pro" && !loading;

/** Signup add-ons are selectable only on explicitly selected Pro plans. */
export const canSelectSignupAddons = (planId?: string | null): boolean =>
  typeof planId === "string" && /^pro_\d+$/.test(planId);

export interface SubscriptionPlan {
  id: string;       // plan_key matching DB
  tier: PlanTier;
  name: string;
  duration: number;  // months
  price: number;
  perMonth: number;
  savings: number | null;
  savingsPercent: number | null;
  popular: boolean;
}

// Fallback hardcoded plans (used while loading from DB)
export const STARTER_PLANS: SubscriptionPlan[] = [
  { id: "starter_3", tier: "starter", name: "Starter", duration: 3, price: 999, perMonth: 333, savings: null, savingsPercent: null, popular: false },
  { id: "starter_6", tier: "starter", name: "Starter", duration: 6, price: 1799, perMonth: 299, savings: 1195, savingsPercent: 40, popular: false },
  { id: "starter_12", tier: "starter", name: "Starter", duration: 12, price: 3349, perMonth: 279, savings: 839, savingsPercent: 20, popular: false },
];

export const PRO_PLANS: SubscriptionPlan[] = [
  { id: "pro_3", tier: "pro", name: "Pro", duration: 3, price: 1999, perMonth: 666, savings: null, savingsPercent: null, popular: false },
  { id: "pro_6", tier: "pro", name: "Pro", duration: 6, price: 3499, perMonth: 583, savings: 2495, savingsPercent: 42, popular: false },
  { id: "pro_12", tier: "pro", name: "Pro", duration: 12, price: 5549, perMonth: 462, savings: 1439, savingsPercent: 21, popular: true },
];

// Local plan: runs as a desktop app, data stays on the user's machine (SQLite via Tauri).
export const LOCAL_PLANS: SubscriptionPlan[] = [
  { id: "local_3",  tier: "local", name: "Local", duration: 3,  price: 799,  perMonth: 266, savings: null, savingsPercent: null, popular: false },
  { id: "local_6",  tier: "local", name: "Local", duration: 6,  price: 1499, perMonth: 250, savings: null, savingsPercent: null, popular: false },
  { id: "local_12", tier: "local", name: "Local", duration: 12, price: 2799, perMonth: 233, savings: null, savingsPercent: null, popular: false },
];

export const ALL_PLANS: SubscriptionPlan[] = [...LOCAL_PLANS, ...STARTER_PLANS, ...PRO_PLANS];

export const FREE_TRIAL_MONTHS = 3;

export const STARTER_FEATURES = [
  "POS Billing",
  "Order Management",
  "Easy GST Billing",
  "Analytics Dashboard",
  "Inventory Management",
  "Store Assistant (AI)",
  "Multi-Store Management",
  "Barcode Scanner Billing",
  "Barcode Generation & Label Printing",
  "Product Details (Unit, Batch, MFG & Expiry Date)",
  "Item-level GST",
  "Bargain Price",
  "Promo Codes & Default Discounts",
  "Customer Returns & Refunds",
  "Stock Out & Near-Expiry Tracking",
  "Low-Stock Alerts & Stock Adjustments",
  "Cash Register",
  "Cash Counter (1 Counter)",
  "Customer Dues (Khata) Management",
  "Settings & Customization",
  "Offline Mode Support",
  "Basic Reports & Export",
  "Combo & Occasion Catalogs",
  "Item Variants & Modifiers",
  "Inventory Variants (Size, Colour, Weight)",
  "Store Manager App",
  "Priority Support",
];

// Features added in Pro tier (on top of Starter)
export const PRO_FEATURES = [
  "Cash Counters (Multiple)",
  "Counter & Staff Performance Analytics",
  "Advanced Customer Insights",
  "Customer Lifetime Value Tracking",
];

// Features included in the Local (Desktop) plan — all data stays on the user's PC.
export const LOCAL_FEATURES = [
  "POS Billing",
  "Order Management",
  "Easy GST Billing",
  "Analytics Dashboard",
  "Inventory Management",
  "Store Assistant (AI)",
  "Barcode Scanner Billing",
  "Barcode Generation & Label Printing",
  "Product Details (Unit, Batch, MFG & Expiry Date)",
  "Item-level GST",
  "Bargain Price",
  "Promo Codes & Default Discounts",
  "Customer Returns & Refunds",
  "Stock Out & Near-Expiry Tracking",
  "Low-Stock Alerts & Stock Adjustments",
  "Cash Register",
  "Customer Dues (Khata) Management",
  "Settings & Customization",
  "Offline Mode Support",
  "Basic Reports & Export",
  "Combo & Occasion Catalogs",
  "Item Variants & Modifiers",
  "Priority Support",
];

// Features EXPLICITLY unavailable on the Local plan (require a server / public URL).
export const LOCAL_EXCLUDED_FEATURES = [
  "Scan & QR Order",
  "Digital QR Catalog",
  "Multi-Store Management",
  "Cloud Backup (default)",
  "HeadAdmin / SuperAdmin analytics for this store",
  "WhatsApp Bill Sharing",
  "E-Invoice Sharing",
];

// Sidebar tabs hidden when tier === "local" (cloud-only / require public URL).
// IDs must match the nav item `id` strings used in AdminDashboard.
export const LOCAL_HIDDEN_TABS = [
  "qrcodes",   // Digital QR Catalog (needs public URL)
  "softwares", // Connected add-ons (cloud only)
];

// Optional add-ons (purchased separately on Pro; existing ownership is preserved)
export type AddonKey = "whatsapp_bill" | "loyalty_card" | "membership" | "virtual_wallet";

export interface AddonDefinition {
  key: AddonKey;
  name: string;
  description: string;
}

export const ADDON_CATALOG: AddonDefinition[] = [
  {
    key: "whatsapp_bill",
    name: "WhatsApp Bill Sharing",
    description: "Send digital bills to customers via WhatsApp with one tap.",
  },
  {
    key: "loyalty_card",
    name: "Loyalty Card",
    description: "Reward repeat customers with points, tiers, and digital loyalty cards.",
  },
  {
    key: "membership",
    name: "Membership",
    description: "Offer Bronze, Silver, and Gold tiered membership cards with store branding.",
  },
  {
    key: "virtual_wallet",
    name: "Virtual Wallet",
    description: "Let customers prepay into a digital wallet, recharge or deduct balances from POS, and track their balance with a shareable link.",
  },
];

/** Add-ons are retired from sale; keep ADDON_CATALOG only for naming history rows. */
export const OFFERED_ADDONS: AddonDefinition[] = [];

/** Only the Local plan is sold. */
export const OFFERED_PLAN_TIERS: PlanTier[] = ["local"];

/** Build a SubscriptionPlan from DB row */
export const buildPlanFromDb = (row: {
  plan_key: string;
  name: string;
  price: number;
  duration_months: number;
  plan_tier: string;
}): SubscriptionPlan => {
  const tier: PlanTier =
    row.plan_tier === "pro" || row.plan_key.startsWith("pro_") ? "pro" :
    row.plan_tier === "local" || row.plan_key.startsWith("local_") ? "local" :
    "starter";
  const perMonth = Math.round(row.price / row.duration_months);
  const displayName =
    tier === "pro" ? "Pro" :
    tier === "local" ? "Local" :
    "Starter";

  return {
    id: row.plan_key,
    tier,
    name: displayName,
    duration: row.duration_months,
    price: row.price,
    perMonth,
    savings: null,
    savingsPercent: null,
    popular: row.plan_key === "pro_12",
  };
};

/** Calculate savings for plans based on 3-month base price */
export const calculateSavings = (plans: SubscriptionPlan[]): SubscriptionPlan[] => {
  const starterBase = plans.find(p => p.tier === "starter" && p.duration === 3);
  const proBase = plans.find(p => p.tier === "pro" && p.duration === 3);
  const localBase = plans.find(p => p.tier === "local" && p.duration === 3);

  return plans.map(plan => {
    const base =
      plan.tier === "pro" ? proBase :
      plan.tier === "local" ? localBase :
      starterBase;
    if (!base || plan.duration === 3) return plan;

    const equivalentCost = base.perMonth * plan.duration;
    const savings = equivalentCost - plan.price;
    const savingsPercent = savings > 0 ? Math.round((savings / equivalentCost) * 100) : null;

    return {
      ...plan,
      savings: savings > 0 ? savings : null,
      savingsPercent,
    };
  });
};

export const LOCAL_PLAN_MARKER_PREFIX = "LOCAL_PLAN:";

export const isLocalPlanMarker = (value?: string | null): boolean =>
  typeof value === "string" && value.startsWith(LOCAL_PLAN_MARKER_PREFIX);

export const getLocalPlanFromMarker = (value?: string | null): string | null => {
  if (!isLocalPlanMarker(value)) return null;
  const planType = value.slice(LOCAL_PLAN_MARKER_PREFIX.length);
  return planType.startsWith("local_") ? planType : null;
};

export const toLocalPlanMarker = (planType: string): string =>
  `${LOCAL_PLAN_MARKER_PREFIX}${planType}`;

/**
 * The host subscription table currently rejects local_* in its CHECK constraint.
 * Store an allowed duration-equivalent plan_type and keep the real Local plan in
 * upi_transaction_id via LOCAL_PLAN_MARKER_PREFIX until the host schema is updated.
 */
export const getStorageSafePlanType = (planType: string): string => {
  if (!planType.startsWith("local_")) return planType;
  const duration = planType.match(/(\d+)/)?.[1] || "3";
  return `starter_${duration}`;
};

export const getEffectivePlanType = (
  planType: string,
  marker?: string | null,
): string => getLocalPlanFromMarker(marker) || planType;

export const getPlanById = (planId: string): SubscriptionPlan | undefined => {
  return ALL_PLANS.find(p => p.id === planId);
};

export const getTierFromPlanType = (planType: string): PlanTier => {
  if (planType.startsWith("pro_")) return "pro";
  if (planType.startsWith("local_")) return "local";
  if (planType.startsWith("starter_")) return "starter";
  // Legacy plan_type mappings
  if (planType === "12_months") return "starter";
  if (planType === "6_months") return "starter";
  if (planType === "3_months") return "starter";
  return "starter";
};

export const getTierFromSubscription = (
  planType: string,
  marker?: string | null,
): PlanTier => getTierFromPlanType(getEffectivePlanType(planType, marker));

export const isEffectiveLocalPlan = (
  planType: string,
  marker?: string | null,
): boolean => getTierFromSubscription(planType, marker) === "local";

// Sidebar nav items that require Pro tier
export const PRO_ONLY_TABS: string[] = [];
