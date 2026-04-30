// Centralized subscription plan definitions for 2-tier model

export type PlanTier = "starter" | "pro";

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

export const ALL_PLANS: SubscriptionPlan[] = [...STARTER_PLANS, ...PRO_PLANS];

export const FREE_TRIAL_MONTHS = 3;

export const STARTER_FEATURES = [
  "POS Billing",
  "Order Management",
  "Scan & QR Order",
  "Digital QR Menu (1 Theme)",
  "Easy GST Billing",
  "Analytics Dashboard",
  "Inventory Management",
  "Store Assistant (AI)",
  "Multi-Store Management",
  "Promo Codes & Discounts",
  "Cash Register",
  "Cash Counter (1 Counter)",
  "Settings & Customization",
  "Offline Mode Support",
  "Basic Reports & Export",
  "Combo & Occasion Menus",
  "Item Variants & Modifiers",
  "Priority Support",
];

// Features added in Pro tier (on top of Starter)
export const PRO_FEATURES = [
  "Menu Scheduling (Open/Close)",
  "Table Management",
  "Live Table Status Tracking",
  "Table-wise Order Analytics",
  "Reservations System",
  "Customer Reservation Portal",
  "Kitchen Display (KDS)",
  "Multi-Station KDS Routing",
  "Order Preparation Time Tracking",
  "Cash Counters (Multiple)",
  "Counter-wise Cash Register",
  "Counter Analytics",
  "Counter Pending Payments",
  "Multiple Digital Menu Themes",
  "Theme Customization & Branding",
  "Menu Chatbot (AI Assistant)",
  "Menu Geo-Fencing & WiFi Lock",
  "Advanced Customer Insights",
  "Customer Lifetime Value Tracking",
  "Repeat Customer Analytics",
  "Hero Banner Carousel",
  "Food Aggregator Integration",
  "Manual Platform Order Entry",
  "Bill Format Customization",
  "Printable Receipt Templates",
  "Stamp Card / Loyalty Tracking",
  "Multi-Store Hierarchy View",
  "Subscription History & Invoices",
  "Priority Support Ticketing",
  "Help & Onboarding Guides",
];

// Optional add-ons (sold separately from Starter / Pro)
export type AddonKey = "whatsapp_bill" | "loyalty_card";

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
];


/** Build a SubscriptionPlan from DB row */
export const buildPlanFromDb = (row: {
  plan_key: string;
  name: string;
  price: number;
  duration_months: number;
  plan_tier: string;
}): SubscriptionPlan => {
  const tier: PlanTier = row.plan_tier === "pro" ? "pro" : "starter";
  const perMonth = Math.round(row.price / row.duration_months);
  
  return {
    id: row.plan_key,
    tier,
    name: tier === "pro" ? "Pro" : "Starter",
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
  
  return plans.map(plan => {
    const base = plan.tier === "pro" ? proBase : starterBase;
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

export const getPlanById = (planId: string): SubscriptionPlan | undefined => {
  return ALL_PLANS.find(p => p.id === planId);
};

export const getTierFromPlanType = (planType: string): PlanTier => {
  if (planType.startsWith("pro_")) return "pro";
  if (planType.startsWith("starter_")) return "starter";
  // Legacy plan_type mappings
  if (planType === "12_months") return "starter";
  if (planType === "6_months") return "starter";
  if (planType === "3_months") return "starter";
  return "starter";
};

// Sidebar nav items that require Pro tier
export const PRO_ONLY_TABS = [
  "tables",
  "reservations",
  "kitchen",
  "customers",
];
