import { useState, useRef, useEffect, useCallback } from "react";
import bisionnAssistantIcon from "@/assets/medico/bisionn-assistant-teal.png.asset.json";
import { Send, Bot, User, Trash2, Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { findSettingsModuleKnowledge, settingsModuleAnswer, settingsModuleKnowledge } from "@/lib/settings-module-knowledge";
import { pharmacyGuideSections } from "@/lib/pharmacy-guide-sections";
import type { GuideSection } from "@/lib/guide-sections";
import { KnowledgeBaseMatcher, type MatchCandidate, expandAliases, normalizeText, extractTokens, tokenSimilarity } from "@/lib/assistant-matcher";
import { billify } from "@/lib/billify";
import { deepKnowledge } from "@/lib/assistant-deep-knowledge";

// Users now say "bills"; the knowledge base still keys on "orders".
const toKnowledgeQuery = (text: string) =>
  text
    .replace(/\bbills\b/gi, (m) => (m[0] === "B" ? "Orders" : "orders"))
    .replace(/\b(pending|recent|last|latest|today'?s?|cancel|platform|manage) bill\b/gi, (_m, w) => `${w} order`);

type Msg = { role: "user" | "assistant"; content: string; followUps?: string[] };

const renderMarkdownBold = (text: string) => {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={`b-${idx}`}>{part.slice(2, -2)}</strong>;
    }
    return <span key={`t-${idx}`}>{part}</span>;
  });
};
const FOLLOW_UP_MAP: Record<string, string[]> = {
  "catalog": ["How to add modifiers?", "How to create categories?", "Show me my catalog summary"],
  "add item": ["How to add variants?", "How to set bestsellers?", "Show me my catalog summary"],
  "category": ["How do I add a catalog item?", "How to reorder categories?"],
  "qr": ["How to customize my catalog theme?", "How to set catalog access type?"],
  "operations": ["How to share operations link with staff?", "Show pending orders"],
  "promo": ["How to set loyalty discounts?", "How to create a combo?", "Show active promos"],
  "table": ["Show table status", "How to create a reservation?"],
  "order": ["Show pending orders", "Show me today's orders", "How to use POS?", "Show recent orders"],
  "pos": ["How to apply discounts?", "How to set packing charges?"],
  "analytics": ["Show me today's orders", "What are my top selling items?", "Show peak hours"],
  "cash register": ["Show cash register today", "How to set up cash counters?"],
  "setting": ["How to set up UPI?", "How to change my theme?", "How to enable modules?"],
  "theme": ["How to swap colors?", "How to set up QR catalog?"],
  "customer": ["Show customer summary", "How to set loyalty discounts?"],
  "inventory": ["Show me my catalog summary", "Show low stock alerts"],
  "shared link": ["How to enable Operations Display?", "How to set up shared links?"],
  "cash counter": ["Show cash register today", "How to use POS?"],
  "whatsapp": ["How to set up UPI?", "How to configure settings?"],
  "multi store": ["How to switch stores?", "How to link another store?", "How to unlink a store?"],
  "link store": ["How to switch stores?", "How to unlink a store?"],
  "switch store": ["How to link another store?", "How to unlink a store?"],
  "aggregator": ["How to add Amazon?", "How to add Flipkart?", "How to view platform orders?"],
  "amazon": ["How to add an external platform?", "How to add platform order?", "Show me today's orders"],
  "flipkart": ["How to add an external platform?", "How to add platform order?", "Show me today's orders"],
  "stamp": ["How to set up stamp card?", "How to redeem stamps?", "How to send stamp reminder?"],
  "loyalty card": ["How to set up stamp card?", "How to redeem stamps?"],
  "reward": ["How to set up stamp card?", "How to set loyalty discounts?"],
  "membership": ["How to set up membership plans?", "How to sell a membership in POS?", "How does the birthday discount work?"],
  "bronze": ["How to set up membership plans?", "How to sell a membership in POS?"],
  "silver": ["How to set up membership plans?", "How to sell a membership in POS?"],
  "gold": ["How to set up membership plans?", "How to sell a membership in POS?"],
  "birthday": ["How to set up membership plans?", "How to send birthday WhatsApp wish?"],
  "password": ["How to change my password?", "How to change access code?", "How to recover password?"],
  "change password": ["How to change access code?", "How to recover password?", "How to set up shared links?"],
  "subscription": ["What is my current plan?", "How to set up UPI for payment?"],
  "upi": ["How to set up GST?", "How to configure packing charges?"],
  "gst": ["How to set up UPI?", "How to configure settings?"],
  "currency": ["How to set up GST?", "How to configure settings?"],
  "logo": ["How to customize my catalog theme?", "How to configure settings?"],
  "packing charge": ["How to use POS?", "How to set up UPI?"],
  "modifier": ["How to add variants?", "How do I add a catalog item?"],
  "variant": ["How to add modifiers?", "How do I add a catalog item?"],
  "google review": ["How to set up WiFi name?", "How to configure settings?"],
  "wifi": ["How to set up Google Review link?", "How to configure settings?"],
  "combo": ["How to create occasion catalogs?", "Show active combos"],
  "occasion catalog": ["How to create a combo?", "How to set up promotions?"],
  "not working": ["How to log in?", "How to enable modules?", "How to configure settings?"],
  "today order": ["What are my top selling items?", "Show pending orders", "Show payment breakdown"],
  "top selling": ["Show me today's orders", "Show me my catalog summary"],
  "customer summary": ["Show me today's orders", "How to set loyalty discounts?"],
  "table status": ["How to manage tables?", "Show today's reservations"],
  "catalog summary": ["How do I add a catalog item?", "What are my top selling items?", "Show low stock alerts"],
  "pending order": ["Show me today's orders", "How to use POS?"],
  "cash summary": ["Show me today's orders", "Show cash register today"],
  "hello": ["Show me today's orders", "How do I add a catalog item?", "How to set up QR catalog?"],
  "help": ["Show me today's orders", "How do I add a catalog item?", "How to set up QR catalog?"],
  "week": ["Show this month's revenue", "Show peak hours", "What are my top selling items?"],
  "month": ["Show this week's revenue", "Show peak hours", "Show me today's orders"],
  "recent": ["Show pending orders", "Show me today's orders"],
  "payment": ["Show me today's orders", "Show cash register today"],
  "stock": ["Show me my catalog summary", "How do I add a catalog item?"],
  "active promo": ["How to create promotions?", "Show active combos"],
  "reservation": ["Show table status", "How to manage tables?"],
  "plan": ["How to configure settings?", "Show store info"],
  "peak": ["Show me today's orders", "Show this week's revenue"],
  "store": ["Show me today's orders", "Show my subscription status"],
  "catalog access": ["How to set up QR catalog?", "How to customize my theme?"],
  "access control": ["How to set operating hours?", "How to set up geo-fence?"],
  "geo fence": ["How to set catalog password?", "How to set operating hours?"],
  "order ticket": ["How to use Operations Display?", "How to change bill format?"],
  "receipt": ["How to send bill via WhatsApp?", "How to change bill format?"],
  "bill format": ["How to print Order Ticket?", "How to send bill via WhatsApp?"],
  "platform": ["How to add an external platform?", "Show me today's orders", "How to use POS?"],
  "notification": ["Show pending orders", "How to configure settings?"],
  "dashboard": ["Show me today's orders", "How to view analytics?"],
  "booking": ["Show today's reservations", "How to manage tables?"],
  "bill link": ["How to send bill via WhatsApp?", "How to print a receipt?"],
  "bill sharing": ["How to send bill via WhatsApp?", "How to print a receipt?"],
  "payment method": ["How to set up UPI?", "Show payment breakdown"],
  "print": ["How to change bill format?", "How to print Order Ticket?"],
  "export": ["Show analytics", "Show me today's orders"],
  "bestseller": ["Show top selling items", "How to add a catalog item?"],
  "prep time": ["How to use Operations Display?", "How to add a catalog item?"],
  "cost price": ["Show analytics", "How to add a catalog item?"],
  "profit": ["Show analytics", "What are my top selling items?"],
  "support": ["How to configure settings?", "Show store info"],
  "ticket": ["How to configure settings?", "Show store info"],
  "operating hours": ["How to set up catalog access control?", "How to configure settings?"],
  "loyalty": ["How to set discount milestones?", "Show customer summary"],
  "slug": ["How to set up QR catalog?", "How to customize my theme?"],
  "tagline": ["How to upload logo?", "How to configure settings?"],
  "catalog color": ["How to change theme?", "How to swap colors?"],
  "catalog logo": ["How to upload store logo?", "How to customize theme?"],
  "customer detail": ["How to set up loyalty?", "Show customer summary"],
  "order type": ["How to set packing charges?", "How to use POS?"],
  "dine in": ["How to manage tables?", "How to use POS?"],
  "takeaway": ["How to set packing charges?", "How to use POS?"],
  "delivery": ["How to manage orders?", "How to use POS?"],
  "display order": ["How to add a catalog item?", "How to create categories?"],
  "image": ["How to add a catalog item?", "How to upload logo?"],
  
  "tax": ["How to set up GST?", "How to configure settings?"],
  "milestone": ["How to set loyalty discounts?", "How to create promos?"],
  "section": ["How to manage tables?", "Show table status"],
  "capacity": ["How to manage tables?", "How to create reservations?"],
  "cancel": ["Show me today's orders", "Show pending orders"],
  "special instruction": ["How to use POS?", "How to use Operations Display?"],
  "store info": ["How to configure settings?", "How to change logo?"],
  "low stock": ["Show me my catalog summary", "How to manage inventory?"],
  "second owner": ["How to configure settings?", "Show store info"],
  "co-owner": ["How to configure settings?", "Show store info"],
  "available": ["How to manage inventory?", "How to add a catalog item?"],
  "unavailable": ["How to manage inventory?", "How to add a catalog item?"],
  "category image": ["How to add item images?", "How to create categories?"],
  "clear chat": ["Show me today's orders", "How do I add a catalog item?"],
  "download": ["How to install on Android?", "How to install on iPhone?", "How to install on Windows?"],
  "install": ["How to install on Android?", "How to install on iPhone?", "How to install on Windows?"],
  "app": ["How to download the app?", "How to install on my phone?", "How to install on desktop?"],
  "software": ["How to add software?", "How to delete software?", "How to set software URL?"],
  "my software": ["How to add software?", "How to delete software?", "How to open software?"],
  "add software": ["How to set software URL?", "How to delete software?"],
  "delete software": ["How to add software?", "How to open software?"],
  "remove software": ["How to add software?", "How to open software?"],
  "transaction": ["How to view analytics?", "How to check subscription?", "How to export transactions?"],
  "subscription history": ["Show my subscription status", "How to view transactions?"],
  "date filter": ["How to view analytics?", "How to view transactions?"],
  "quick filter": ["Show me today's orders", "How to view analytics?"],
  "custom range": ["How to view analytics?", "How to view transactions?"],
  "revenue report": ["Show me today's orders", "How to export reports?"],
  "super admin": ["How to view transactions?", "How to manage subscriptions?"],
  "upgrade": ["How to check subscription?", "How to view transactions?"],
  "new store": ["How to create a store?", "How to view transactions?"],
  "payment history": ["How to view transactions?", "Show payment breakdown"],
  "approved": ["How to view transactions?", "Show my subscription status"],
  "rejected": ["How to view transactions?", "How to raise a ticket?"],
  "csv export": ["How to export reports?", "How to view transactions?"],
  "filter by date": ["How to use date filters?", "How to view analytics?"],
  "registration fee": ["How to change registration fee?", "How to view transactions?"],
  "store creation": ["What is the registration fee?", "How does store checkout work?"],
  "checkout": ["What payment methods are available?", "What is the registration fee?"],
  "create store": ["What is the registration fee?", "How does store checkout work?"],
  "789": ["How to change registration fee?", "How does store checkout work?"],
  "hero banner": ["How to upload a banner?", "How to customize my catalog theme?"],
  "banner": ["How to upload a hero banner?", "How to customize my catalog theme?"],
  "balance sheet": ["How do GST Reports work?", "How does the Profit & Loss statement work?", "How to manage Expenses and Vendors?"],
  "gst report": ["What does the Balance Sheet show?", "How to reconcile GSTR-2B?", "How does ITC Reversal work?"],
  "unique item": ["How to add a new medicine or item?", "How to add inventory or restock?"],
  "add inventory": ["How to add a new medicine or item?", "How to add and view a unique item?"],
  "expense": ["What does the Balance Sheet show?", "How does the Profit & Loss statement work?"],
  "gstr 2b": ["How does ITC Reversal work?", "How to record Purchase Returns (Debit Notes)?"],
  "itc": ["How to reconcile GSTR-2B?", "How do GST Reports work?"],
  "purchase return": ["How to reconcile GSTR-2B?", "How to manage Expenses and Vendors?"],
};

function getFollowUps(query: string, suggestedAlternatives?: string[]): string[] {
  if (suggestedAlternatives && suggestedAlternatives.length > 0) {
    return suggestedAlternatives;
  }
  const module = findSettingsModuleKnowledge(query);
  if (module) return ["How to set up Bluetooth Printer?", "How to use GST Pricing?", "How to remove a logged-in device?"];
  const q = expandAliases(normalizeText(query));
  for (const [key, followUps] of Object.entries(FOLLOW_UP_MAP)) {
    if (q.includes(key)) return followUps;
  }
  const qTokens = extractTokens(query);
  let bestFollowUps: string[] | null = null;
  let bestScore = 0;
  for (const [key, followUps] of Object.entries(FOLLOW_UP_MAP)) {
    const kTokens = extractTokens(key);
    let score = 0;
    for (const kt of kTokens) {
      let bestSim = 0;
      for (const qt of qTokens) {
        const sim = tokenSimilarity(qt, kt);
        if (sim > bestSim) bestSim = sim;
      }
      score += bestSim;
    }
    const avg = kTokens.length > 0 ? score / kTokens.length : 0;
    if (avg >= 0.72 && score > bestScore) {
      bestScore = score;
      bestFollowUps = followUps;
    }
  }
  if (bestFollowUps) return bestFollowUps;
  return ["Show me today's orders", "How do I add a catalog item?", "How to configure settings?"];
}

// Live pricing fetched from DB so the assistant always shows the CURRENT prices
// configured by HeadAdmin (subscriptions + add-ons + combo bundle).
async function fetchLivePricing(cs: string) {
  const [plansRes, addonsRes, settingsRes] = await Promise.all([
    (supabase as any)
      .from("medico_subscription_plans")
      .select("plan_key, plan_tier, duration_months, price, is_active")
      .eq("is_active", true),
    (supabase as any)
      .from("medico_addon_plans")
      .select("addon_key, duration_months, price, is_active")
      .eq("is_active", true),
    (supabase as any)
      .from("medico_head_admin_settings")
      .select("addon_combo_price")
      .limit(1)
      .maybeSingle(),
  ]);
  const plans = plansRes.data ?? [];
  const addons = addonsRes.data ?? [];
  const settings = settingsRes.data ?? null;

  const fmt = (n: any) =>
    n == null || isNaN(Number(n)) ? "—" : `${cs}${Number(n).toLocaleString("en-IN")}`;

  const pickTier = (tier: string) => {
    const rows = (plans as any[]).filter((p) => p.plan_tier === tier);
    const by = (d: number) => rows.find((r) => r.duration_months === d)?.price;
    return { p3: by(3), p6: by(6), p12: by(12) };
  };

  const pickAddon = (key: string) => {
    const rows = (addons as any[]).filter((a) => a.addon_key === key);
    const by = (d: number) => rows.find((r) => r.duration_months === d)?.price;
    return { p3: by(3), p6: by(6), p12: by(12), any: rows.length > 0 };
  };

  return {
    starter: pickTier("starter"),
    pro: pickTier("pro"),
    local: pickTier("local"),
    whatsapp: pickAddon("whatsapp_bill"),
    wallet: pickAddon("virtual_wallet"),
    loyalty: pickAddon("loyalty_card"),
    membership: pickAddon("membership"),
    combo: settings?.addon_combo_price,
    fmt,
  };
}

async function buildSubscriptionAnswer(cs: string): Promise<string> {
  const d = await fetchLivePricing(cs);
  const joinDurations = (t: { p3: any; p6: any; p12: any }, unit: "mo" | "months") => {
    const parts: string[] = [];
    if (t.p3 != null) parts.push(`${d.fmt(t.p3)} / 3 ${unit}`);
    if (t.p6 != null) parts.push(`${d.fmt(t.p6)} / 6 ${unit}`);
    if (t.p12 != null) parts.push(`${d.fmt(t.p12)} / 12 ${unit}`);
    return parts.join(" • ");
  };
  const line = (t: { p3: any; p6: any; p12: any }) => joinDurations(t, "mo") || "—";
  const addonLine = (a: { p3: any; p6: any; p12: any; any: boolean }, fallback: string) =>
    a.any ? (joinDurations(a, "mo") || fallback) : fallback;

  return `**Subscription & Plans (live pricing):**\n\nYour store requires an active subscription to operate. MEDIco offers **three tiers** — Starter, Pro, and Local (Desktop). Optional **Add-ons** are sold separately and work on top of any plan.\n\n---\n\n**🟢 Starter Plan — Cloud, Core POS**\n💰 **${line(d.starter)}**\n• POS Billing & Order Management\n• Scan & QR Order + Digital QR Catalog (1 Theme)\n• Easy GST Billing & Analytics Dashboard\n• Inventory Management & Store Assistant (AI)\n• Multi-Store Management & Promo Codes\n• Cash Register + 1 Cash Counter\n• Settings & Customization, Offline Mode\n• Basic Reports & Export\n• Combo / Occasion Catalogs, Item Variants & Modifiers\n• Store Manager App, Customer Dues (Khata)\n• Priority Support\n\n---\n\n**🟣 Pro Plan — Everything in Starter PLUS**\n💰 **${line(d.pro)}** *(Most Popular)*\n• Catalog Scheduling (Open / Close Times)\n• Table Management + Section-wise Order Analytics\n• Reservations System + Customer Reservation Portal\n• Operations Display (KDS)\n• Multiple Cash Counters + Counter Analytics\n• Multiple Digital Catalog Themes (6 themes)\n• Catalog Geo-Fencing & WiFi Lock\n• Advanced Customer Insights + Customer Lifetime Value tracking\n\n---\n\n**🖥️ Local Plan — Desktop App (data stays on your PC)**\n💰 **${line(d.local)}**\n• Runs as a desktop app (Tauri + local SQLite)\n• Includes: POS, Orders, GST Billing, Inventory, Analytics, Khata, Promos, Combos, Variants, AI Assistant\n• **Excluded (cloud-only):** Scan & QR Order, Digital QR Catalog, Multi-Store, WhatsApp Bill, E-Invoice, Cloud Backup, HeadAdmin/SuperAdmin analytics\n\n---\n\n**➕ Optional Add-ons (NOT included in any plan):**\n• **WhatsApp Bill Sharing** — ${addonLine(d.whatsapp, "pricing set by HeadAdmin")}\n• **Virtual Wallet** — ${addonLine(d.wallet, "pricing set by HeadAdmin")}\n• **Loyalty Card** — ${addonLine(d.loyalty, "pricing set by HeadAdmin")}\n• **Membership (Bronze/Silver/Gold)** — ${addonLine(d.membership, "pricing set by HeadAdmin")}\n• **Combo Bundle (all 4 add-ons)** — ${d.combo ? d.fmt(d.combo) : "set by HeadAdmin"}\n\nAsk: *"What are addon features?"* for full business benefits.\n\n---\n\n**Check Subscription Status:**\n• Your current plan and expiry date are shown on the Dashboard under "Subscription Status"\n• If your subscription expires, your store is **frozen** and redirected to the subscription page — no data is deleted\n\n**Renew / Upgrade:**\n1. Open the **Subscription page** from the dashboard\n2. Choose a tier and a duration (3 / 6 / 12 months)\n3. Pay via UPI / Razorpay\n4. Subscription activates after payment verification\n5. Need an add-on? Buy it from the same page — billed separately\n\n💡 Renew at least a week before expiry to avoid service interruption.`;
}

async function buildAddonAnswer(cs: string): Promise<string> {
  const d = await fetchLivePricing(cs);
  const joinDurations = (a: { p3: any; p6: any; p12: any }) => {
    const parts: string[] = [];
    if (a.p3 != null) parts.push(`${d.fmt(a.p3)} / 3 months`);
    if (a.p6 != null) parts.push(`${d.fmt(a.p6)} / 6 months`);
    if (a.p12 != null) parts.push(`${d.fmt(a.p12)} / 12 months`);
    return parts.join(" • ");
  };
  const addonLine = (a: { p3: any; p6: any; p12: any; any: boolean }) => {
    if (!a.any) return `Pricing set by HeadAdmin (visible on the Subscription → Add-ons page)`;
    return joinDurations(a) || `Pricing set by HeadAdmin (visible on the Subscription → Add-ons page)`;
  };

  return `**MEDIco Add-on Features (Optional, Sold Separately — live pricing):**\n\nAdd-ons are **NOT included in Starter, Pro, or Local plans** — they unlock advanced revenue & retention tools and are purchased separately on top of any plan.\n\n---\n\n**1️⃣ WhatsApp Bill Sharing**\n💰 **${addonLine(d.whatsapp)}**\n• Send every bill straight to the customer's WhatsApp with one tap\n• Customer keeps a digital receipt — no lost paper bills, no reprint requests\n• Doubles as a free marketing channel — your store name lands in their chat list\n• **How it grows your business:** higher repeat visits, fewer support queries, and a record customers can re-share with friends.\n\n---\n\n**2️⃣ Virtual Wallet (Prepaid Customer Wallets)**\n💰 **${addonLine(d.wallet)}**\n• Customers prepay money into a digital wallet and pay from it on every visit\n• Each customer gets a private shareable wallet link (live balance + history)\n• Run cashback offers: "Recharge ${cs}1,000 → get ${cs}1,100"\n• **How it grows your business:** upfront cash flow, faster checkout, locks customers in.\n\n---\n\n**3️⃣ Loyalty Card (Stamps, Points & Tiers)**\n💰 **${addonLine(d.loyalty)}**\n• Digital stamp / points card — earn on every visit, redeem on milestones\n• Shareable customer link, no app install needed\n• **How it grows your business:** turns one-time customers into repeat regulars, boosts average visit frequency.\n\n---\n\n**4️⃣ Membership (Bronze / Silver / Gold)**\n💰 **${addonLine(d.membership)}**\n• Sell paid memberships with auto-applied member discount + birthday discount\n• Membership fee is collected upfront at POS — instant revenue\n• Shareable digital member card link\n• **How it grows your business:** upfront membership revenue + locks in your top customers.\n\n---\n\n**💼 Combo Bundle (all 4 add-ons):**\n💰 **${d.combo ? d.fmt(d.combo) : "set by HeadAdmin"}** — buy all 4 add-ons together at a discounted combo price.\n\n---\n\n**How to buy:**\n1. Go to **Subscription page → Add-ons section** (or **Settings → Add-ons**)\n2. Pick the add-on and duration\n3. Pay via Razorpay / UPI\n4. The add-on unlocks **instantly** across POS, Customers, and shared links`;
}

// Static knowledge base for how-to questions
const KNOWLEDGE_BASE: { keywords: string[]; answer: string | ((cs: string) => Promise<string>) }[] = [
  {
    keywords: ["catalog", "add item", "new item", "catalog item", "add food", "create item"],
    answer: `**Adding a Catalog Item:**\n\n1. Go to the **Catalog** tab in the sidebar\n2. Select a category (or create one first)\n3. Click **"Add Item"**\n4. Fill in the item name, price, description\n5. Mark as Veg/Non-Veg and set availability\n6. Optionally add modifiers, variants, or stock tracking\n7. Click **Save**\n\n💡 Tip: Mark popular items as "Bestseller" to highlight them on your digital catalog!`
  },
  {
    keywords: ["category", "add category", "catalog category", "create category"],
    answer: `**Managing Categories:**\n\n1. Go to the **Catalog** tab\n2. Click **"Add Category"** at the top\n3. Enter the category name and optional description\n4. Set the display order to control how categories appear\n5. Click **Save**\n\n💡 Tip: Drag categories to reorder them on your digital catalog.`
  },
  {
    keywords: ["qr", "qr code", "qr catalog", "scan", "digital catalog link"],
    answer: `**Setting Up QR Code Catalog:**\n\n1. Go to the **QR Catalog** tab in the sidebar\n2. Your unique QR code is auto-generated\n3. Click **Download** to save the QR image\n4. Print and place it on tables for customers to scan\n\nCustomers scan → view your catalog → add items to cart → place orders!\n\n💡 Tip: Customize your digital catalog theme in Settings → Digital Catalog.`
  },
  {
    keywords: ["operations", "kds", "operations display", "cook", "chef"],
    answer: `**Operations Display System (KDS):**\n\n1. Go to **Settings → Modules** tab\n2. Enable **"Operations Display"**\n3. Save settings\n4. The **Operations** tab will now appear in the sidebar\n\nKDS shows real-time orders for your operations staff. You can also share a password-protected operations link via **Settings → Shared Links**.`
  },
  {
    keywords: ["promo", "promotion", "discount", "coupon", "promo code", "offer"],
    answer: `**Creating Promotions:**\n\n1. Go to the **Promotions** tab\n2. You can set up:\n   - **Promo Codes** – Custom discount codes customers can apply\n   - **Discount Milestones** – Auto-discounts based on order value (e.g., 10% off on ₹500+)\n   - **Loyalty Discounts** – Rewards for repeat customers\n3. Set discount type (percentage/fixed), validity dates, and usage limits\n4. Click **Save**`
  },
  {
    keywords: ["table", "tables", "in-store", "reservation", "seating", "table management"],
    answer: `**Managing Tables:**\n\n1. Go to the **Tables** tab\n2. Click **"Add Table"** to create tables with numbers, capacity, and sections\n3. Track live status: Available, Occupied, Reserved\n4. Create reservations with customer name, date, time, and party size\n5. View table analytics for occupancy insights\n\n💡 Tip: Assign sections (e.g., Indoor, Outdoor, Terrace) to organize your layout.`
  },
  {
    keywords: ["order", "orders", "pending", "status", "order management"],
    answer: `**Managing Orders:**\n\n1. Go to the **Orders** tab\n2. View all orders sorted by date with status filters\n3. Order statuses: **Pending → Preparing → Ready → Completed**\n4. Click on an order to update its status or view details\n5. You can also cancel orders if needed\n\n💡 Tip: Enable notifications to get alerts for new orders!`
  },
  {
    keywords: ["pos", "billing", "bill", "checkout", "point of sale", "payment"],
    answer: `**Using POS Billing:**\n\n1. Go to the **POS** tab\n2. Browse catalog items or search to add them to the cart\n3. Adjust quantities, apply modifiers/variants\n4. Select order type: In-Store, Takeaway, or Delivery\n5. Apply discounts or promo codes if applicable\n6. Choose payment method: Cash, UPI, Card, or Online\n7. Click **Place Order** to complete\n\n💡 Tip: For in-store, select the table number to link the order.`
  },
  {
    keywords: ["analytics", "report", "sales", "revenue", "insights", "chart"],
    answer: `**Viewing Analytics:**\n\n1. Go to the **Analytics** tab\n2. View key metrics: Total Revenue, Orders, Average Order Value\n3. See charts for sales trends, peak hours, and top-selling items\n4. Use date filters to analyze specific periods\n5. Compare performance across days, weeks, or months\n\n💡 Tip: Check peak hours to optimize staffing schedules.`
  },
  {
    keywords: ["cash register", "cash", "opening balance", "closing", "reconciliation"],
    answer: `**Cash Register Management:**\n\n1. Go to the **Cash Register** tab\n2. Set your **Opening Balance** at the start of the day\n3. Track cash sales, UPI, card, and online payments automatically\n4. Record **Cash In** (extra deposits) and **Cash Out** (withdrawals)\n5. At end of day, enter **Actual Cash** to reconcile\n6. The system shows any discrepancy automatically\n\n💡 Tip: Add notes for any cash differences to keep records clean.`
  },
  {
    keywords: ["setting", "settings", "configure", "setup", "store info"],
    answer: `**Settings Overview:**\n\nSettings has 4 tabs:\n\n📋 **General** – Store name, logo, contact info, currency, tax rates, UPI details, admin password, and multi-store management\n\n🎨 **Digital Catalog** – Operating hours, access type (open/location/password), and 6 themes (Default, Comic, Minimal, Elegant, Coffee, Fresh)\n\n⚙️ **Modules** – Toggle Operations Display, Cash Counters, and WhatsApp Billing\n\n🔗 **Shared Links** – Password-protected links for staff: Catalog, Orders, Operations, Inventory, Reservations, and Customer Management\n\n💡 Always click **Save Settings** after making changes!`
  },
  {
    keywords: ["theme", "digital catalog theme", "catalog design", "catalog look", "appearance"],
    answer: `**Digital Catalog Themes:**\n\n1. Go to **Settings → Digital Catalog** tab\n2. Choose from 6 themes:\n   - **Default** – Dark/Red classic look\n   - **Comic** – Fun pop-art style\n   - **Minimal** – Clean white/black\n   - **Elegant** – Ivory with gold accents\n   - **Coffee** – Warm brown matte finish\n   - **Fresh** – Deep green with light accents\n3. Toggle **"Swap Colors"** to invert the theme palette\n4. Preview the theme before saving\n5. Click **Save Settings**`
  },
  {
    keywords: ["customer", "customers", "loyalty", "vip", "loyalty points"],
    answer: `**Customer Management:**\n\n1. Enable customer tracking in **Settings → Modules → Require Customer Details**\n2. The **Customers** tab will appear in the sidebar\n3. View customer profiles, order history, and spending\n4. Customers earn loyalty points automatically\n5. Mark frequent visitors as **VIP**\n\n💡 Set up Loyalty Discounts in Promotions to reward returning customers!`
  },
  {
    keywords: ["inventory", "stock", "ingredient", "supply", "low stock"],
    answer: `**Inventory Management:**\n\n1. Go to the **Inventory** tab\n2. Add ingredients/supplies with name, quantity, and unit\n3. Set low-stock alert thresholds\n4. Stock auto-deducts when orders are placed (if linked to catalog items)\n5. Get alerts when items fall below threshold\n\n💡 Tip: Link catalog items to stock in Catalog → Edit Item → Stock field.`
  },
  {
    keywords: ["shared link", "share", "staff access", "password link", "external link", "customer link", "shared customer"],
    answer: `**Shared External Links – Full Guide:**\n\n**What it is:** Password-protected URLs that let your staff or partners access specific modules WITHOUT your admin credentials.\n\n**How to set up:**\n1. Go to **Settings → Shared Links** tab\n2. For each module, set a unique password\n3. Click **Save Settings**\n4. Copy the generated link and share it (with the password) via WhatsApp/email\n\n**Available Shared Links & Their Use:**\n\n📋 **Catalog Management Link**\n• Use: Let a catalog manager add/edit categories, items, prices, images\n• Result: They can update the catalog live without seeing orders, sales, or settings\n\n📦 **Orders Link**\n• Use: Share with floor staff or order desk\n• Result: They can view, accept, and update order status in real time\n\n👨‍🍳 **Operations Display Link**\n• Use: Open on a operations tablet/screen for chefs\n• Result: Live order tickets appear automatically — chefs mark items "Ready" without admin access\n\n📊 **Inventory Link**\n• Use: Share with stock manager or supplier\n• Result: They can update stock levels and low-stock alerts only\n\n📅 **Reservation Link**\n• Use: Share with host/front desk staff\n• Result: They can view and manage table bookings\n\n👥 **Customer Management Link** (NEW)\n• Use: Share with CRM staff, marketing team, or loyalty manager\n• Result: They can view customer list, phone numbers, order history, loyalty points, and mark VIP customers — without touching catalog, orders, or settings\n\n**Security Tips:**\n• 🔐 Each link requires its own password — set strong, unique ones\n• 🔄 Change a password anytime to instantly revoke access\n• 🚪 Sessions are stored per browser — closing the tab keeps them logged in until password change\n• 👁️ Staff only see the module you shared — no admin panel exposure\n\n💡 **Best practice:** Use Shared Links instead of giving out the admin password.`
  },
  {
    keywords: ["cash counter", "counter", "multiple counter", "cashier"],
    answer: `**Cash Counters:**\n\n1. Enable in **Settings → Modules → Cash Counters**\n2. The **Cash Counters** tab appears in the sidebar\n3. Create named counters (e.g., Counter 1, Counter 2)\n4. Assign cashiers to each counter\n5. Each counter has its own billing session and cash tracking\n\n💡 Useful for stores with multiple billing points.`
  },
  {
    keywords: ["whatsapp", "whatsapp bill", "send bill"],
    answer: `**WhatsApp Billing:**\n\n1. Enable in **Settings → Modules → WhatsApp Billing**\n2. Set your business WhatsApp number in **Settings → General**\n3. After completing an order, click **"Send via WhatsApp"** on the bill\n4. The bill is formatted and sent directly to the customer's WhatsApp\n\n💡 Customers appreciate digital bills — great for record-keeping!`
  },
  {
    keywords: ["multi store", "multiple store", "linked store", "branch", "link store", "switch store", "store switch", "unlink store", "manage stores"],
    answer: `**Multi-Store Management:**\n\nLink and switch between multiple stores from one dashboard — no face scan, no OTP. Just access code + password.\n\n**Linking a Store:**\n1. Go to **Settings → General → Multi-Store Management**\n2. Click **"Link Another Store"**\n3. Enter the target store's **Access Code** (e.g. STR123)\n4. Enter the target store's **Admin Password**\n5. Click **Link Store** — credentials are verified before linking\n6. Wrong code or password is rejected with an error\n7. ✅ No limit — link as many stores as you need\n\n**Switching Stores:**\n1. Find the linked store in the list\n2. Click the **Switch** button next to it\n3. Confirm — the dashboard reloads instantly with that store's data\n4. All tabs (Orders, Catalog, POS, Analytics) now show the switched store\n\n**Unlinking:**\n1. Click the trash icon next to a linked store\n2. Confirm — the link is removed but no store data is deleted\n3. Re-link anytime by entering the access code + password again\n\n💡 Each linked store keeps its own catalog, orders, customers, and settings. Use it for branches, franchises, or partner outlets.`
  },
  {
    keywords: ["login", "access code", "security", "forgot password"],
    answer: `**Admin Login & Security:**\n\n**How to Log In:**\n1. Go to the admin login page\n2. Enter your **Store Access Code**\n3. Enter your **Admin Password**\n4. Click **Login**\n\n**Forgot Password?**\n1. Click **"Forgot Password"** on the login page\n2. Enter the email linked to your store\n3. An OTP will be sent to verify your identity\n4. Once verified, you can set a new password\n\n⚠️ Don't share admin credentials — use **Shared Links** for staff access.`
  },
  {
    keywords: ["change password", "update password", "new password", "reset password", "password change", "admin password", "password", "chnage password", "change pasword", "pasword"],
    answer: `**Changing Your Admin Password:**\n\n1. Go to **Settings → General**\n2. Scroll to the **Security** section\n3. Find the **Admin Password** field\n4. Enter your new password\n5. Click **Save Settings** to update\n6. Use the new password on your next login\n\n**Changing Access Code:**\n1. Go to **Settings → General**\n2. Find the **Access Code** field\n3. Enter a new access code\n4. Click **Save Settings**\n\n**Forgot Password?**\n1. On the login page, click **"Forgot Password"**\n2. Enter your registered email\n3. Verify with the OTP sent to your email\n4. Set a new password\n\n💡 **Tips:**\n• Change your password regularly — at least every 3 months\n• Use a strong password: mix of letters, numbers, and symbols\n• Never share your admin password with counter staff — use counter passwords instead\n• If you suspect unauthorized access, change your password immediately`
  },
  {
    keywords: ["external platform", "aggregator", "amazon", "flipkart", "meesho", "jiomart", "online marketplace", "marketplace", "platform order"],
    answer: `**External Platforms:**\n\nManage online sales platforms (Amazon, Flipkart, Meesho, etc.) connected to your store.\n\n**Adding a Platform:**\n1. Go to **Settings → General** and find the **External Platforms** card\n2. Click **"Add Platform"**\n3. Enter the platform name (e.g. Amazon, Flipkart)\n4. Toggle it **Active** so it appears in POS and Order Management\n5. Click **Save**\n\n**Using in POS & Orders:**\n1. Open the **POS** tab and start a new order\n2. Choose **"Online Order"** and pick the platform from the list\n3. Complete the bill — the order is tagged with the platform name\n4. In **Order Management**, filter by platform to see platform-specific orders\n5. **Analytics** breaks down revenue per platform automatically\n\n**Enable / Disable / Remove:**\n• Toggle the **Active** switch to hide a platform temporarily\n• Disabled platforms won't appear in the POS dropdown\n• Click the **trash icon** to remove permanently — past orders stay tagged\n\n💡 Use consistent names (e.g. always 'Amazon'). Add every platform you receive orders from to keep analytics accurate.`
  },
  {
    keywords: ["stamp card", "stamp", "loyalty card", "digital stamp", "punch card", "stamp reward", "stamp settings", "stamps", "redeem stamp", "stamp reminder", "e-loyalty"],
    answer: `**Stamp Card (Digital Loyalty):**\n\nReward repeat customers — every visit earns a stamp, complete the card to claim a reward.\n\n**Setting Up:**\n1. Go to **Settings → Modules** and enable **"Stamp Card"**\n2. Open the **Stamp Card** settings card\n3. Set **Stamps Required** (e.g. 10 stamps = 1 reward)\n4. Choose **Reward Type**: Flat discount, Percentage, or Free Item\n5. Enter the reward value (e.g. ₹100 off, 20%, or pick a catalog item)\n6. Optionally set a max discount cap for percentage rewards\n7. Add a reward label (e.g. "Free Coffee" or "₹100 Off")\n8. Toggle **Enabled** and save\n\n**Earning Stamps:**\n• Customer phone number is captured at billing\n• Each completed order automatically adds **1 stamp** to that phone\n• Customers check their stamp count via the e-loyalty card link:\n  \`MEDIco.bisionn.in/loyalty-card/{customer-id}\`\n• Share the link via WhatsApp bill or print on receipts\n\n**Redeeming Rewards:**\n1. When a customer reaches the required stamps, they see **"Reward Ready"**\n2. At billing, apply the stamp reward — discount or free item is auto-applied\n3. After redemption, the stamp counter resets to zero\n4. Total earned and redeemed are tracked per customer\n\n**Reminders:**\n• Send WhatsApp reminders showing "X more visits to your reward!"\n• Each reminder is logged with timestamp and stamp count\n• System tracks the last reminder sent to avoid over-messaging\n\n💡 Keep the reward valuable but achievable (7-10 stamps works best). Free item rewards drive higher repeat visits than flat discounts.`
  },
  {
    keywords: ["membership", "memberships", "membership plan", "membership plans", "bronze", "silver", "gold", "paid membership", "member discount", "members only", "birthday discount", "birthday reward", "membership tier", "activate membership", "sell membership", "member card", "membership card"],
    answer: `**Membership Plans (Bronze / Silver / Gold):**\n\nSell paid memberships that give your loyal customers ongoing **special discounts**, **members-only offers** and a **birthday reward** — and add the membership fee directly to the bill at checkout.\n\n**Use Cases:**\n• Turn one-time customers into repeat regulars with a paid loyalty tier\n• Earn upfront membership revenue (Bronze / Silver / Gold pricing)\n• Reward customers automatically on every visit (Special Discount %)\n• Give an extra **Birthday Discount %** on the customer's birthday — store-timezone safe\n• Audit which membership was active or sold for every order (tier + ID stored on the order)\n\n**Step 1 — Enable the Module:**\n1. Go to **Settings → Modules**\n2. Find the **Membership Plans** card\n3. Toggle **Enable Membership Plans** ON\n4. The Membership Plans configuration card now appears in the **Promotions** page\n\n*(When the toggle is OFF, the Promotions page only shows the collapsed Membership Plans header — no configuration is exposed and no membership discounts apply at POS.)*\n\n**Step 2 — Configure Tiers (Promotions page):**\nFor each of **Bronze**, **Silver**, **Gold**:\n1. Toggle the tier **ON** (you can offer just 1, 2 or all 3)\n2. **Price** — what the customer pays for the membership (e.g. 499)\n3. **Valid (months)** — duration of the membership (e.g. 12)\n4. **Special Discount %** — auto-applied on every bill while membership is active\n5. **Birthday Discount %** — extra % on the customer's birthday (uses store timezone)\n6. Click **Save {Tier} Plan**\n\n**Step 3 — Sell a Membership in POS:**\n1. Open **POS** and add the customer's **name + phone**\n2. In the **Customer / Membership** panel, pick a tier and click **Activate**\n3. The membership is created in the database with start + expiry dates\n4. The **membership fee is automatically added to the cart** as a line item (e.g. "Gold Membership")\n5. Clicking **Activate** again on a different tier **replaces** the line — never duplicates the charge\n6. The customer's name and phone are auto-filled into the bill\n\n**Removing / Skipping the Membership Fee:**\n• In the cart, click the trash icon on the **Membership** line item to remove the charge before checkout\n• Membership line items are highlighted (amber background) so they're easy to spot\n• You'll see a **"Membership removed"** toast for confirmation\n\n**Discounts at Checkout:**\n• If the customer has an **active, non-expired** membership, the **Member Discount %** is auto-applied to the bill\n• On the customer's birthday (store timezone), the **Birthday Discount %** is also applied\n• Validity is **re-checked right before checkout** — expired memberships get **no discount**\n• The receipt/invoice shows a clear breakdown: **Member Discount** vs **Birthday Discount**\n\n**Auditing:**\n• Every order stores \`membership_tier\` and \`membership_id\` so you can see exactly which membership was sold or active for that sale\n• View customer membership status from the **Customers** tab\n\n💡 **Tips:**\n• Price the membership so it pays for itself in 2–3 visits (e.g. 10% off + ₹499 fee)\n• Use Gold for your biggest fans — bigger Special + Birthday Discount %\n• Combine with the **Stamp Card** for layered loyalty (membership = ongoing %, stamp card = milestone reward)\n• Always capture the customer's **birthday** in the Customers tab so the Birthday Discount can trigger\n• Use the **WhatsApp Birthday Wish** feature in Customers to invite members to claim their Birthday Discount`
  },
  {
    keywords: ["addon features", "add-on features", "add on features", "what are addon", "what are add-on", "what are add on", "addon list", "add-on list", "addons", "add-ons", "paid addon", "paid add-on", "addon pricing", "add-on pricing", "addon price", "add-on price", "addon benefit", "add-on benefit", "optional addon", "optional add-on", "combo bundle", "addon plan"],
    answer: (cs: string) => buildAddonAnswer(cs),
  },
  {
    keywords: ["subscription", "plan", "renew", "subscription plan", "expire", "frozen", "subscription status", "active plan", "what plan", "which plan", "plan feature", "feature", "pro plan", "starter plan", "local plan", "desktop plan", "pro feature", "starter feature", "local feature"],
    answer: (cs: string) => buildSubscriptionAnswer(cs),
  },
  {
    keywords: ["upi", "upi setup", "upi id", "upi qr", "payment setup", "upi payment", "payment qr"],
    answer: `**UPI Payment Setup:**\n\n1. Go to **Settings → General**\n2. Scroll to the **UPI / Payment** section\n3. Enter your **UPI ID** (e.g., yourname@upi)\n4. Enter the **UPI Display Name** (shown to customers)\n5. Click **Save Settings**\n\nOnce set up:\n• Your UPI QR code is auto-generated\n• Customers can scan to pay directly\n• POS billing shows UPI as a payment option\n\n💡 Make sure the UPI ID is correct — test it with a small payment first!`
  },
  {
    keywords: ["gst", "tax", "gst setup", "tax setup", "tax rate", "gst percentage"],
    answer: `**GST / Tax Setup:**\n\n1. Go to **Settings → General**\n2. Find the **Tax / GST** section\n3. Enter your GST percentage (e.g., 5% or 18%)\n4. Click **Save Settings**\n\nOnce configured:\n• Tax is automatically calculated on all orders\n• Bills show GST amount separately\n\n💡 Different items can have individual tax rates set in Catalog → Edit Item.`
  },
  {
    keywords: ["currency", "change currency", "currency setting", "dollar", "rupee"],
    answer: `**Currency Settings:**\n\n1. Go to **Settings → General**\n2. Find the **Currency** dropdown\n3. Select your currency (INR, USD, EUR, GBP, etc.)\n4. Click **Save Settings**\n\nAll prices, bills, and reports will display in your selected currency.\n\n💡 Default currency is INR (₹).`
  },
  {
    keywords: ["logo", "store logo", "upload logo", "change logo", "remove logo"],
    answer: `**Store Logo Management:**\n\n1. Go to **Settings → General**\n2. Find the **Logo** section at the top\n3. Click **Upload Logo** to add your store's logo\n4. Supported formats: PNG, JPG (recommended: square image)\n5. Click **Remove** to delete the current logo\n6. Click **Save Settings**\n\nYour logo appears on:\n• Bills and receipts\n• Digital catalog (if enabled)\n• Admin dashboard header`
  },
  {
    keywords: ["packing charge", "takeaway charge", "delivery charge", "extra charge"],
    answer: `**Packing / Takeaway Charges:**\n\n1. Go to **Settings → General**\n2. Find the **Takeaway Packing Charge** field\n3. Enter the amount (e.g., ₹20)\n4. Click **Save Settings**\n\nThis charge is automatically added to all takeaway orders in POS billing.\n\n💡 Set to ₹0 if you don't charge for packing.`
  },
  {
    keywords: ["modifier", "item modifier", "extra topping", "item customization", "catalog item addon", "catalog item add-on"],
    answer: `**Item Modifiers (Add-ons):**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on any catalog item\n3. Scroll to the **Modifiers** section\n4. Click **Add Modifier**\n5. Enter name (e.g., "Extra Cheese") and price\n6. Save the item\n\nModifiers appear during POS billing and on the digital catalog, allowing customers to customize their order.\n\n💡 You can also set modifiers as unavailable without deleting them.`
  },
  {
    keywords: ["variant", "size", "small medium large", "item variant", "portion size"],
    answer: `**Item Variants (Sizes):**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on any catalog item\n3. Scroll to the **Variants** section\n4. Click **Add Variant**\n5. Enter variant name (e.g., "Small", "Large") and price\n6. Set display order and availability\n7. Save the item\n\nVariants replace the base price — when a customer selects a variant, that price is used.\n\n💡 Common variants: Small/Medium/Large, Half/Full, Regular/Family.`
  },
  {
    keywords: ["google review", "review link", "feedback", "customer review"],
    answer: `**Google Review Setup:**\n\n1. Go to **Settings → General**\n2. Find the **Google Review URL** field\n3. Paste your Google Maps review link\n4. Click **Save Settings**\n\nThe review link can be shared with customers or displayed on bills to encourage feedback.\n\n💡 To get your review link: Search your business on Google Maps → Click "Write a review" → Copy the URL.`
  },
  {
    keywords: ["wifi", "wifi name", "wifi setup", "network name"],
    answer: `**WiFi Network Display:**\n\n1. Go to **Settings → General**\n2. Find the **WiFi Network Name** field\n3. Enter your store's WiFi name\n4. Click **Save Settings**\n\nThe WiFi name is displayed on the digital catalog so customers can easily connect.\n\n💡 You can also include the password in the name field (e.g., "StoreWiFi / Pass: coffee123").`
  },
  {
    keywords: ["combo", "combo offer", "meal deal", "combo deal", "bundle"],
    answer: `**Creating Combos:**\n\n1. Go to the **Catalog** tab\n2. Find the **Combos** section\n3. Click **Add Combo**\n4. Enter combo name, description, and price\n5. Add catalog items to the combo with quantities\n6. Set the original price (shown as strikethrough) for comparison\n7. Set validity dates if it's a limited offer\n8. Click **Save**\n\n💡 Combos appear on the digital catalog and POS — great for boosting average order value!`
  },
  {
    keywords: ["occasion catalog", "special catalog", "event catalog", "festival catalog", "seasonal catalog"],
    answer: `**Occasion / Special Catalogs:**\n\n1. Go to **Catalog** tab\n2. Find the **Occasion Catalogs** section\n3. Click **Add Occasion Catalog**\n4. Enter name (e.g., "Valentine's Special"), description, and icon\n5. Add existing catalog items to this occasion catalog\n6. Set valid from/until dates\n7. Toggle active status\n8. Click **Save**\n\nOccasion catalogs appear as special sections on your digital catalog during the set dates.\n\n💡 Great for festivals, holidays, or seasonal specials!`
  },
  {
    keywords: ["not working", "error", "bug", "problem", "issue", "broken", "cant access", "not loading"],
    answer: `**Troubleshooting Common Issues:**\n\n🔄 **Page not loading?**\n• Try refreshing the page\n• Clear your browser cache\n• Check your internet connection\n\n🔐 **Can't log in?**\n• Double-check your access code and password\n• Use "Forgot Password" to reset via email OTP\n\n📱 **Digital catalog not showing?**\n• Verify catalog items are marked as "Available"\n• Check operating hours in Settings → Digital Catalog\n• Ensure catalog access type allows viewing\n\n🖨️ **Bills not printing?**\n• Check your printer connection\n• Ensure pop-ups are allowed in your browser\n\n⚙️ **Feature tab missing?**\n• Some tabs (Operations, Customers, Cash Counters) need to be enabled in **Settings → Modules**\n\nIf the issue persists, try logging out and back in.`
  },
  {
    keywords: ["catalog access", "access control", "catalog access control", "digital catalog access", "geo fence", "geofence", "location access", "catalog password", "restrict catalog", "catalog access type"],
    answer: `**Digital Catalog Access Control:**\n\nControl who can view your digital catalog:\n\n**Access Types:**\n1. Go to **Settings → Digital Catalog** tab\n2. Find **"Catalog Access Type"** section\n3. Choose from:\n   - **Open** — Anyone with the link can view\n   - **Password** — Customers enter a password to access\n   - **Location** — Only customers near your store (geo-fence)\n\n**Password Protection:**\n• Set a catalog password in Settings\n• Customers must enter it after scanning QR\n• Change anytime to revoke access\n\n**Geo-fence (Location):**\n• Set your store's coordinates and radius\n• Only customers within range can view the catalog\n• Great for preventing competitor catalog scraping\n\n**Operating Hours:**\n• Set open/close times in Settings → Digital Catalog\n• Catalog shows "Currently Closed" outside hours\n• Leave blank for 24/7 access\n\n💡 Combine access type with operating hours for maximum control!`
  },
  {
    keywords: ["order ticket", "operations order ticket", "print order ticket", "order ticket print", "operations ticket", "additional order ticket"],
    answer: `**Order Ticket (Operations Order Ticket) — Complete Guide:**\n\n**What is a Order Ticket?**\n• A Order Ticket is a paper slip sent to the **operations** for every new order.\n• It shows only what chefs need: **token number**, items, quantities, modifiers, special instructions — **no prices**.\n• The **customer bill** is a separate slip with prices, taxes and payment method.\n\n**How to print a Order Ticket:**\n1. Open **Orders** tab and find the order card.\n2. Click the orange **Order Ticket** button (visible when default format is plain Thermal / A4 / A5).\n3. The slip prints on your default thermal printer.\n\n**Automatic Order Tickets:**\n• Every new order gets a **daily token** (T-101 → T-999) automatically, resetting at your Business Day Reset Time.\n• When you edit an order and add new items, an **"Additional Order Ticket"** with only the newly-added items is printed on Save — no duplicates.\n\n**Order Ticket + Bill combo (single-printer stores):**\n• Choose bill format **Order Ticket + Bill 58mm** or **Order Ticket + Bill 80mm** in Settings → General.\n• One click prints the operations Order Ticket **then** the customer bill back-to-back.\n• Adjust the gap via **Settings → Order Ticket + Bill print delay** (default 1800ms; raise if your printer cuts wrong).\n\n**Paperless alternative:**\n• Open the **Operations Display** tab on a operations tablet — chefs see live tiles with token, table, items and elapsed time. Mark Preparing → Ready to update the customer view.\n\n**Token Display board:**\n• Open **/token-display?store=&lt;storeId&gt;** on a TV to show a live "Now Serving" board. Ready orders flash green; Preparing orders sit in the side column.\n\n**Turning Order Tickets off completely:**\n• Settings → Modular Settings → **Order Ticket + Bill Mode = OFF** hides the Order Ticket button, token badges and TOKEN block on bills, and downgrades any Order Ticket + Bill format to a plain thermal receipt. Use this for takeaway-only counters that don't need a operations ticket.\n\n**Troubleshooting:**\n• Nothing prints → allow pop-ups; check OS default printer.\n• Order Ticket + Bill merges into one slip → increase print delay to 2500–3000ms.\n• Wrong paper size → pick the 58mm vs 80mm variant matching your printer roll.\n• Token shows as "—" → order was created before tokens were enabled or Business Day Reset Time is misconfigured.\n\n💡 Ask me about "Order Ticket + Bill Mode", "Token Display", "Operations Display" or "Bill Format" for deeper help on each piece.`
  },
  {
    keywords: ["token", "token number", "t-101", "token display", "now serving", "daily token"],
    answer: `**Order Tokens (T-###):**\n\n• Every order automatically gets a daily token in the range **T-101 → T-999**.\n• The counter **resets each business day** at the store's Business Day Reset Time (Settings → General).\n• Tokens are assigned on the server (via trigger), so POS, QR scan, sales associate and platform-webhook orders all get one — no client changes needed.\n\n**Where tokens appear:**\n• On the **Orders tab** — as a red T-### badge next to the order number.\n• On the **Edit Order dialog** header.\n• Printed on **Order Tickets** in a big bordered TOKEN block.\n• Printed on **customer bills** in a smaller TOKEN block on top (Order Ticket + Bill formats).\n• On the **Token Display board** — /token-display?store=&lt;storeId&gt; — a full-screen "Now Serving" board for a TV.\n\n**Hiding tokens:**\n• Turn OFF **Settings → Modular Settings → Order Ticket + Bill Mode**. Token badges, the TOKEN block on bills, and the standalone Order Ticket button all disappear.\n\n💡 Point a TV to the Token Display URL for a customer-facing queue board — Ready orders flash green, Preparing ones sit in a side column.`
  },
  {
    keywords: ["bill format", "receipt format", "thermal", "compact bill", "detailed bill", "receipt"],
    answer: `**Bill / Receipt Formats:**\n\n1. Go to **Settings → General → Default Bill Format**\n2. Choose from:\n   - **Thermal 58mm / 80mm** — plain customer receipt\n   - **Order Ticket + Bill 58mm / 80mm** — operations Order Ticket followed by the customer bill in one print click\n   - **A4 GST Invoice** — full page tax invoice\n   - **A5 Half Page** — compact invoice\n3. Click **Save Settings**\n\n💡 Which formats are visible depends on the **Order Ticket + Bill Mode** toggle in Modular Settings — see the "Order Ticket + Bill Mode" help topic.`
  },
  {
    keywords: ["order ticket bill mode", "order ticket + bill mode", "modular order ticket", "only order ticket bill", "hide thermal", "order ticket bill toggle"],
    answer: `**Order Ticket + Bill Mode (Modular Setting):**\n\nA modular toggle that controls whether operations tickets, tokens and the Order Ticket + Bill combo formats are used at all.\n\n**Where to find it:**\n1. Go to **Settings → Modular Settings**\n2. Locate the **Order Ticket + Bill Mode** card\n3. Turn the switch ON or OFF\n\n**Behaviour when ON:**\n• **Order Ticket + Bill 58mm** and **Order Ticket + Bill 80mm** appear as bill formats (plain Thermal / A4 / A5 are hidden).\n• Order cards show the **T-###** token badge.\n• Bills are printed with the big **TOKEN** block on top.\n• The action button on each order says **"Order Ticket + Bill"**.\n\n**Behaviour when OFF (default):**\n• Only the standard Thermal / A4 / A5 formats are available. Even if a store previously saved a Order Ticket + Bill format, the app automatically downgrades it to the equivalent plain thermal receipt.\n• Token badges are hidden on the Orders tab and inside the Edit Order dialog.\n• The **TOKEN** block is not printed on bills.\n• The action button on each order simply says **"Bill"** and the separate Order Ticket button disappears.\n\n💡 Enable this on stores that always print a operations Order Ticket + customer bill together; disable it on stores that only want a plain customer receipt with no token or operations ticket.`
  },
  {
    keywords: ["platform order", "amazon", "flipkart", "online order", "online marketplace", "manual order"],
    answer: `**Online Platform Orders (Amazon/Flipkart):**\n\n**Add Platform Order Manually:**\n1. Go to **POS** tab\n2. Click **"Add Platform Order"**\n3. Select platform: Amazon, Flipkart, or Other\n4. Enter platform order number\n5. Add items from your catalog\n6. Click **Place Order**\n\n**Platform Setup:**\n1. Go to **Settings → General**\n2. Enter API keys for Amazon/Flipkart if available\n3. Platform orders are tagged with a badge in Orders\n\n💡 Track platform vs direct orders in Analytics to compare performance.`
  },
  {
    keywords: ["notification", "alert", "sound", "new order alert", "order notification"],
    answer: `**Order Notifications:**\n\n• New order notifications play a **sound alert** automatically\n• Sidebar shows a **badge count** for pending orders\n• Dashboard shows **visual alerts** for active orders\n• Email notifications for subscription expiry and support tickets\n\n**To ensure alerts work:**\n1. Keep device volume turned up\n2. Allow browser notifications if prompted\n3. Keep the dashboard open during business hours\n\n💡 The operations display also shows real-time new order alerts.`
  },
  {
    keywords: ["daily refresh time", "refresh time", "store refresh", "business day", "business day reset", "reset time", "day rollover", "rollover time", "end of day", "eod", "day close time", "daily reset"],
    answer: `**Daily Refresh Time (IST):**\n\nThe **Daily Refresh Time** is the time of day (in IST) when your store's business day **rolls over to a new day**. All analytics, cash register, and counter totals reset and start fresh from this moment.\n\n**Where to set it:**\n1. Go to **Settings → General**\n2. Find **"Daily Refresh Time (IST)"**\n3. Pick the time (e.g. 00:00, 05:00, 06:00)\n4. Click **Save**\n\n**How it works:**\n• Default is **00:00** — behaves like a normal calendar day (midnight to midnight).\n• If you set it to **05:00**, an order placed at 2:00 AM still counts toward the **previous day's** business day. The new business day starts at 5:00 AM.\n• Used by: **Dashboard**, **Analytics**, **Cash Register Report**, **Counter totals**, and **business-day filters**.\n\n**Use cases:**\n🌙 **Late-night stores** — open past midnight. Set refresh to 05:00 or 06:00 so sales made at 1–4 AM stay grouped with the same shift instead of splitting across two days.\n🌅 **Early-morning shops** — set refresh to 04:00 if your day starts before sunrise.\n🏪 **Standard 9-to-9 stores** — leave at 00:00.\n💵 **Cash counter reconciliation** — opening balance, cash sales, and closing balance all reset at the refresh time, so the cashier's shift report matches the physical cash drawer.\n\n💡 Pick a time when your store is **definitely closed and no orders are being taken** — that way the rollover never splits an active shift.`
  },
  {

    keywords: ["dashboard", "home", "overview", "main screen", "home page"],
    answer: `**Dashboard Overview:**\n\nYour dashboard is the home screen showing:\n\n📊 **Key Metrics:**\n• Today's total sales amount\n• Total orders count\n• Average order value\n\n📋 **Orders by Status:**\n• Pending, Preparing, Ready, and Completed counts\n\n🏆 **Top Selling Items:**\n• Which productes are performing best today\n\n📈 **Revenue Trend:**\n• Compare sales across different days\n\n⚡ **Quick Actions:**\n• Click "New Order" to jump to POS\n• Click "View Orders" for order management\n• Pending order badge shows unread orders\n\n💡 Dashboard refreshes in real-time — no need to reload!`
  },
  {
    keywords: ["reservation", "reservations", "booking", "book table", "advance booking", "reserve"],
    answer: `**Table Reservations:**\n\n**Create Reservation:**\n1. Go to the **Reservations** tab\n2. Click **"New Reservation"**\n3. Enter customer name and phone number\n4. Select party size (number of guests)\n5. Pick reservation date and time\n6. Choose an available table\n7. Add optional notes (birthday, allergies)\n8. Click **"Confirm"**\n\n**Manage Bookings:**\n• View all reservations filtered by date\n• Statuses: Confirmed → Seated → Completed / Cancelled\n• Click "Seat" when customer arrives\n• Cancel for no-shows\n\n**Customer Booking Link:**\n• Share the public reservation link with customers\n• They can view slots and book themselves\n• You get notified for each new booking\n\n💡 Block tables during peak hours for walk-ins.`
  },
  {
    keywords: ["bill link", "bill view", "share bill", "bill sharing", "digital bill", "bill url", "view bill"],
    answer: `**Bill View & Sharing:**\n\n**Bill Link:**\n1. After completing an order, a unique bill link is generated\n2. The link shows the complete bill with store logo, items, and totals\n3. Share via WhatsApp, SMS, or email\n4. Customers can view and download their bill anytime\n5. Bill links don't expire — they're permanent records\n\n**Print Bill:**\n1. Click **"Print"** on any completed order\n2. Choose your preferred bill format\n3. The bill opens in print-ready format\n4. Use Ctrl+P (or Cmd+P) to send to printer\n5. Works with regular and thermal receipt printers\n\n💡 Encourage customers to use digital bills to save paper!`
  },
  {
    keywords: ["payment method", "cash payment", "card payment", "split payment", "payment option", "how to pay"],
    answer: `**Payment Methods:**\n\n**Available Methods:**\n• **Cash** — Enter amount received, change calculated automatically\n• **UPI** — Customer scans your UPI QR code on screen\n• **Card** — Process on your card machine, mark as Card payment\n• **Online** — For pre-paid online orders\n\n**Split Payment:**\n1. Click **"Split Payment"** during checkout\n2. Divide the bill across multiple payment methods\n3. Example: ₹500 Cash + ₹300 UPI\n4. Enter amount for each method\n5. Total must match the order amount\n6. Each method is recorded separately in reports\n\n**UPI Setup:**\n• Go to **Settings → General**\n• Enter UPI ID and display name\n• QR code is auto-generated\n\n💡 Cash register tracks each payment method separately.`
  },
  {
    keywords: ["print", "print receipt", "print bill", "printer", "receipt print"],
    answer: `**Printing Bills & Receipts:**\n\n1. After completing an order, click **"Print Receipt"**\n2. Choose your bill format: Compact, Detailed, or Thermal\n3. Set default format in **Settings → General → Bill Format**\n4. The receipt includes: items, taxes, discounts, payment method\n5. Enable browser pop-ups if the print dialog doesn't appear\n\n**Supported Printers:**\n• Regular A4 printers\n• Thermal receipt printers (58mm/80mm)\n• Any browser-compatible printer\n\n💡 Use Compact format for takeaway to save paper. Thermal for receipt printers.`
  },
  {
    keywords: ["export", "download report", "excel", "pdf", "export data"],
    answer: `**Exporting Reports:**\n\n1. Go to **Analytics** tab\n2. Select a date range using the date picker\n3. Click the **"Export"** button at the top right\n4. Choose format: PDF or Excel\n5. Reports download with the selected date range\n6. Use for business records or tax filing\n\n💡 Export monthly reports for your records and tax purposes.`
  },
  {
    keywords: ["bestseller", "best seller", "popular item", "mark bestseller", "top item"],
    answer: `**Marking Bestsellers:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a popular item\n3. Toggle the **"Bestseller"** switch ON\n4. Click **Save**\n\nBestseller items get a special badge on:\n• Your digital catalog (highlighted for customers)\n• POS billing screen\n• Analytics reports\n\n💡 Mark your top 3-5 items as bestsellers to guide customer choices.`
  },
  {
    keywords: ["preparation time", "prep time", "cooking time", "item time"],
    answer: `**Setting Preparation Time:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a catalog item\n3. Find the **"Preparation Time"** field\n4. Enter time in minutes (e.g., 15, 30)\n5. Click **Save**\n\nPreparation time is shown on:\n• Operations Display — helps prioritize orders\n• Digital catalog — sets customer expectations\n\n💡 Set accurate prep times so operations staff can plan efficiently.`
  },
  {
    keywords: ["cost price", "profit", "margin", "food cost", "item cost"],
    answer: `**Cost Price & Profit Tracking:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a catalog item\n3. Enter the **"Cost Price"** (your cost to make the item)\n4. Click **Save**\n\nThe system calculates:\n• **Profit Margin** = Selling Price - Cost Price\n• **Margin %** = (Profit / Selling Price) × 100\n\nView profit analytics in the **Analytics** tab.\n\n💡 Track cost prices to identify your most and least profitable items.`
  },
  {
    keywords: ["google maps", "location", "store location", "google location", "map link"],
    answer: `**Google Maps Location:**\n\n1. Go to **Settings → General**\n2. Find the **"Google Location URL"** field\n3. Paste your Google Maps link\n4. Click **Save Settings**\n\nYour location link appears on:\n• Digital catalog — customers can navigate to your store\n• QR catalog header\n\n**How to get your Google Maps link:**\n1. Open Google Maps\n2. Search for your business\n3. Click **"Share"** → Copy link\n\n💡 Also set latitude/longitude for geo-fence catalog access control.`
  },
  {
    keywords: ["support", "ticket", "raise ticket", "help ticket", "contact support", "report issue"],
    answer: `**Raising Support Tickets:**\n\n1. Go to **Help & Guide** tab\n2. Click **"Raise a Ticket"**\n3. Enter a subject describing your issue\n4. Write a detailed description\n5. Set priority: Low, Medium, or High\n6. Optionally attach a screenshot\n7. Click **Submit**\n\nYour ticket will be reviewed by the support team. You'll receive updates via email and can view replies in the ticket thread.\n\n💡 Include screenshots for faster resolution!`
  },
  {
    keywords: ["operating hours", "open time", "close time", "business hours", "catalog timing"],
    answer: `**Setting Operating Hours:**\n\n1. Go to **Settings → Digital Catalog** tab\n2. Find **"Operating Hours"** section\n3. Set your **Catalog Open Time** (e.g., 9:00 AM)\n4. Set your **Catalog Close Time** (e.g., 11:00 PM)\n5. Click **Save Settings**\n\nOutside these hours, customers see a **"Currently Closed"** message on the digital catalog.\n\n💡 Leave blank to keep the catalog available 24/7.`
  },
  {
    keywords: ["loyalty", "loyalty points", "loyalty program", "reward points", "repeat customer"],
    answer: `**Loyalty Points & Rewards:**\n\n1. Go to **Promotions** tab\n2. Find **"Loyalty Discounts"** section\n3. Click **"Add Loyalty Discount"**\n4. Set **Visit Threshold** (e.g., after 5 visits)\n5. Set **Discount Percentage** (e.g., 10% off)\n6. Click **Save**\n\n**How It Works:**\n• Customers earn points with every order\n• After reaching the visit threshold, discount auto-applies\n• Multiple tiers possible (5 visits = 5%, 10 visits = 10%)\n• Points and visits tracked in Customer Management\n\n💡 Loyalty programs increase repeat visits by up to 30%!`
  },
  {
    keywords: ["slug", "store link", "store url", "custom link", "catalog url", "store slug"],
    answer: `**Store Slug / Custom URL:**\n\nYour store slug is a unique identifier used in URLs:\n• Digital catalog: \`/catalog/your-slug\`\n• Customer reservation: \`/reserve/your-slug\`\n• Bill view: \`/bill/your-slug/order-id\`\n\n**How to Set:**\n1. Your slug is auto-generated from your store name\n2. It's shown in **Settings → General**\n3. Use lowercase, hyphens allowed (e.g., "my-store")\n\n💡 Share your digital catalog link: yoursite.com/catalog/your-slug`
  },
  {
    keywords: ["tagline", "store tagline", "slogan", "subtitle", "store description"],
    answer: `**Store Tagline:**\n\n1. Go to **Settings → General**\n2. Find the **"Tagline"** field\n3. Enter a short tagline (e.g., "Best Coffee in Town!")\n4. Click **Save Settings**\n\nYour tagline appears on:\n• Digital catalog header\n• QR catalog page\n• Customer-facing pages\n\n💡 Keep it short and catchy — under 50 characters works best!`
  },
  {
    keywords: ["catalog color", "custom color", "primary color", "background color", "text color", "swap color", "color swap"],
    answer: `**Catalog Color Customization:**\n\n1. Go to **Settings → Digital Catalog** tab\n2. You can customize:\n   - **Primary Color** — Buttons, accents, highlights\n   - **Background Color** — Page background\n   - **Card Color** — Item card backgrounds\n   - **Text Color** — Font color on cards\n3. Use the color picker or enter hex values\n4. Toggle **"Swap Colors"** to invert primary and background\n5. Preview changes in the **Theme Preview** panel\n6. Click **Save Settings**\n\n💡 Use contrasting colors for better readability!`
  },
  {
    keywords: ["catalog logo", "digital catalog logo", "customer logo", "catalog branding"],
    answer: `**Digital Catalog Logo:**\n\n1. Go to **Settings → Digital Catalog** tab\n2. Find **"Catalog Logo"** section\n3. Upload a separate logo for your digital catalog\n4. This can be different from your admin/store logo\n5. Click **Save Settings**\n\nThe catalog logo appears at the top of your digital catalog that customers see.\n\n💡 Use a transparent PNG for the best look on any theme!`
  },
  {
    keywords: ["customer detail", "require customer", "customer info", "collect customer", "customer name phone"],
    answer: `**Requiring Customer Details:**\n\n1. Go to **Settings → Modules** tab\n2. Toggle **"Require Customer Details"** ON\n3. Click **Save Settings**\n\nWhen enabled:\n• POS asks for customer name & phone before placing orders\n• Customer profiles are auto-created in the Customers tab\n• Order history is tracked per customer\n• Loyalty points accumulate automatically\n\n💡 Essential for loyalty programs and customer analytics!`
  },
  {
    keywords: ["order type", "dine in", "takeaway", "delivery", "order mode"],
    answer: `**Order Types:**\n\nMEDIco supports three order types:\n\n🪑 **In-Store:**\n• Select a table when creating the order\n• Table status updates to "Occupied"\n• Bill linked to the table\n\n🛍️ **Takeaway:**\n• Packing charge added automatically (if configured)\n• No table assignment needed\n• Quick checkout flow\n\n🚗 **Delivery:**\n• Enter customer name, phone, and delivery address\n• Track delivery orders separately\n• Delivery address saved for repeat customers\n\n💡 Set takeaway packing charge in Settings → General.`
  },
  {
    keywords: ["display order", "reorder", "sort item", "item order", "arrange", "rearrange"],
    answer: `**Reordering Catalog Items & Categories:**\n\n**Categories:**\n1. Go to **Catalog** tab\n2. Each category has a **"Display Order"** field\n3. Lower numbers appear first (1, 2, 3...)\n4. Edit the number to rearrange\n\n**Items within Categories:**\n1. Click **Edit** on a catalog item\n2. Set the **"Display Order"** number\n3. Items with lower numbers appear first\n4. Click **Save**\n\n💡 Use increments of 10 (10, 20, 30) to easily insert items later!`
  },
  {
    keywords: ["image", "item image", "upload image", "photo", "catalog photo", "food photo", "item photo"],
    answer: `**Adding Item Images:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a catalog item\n3. Find the **"Image"** section\n4. Click **Upload** or paste an image URL\n5. Supported: PNG, JPG, WEBP\n6. Click **Save**\n\nImages appear on:\n• Digital catalog — customers see the product photo\n• POS billing — helps staff identify items\n\n💡 Use well-lit, appetizing photos. Square images (1:1) work best!`
  },
  {
    keywords: ["tax percentage", "item tax", "individual tax", "tax per item", "custom tax"],
    answer: `**Individual Item Tax Rates:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a catalog item\n3. Find the **"Tax Percentage"** field\n4. Enter the specific tax rate for this item\n5. Leave empty to use the store's default GST rate\n6. Click **Save**\n\n**How Tax Works:**\n• Store-level GST: Applied to all items (set in Settings)\n• Item-level tax: Overrides store GST for that specific item\n• Bills show tax breakdown automatically\n\n💡 Useful when different items have different GST slabs (5%, 12%, 18%).`
  },
  {
    keywords: ["discount milestone", "auto discount", "order value discount", "spend discount"],
    answer: `**Discount Milestones:**\n\n1. Go to **Promotions** tab\n2. Find **"Discount Milestones"** section\n3. Click **"Add Milestone"**\n4. Set **Threshold Amount** (e.g., ₹500)\n5. Set **Discount Percentage** (e.g., 10%)\n6. Click **Save**\n\n**How It Works:**\n• When a customer's order exceeds the threshold, discount auto-applies\n• Multiple tiers: ₹500 = 5%, ₹1000 = 10%, ₹2000 = 15%\n• Shown to customers on the digital catalog\n• Encourages larger orders\n\n💡 Set 3-4 tiers to motivate customers to spend more!`
  },
  {
    keywords: ["table section", "section", "indoor", "outdoor", "terrace", "area"],
    answer: `**Table Sections:**\n\n1. Go to **Tables** tab\n2. Click **"Add Table"** or edit an existing table\n3. Find the **"Section"** dropdown\n4. Enter section name (e.g., Indoor, Outdoor, Terrace, VIP)\n5. Click **Save**\n\n**Benefits:**\n• Organize tables by physical area\n• Filter tables by section in table overview\n• Easier for staff to locate and manage tables\n• Reservation system shows section info\n\n💡 Common sections: Indoor, Outdoor, Terrace, Private, Bar Area, Rooftop.`
  },
  {
    keywords: ["table capacity", "seating", "seats", "how many seats", "party size"],
    answer: `**Table Capacity:**\n\n1. Go to **Tables** tab\n2. Click **Edit** on a table\n3. Set the **"Capacity"** (number of seats)\n4. Click **Save**\n\n**How It's Used:**\n• Reservations validate party size against capacity\n• Table analytics show occupancy utilization\n• Helps optimize seating during peak hours\n• Customers see available capacity when booking\n\n💡 Set accurate capacity for better reservation management!`
  },
  {
    keywords: ["cancel order", "cancelled", "void order", "delete order"],
    answer: `**Cancelling Orders:**\n\n1. Go to **Orders** tab\n2. Find the order you want to cancel\n3. Click on the order card\n4. Click **"Cancel Order"** button\n5. The order status changes to **Cancelled**\n\n**Important Notes:**\n• Cancelled orders are NOT deleted — they're kept for records\n• Revenue from cancelled orders is excluded from analytics\n• Cash register adjusts automatically\n• You cannot cancel a completed order\n\n💡 Review cancellation reasons to reduce future cancellations.`
  },
  {
    keywords: ["special instruction", "note", "order note", "dietary", "allergy", "customer note"],
    answer: `**Special Instructions & Notes:**\n\n**For Customers (Digital Catalog):**\n• Customers can add notes when placing orders\n• E.g., "Gift wrap", "Deliver after 5 PM", "Size L"\n\n**For Staff (POS):**\n1. While adding items in POS, find the **"Special Instructions"** field\n2. Enter any notes (preferences, delivery notes)\n3. Notes appear on:\n   - Operations Display — staff see special requests\n   - Order Ticket printout\n   - Order details\n\n💡 Always check special instructions before packing the order!`
  },
  {
    keywords: ["store info", "my store", "store details", "store name", "about store"],
    answer: `**Viewing Store Information:**\n\nYour store details are managed in **Settings → General**:\n\n• **Store Name** — Displayed everywhere\n• **Owner Name** — Primary owner details\n• **Email** — Used for login recovery & notifications\n• **Contact Number** — Shown on bills & digital catalog\n• **Address** — Printed on receipts\n• **Tagline** — Shown on digital catalog\n• **Google Maps URL** — Navigation link for customers\n• **WhatsApp Number** — For WhatsApp billing\n• **Store Slug** — Used in all public URLs\n\n💡 Keep all details up-to-date for accurate bills and customer communication!`
  },
  {
    keywords: ["low stock", "stock alert", "inventory alert", "out of stock", "stock warning"],
    answer: `**Low Stock Alerts:**\n\n1. Go to **Inventory** tab\n2. Each item has a **"Low Stock Threshold"**\n3. When stock falls below this number, an alert appears\n4. Items with low stock show a ⚠️ warning badge\n5. Restock by editing the item and updating the quantity\n\n**Auto-Deduction:**\n• When catalog items are linked to inventory, stock deducts on each order\n• Set stock in **Catalog → Edit Item → Stock** field\n• Items auto-mark as "Unavailable" when stock hits 0\n\n💡 Check low stock alerts daily before business hours!`
  },
  {
    keywords: ["second owner", "co-owner", "partner", "additional owner"],
    answer: `**Second Owner / Co-Owner:**\n\n1. Go to **Settings → General**\n2. Scroll to the **Second Owner** section\n3. Enter:\n   - Second Owner Name\n   - Email\n   - Contact Number\n   - WhatsApp Number\n4. Click **Save Settings**\n\n**Why Add a Co-Owner?**\n• Both owners receive important notifications\n• Contact info recorded for business records\n• Useful for partnership businesses\n\n💡 The second owner can use the same admin credentials to log in.`
  },
  {
    keywords: ["whatsapp number", "business whatsapp", "contact whatsapp"],
    answer: `**WhatsApp Number Setup:**\n\nMEDIco uses two WhatsApp numbers:\n\n**1. Business WhatsApp Number:**\n• Go to **Settings → General**\n• Enter in **"Business WhatsApp Number"** field\n• Used for sending bills to customers\n• Must have WhatsApp installed on this number\n\n**2. Store WhatsApp Number:**\n• Displayed on digital catalog for customer inquiries\n• Customers can click to chat directly\n\n💡 Use a dedicated business number, not your personal one!`
  },
  {
    keywords: ["availability", "available", "unavailable", "hide item", "out of catalog", "item status"],
    answer: `**Item Availability:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a catalog item\n3. Toggle **"Available"** ON or OFF\n4. Click **Save**\n\n**When Unavailable:**\n• Item is hidden from the digital catalog\n• Item is grayed out in POS\n• Cannot be added to orders\n• Item is NOT deleted — toggle back anytime\n\n**Auto-Unavailable:**\n• Items with 0 stock auto-mark as unavailable\n• Restock to make available again\n\n💡 Use this for seasonal items or when ingredients run out!`
  },
  {
    keywords: ["category image", "category photo", "category icon"],
    answer: `**Category Images:**\n\n1. Go to **Catalog** tab\n2. Click **Edit** on a category\n3. Upload an image or enter an image URL\n4. Click **Save**\n\nCategory images appear on the digital catalog to help customers browse visually.\n\n💡 Use consistent, high-quality images across all categories for a professional look.`
  },
  {
   keywords: ["clear chat", "reset chat", "delete messages", "new conversation"],
    answer: `**Clearing Chat History:**\n\n• Click the **🗑️ trash icon** at the top of this chat\n• This clears all messages and starts fresh\n• Your store data is NOT affected — only chat history is cleared\n\n💡 Clear chat when switching topics for a cleaner experience!`
  },
  {
    keywords: ["my software", "my softwares", "add software", "delete software", "remove software", "software manager", "linked software", "software url", "open software", "launch software"],
    answer: `**My Softwares (Software Manager):**\n\nThe **My Softwares** tab lets you manage and switch between different software products linked to your store.\n\n**Adding Software:**\n1. Go to **Settings → My Softwares** tab\n2. Click the **"+ Add Software"** button at the top\n3. A dialog will show all available softwares\n4. Click on any software to add it to your store\n5. It will appear on your My Softwares page\n\n**Setting a Custom URL:**\n1. On a software card, click **"Set URL"** or the ✏️ edit icon\n2. Enter the software's web address (e.g., https://your-app.lovable.app)\n3. Click the ✓ checkmark to save\n\n**Opening Software:**\n• Click **"Open"** on any software card with a URL configured\n• It opens in a new browser tab\n• The "Current" badge shows which software you're currently using\n\n**Deleting Software:**\n1. Find the software card you want to remove\n2. Click the 🗑️ **delete icon** (red trash icon) at the bottom\n3. The software is removed from your store\n4. You can re-add it anytime from the Add Software dialog\n\n**Enabling/Disabling:**\n• Use the **toggle switch** on each card to enable or disable a software without removing it\n• Disabled softwares won't appear in your active list\n\n💡 The current app (Store POS) cannot be deleted or disabled — it's always active!\n\n💡 Use this feature to manage multiple business tools from one dashboard!`
  },
  {
    keywords: ["transaction", "transaction history", "all transactions", "subscription transaction", "payment history", "transaction tab"],
    answer: `**Transaction History (Super Admin):**\n\nThe **Transactions** tab shows all subscription payments across stores:\n\n📊 **Summary Cards:**\n• Total Revenue — sum of all approved payments\n• Pending Payments — awaiting verification\n• Total Transactions — complete count\n\n📋 **Transaction Table:**\n• Store name, email, plan type, amount\n• UPI Transaction ID\n• Payment status: Approved ✅, Pending ⏳, Rejected ❌\n• Date & time of each transaction\n\n🔍 **Search & Filter:**\n• Search by store name, email, or UPI ID\n• Filter by payment status (Approved/Pending/Rejected)\n• Use Quick Date Filters: Today, Yesterday, Last 7 Days, This Month, This Year\n• Custom date range with calendar picker\n\n📥 **Export:**\n• Click **"Export CSV"** to download filtered transactions\n• CSV includes all visible columns\n\n💡 Review pending transactions daily to approve or reject promptly!`
  },
  {
    keywords: ["date filter", "quick filter", "filter by date", "custom range", "date range", "today filter", "yesterday filter", "last 7 days", "this month filter", "this year filter"],
    answer: `**Quick Date Filters:**\n\nAvailable on both **Transactions** and **Analytics** tabs:\n\n📅 **Preset Filters:**\n• **Today** — Current day's data\n• **Yesterday** — Previous day only\n• **Last 7 Days** — Past week including today\n• **This Month** — Current month (1st to today)\n• **This Year** — January 1st to today\n\n📆 **Custom Range:**\n1. Click the **calendar icon** button\n2. Select start date on the calendar\n3. Select end date\n4. Data filters automatically after both dates are picked\n\n🔄 **Clear Filter:**\n• Click **"Clear"** to remove date filters and show all data\n\n💡 Use "Last 7 Days" for weekly performance reviews and "This Month" for monthly reports!`
  },
  {
    keywords: ["subscription management", "manage subscription", "approve subscription", "reject subscription", "verify payment"],
    answer: `**Subscription Management (Super Admin):**\n\n1. Go to **Subscriptions** tab in Super Admin\n2. View all subscription requests from stores\n3. Each request shows:\n   - Store name & email\n   - Plan type & duration\n   - Amount & UPI Transaction ID\n   - Payment status\n\n**Actions:**\n• **Approve** — Activates the store's subscription\n• **Reject** — Declines the payment (store stays frozen)\n• Verify UPI Transaction ID before approving\n\n💡 Cross-check UPI Transaction IDs with your bank statement for accuracy!`
  },
  {
    keywords: ["analytics filter", "analytics date", "analytics report", "revenue analytics", "sales analytics", "super admin analytics"],
    answer: `**Analytics with Date Filters:**\n\nThe **Analytics** tab provides insights filtered by date:\n\n📊 **Metrics Available:**\n• Total stores count\n• Active vs expired subscriptions\n• Revenue by plan type\n• New store registrations over time\n\n📅 **Date Filtering:**\n1. Use **Quick Date Filters** at the top\n2. Choose: Today, Yesterday, Last 7 Days, This Month, This Year\n3. Or pick a **Custom Range** with the calendar\n4. All charts and metrics update based on selected dates\n\n📈 **Charts:**\n• Revenue trends\n• Subscription distribution\n• Store growth over time\n\n💡 Compare different date ranges to identify growth trends!`
  },
  {
    keywords: ["csv", "export csv", "download csv", "export transaction", "download transaction"],
    answer: `**Exporting Transactions to CSV:**\n\n1. Go to **Transactions** tab\n2. Apply any filters (date, status, search)\n3. Click the **"Export CSV"** button at the top\n4. A CSV file downloads with all filtered transactions\n\n**CSV Includes:**\n• Store Name & Email\n• Plan Type & Duration\n• Amount\n• Payment Status\n• UPI Transaction ID\n• Transaction Date\n\n💡 Export monthly for your records and tax filing!`
  },
  {
    keywords: ["new store registration", "store registration", "registration request", "pending store", "approve store"],
    answer: `**Store Registration Requests:**\n\n1. Go to **Stores** tab in Super Admin\n2. View all registration requests\n3. Each request shows:\n   - Store name & owner details\n   - Contact info & address\n   - Registration fee & payment status\n   - UPI Transaction ID\n\n**Processing:**\n• Review owner details and payment\n• Approve to create the store\n• Reject with admin notes if needed\n• Store gets auto-created on approval\n\n💡 Verify registration fee payment before approving!`
  },
  {
    keywords: ["upgrade plan", "upgrade subscription", "plan upgrade", "change plan", "switch plan"],
    answer: `**Upgrading Subscription Plans:**\n\nStores can upgrade their subscription:\n\n1. Store admin visits the **Subscription** page\n2. Views available plans with pricing\n3. Selects a higher-tier or longer-duration plan\n4. Makes payment via UPI\n5. Enters UPI Transaction ID\n6. Submits for verification\n\n**Super Admin Side:**\n• Upgrade requests appear in **Transactions** tab\n• Plan type shows the new plan selected\n• Approve to activate the upgraded plan\n• Previous plan end date extends accordingly\n\n💡 Track upgrades in Transactions to see store growth patterns!`
  },
  {
    keywords: ["plan settings", "plan pricing", "configure plans", "add plan", "edit plan"],
    answer: `**Managing Subscription Plans (Super Admin):**\n\n1. Go to **Plans** tab in Super Admin\n2. View all subscription plans\n3. Each plan has:\n   - Plan Name & Key\n   - Plan Tier (Starter / Pro)\n   - Duration (months)\n   - Price\n   - Active/Inactive status\n\n**Registration Fee:**\n• At the top of Plans, you'll see the **Store Registration Fee** card\n• This is the one-time fee charged when a new store is created (default ₹789)\n• Edit the amount and click **Save** to update it instantly\n• The new fee applies to all future store registrations\n\n**Plan Actions:**\n• **Edit** — Update pricing, duration, or description\n• **Toggle Active** — Enable/disable plans\n• Inactive plans won't show to stores\n\n💡 Offer longer-duration plans at discounted rates to encourage commitment!`
  },
  {
    keywords: ["registration fee", "store fee", "create store fee", "789", "store creation fee", "change registration fee", "update registration fee"],
    answer: `**Store Registration Fee:**\n\nEvery new store pays a one-time registration fee when signing up.\n\n**Current Default:** ₹789\n\n**How It Works:**\n1. Store owner fills in the registration form at **/create-store**\n2. Clicks **"Proceed to Payment"**\n3. Sees a checkout page with:\n   - All included features (POS, QR Catalog, Analytics, etc.)\n   - Order summary with the registration fee\n   - Payment options: UPI, Net Banking, or Card\n4. Pays via UPI and enters the **UPI Transaction ID**\n5. Store is created immediately\n6. Payment is verified by Super Admin later\n\n**Changing the Fee (Super Admin):**\n1. Go to **Plans** tab in Super Admin dashboard\n2. Find the **Store Registration Fee** card at the top\n3. Edit the amount (e.g., change ₹789 to ₹999)\n4. Click **Save**\n5. New fee applies to all future registrations instantly\n\n💡 The registration fee includes a 3-month free trial!`
  },
  {
    keywords: ["store checkout", "payment checkout", "store payment", "create store payment", "registration payment"],
    answer: `**Store Creation Payment Checkout:**\n\nWhen a new store owner registers, they go through a payment checkout:\n\n**Step 1 — Fill Form:**\n• Store name, email, contact details\n• Owner information\n• Optional second owner details\n\n**Step 2 — Payment Checkout:**\n• Shows all **included features** (POS, QR Catalog, Analytics, Inventory, etc.)\n• Displays **Order Summary** with registration fee\n• **3 Months Free Trial** included\n• Choose payment method: UPI, Net Banking, or Card\n• Pay via UPI and enter Transaction ID\n\n**Step 3 — Success:**\n• Access Code and Admin Password are displayed\n• Store is active immediately — log in with these credentials\n\n💡 Payment verification happens in the background by Super Admin.`
  },
  {
    keywords: ["payment method store", "upi store creation", "net banking store", "card payment store", "how to pay registration"],
    answer: `**Payment Methods for Store Registration:**\n\nThe store creation checkout offers 3 payment options:\n\n📱 **UPI:**\n• Pay to the displayed UPI ID (SALEzy@upi)\n• Enter the UPI Transaction ID after payment\n• Most popular and fastest method\n\n🏦 **Net Banking:**\n• Transfer to the displayed account\n• Enter the transaction reference number\n\n💳 **Card:**\n• Pay using debit/credit card\n• Enter the transaction ID\n\n**After Payment:**\n1. Enter the Transaction ID in the checkout form\n2. Click **Confirm Payment**\n3. Store is created immediately\n4. Super Admin verifies the payment later\n\n💡 UPI is recommended for instant processing!`
  },
  {
    keywords: ["store frozen", "frozen store", "expired subscription", "store inactive", "store disabled"],
    answer: `**Frozen / Expired Stores:**\n\nA store becomes **frozen** when:\n• Subscription expires\n• Payment is rejected\n• No active subscription exists\n\n**What Happens:**\n• Store admin is redirected to subscription page\n• Digital catalog stays visible to customers\n• No new orders can be placed\n• All data is preserved (not deleted)\n\n**To Reactivate:**\n1. Store admin purchases a new subscription\n2. Makes UPI payment & submits Transaction ID\n3. Super Admin approves the payment\n4. Store is automatically reactivated\n\n💡 Send reminders before subscription expiry to avoid disruption!`
  },
  {
    keywords: ["store hold", "on hold", "pause store", "paused store", "hold store", "freeze temporarily", "is_on_hold", "hold subscription", "pause subscription", "store paused"],
    answer: `**Store Hold (Pause Subscription):**\n\nStore Hold lets a Super Admin temporarily **pause** a store without cancelling its subscription or losing any data. Useful for renovations, seasonal closures, payment disputes, or owner-requested breaks.\n\n**What Happens When a Store is On Hold:**\n• 🔒 A non-dismissible **"Store is on hold"** overlay locks the admin dashboard\n• 🚫 No new orders, POS billing, or settings changes can be made\n• 📅 Subscription & add-on timelines are **paused** — no days are consumed while on hold\n• ⏱️ The hold start time is recorded (\`hold_started_at\`)\n• ✅ All data (catalog, orders, customers, dues, stamps, wallets) is fully preserved\n• 🌐 The customer-facing digital catalog behaviour follows the store's existing access rules\n\n**How It Works Technically:**\n• Controlled by two columns on \`medico_stores\`: \`is_on_hold\` (boolean) and \`hold_started_at\` (timestamp)\n• The dashboard subscribes via realtime — hold/release reflects **instantly** across all open tabs\n• When the hold is released, the held duration is added back to the subscription end date so the store doesn't lose paid days\n\n**Putting a Store On Hold (Super Admin):**\n1. Open **Super Admin → Stores**\n2. Find the store and open its detail panel\n3. Toggle **"Put store on hold"**\n4. Confirm — the overlay appears for that store immediately\n\n**Releasing a Hold:**\n1. Open the same store in Super Admin\n2. Toggle **"Release hold"**\n3. The overlay disappears in real time and the subscription end date is extended by the held duration\n\n**Hold vs Frozen — Key Difference:**\n• **On Hold** = intentional, reversible pause. Timeline is paused. No days lost.\n• **Frozen** = subscription expired or payment rejected. Timeline keeps running. Store must renew to reactivate.\n\n💡 Use Hold for short-term pauses (renovation, holiday). Use subscription expiry/freeze only for non-payment.`
  },
  {

    keywords: ["hello", "hi", "hey", "help", "what can you do", "start", "guide"],
    answer: `👋 **Welcome to BISIONN ASSISTANT!**\n\nI can help you with:\n\n• 📋 **Catalog** – Items, categories, modifiers, variants & combos\n• 🛒 **POS** – Billing, payments & order creation\n• 📦 **Orders** – Track and manage all orders\n• 📊 **Analytics** – Sales reports & insights\n• 🎁 **Promotions** – Promo codes, combos & loyalty rewards\n• ⭐ **Stamp Card** – Digital loyalty stamps & rewards\n• 🏷️ **External Platforms** – online marketplaces\n• 📱 **QR Catalog** – Digital catalog setup & customization\n• 🎨 **Hero Banners** – Promotional banners on digital catalog\n• 🔒 **Catalog Access** – Password, geo-fence & operating hours\n• ⚙️ **Settings** – Store config, themes, UPI, GST & modules\n• 💰 **Cash Register** – Daily cash tracking & reconciliation\n• 💳 **Cash Counters** – Multi-counter billing\n• 🏪 **Multi-Store** – Link & switch between stores (access code + password)\n• 🔐 **Change Password & Security** – Admin password & access code\n• 🖨️ **Order Ticket & Receipts** – Print operations tickets & bills\n• 📄 **Bill Sharing** – Share bills via link or WhatsApp\n• 💳 **Payment Methods** – Cash, UPI, Card & split payments\n• 🚚 **Platform Orders** – online marketplaces\n• 🔔 **Notifications** – Order alerts & sounds\n• 📊 **Export Reports** – Download PDF/Excel reports\n• 🎯 **Bestsellers** – Mark & highlight popular items\n• 🕐 **Operating Hours** – Control catalog visibility\n• 🎫 **Support Tickets** – Raise issues & get help\n• 🔧 **Troubleshooting** – Common issues & fixes\n• 💳 **Transactions** – View all subscription payments & history\n• 📅 **Date Filters** – Filter data by Today, Week, Month, Year or Custom Range\n• 📋 **Subscription Management** – Plans, upgrades & renewals\n• 📥 **CSV Export** – Download transaction & report data\n• 🏪 **Store Registration** – Registration fee, payment checkout & setup\n• 💰 **Registration Fee** – Configure & manage store creation fees\n• 🧩 **My Softwares** – Add, remove, configure & switch between linked software products\n\n📈 **Live Data** – Ask about today's orders, revenue, top items, customers, stock & more!\n\nJust type your question!`
  },
  {
    keywords: ["download", "install", "app", "pwa", "desktop app", "mobile app", "windows app", "mac app", "android app", "ios app", "iphone app", "install app", "download app", "add to home", "home screen"],
    answer: `**Download & Install MEDIco App:**\n\nMEDIco works as a Progressive Web App (PWA) — no app store needed! Install it directly from your browser on any device:\n\n🖥️ **Windows (Chrome/Edge):**\n1. Open MEDIco in Chrome or Edge browser\n2. Click the **install icon (⊕)** in the address bar (top right)\n3. Or click the **3-dot catalog → "Install MEDIco"**\n4. Click **"Install"** in the popup\n5. MEDIco now opens as a standalone desktop app!\n\n🍎 **Mac (Chrome/Safari):**\n1. Open MEDIco in Chrome\n2. Click the **install icon (⊕)** in the address bar\n3. Or go to **3-dot catalog → "Install MEDIco"**\n4. Click **"Install"**\n5. Find it in your Applications or Launchpad\n\n📱 **Android (Chrome):**\n1. Open MEDIco in Chrome browser\n2. Tap the **"Add to Home Screen"** banner (if shown)\n3. Or tap **3-dot catalog → "Add to Home Screen"** or **"Install App"**\n4. Tap **"Install"** or **"Add"**\n5. MEDIco icon appears on your home screen!\n\n🍏 **iOS / iPhone / iPad (Safari):**\n1. Open MEDIco in **Safari** (must be Safari, not Chrome)\n2. Tap the **Share button (⬆️ square with arrow)** at the bottom\n3. Scroll down and tap **"Add to Home Screen"**\n4. Tap **"Add"** in the top right\n5. MEDIco icon appears on your home screen!\n\n✅ **Benefits of Installing:**\n• Opens like a native app (no browser bars)\n• Faster loading & offline support\n• Push notifications for new orders\n• Works just like a regular app\n• No storage wasted — lightweight install\n\n💡 We recommend installing on your billing device for the best POS experience!`
  },
  {
    keywords: ["hero banner", "banner", "catalog banner", "promotional banner", "carousel banner", "festive banner", "homepage banner", "top banner"],
    answer: `**Hero Banners (Digital Catalog):**\n\nAdd rotating promotional banners to the top of your customer-facing digital catalog — perfect for festive offers, new launches, or daily specials.\n\n**Setup (Head Admin):**\n1. Go to **Head Admin → Hero Banners**\n2. Click **"Upload Banner"**\n3. Upload a wide image (recommended 1920×600 px, JPG or PNG)\n4. Set **Display Order** (lower numbers show first)\n5. Toggle **Active** to publish\n6. Save\n\n**What Customers See:**\n• A swipe-able carousel at the very top of the digital catalog\n• Banners auto-rotate every few seconds\n• Tap/click skips between banners\n• Disabled banners are hidden instantly without deletion\n\n**Use Cases:**\n• 🎉 Diwali, Christmas, Valentine's offers\n• 🆕 New catalog launches\n• 💸 Limited-time discounts\n• ⭐ Featured products\n• 📅 Event announcements (sales, new arrivals, etc.)\n\n💡 Use bright, high-contrast images with minimal text — most customers view on mobile screens. Update banners weekly to keep the catalog feeling fresh!`
  },
  {
    keywords: ["due", "dues", "khata", "credit", "udhaar", "udhar", "pay later", "mark due", "clear due", "previous due", "outstanding", "due bill", "due payment", "partial pay", "partial clear", "register due", "add due", "customer due", "due history", "khaata", "khatabook"],
    answer: `**Dues / Khata (Pay Later / Credit Bills):**\n\nLet trusted customers run a tab and pay later — track every paisa across POS, receipt, WhatsApp bill, and order detail.\n\n**Use Cases:**\n• Regular customers who pay weekly/monthly instead of per-bill\n• Office tiffin and corporate accounts with running tabs\n• Walk-ins short on cash — accept partial payment, carry the rest as due\n• Replace paper khata / udhaar registers with a digital, auditable ledger\n\n**Step 1 — Capture the Customer:**\n1. Open the **POS** tab and add items to the cart\n2. Enter the customer's **10-digit phone number** (name is auto-filled if known)\n3. The **Previous Dues** panel appears showing any past outstanding balance\n\n**Step 2 — Choose a Dues Action:**\nThree actions are always available in the dues block:\n\n• **Skip** — Don't touch dues this bill. Just take the bill payment.\n• **Clear All** — Customer pays this bill **+ full previous balance**. CTA becomes \`Pay ₹(bill + previous due)\`.\n• **Partial Clear** — Type any amount in the Partial field to clear part of the old balance. CTA becomes \`Pay ₹(bill + partial)\`. Remaining stays as outstanding.\n• **Mark Due** — Don't take payment for this bill. The full bill amount is added to the customer's outstanding. CTA flips to red \`Due ₹(bill)\`.\n\nYou can combine them — e.g. **Clear All + Mark Due** in the same order clears the old balance and books today's bill as a fresh due.\n\n**Step 3 — Confirm:**\n1. Pick payment method (Cash / UPI / Card) only for the amount being paid now\n2. Click **Confirm**\n3. The toast lists all four numbers: Previous Dues Cleared, Amount Paid Now, New Due, Outstanding After This Bill\n4. For pure **Mark Due** orders, no receipt dialog opens (by design) — the order is saved and visible in Orders\n\n**Where the Dues Block Shows (4 surfaces — always identical):**\n• 🧾 **POS receipt dialog** — printed for the customer\n• 🖨️ **Printable receipt** — paper / thermal copy\n• 💬 **WhatsApp e-bill** at \`/bill/{slug}/{order}\` — customer can re-open anytime\n• 📋 **Order Management → order detail dialog** — for your records\n\nEach surface shows: Previous Dues Cleared, Amount Paid Now, New Due, Outstanding After This Bill.\n\n**Viewing & Following Up on Dues:**\n1. Open **Customers** tab — every customer shows their current outstanding\n2. Open a customer to see full order history and dues timeline\n3. Filter Orders by **On-Khata** badge to see all due-marked bills\n4. Use the audit log (\`medico_dues_audit_log\`) — every clear / partial / mark / due_and_clear is timestamped with the staff name\n\n**Parity Rule (always holds):**\n\`amount_paid = bill_total + previous_dues_cleared - new_due_amount\`\n\`outstanding = max(0, previous_due_balance - cleared + new_due)\`\nIf the math doesn't balance, POS blocks the order with a destructive toast — no bad data ever hits the database.\n\n💡 **Tips:**\n• Always capture the customer's phone — dues are tracked by phone number\n• Use **Partial Clear** for cash flow — collect what they have, carry rest\n• Send the WhatsApp bill — customer sees their own outstanding instantly\n• Combine with **Virtual Wallet** for the opposite flow: customer prepays instead of owing`
  },
  {
    keywords: ["virtual wallet", "wallet", "prepay", "prepaid", "recharge wallet", "wallet recharge", "wallet balance", "deduct wallet", "wallet link", "customer wallet", "digital wallet", "store wallet", "wallet topup", "top up", "wallet payment", "pay from wallet", "wallet history", "wallet transaction", "enable wallet", "wallet addon", "wallet add-on"],
    answer: `**Virtual Wallet (Prepaid Customer Wallets):**\n\nLet customers prepay money into a digital wallet and spend it on every visit — better cash flow for you, faster billing for them, and a private shareable balance link for every customer.\n\n**Use Cases:**\n• Office / corporate accounts pre-load ₹5,000 once and spend over the month\n• Tiffin and meal-plan customers prepay weekly/monthly\n• Run cashback promos: "Recharge ₹1,000, get ₹1,100"\n• Upfront cash flow — you collect money before the customer consumes\n• Faster checkout — no payment step for wallet-paying customers\n• Replaces dues for customers who'd rather pay ahead than owe\n\n**Step 0 — Subscribe to the Add-on:**\nVirtual Wallet is a **paid add-on** sold separately from your main plan.\n1. Go to **Settings → Add-ons** (or click the Virtual Wallet toggle anywhere it's locked)\n2. Pick a duration: **3 months ₹599 • 6 months ₹999 • 12 months ₹1,799**\n3. Pay via Razorpay — wallet unlocks instantly across POS, Customers, and shared links\n\n**Step 1 — Enable the Module:**\n1. Go to **Settings → Modules**\n2. Toggle **Virtual Wallet** ON\n3. Save — the **Wallet** controls appear on every customer profile and inside POS\n\n**Step 2 — Recharge a Customer's Wallet:**\n*(From POS or Customers tab — both work)*\n1. Find or create the customer (name + phone)\n2. Click **Recharge Wallet**\n3. Enter amount and pick payment method (Cash / UPI / Card)\n4. Optionally add a note (e.g. "Diwali cashback offer")\n5. Confirm — balance updates instantly and a transaction row is written\n\n**Step 3 — Pay From Wallet at POS:**\n1. Add items to the cart and enter the customer's phone\n2. If the wallet balance is enough, **Pay From Wallet** appears as a payment method\n3. Click it — the bill total is deducted from the wallet in real time\n4. Receipt shows \`Paid via Wallet ₹X • Wallet Balance After ₹Y\`\n5. Insufficient balance? POS blocks the deduction and asks for top-up or another method\n\n**Step 4 — Share the Customer Wallet Link:**\nEvery customer gets a **unique private wallet URL** (e.g. \`/wallet/{customer-id}\`):\n• Customer sees live balance, full recharge history, and deduction history\n• Share the link via WhatsApp — they can re-open it anytime, no login\n• Link is unique per customer — safe to share individually\n\n**Refunds:**\n• If you cancel a wallet-paid order, use **Refund to Wallet** — amount is credited back instantly with a \`refund\` transaction type\n\n**Where Wallet Data Shows:**\n• 💼 **Customers tab** — current balance + Recharge / Deduct / Refund buttons\n• 🧾 **POS** — Pay From Wallet option + balance preview\n• 🔗 **Customer Wallet link** — public, shareable, customer-facing\n• 📊 **Analytics** — wallet recharges count as collected revenue\n• 🧮 **Cash Register** — wallet recharges by method (Cash/UPI/Card) flow into the daily register\n\n**Safety (built-in):**\n• Every recharge / deduction / refund is row-locked at the DB level — no race conditions, no double spend\n• Insufficient balance is rejected at the database, not just the UI\n• Every transaction stores: amount, type, balance_after, order_id (if any), payment method, note, and staff name\n• Realtime sync — balance updates on every device the moment a transaction is written\n\n**Advantages over Dues / Khata:**\n• ✅ You're paid **before** the meal, not after\n• ✅ No follow-ups, no collection calls\n• ✅ Encourages bigger top-ups (offer 5–10% bonus on recharges)\n• ✅ Customer feels invested — comes back to use their balance\n\n💡 **Tips:**\n• Pair Wallet with a **cashback promo** ("Recharge ₹2,000, get ₹2,200") to drive top-ups\n• Print the wallet link / QR on receipts so customers can check balance themselves\n• Use **Recharge from POS** during slow hours — staff has time to pitch the offer\n• Combine with **Membership** for the ultimate VIP tier (member discount + wallet bonus)\n• If a customer asks to close their account, refund their remaining balance with the Refund button — it's logged and auditable`
  },
];

// Data query patterns — these fetch live store data
type DataQuery = {
  keywords: string[];
  fetch: (storeId: string, cs: string) => Promise<string>;
};

const DATA_QUERIES: DataQuery[] = [
  {
    keywords: ["today order", "today's order", "orders today", "how many orders", "today sales", "today revenue", "today's revenue", "today's sales"],
    fetch: async (storeId: string, cs: string) => {
      const today = new Date().toISOString().split("T")[0];
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("id, total_amount, status, order_type, payment_method").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", `${today}T00:00:00`)
        .lte("created_at", `${today}T23:59:59`);

      if (error || !orders) return "❌ Could not fetch today's orders. Please try again.";
      if (orders.length === 0) return "📭 **No orders today yet.**\n\nOnce customers start ordering, you'll see the data here!";

      const total = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      const pending = orders.filter((o) => o.status === "pending").length;
      const completed = orders.filter((o) => o.status === "completed").length;
      const preparing = orders.filter((o) => o.status === "preparing").length;
      const cancelled = orders.filter((o) => o.status === "cancelled").length;
      const dineIn = orders.filter((o) => o.order_type === "dine_in").length;
      const takeaway = orders.filter((o) => o.order_type === "takeaway").length;
      const delivery = orders.filter((o) => o.order_type === "delivery").length;

      return `📊 **Today's Orders Summary**\n\n` +
        `🧾 Total Orders: **${orders.length}**\n` +
        `💰 Total Revenue: **${cs}${total.toLocaleString("en-IN")}**\n` +
        `📦 Avg Order Value: **${cs}${Math.round(total / orders.length).toLocaleString("en-IN")}**\n\n` +
        `**By Status:**\n` +
        `• ⏳ Pending: ${pending}\n` +
        `• 🍳 Preparing: ${preparing}\n` +
        `• ✅ Completed: ${completed}\n` +
        (cancelled > 0 ? `• ❌ Cancelled: ${cancelled}\n` : "") +
        `\n**By Type:**\n` +
        `• 🪑 In-Store: ${dineIn}\n` +
        `• 🛍️ Takeaway: ${takeaway}\n` +
        `• 🚗 Delivery: ${delivery}`;
    },
  },
  {
    keywords: ["top selling", "best selling", "popular item", "top item", "most ordered", "bestseller"],
    fetch: async (storeId: string, cs: string) => {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString();
      const { data: items, error } = await supabase
        .from("medico_order_items")
        .select("item_name, quantity, order_id, total_price")
        .gte("created_at", thirtyDaysAgo);

      if (error || !items) return "❌ Could not fetch top-selling items. Please try again.";

      // Filter by store - get order ids for this store
      const { data: storeOrders } = await supabase
        .from("medico_orders")
        .select("id").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", thirtyDaysAgo);

      if (!storeOrders || storeOrders.length === 0) return "📭 **No orders in the last 30 days** to determine top sellers.";

      const orderIds = new Set(storeOrders.map((o) => o.id));
      const storeItems = items.filter((i) => orderIds.has(i.order_id));

      if (storeItems.length === 0) return "📭 **No item data available** for the last 30 days.";

      // Aggregate
      const agg: Record<string, { qty: number; revenue: number }> = {};
      for (const item of storeItems) {
        if (!agg[item.item_name]) agg[item.item_name] = { qty: 0, revenue: 0 };
        agg[item.item_name].qty += item.quantity;
        agg[item.item_name].revenue += Number(item.total_price || 0);
      }

      const sorted = Object.entries(agg).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);

      let result = `🏆 **Top Selling Items (Last 30 Days)**\n\n`;
      sorted.forEach(([name, data], i) => {
        const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}.`;
        result += `${medal} **${name}** — ${data.qty} sold (${cs}${data.revenue.toLocaleString("en-IN")})\n`;
      });

      return result;
    },
  },
  {
    keywords: ["total customer", "how many customer", "customer count", "customer summary"],
    fetch: async (storeId: string, cs: string) => {
      const { data: customers, error } = await supabase
        .from("medico_customers")
        .select("id, name, total_orders, total_spent, is_vip, loyalty_points")
        .eq("store_id", storeId)
        .order("total_spent", { ascending: false });

      if (error || !customers) return "❌ Could not fetch customer data. Please try again.";
      if (customers.length === 0) return "📭 **No customers recorded yet.**\n\nEnable customer details in Settings → Modules to start tracking.";

      const vipCount = customers.filter((c) => c.is_vip).length;
      const totalSpent = customers.reduce((s, c) => s + Number(c.total_spent || 0), 0);
      const totalOrders = customers.reduce((s, c) => s + Number(c.total_orders || 0), 0);
      const top5 = customers.slice(0, 5);

      let result = `👥 **Customer Summary**\n\n` +
        `• Total Customers: **${customers.length}**\n` +
        `• VIP Customers: **${vipCount}**\n` +
        `• Total Revenue from Customers: **${cs}${totalSpent.toLocaleString("en-IN")}**\n` +
        `• Total Orders: **${totalOrders}**\n\n` +
        `🌟 **Top 5 Customers by Spending:**\n`;

      top5.forEach((c, i) => {
        result += `${i + 1}. **${c.name}** — ${cs}${Number(c.total_spent || 0).toLocaleString("en-IN")} (${c.total_orders || 0} orders)${c.is_vip ? " ⭐ VIP" : ""}\n`;
      });

      return result;
    },
  },
  {
    keywords: ["catalog count", "how many item", "catalog summary", "total item", "catalog overview"],
    fetch: async (storeId: string, cs: string) => {
      const [{ data: categories }, { data: items }] = await Promise.all([
        supabase.from("medico_catalog_categories").select("id, name").eq("store_id", storeId),
        supabase.from("medico_catalog_items").select("id, name, price, is_available, is_bestseller, is_vegetarian, category_id").eq("store_id", storeId),
      ]);

      if (!categories || !items) return "❌ Could not fetch catalog data. Please try again.";
      if (items.length === 0) return "📭 **No catalog items yet.**\n\nGo to the Catalog tab to start adding items.";

      const available = items.filter((i) => i.is_available);
      const unavailable = items.filter((i) => !i.is_available);
      const veg = items.filter((i) => i.is_vegetarian);
      const bestsellers = items.filter((i) => i.is_bestseller);
      const avgPrice = items.reduce((s, i) => s + Number(i.price), 0) / items.length;

      let result = `📋 **Catalog Summary**\n\n` +
        `• Total Categories: **${categories.length}**\n` +
        `• Total Items: **${items.length}**\n` +
        `• 🟢 Available: **${available.length}**\n` +
        `• 🔴 Unavailable: **${unavailable.length}**\n` +
        `• 🥬 Vegetarian: **${veg.length}**\n` +
        `• 🔥 Bestsellers: **${bestsellers.length}**\n` +
        `• 💰 Avg Price: **${cs}${Math.round(avgPrice)}**\n\n` +
        `**Categories:**\n`;

      for (const cat of categories) {
        const catItems = items.filter((i) => i.category_id === cat.id);
        result += `• ${cat.name} — ${catItems.length} items\n`;
      }

      return result;
    },
  },
  {
    keywords: ["pending order", "waiting order", "unfinished order"],
    fetch: async (storeId: string, cs: string) => {
      const today = new Date().toISOString().split("T")[0];
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("order_number, customer_name, total_amount, order_type, created_at, status").neq("status", "deleted")
        .eq("store_id", storeId)
        .in("status", ["pending", "preparing"])
        .gte("created_at", `${today}T00:00:00`)
        .order("created_at", { ascending: true });

      if (error || !orders) return "❌ Could not fetch pending orders.";
      if (orders.length === 0) return "✅ **No pending orders right now!** All caught up.";

      let result = `⏳ **Pending & Preparing Orders (${orders.length})**\n\n`;
      orders.forEach((o) => {
        const time = new Date(o.created_at).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
        const type = o.order_type === "dine_in" ? "🪑" : o.order_type === "takeaway" ? "🛍️" : "🚗";
        const status = o.status === "pending" ? "⏳" : "🍳";
        result += `${status} **#${o.order_number}** ${type} — ${cs}${Number(o.total_amount).toLocaleString("en-IN")}${o.customer_name ? ` (${o.customer_name})` : ""} — ${time}\n`;
      });

      return result;
    },
  },
  {
    keywords: ["cash register today", "cash summary", "cash status", "register status"],
    fetch: async (storeId: string, cs: string) => {
      const today = new Date().toISOString().split("T")[0];
      const { data: registers, error } = await supabase
        .from("medico_cash_register")
        .select("*")
        .eq("store_id", storeId)
        .eq("date", today);

      if (error || !registers) return "❌ Could not fetch cash register data.";
      if (registers.length === 0) return "📭 **No cash register opened today.**\n\nGo to Cash Register to set your opening balance.";

      let result = `💰 **Cash Register — Today**\n\n`;
      registers.forEach((r) => {
        result += `**${r.counter_name}**${r.cashier_name ? ` (${r.cashier_name})` : ""}\n` +
          `• Opening: ${cs}${Number(r.opening_balance).toLocaleString("en-IN")}\n` +
          `• Cash Sales: ${cs}${Number(r.cash_sales || 0).toLocaleString("en-IN")}\n` +
          `• UPI Sales: ${cs}${Number(r.upi_sales || 0).toLocaleString("en-IN")}\n` +
          `• Card Sales: ${cs}${Number(r.card_sales || 0).toLocaleString("en-IN")}\n` +
          `• Cash In: ${cs}${Number(r.cash_in || 0).toLocaleString("en-IN")} | Cash Out: ${cs}${Number(r.cash_out || 0).toLocaleString("en-IN")}\n` +
          (r.closed_at ? `• ✅ Closed | Actual Cash: ${cs}${Number(r.actual_cash || 0).toLocaleString("en-IN")}${r.difference ? ` | Diff: ${cs}${Number(r.difference).toLocaleString("en-IN")}` : ""}\n` : `• 🟢 **Open**\n`) +
          `\n`;
      });

      return result;
    },
  },
  {
    keywords: ["store name", "my store", "store info", "store detail", "what is my store", "which store"],
    fetch: async (storeId: string, cs: string) => {
      const { data: store, error } = await supabase
        .from("medico_stores")
        .select("name, address, email, contact_number, owner_name, currency, slug, tagline")
        .eq("id", storeId)
        .single();

      if (error || !store) return "❌ Could not fetch store info.";

      let result = `🏪 **Your Store Info**\n\n` +
        `• Store Name: **${store.name}**\n`;
      if (store.tagline) result += `• Tagline: ${store.tagline}\n`;
      if (store.owner_name) result += `• Owner: **${store.owner_name}**\n`;
      if (store.email) result += `• Email: ${store.email}\n`;
      if (store.contact_number) result += `• Contact: ${store.contact_number.replace(/\d(?=\d{4})/g, "X")}\n`;
      if (store.address) result += `• Address: ${store.address}\n`;
      if (store.currency) result += `• Currency: ${store.currency}\n`;
      if (store.slug) result += `• Catalog Link: /catalog/${store.slug}`;

      return result;
    },
  },
  {
    keywords: ["week revenue", "this week", "weekly sales", "weekly revenue", "week order", "this week order"],
    fetch: async (storeId: string, cs: string) => {
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      const weekStartStr = weekStart.toISOString().split("T")[0];
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("id, total_amount, status, created_at").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", `${weekStartStr}T00:00:00`);

      if (error || !orders) return "❌ Could not fetch weekly data.";
      if (orders.length === 0) return "📭 **No orders this week yet.**";

      const total = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      const completed = orders.filter((o) => o.status === "completed").length;
      const dayMap: Record<string, { count: number; revenue: number }> = {};
      const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      for (const o of orders) {
        const d = dayNames[new Date(o.created_at).getDay()];
        if (!dayMap[d]) dayMap[d] = { count: 0, revenue: 0 };
        dayMap[d].count++;
        dayMap[d].revenue += Number(o.total_amount || 0);
      }

      let result = `📅 **This Week's Summary**\n\n` +
        `• Total Orders: **${orders.length}**\n` +
        `• Total Revenue: **${cs}${total.toLocaleString("en-IN")}**\n` +
        `• Completed: **${completed}**\n` +
        `• Avg Order: **${cs}${Math.round(total / orders.length).toLocaleString("en-IN")}**\n\n` +
        `**Day-wise Breakdown:**\n`;

      for (const day of dayNames) {
        if (dayMap[day]) {
          result += `• ${day}: ${dayMap[day].count} orders — ${cs}${dayMap[day].revenue.toLocaleString("en-IN")}\n`;
        }
      }
      return result;
    },
  },
  {
    keywords: ["month revenue", "this month", "monthly sales", "monthly revenue", "month order", "last month"],
    fetch: async (storeId: string, cs: string) => {
      const now = new Date();
      const targetMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const nextMonth = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 1);
      const monthName = targetMonth.toLocaleString("en-IN", { month: "long", year: "numeric" });

      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("id, total_amount, status").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", targetMonth.toISOString())
        .lt("created_at", nextMonth.toISOString());

      if (error || !orders) return "❌ Could not fetch monthly data.";
      if (orders.length === 0) return `📭 **No orders in ${monthName}.**`;

      const total = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      const completed = orders.filter((o) => o.status === "completed").length;

      return `📅 **${monthName} Summary**\n\n` +
        `• Total Orders: **${orders.length}**\n` +
        `• Total Revenue: **${cs}${total.toLocaleString("en-IN")}**\n` +
        `• Completed: **${completed}**\n` +
        `• Avg Order: **${cs}${Math.round(total / orders.length).toLocaleString("en-IN")}**`;
    },
  },
  {
    keywords: ["recent order", "last order", "last 5 order", "latest order", "show order"],
    fetch: async (storeId: string, cs: string) => {
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("order_number, customer_name, total_amount, order_type, status, payment_method, created_at").neq("status", "deleted")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(5);

      if (error || !orders) return "❌ Could not fetch recent orders.";
      if (orders.length === 0) return "📭 **No orders found.**";

      let result = `🧾 **Last ${orders.length} Orders**\n\n`;
      orders.forEach((o) => {
        const time = new Date(o.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
        const type = o.order_type === "dine_in" ? "🪑" : o.order_type === "takeaway" ? "🛍️" : "🚗";
        const statusIcon = o.status === "completed" ? "✅" : o.status === "pending" ? "⏳" : o.status === "preparing" ? "🍳" : o.status === "cancelled" ? "❌" : "📦";
        result += `${statusIcon} **#${o.order_number}** ${type} — ${cs}${Number(o.total_amount).toLocaleString("en-IN")}${o.customer_name ? ` (${o.customer_name})` : ""}\n   ${o.payment_method || "N/A"} • ${time}\n\n`;
      });
      return result;
    },
  },
  {
    keywords: ["payment breakdown", "payment method", "upi vs cash", "how much upi", "how much cash", "payment summary"],
    fetch: async (storeId: string, cs: string) => {
      const today = new Date().toISOString().split("T")[0];
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("payment_method, total_amount").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", `${today}T00:00:00`)
        .lte("created_at", `${today}T23:59:59`);

      if (error || !orders) return "❌ Could not fetch payment data.";
      if (orders.length === 0) return "📭 **No orders today** to show payment breakdown.";

      const byMethod: Record<string, { count: number; total: number }> = {};
      for (const o of orders) {
        const method = o.payment_method || "Not specified";
        if (!byMethod[method]) byMethod[method] = { count: 0, total: 0 };
        byMethod[method].count++;
        byMethod[method].total += Number(o.total_amount || 0);
      }

      const grandTotal = orders.reduce((s, o) => s + Number(o.total_amount || 0), 0);
      let result = `💳 **Today's Payment Breakdown**\n\n` +
        `Total: **${cs}${grandTotal.toLocaleString("en-IN")}** from **${orders.length}** orders\n\n`;

      const icons: Record<string, string> = { cash: "💵", upi: "📱", card: "💳", online: "🌐" };
      Object.entries(byMethod).sort((a, b) => b[1].total - a[1].total).forEach(([method, data]) => {
        const icon = icons[method.toLowerCase()] || "💰";
        const pct = Math.round((data.total / grandTotal) * 100);
        result += `${icon} **${method}**: ${cs}${data.total.toLocaleString("en-IN")} (${data.count} orders, ${pct}%)\n`;
      });
      return result;
    },
  },
  {
    keywords: ["low stock", "out of stock", "stock alert", "stock warning", "running low"],
    fetch: async (storeId: string, cs: string) => {
      const { data: items, error } = await supabase
        .from("medico_catalog_items")
        .select("name, stock, is_available")
        .eq("store_id", storeId)
        .not("stock", "is", null)
        .order("stock", { ascending: true });

      if (error || !items) return "❌ Could not fetch stock data.";
      if (items.length === 0) return "📭 **No items have stock tracking enabled.**\n\nEnable stock tracking in Catalog → Edit Item → Stock field.";

      const outOfStock = items.filter((i) => Number(i.stock) <= 0);
      const low = items.filter((i) => Number(i.stock) > 0 && Number(i.stock) <= 5);
      const ok = items.filter((i) => Number(i.stock) > 5);

      let result = `📦 **Stock Status**\n\n` +
        `• Tracked Items: **${items.length}**\n` +
        `• 🔴 Out of Stock: **${outOfStock.length}**\n` +
        `• 🟡 Low (≤5): **${low.length}**\n` +
        `• 🟢 OK: **${ok.length}**\n`;

      if (outOfStock.length > 0) {
        result += `\n**🔴 Out of Stock:**\n`;
        outOfStock.forEach((i) => { result += `• ${i.name}\n`; });
      }
      if (low.length > 0) {
        result += `\n**🟡 Low Stock:**\n`;
        low.forEach((i) => { result += `• ${i.name} — ${i.stock} left\n`; });
      }
      return result;
    },
  },
  {
    keywords: ["active promo", "active promotion", "promo code", "active coupon", "show promo", "show promotion"],
    fetch: async (storeId: string, cs: string) => {
      const { data: promos, error } = await supabase
        .from("medico_promo_codes")
        .select("code, description, discount_type, discount_value, min_order_value, max_discount, usage_limit, used_count, valid_until, is_active")
        .eq("store_id", storeId)
        .eq("is_active", true);

      if (error || !promos) return "❌ Could not fetch promotions.";
      if (promos.length === 0) return "📭 **No active promotions.**\n\nGo to Promotions tab to create one.";

      let result = `🎟️ **Active Promo Codes (${promos.length})**\n\n`;
      promos.forEach((p) => {
        const discount = p.discount_type === "percentage" ? `${p.discount_value}% off` : `${cs}${p.discount_value} off`;
        const expiry = p.valid_until ? new Date(p.valid_until).toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) : "No expiry";
        result += `🏷️ **${p.code}** — ${discount}\n` +
          `   ${p.description || ""}\n` +
          `   Min order: ${cs}${p.min_order_value || 0}${p.max_discount ? ` | Max off: ${cs}${p.max_discount}` : ""}\n` +
          `   Used: ${p.used_count || 0}${p.usage_limit ? `/${p.usage_limit}` : ""} | Expires: ${expiry}\n\n`;
      });
      return result;
    },
  },
  {
    keywords: ["today reservation", "reservation today", "booking today", "any reservation", "upcoming reservation", "reservation", "reservations", "show reservation", "my reservation"],
    fetch: async (storeId: string, cs: string) => {
      const today = new Date().toISOString().split("T")[0];
      const { data: reservations, error } = await supabase
        .from("medico_table_reservations")
        .select("customer_name, customer_phone, party_size, reservation_time, status, notes, table_id")
        .eq("store_id", storeId)
        .eq("reservation_date", today)
        .order("reservation_time", { ascending: true });

      if (error || !reservations) return "❌ Could not fetch reservations.";
      if (reservations.length === 0) return "📭 **No reservations for today.**";

      const confirmed = reservations.filter((r) => r.status === "confirmed").length;
      const cancelled = reservations.filter((r) => r.status === "cancelled").length;

      let result = `📅 **Today's Reservations (${reservations.length})**\n\n` +
        `• Confirmed: **${confirmed}** | Cancelled: **${cancelled}**\n\n`;

      reservations.forEach((r) => {
        const statusIcon = r.status === "confirmed" ? "✅" : r.status === "cancelled" ? "❌" : "⏳";
        result += `${statusIcon} **${r.customer_name}** — ${r.party_size} guests @ ${r.reservation_time}\n` +
          (r.customer_phone ? `   📞 ${r.customer_phone.replace(/\d(?=\d{4})/g, "X")}\n` : "") +
          (r.notes ? `   📝 ${r.notes}\n` : "") + `\n`;
      });
      return result;
    },
  },
  {
    keywords: ["subscription status", "my plan", "plan expire", "when expire", "subscription expire", "current plan", "my subscription", "show subscription", "show plan", "what is my plan"],
    fetch: async (storeId: string, cs: string) => {
      // Fetch current subscription
      const { data: subs, error } = await supabase
        .from("medico_store_subscriptions")
        .select("plan_type, start_date, end_date, payment_status, amount")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false })
        .limit(1);

      // Fetch dynamic plan prices
      const { data: dbPlans } = await supabase
        .from("medico_subscription_plans")
        .select("plan_key, price, duration_months, plan_tier")
        .eq("is_active", true);

      if (error || !subs) return "❌ Could not fetch subscription data.";
      if (subs.length === 0) return "📭 **No subscription found.**\n\nPlease subscribe to a plan to keep your store active.\n\n💡 We recommend the **Pro 12-month plan** for maximum features and savings!";

      const sub = subs[0];
      const endDate = sub.end_date ? new Date(sub.end_date) : null;
      const now = new Date();
      const isExpired = endDate && endDate < now;
      const daysLeft = endDate ? Math.ceil((endDate.getTime() - now.getTime()) / 86400000) : null;
      const isStarter = sub.plan_type.startsWith("starter") || !sub.plan_type.startsWith("pro");
      const tierName = sub.plan_type.startsWith("pro") ? "🟣 Pro" : "🟢 Starter";

      let result = `📋 **Your Subscription Status**\n\n` +
        `• Plan: **${tierName}**\n` +
        `• Duration: **${sub.plan_type.replace("starter_", "").replace("pro_", "")} months**\n` +
        `• Amount Paid: **${Number(sub.amount) === 0 ? "FREE (Trial)" : `${cs}${Number(sub.amount).toLocaleString("en-IN")}`}**\n` +
        `• Payment: **${sub.payment_status}**\n` +
        `• Start: ${new Date(sub.start_date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}\n`;

      if (endDate) {
        result += `• Expires: ${endDate.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}\n`;
        if (isExpired) {
          result += `\n⚠️ **Your plan has expired!** Please renew immediately to continue using all features.`;
        } else if (daysLeft !== null && daysLeft <= 28) {
          result += `\n🔶 **Only ${daysLeft} days remaining!** Renew soon to avoid service interruption.`;
        } else {
          result += `\n✅ **${daysLeft} days remaining**`;
        }
      }

      // Show available plans with dynamic pricing
      if (dbPlans && dbPlans.length > 0) {
        const starterPlans = dbPlans.filter(p => p.plan_tier === "starter").sort((a, b) => a.duration_months - b.duration_months);
        const proPlans = dbPlans.filter(p => p.plan_tier === "pro").sort((a, b) => a.duration_months - b.duration_months);

        result += `\n\n📦 **Available Plans:**\n\n`;
        if (starterPlans.length > 0) {
          result += `**🟢 Starter:**\n`;
          starterPlans.forEach(p => {
            result += `• ${p.duration_months} months — ${cs}${p.price.toLocaleString("en-IN")} (${cs}${Math.round(p.price / p.duration_months)}/mo)\n`;
          });
        }
        if (proPlans.length > 0) {
          result += `\n**🟣 Pro:**\n`;
          proPlans.forEach(p => {
            const tag = p.plan_key === "pro_12" ? " ⭐ Best Value" : "";
            result += `• ${p.duration_months} months — ${cs}${p.price.toLocaleString("en-IN")} (${cs}${Math.round(p.price / p.duration_months)}/mo)${tag}\n`;
          });
        }
      }


      return result;
    },
  },
  {
    keywords: ["active combo", "show combo", "combo list", "my combo"],
    fetch: async (storeId: string, cs: string) => {
      const { data: combos, error } = await supabase
        .from("medico_combos")
        .select("name, description, price, original_price, is_active, valid_until")
        .eq("store_id", storeId)
        .eq("is_active", true);

      if (error || !combos) return "❌ Could not fetch combos.";
      if (combos.length === 0) return "📭 **No active combos.**\n\nGo to Catalog → Combos to create one.";

      let result = `🍱 **Active Combos (${combos.length})**\n\n`;
      combos.forEach((c) => {
        const savings = c.original_price ? ` (Save ${cs}${Number(c.original_price) - Number(c.price)})` : "";
        const expiry = c.valid_until ? ` | Until: ${new Date(c.valid_until).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}` : "";
        result += `🎯 **${c.name}** — ${cs}${Number(c.price).toLocaleString("en-IN")}${savings}${expiry}\n` +
          (c.description ? `   ${c.description}\n` : "") + `\n`;
      });
      return result;
    },
  },
  {
    keywords: ["peak hour", "busy hour", "busiest hour", "rush hour", "busy time"],
    fetch: async (storeId: string, cs: string) => {
      const sevenDaysAgo = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data: orders, error } = await supabase
        .from("medico_orders")
        .select("created_at").neq("status", "deleted")
        .eq("store_id", storeId)
        .gte("created_at", sevenDaysAgo);

      if (error || !orders) return "❌ Could not fetch order timing data.";
      if (orders.length === 0) return "📭 **No orders in the last 7 days** to analyze peak hours.";

      const hourMap: Record<number, number> = {};
      for (const o of orders) {
        const hour = new Date(o.created_at).getHours();
        hourMap[hour] = (hourMap[hour] || 0) + 1;
      }

      const sorted = Object.entries(hourMap).sort((a, b) => Number(b[1]) - Number(a[1]));
      const peakHour = Number(sorted[0][0]);
      const formatHour = (h: number) => `${h % 12 || 12}${h < 12 ? "AM" : "PM"}`;

      let result = `⏰ **Peak Hours (Last 7 Days)**\n\n` +
        `🔥 Busiest Hour: **${formatHour(peakHour)}–${formatHour(peakHour + 1)}** (${sorted[0][1]} orders)\n\n` +
        `**Hourly Breakdown (Top 8):**\n`;

      sorted.slice(0, 8).forEach(([hour, count]) => {
        const h = Number(hour);
        const bar = "█".repeat(Math.min(Math.round((count / Number(sorted[0][1])) * 10), 10));
        result += `${formatHour(h).padStart(4)}–${formatHour(h + 1).padEnd(4)} ${bar} ${count}\n`;
      });

      return result;
    },
  },
];

const PHARMACY_KEYWORDS: Record<string, { keywords: string[]; suggestedQuestion: string }> = {
  "add-medicine": {
    keywords: [
      "add medicine", "new medicine", "create medicine", "medicine entry", "add tablet",
      "add strip", "packing", "strip of 10", "loose tablet", "manufacturer", "rack location",
      "rack", "mfg date", "expiry date", "batch number", "add multiple medicine", "add many medicine",
      "add item", "how to add item", "how to add medicine",
    ],
    suggestedQuestion: "How to add a new medicine or item?",
  },
  "add-stock": {
    keywords: [
      "add stock", "restock", "receive stock", "new batch", "purchase stock", "stock inward",
      "stock movement", "stock movements", "refill stock", "add medicine stock", "merge batch",
      "add inventory", "how to add inventory",
    ],
    suggestedQuestion: "How to add inventory or restock?",
  },
  "unique-items": {
    keywords: [
      "unique item", "unique items", "add unique item", "how to add unique item",
      "unique item listing", "unique sku", "serial item",
    ],
    suggestedQuestion: "How to add and view a unique item?",
  },
  "balance-sheet": {
    keywords: ["balance sheet", "assets", "liabilities", "equity", "financial position"],
    suggestedQuestion: "What does the Balance Sheet show?",
  },
  "gst-reports": {
    keywords: ["gst report", "gst reports", "gstr 1", "gstr 3b", "hsn summary", "gst return"],
    suggestedQuestion: "How do GST Reports work?",
  },
  "pnl-statement": {
    keywords: ["profit and loss", "pnl", "p&l", "net profit", "gross profit"],
    suggestedQuestion: "How does the Profit & Loss statement work?",
  },
  "purchase-returns": {
    keywords: ["purchase return", "debit note", "return to vendor", "supplier return"],
    suggestedQuestion: "How to record Purchase Returns (Debit Notes)?",
  },
  "gstr-2b": {
    keywords: ["gstr 2b", "gstr-2b", "2b matching", "gstr2b"],
    suggestedQuestion: "How to reconcile GSTR-2B?",
  },
  "itc-reversal": {
    keywords: ["itc reversal", "rule 42", "rule 43", "reverse itc"],
    suggestedQuestion: "How does ITC Reversal work?",
  },
  "expenses": {
    keywords: ["expense", "expenses", "operational expense", "vendor", "vendors", "expense analytics"],
    suggestedQuestion: "How to manage Expenses and Vendors?",
  },
  "near-expiry": {
    keywords: [
      "near expiry", "expiring soon", "expiry alert", "expired batch", "expired medicine",
      "batch expiry", "expiring medicine", "check expiry", "expiry list", "15 30 60 90 days",
    ],
    suggestedQuestion: "How to check near expiry medicines?",
  },
  "low-stock": {
    keywords: [
      "minimum stock", "min stock", "reorder level", "low stock threshold", "set minimum stock",
      "low stock setup", "how to set low stock",
    ],
    suggestedQuestion: "How to set up low stock alerts?",
  },
  "stock-out": {
    keywords: [
      "stock out", "batch stock out", "remove stock", "remove expired", "damaged stock",
      "return to supplier", "stock out history", "stock out slip", "write off stock",
    ],
    suggestedQuestion: "How to do batch stock out?",
  },
  "dead-stock": {
    keywords: [
      "dead stock", "slow moving", "slow moving stock", "unsold medicine", "not selling",
      "non moving stock", "inactive stock", "stuck stock", "no sales 30 60 90",
    ],
    suggestedQuestion: "How to check dead or slow-moving stock?",
  },
  "drug-license": {
    keywords: [
      "drug license", "drug license number", "dl number", "dl no", "license number",
      "pharmacy license", "chemist license", "license on bill", "license on receipt",
    ],
    suggestedQuestion: "How to add Drug License Number?",
  },
  "medicine-search": {
    keywords: [
      "medicine suggestion", "medicine suggestions", "medicine name suggestion", "medicine autofill",
      "medicine list", "3 lakh medicine", "medicine search", "substitute", "medicine substitute",
      "medicine info", "composition", "side effects", "fefo", "first expiry first out",
    ],
    suggestedQuestion: "How do medicine suggestions & substitutes work?",
  },
};

function formatGuideSectionAnswer(section: GuideSection): string {
  const parts: string[] = [`**${section.title}**\n\n${section.description}`];
  for (const sg of section.subGuides) {
    const steps = sg.steps.map((s, idx) => `${idx + 1}. ${s}`).join("\n");
    parts.push(`**${sg.tab}:**\n${steps}`);
  }
  if (section.tips && section.tips.length > 0) {
    parts.push(`💡 **Tips:**\n${section.tips.map((t) => `• ${t}`).join("\n")}`);
  }
  return parts.join("\n\n");
}

type AssistantPayload =
  | { type: "module"; resolve: () => string }
  | { type: "knowledge"; resolve: (cs: string) => Promise<string> | string }
  | { type: "data"; fetch: (storeId: string, cs: string) => Promise<string> };

function extractTitleFromAnswer(answer: string | ((cs: string) => Promise<string>), fallback: string): string {
  if (typeof answer !== "string") return fallback;
  const match = answer.match(/\*\*([^*]+)\*\*/);
  return match ? match[1].replace(/:$/, "").trim() : fallback;
}

const ASSISTANT_CANDIDATES: MatchCandidate<AssistantPayload>[] = [
  // 1. Shared Settings Module Knowledge
  ...settingsModuleKnowledge.map((mod): MatchCandidate<AssistantPayload> => ({
    id: `module:${mod.id}`,
    keywords: mod.keywords,
    title: mod.title,
    summary: mod.purpose,
    suggestedQuestion: `How to use ${mod.title}?`,
    kind: "module",
    payload: { type: "module", resolve: () => settingsModuleAnswer(mod) },
  })),

  // 2. Pharmacy Guides (shared with Help & Guide)
  ...pharmacyGuideSections
    .filter((sec) => Boolean(PHARMACY_KEYWORDS[sec.id]))
    .map((sec): MatchCandidate<AssistantPayload> => {
      const meta = PHARMACY_KEYWORDS[sec.id];
      return {
        id: `pharmacy:${sec.id}`,
        keywords: meta.keywords,
        title: sec.title,
        summary: `${sec.description} ${sec.subGuides.map((g) => g.tab).join(" ")}`,
        suggestedQuestion: meta.suggestedQuestion,
        kind: "knowledge",
        payload: { type: "knowledge", resolve: () => formatGuideSectionAnswer(sec) },
      };
    }),

  // 2b. Deep software knowledge (overview, workflows, troubleshooting, glossary)
  ...deepKnowledge.map((entry): MatchCandidate<AssistantPayload> => ({
    id: `deep:${entry.id}`,
    keywords: entry.keywords,
    title: entry.title,
    suggestedQuestion: entry.suggestedQuestion,
    kind: "knowledge",
    payload: { type: "knowledge", resolve: () => entry.answer },
  })),

  // 3. Static How-To Knowledge Base
  ...KNOWLEDGE_BASE.map((entry, idx): MatchCandidate<AssistantPayload> => {
    const title = extractTitleFromAnswer(entry.answer, entry.keywords[0] ?? `Topic ${idx + 1}`);
    return {
      id: `kb:${idx}`,
      keywords: entry.keywords,
      title,
      suggestedQuestion: `How to use ${title.replace(/\s*\([^)]*\)\s*/g, "").trim()}?`,
      kind: "knowledge",
      payload: {
        type: "knowledge",
        resolve: (cs: string) => (typeof entry.answer === "function" ? entry.answer(cs) : entry.answer),
      },
    };
  }),

  // 4. Live Store Data Queries
  ...DATA_QUERIES.map((dq, idx): MatchCandidate<AssistantPayload> => ({
    id: `data:${idx}`,
    keywords: dq.keywords,
    title: dq.keywords[0],
    suggestedQuestion: `Show ${dq.keywords[0]}`,
    kind: "data",
    payload: { type: "data", fetch: dq.fetch },
  })),
];

const ASSISTANT_MATCHER = new KnowledgeBaseMatcher<AssistantPayload>(ASSISTANT_CANDIDATES);

const FALLBACK_HELP_MESSAGE =
  `I couldn't find an exact match for that question, so please try rephrasing or pick one of these topics:\n\n**How-to Guides & Tabs:**\n• Dashboard, POS Billing, Bills & Analytics\n• Add Item / Medicine, Unique Items, Add Inventory & Restock\n• Near Expiry, Low Stock, Batch Stock Out & Dead Stock\n• Accountancy: Balance Sheet, Profit & Loss (P&L) & GST Reports\n• GSTR-2B Reconciliation, ITC Reversal & Purchase Returns (Debit Notes)\n• Expenses: Operational Expenses, Purchases, Stock Items & Vendors\n• Customers, Dues / Khata, Virtual Wallet & Promotions\n• Cash Register, Settings, Printers & Drug License Number\n\n**Live Store Data:**\n• "Today's orders" — order summary\n• "This week's revenue" — weekly breakdown\n• "Top selling items" — bestsellers\n• "Low stock alerts" — stock warnings\n• "Cash register today" — cash status\n• "Subscription status" — plan info`;

// Determine the best matching knowledge-base or live-data answer with typo & rephrasing tolerance
async function findAnswer(
  query: string,
  storeId: string,
  cs: string = "₹"
): Promise<{ answer: string; alternatives: string[] }> {
  const result = ASSISTANT_MATCHER.match(query);
  const altQuestions = result.alternatives
    .map((c) => c.suggestedQuestion)
    .filter((q): q is string => Boolean(q));

  if (result.best) {
    const payload = result.best.payload;
    let answer: string;
    if (payload.type === "module") {
      answer = payload.resolve();
    } else if (payload.type === "knowledge") {
      answer = await payload.resolve(cs);
    } else {
      answer = await payload.fetch(storeId, cs);
    }
    if (result.confidence === "low") {
      const guess = result.best.title || result.best.suggestedQuestion || "this topic";
      return {
        answer: `Did you mean **${guess}**?\n\n${answer}`,
        alternatives: altQuestions,
      };
    }
    return {
      answer,
      alternatives: [],
    };
  }

  if (altQuestions.length > 0) {
    return {
      answer: `I wasn't completely sure what you meant — did you mean one of these topics? Tap a suggestion below or rephrase your question.\n\n${FALLBACK_HELP_MESSAGE}`,
      alternatives: altQuestions,
    };
  }

  return { answer: FALLBACK_HELP_MESSAGE, alternatives: [] };
}

const SUGGESTIONS = [
  "Show me today's orders",
  "What are my top selling items?",
  "Show low stock alerts",
  "Show active promotions",
  "Show this week's revenue",
  "Show my subscription status",
  "Show peak hours",
  "Show cash register today",
];

export const StoreAssistant = ({ storeId }: { storeId: string }) => {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const cs = useCurrency(storeId);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isLoading) return;
    const userMsg: Msg = { role: "user", content: text.trim() };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const query = toKnowledgeQuery(text);
      const { answer, alternatives } = await findAnswer(query, storeId, cs);
      const followUps = getFollowUps(query, alternatives);
      setMessages((prev) => [...prev, { role: "assistant", content: answer, followUps }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: "❌ Something went wrong. Please try again." }]);
    } finally {
      setIsLoading(false);
    }
  }, [isLoading, storeId, cs]);

  return (
    <div className="flex flex-col h-full max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 pb-4 pr-8 border-b border-border mb-4">
        <div className="flex items-center gap-3 min-w-0">
          <img src={bisionnAssistantIcon.url} alt="Bisionn" className="w-9 h-9 object-contain shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-bold uppercase tracking-wide text-foreground">BISIONN ASSISTANT</h2>
            <p className="text-xs text-muted-foreground">Your guide to managing your store</p>
          </div>
        </div>
        {messages.length > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setMessages([])} className="text-muted-foreground hover:text-primary">
            <Trash2 className="w-4 h-4 mr-1" /> Clear
          </Button>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-4 pr-1">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center px-1 py-6">
            <h3 className="text-xl font-bold text-foreground mb-2">How can I help you today?</h3>
            <p className="text-sm text-muted-foreground mb-6 max-w-xs leading-relaxed">
              Ask about features, get how-to guides, or check your live store data — orders, sales, stock &amp; more.
            </p>
            <div className="grid grid-cols-2 gap-2 w-full">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => sendMessage(s)}
                  className="text-left text-[15px] font-medium leading-snug break-words min-h-[4.25rem] px-4 py-3 rounded-2xl border border-border bg-card hover:bg-muted/60 transition-colors text-foreground">
                  {billify(s)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
              <div className={`flex gap-3 ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                {m.role === "assistant" && (
                  <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                    <img src="/subida-f13803b2.png" alt="Assistant logo" className="w-4 h-4 max-w-full object-contain" />
                  </div>
                )}
                <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === "user"
                    ? "bg-primary text-primary-foreground rounded-br-md"
                    : "bg-muted text-foreground rounded-bl-md"
                }`}>
                  {m.role === "assistant" ? renderMarkdownBold(billify(m.content)) : m.content}
                </div>
                {m.role === "user" && (
                  <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center shrink-0 mt-0.5">
                    <User className="w-4 h-4 text-muted-foreground" />
                  </div>
                )}
              </div>
              {/* Quick-reply follow-up buttons */}
              {m.role === "assistant" && m.followUps && m.followUps.length > 0 && i === messages.length - 1 && !isLoading && (
                <div className="flex flex-wrap gap-1.5 mt-2 ml-10">
                  {m.followUps.map((fu) => (
                    <button
                      key={fu}
                      onClick={() => sendMessage(fu)}
                      className="text-xs px-3 py-1.5 rounded-full border border-primary/30 text-primary bg-primary/5 hover:bg-primary/10 transition-colors"
                    >
                      {billify(fu)}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
        {isLoading && (
          <div className="flex gap-3">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
              <img src="/subida-f13803b2.png" alt="Assistant logo" className="w-4 h-4 max-w-full object-contain" />
            </div>
            <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Fetching data...
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="pt-4 border-t border-border mt-4">
        <form onSubmit={(e) => { e.preventDefault(); sendMessage(input); }} className="flex items-center gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask me anything about your store..."
            className="flex-1 min-w-0 h-11 bg-muted/60 rounded-xl px-4 text-base outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-foreground"
            disabled={isLoading}
          />
          <Button type="submit" size="icon" className="rounded-xl h-11 w-11 shrink-0" disabled={!input.trim() || isLoading}>
            <Send className="w-4 h-4" />
          </Button>
        </form>
      </div>
    </div>
  );
};
