import { supabase } from "@/lib/supabase";
import { getStorageModeSync } from "@/lib/storage-mode";
import { isDemoMode } from "@/lib/demo-supabase";

export interface ReminderLink { label: string; url: string }
export interface ReminderTemplate {
  id: string;
  name: string;
  body: string;
  links: ReminderLink[];
  is_default: boolean;
}

export interface ReminderContext {
  customer_name?: string;
  store_name?: string;
  stamps?: number | null;
  stamps_required?: number | null;
  reward?: string;
  loyalty_link?: string;
  menu_link?: string;
  dues_amount?: string;
  wallet_balance?: string;
  last_visit?: string;
}

export const REMINDER_PLACEHOLDERS = [
  "customer_name", "store_name", "stamps", "stamps_required", "stamps_left", "reward",
  "loyalty_link", "menu_link", "dues_amount", "wallet_balance", "last_visit",
] as const;

export const BUILTIN_STAMP_TEMPLATE_ID = "builtin-stamps";

const MISS_YOU_BODY = "Hi {customer_name} 💛,\n\nWe miss you at *{store_name}*! It's been a while since your last visit, and we'd love to see you again.\n\nWhenever you need medicines or health essentials, we're here for you. Take care and stay healthy! 🌿";

export const DEFAULT_TEMPLATES: ReminderTemplate[] = [
  {
    id: BUILTIN_STAMP_TEMPLATE_ID, name: "Loyalty stamps reminder", is_default: true, links: [],
    body: "Hey {customer_name} 👋,\n\nYou're at *{stamps}/{stamps_required} stamps* at *{store_name}*! 🌟\nJust *{stamps_left} more* to go and unlock *{reward}* 🎁.\n\n🎫 Track your stamps live:\n{loyalty_link}\n\n⏳ Visit us soon and complete your card! 🚀",
  },
  {
    id: "builtin-miss-you", name: "We miss you", is_default: false, links: [],
    body: MISS_YOU_BODY,
  },
  {
    id: "builtin-dues", name: "Pending dues reminder", is_default: false, links: [],
    body: "Hi {customer_name},\n\nThis is a friendly reminder from *{store_name}* that you have a pending balance of *{dues_amount}*. Please clear it on your next visit. Thank you! 🙏",
  },
];

function stampsLeft(ctx: ReminderContext): number | null {
  if (ctx.stamps == null || ctx.stamps_required == null) return null;
  return Math.max(ctx.stamps_required - ctx.stamps, 0);
}

/** Fill placeholders; unknown/missing values become empty. Appends labelled links. */
export function renderReminder(body: string, links: ReminderLink[], ctx: ReminderContext): string {
  const values: Record<string, string> = {
    customer_name: ctx.customer_name || "there",
    store_name: ctx.store_name || "our store",
    stamps: ctx.stamps == null ? "" : String(ctx.stamps),
    stamps_required: ctx.stamps_required == null ? "" : String(ctx.stamps_required),
    stamps_left: stampsLeft(ctx) == null ? "" : String(stampsLeft(ctx)),
    reward: ctx.reward || "your reward",
    loyalty_link: ctx.loyalty_link || "",
    menu_link: ctx.menu_link || "",
    dues_amount: ctx.dues_amount || "",
    wallet_balance: ctx.wallet_balance || "",
    last_visit: ctx.last_visit || "",
  };
  let text = body.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
  const valid = links.filter((l) => l.url.trim());
  if (valid.length) {
    text += "\n\n" + valid.map((l) => `${l.label.trim() ? `${l.label.trim()}: ` : ""}${l.url.trim()}`).join("\n");
  }
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

const localKey = (storeId: string) => `medico-reminder-templates:${isDemoMode() ? "demo:" : ""}${storeId}`;
const TABLE = "medico_reminder_templates";

function normalize(rows: any[]): ReminderTemplate[] {
  return rows.map((r) => {
    let body: string = r.body || "";
    // Stores that saved the old "We miss you" text get the new simple message.
    if (body.includes("View our pharmacy catalog")) body = MISS_YOU_BODY;
    return {
      id: String(r.id), name: r.name || "Untitled", body,
      links: Array.isArray(r.links) ? r.links : [], is_default: !!r.is_default,
    };
  });
}

/** Reads store templates from the cloud table; falls back to this device, then built-ins. */
export async function loadReminderTemplates(storeId: string): Promise<ReminderTemplate[]> {
  try {
    if (getStorageModeSync(storeId) === "local" || isDemoMode() || storeId.startsWith("demo") || !storeId) throw new Error("Device-only reference");
    const { data, error } = await (supabase as any).from(TABLE).select("*").eq("store_id", storeId).order("created_at");
    if (!error && Array.isArray(data)) {
      const list = normalize(data);
      if (list.length) {
        try { localStorage.setItem(localKey(storeId), JSON.stringify(list)); } catch { /* cache is optional */ }
        return list;
      }
    }
  } catch { /* fall through */ }
  try {
    const raw = localStorage.getItem(localKey(storeId));
    if (raw) { const list = normalize(JSON.parse(raw)); if (list.length) return list; }
  } catch { /* ignore */ }
  return DEFAULT_TEMPLATES;
}

export function ensureSingleDefault(list: ReminderTemplate[]): ReminderTemplate[] {
  if (!list.length) return list;
  const idx = Math.max(list.findIndex((t) => t.is_default), 0);
  return list.map((t, i) => ({ ...t, is_default: i === idx }));
}
