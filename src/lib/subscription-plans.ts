// Centralized subscription plan definitions for 3-tier model

export type PlanTier = "starter" | "growth" | "pro";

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

export const GROWTH_PLANS: SubscriptionPlan[] = [
  { id: "growth_3", tier: "growth", name: "Growth", duration: 3, price: 1299, perMonth: 433, savings: null, savingsPercent: null, popular: false },
  { id: "growth_6", tier: "growth", name: "Growth", duration: 6, price: 2299, perMonth: 383, savings: 299, savingsPercent: 12, popular: false },
  { id: "growth_12", tier: "growth", name: "Growth", duration: 12, price: 3999, perMonth: 333, savings: 1197, savingsPercent: 23, popular: true },
];

export const PRO_PLANS: SubscriptionPlan[] = [
  { id: "pro_3", tier: "pro", name: "Pro", duration: 3, price: 1999, perMonth: 666, savings: null, savingsPercent: null, popular: false },
  { id: "pro_6", tier: "pro", name: "Pro", duration: 6, price: 3499, perMonth: 583, savings: 2495, savingsPercent: 42, popular: false },
  { id: "pro_12", tier: "pro", name: "Pro", duration: 12, price: 5549, perMonth: 462, savings: 1439, savingsPercent: 21, popular: false },
];

export const ALL_PLANS: SubscriptionPlan[] = [...STARTER_PLANS, ...GROWTH_PLANS, ...PRO_PLANS];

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

// Features added in Growth tier (on top of Starter)
export const GROWTH_FEATURES = [
  "Menu Scheduling (Open/Close)",
  "Table Management",
  "Reservations System",
  "Expense Tracking & Categories",
  "Calculate Expenditure Reports",
  "Easy GST Calculation & Summary",
  "P&L Report Export",
  "Vendor & Receipt Management",
  "Financial Accounting",
];

// Features added in Pro tier (on top of Growth)
export const PRO_FEATURES = [
  "E-Invoice Sharing",
  "WhatsApp Bill Sharing",
  "Kitchen Display (KDS)",
  "CRM + Loyalty Programs",
  "Cash Counters (Multiple)",
  "Counter Analytics",
  "Multiple Digital Menu Themes",
  "Menu Geo-Fencing & WiFi Lock",
  "Advanced Customer Insights",
];

/** Build a SubscriptionPlan from DB row */
export const buildPlanFromDb = (row: {
  plan_key: string;
  name: string;
  price: number;
  duration_months: number;
  plan_tier: string;
}): SubscriptionPlan => {
  const tier = row.plan_tier === "pro" ? "pro" : row.plan_tier === "growth" ? "growth" : "starter" as PlanTier;
  const perMonth = Math.round(row.price / row.duration_months);
  
  return {
    id: row.plan_key,
    tier,
    name: tier === "pro" ? "Pro" : tier === "growth" ? "Growth" : "Starter",
    duration: row.duration_months,
    price: row.price,
    perMonth,
    savings: null,
    savingsPercent: null,
    popular: row.plan_key === "growth_12",
  };
};

/** Calculate savings for plans based on 3-month base price */
export const calculateSavings = (plans: SubscriptionPlan[]): SubscriptionPlan[] => {
  const starterBase = plans.find(p => p.tier === "starter" && p.duration === 3);
  const growthBase = plans.find(p => p.tier === "growth" && p.duration === 3);
  const proBase = plans.find(p => p.tier === "pro" && p.duration === 3);
  
  return plans.map(plan => {
    const base = plan.tier === "pro" ? proBase : plan.tier === "growth" ? growthBase : starterBase;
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
  if (planType.startsWith("growth_")) return "growth";
  if (planType.startsWith("starter_")) return "starter";
  // Legacy plan_type mappings
  if (planType === "12_months") return "starter";
  if (planType === "6_months") return "starter";
  if (planType === "3_months") return "starter";
  return "starter";
};

// Sidebar nav items that require Growth tier or above
export const GROWTH_ONLY_TABS = [
  "tables",
  "reservations",
  "expenses",
  "accounting",
];

// Sidebar nav items that require Pro tier
export const PRO_ONLY_TABS = [
  "kitchen",
  "customers",
];
