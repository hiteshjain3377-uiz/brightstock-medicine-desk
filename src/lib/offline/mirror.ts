import { readStoreDrugLicense } from "@/lib/drug-license";
/**
 * Background reference-data mirror.
 *
 * `cq()` only caches what a screen actually opened while online. If staff go
 * offline without having visited a tab that session, that tab had nothing to
 * render. This module proactively refreshes every reference snapshot for the
 * active store while the connection is alive, using the exact same cache keys
 * the screens read, so any tab opened offline finds a snapshot waiting.
 */
import { supabase } from "@/lib/supabase";
import { cq, ck } from "./cached-query";
import { isOnlineNow } from "./connectivity";
import { readPosGstSettings } from "@/lib/pos-gst-settings";

const REFRESH_MS = 5 * 60 * 1000;

let activeStoreId: string | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let running = false;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

async function mirrorStore(storeId: string) {
  if (!storeId || running || !isOnlineNow()) return;
  running = true;
  try {
    await Promise.all([
      // ---- Menu (POS + Menu Management) ----
      cq(ck(storeId, "catalog:categories:active"), () => sb.from("medico_catalog_categories").select("id, name").eq("store_id", storeId).eq("is_active", true).order("display_order")),
      cq(ck(storeId, "catalog:categories:all"), () => sb.from("medico_catalog_categories").select("*").eq("store_id", storeId).order("display_order")),
      cq(ck(storeId, "catalog:items"), () => sb.from("medico_catalog_items").select("*").eq("store_id", storeId).order("display_order")),
      cq(ck(storeId, "catalog:items:all"), () => sb.from("medico_catalog_items").select("*").eq("store_id", storeId).order("display_order")),
      cq(ck(storeId, "catalog:variants"), () => sb.from("medico_item_variants").select("*").eq("store_id", storeId).eq("is_available", true)),
      cq(ck(storeId, "catalog:variants:all"), () => sb.from("medico_item_variants").select("*").eq("store_id", storeId)),
      cq(ck(storeId, "catalog:modifiers"), () => sb.from("medico_item_modifiers").select("*").eq("store_id", storeId)),
      cq(ck(storeId, "catalog:modifiers:all"), () => sb.from("medico_item_modifiers").select("*").eq("store_id", storeId)),

      // ---- Tables ----
      cq(ck(storeId, "tables"), () => sb.from("medico_store_tables").select("*").eq("store_id", storeId).order("table_number")),
      cq(ck(storeId, "tables:lookup"), () => sb.from("medico_store_tables").select("id, table_number").eq("store_id", storeId)),

      // ---- Pricing / offers ----
      cq(ck(storeId, "discount_milestones"), () => sb.from("medico_discount_milestones").select("*").eq("store_id", storeId).order("threshold", { ascending: true })),
      cq(ck(storeId, "promo_codes"), () => sb.from("medico_promo_codes").select("*").eq("store_id", storeId).eq("is_active", true)),
      cq(ck(storeId, "loyalty_discounts"), () => sb.from("medico_loyalty_discounts").select("*").eq("store_id", storeId).order("visit_threshold", { ascending: true })),
      cq(ck(storeId, "membership_plans"), () => sb.from("medico_membership_plans").select("tier, price, duration_months, special_discount_percentage, birthday_discount_percentage, is_enabled").eq("store_id", storeId).eq("is_enabled", true)),

      // ---- Store settings used by billing / printing ----
      cq(ck(storeId, "store:currency"), () => sb.from("medico_stores").select("currency_symbol").eq("id", storeId).maybeSingle()),
      cq(ck(storeId, "store:bargain"), () => sb.from("medico_stores").select("bargain_price_enabled").eq("id", storeId).maybeSingle()),
      readPosGstSettings(storeId),
      readStoreDrugLicense(storeId),
      cq(ck(storeId, "store:pos_settings"), () => sb.from("medico_stores").select("name, tagline, address, contact_number, gst_percentage, gst_number, takeaway_packing_charge, upi_id, upi_name, logo_url, require_customer_details, whatsapp_bill_enabled, business_whatsapp_number, slug, default_bill_format, kot_bill_print_delay_ms").eq("id", storeId).maybeSingle()),
      cq(ck(storeId, "store:order_settings"), () => sb.from("medico_stores").select("name, tagline, address, contact_number, gst_percentage, gst_number, upi_id, upi_name, logo_url, slug, default_bill_format, kot_bill_print_delay_ms").eq("id", storeId).maybeSingle()),
      cq(ck(storeId, "store:counter_settings"), () => sb.from("medico_stores").select("name, tagline, address, contact_number, gst_percentage, upi_id, upi_name, logo_url, slug, default_bill_format, kot_bill_print_delay_ms").eq("id", storeId).maybeSingle()),
      cq(ck(storeId, "store:your_details"), () => sb.from("medico_stores").select("name, email, contact_number, business_whatsapp_number, owner_name, owner_email, owner_contact_number, owner_whatsapp_number, second_owner_name, second_owner_email, second_owner_contact_number, second_owner_whatsapp_number").eq("id", storeId).maybeSingle()),

      // ---- Module flags ----
      cq(ck(storeId, "flags:stamp"), () => sb.from("medico_stamp_settings").select("is_enabled").eq("store_id", storeId).maybeSingle()),
      cq(ck(storeId, "flags:membership"), () => sb.from("medico_membership_settings").select("is_enabled").eq("store_id", storeId).maybeSingle()),
      cq(ck(storeId, "flags:wallet"), () => sb.from("medico_stores").select("wallet_enabled").eq("id", storeId).maybeSingle()),

      // ---- Inventory ----
      cq(ck(storeId, "inv:categories"), () => sb.from("medico_catalog_categories").select("id, name").eq("store_id", storeId).order("display_order")),
      cq(ck(storeId, "inv:tracked_items"), () => sb.from("medico_catalog_items").select("id, name, description, price, is_veg, is_vegetarian, is_bestseller, is_available, stock, category_id, expiry_date, manufacture_date").eq("store_id", storeId).not("stock", "is", null).order("name")),
      cq(ck(storeId, "inv:variants"), () => sb.from("medico_item_variants").select("*").eq("store_id", storeId).order("display_order")),
      cq(ck(storeId, "inv:item_names"), () => sb.from("medico_catalog_items").select("name").eq("store_id", storeId).order("name")),

      // ---- Customers used for POS autocomplete ----
      cq(ck(storeId, "past_customers"), () => sb.from("medico_orders").select("customer_name, customer_phone").eq("store_id", storeId).not("customer_name", "is", null).neq("customer_name", "")),
    ]);
  } catch {
    /* mirroring is best-effort */
  } finally {
    running = false;
  }
}

/** Start (or retarget) the background mirror for a store. Safe to call often. */
export function startOfflineMirror(storeId: string | null | undefined) {
  if (!storeId) return;
  if (activeStoreId === storeId && timer) return;
  activeStoreId = storeId;
  if (timer) clearInterval(timer);
  void mirrorStore(storeId);
  timer = setInterval(() => {
    if (activeStoreId) void mirrorStore(activeStoreId);
  }, REFRESH_MS);

}

export function refreshOfflineMirrorNow() {
  if (activeStoreId) void mirrorStore(activeStoreId);
}

export function stopOfflineMirror() { if (timer) clearInterval(timer); timer = null; activeStoreId = null; }
