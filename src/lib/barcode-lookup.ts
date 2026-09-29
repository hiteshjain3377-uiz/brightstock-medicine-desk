import { supabase } from "@/lib/supabase";
import { supabase as catalogClient } from "@/integrations/supabase/client";

export interface BarcodeLookupResult {
  name: string;
  price: string;
  stock: string;
  purchase_unit: string;
  sku: string;
  hsn_code: string;
  batch_number: string;
  manufacture_date: string;
  expiry_date: string;
  item_type: "veg" | "nonveg" | "na" | null;
  category_id: string | null;
  category_name: string | null;
  source: "store" | "salezy" | "catalog";
}

const str = (v: unknown) => (v === null || v === undefined ? "" : String(v));
const dateStr = (v: unknown) => (v ? String(v).slice(0, 10) : "");

export function isLookupCandidate(value: string): boolean {
  return /^[A-Za-z0-9-]{4,}$/.test((value || "").trim());
}

const ts = (r: any) => new Date(r?.updated_at || r?.created_at || 0).getTime();

async function findSalezyItem(code: string, storeId?: string) {
  const run = async (loose: boolean, scoped: boolean) => {
    let q = supabase.from("salezy_catalog_items").select("*");
    q = loose ? q.ilike("barcode", code) : q.eq("barcode", code);
    if (scoped && storeId) q = q.eq("store_id", storeId);
    const { data, error } = await q.limit(50);
    if (error || !data || !data.length) return null;
    // Newest entry wins; any field it left empty is taken from older entries.
    const rows = [...(data as any[])].sort((a, b) => ts(b) - ts(a));
    const merged: any = { ...rows[0] };
    for (const r of rows.slice(1)) {
      for (const k of Object.keys(r)) {
        if ((merged[k] === null || merged[k] === undefined || merged[k] === "") && r[k] !== null && r[k] !== "") merged[k] = r[k];
      }
    }
    return merged;
  };
  if (storeId) {
    const r = (await run(false, true)) || (await run(true, true));
    if (r) return { row: r, scoped: true };
  }
  const r = (await run(false, false)) || (await run(true, false));
  return r ? { row: r, scoped: false } : null;
}

/** Looks up a barcode: this store's items → any SALEzy item → retail barcode catalog. */
export async function lookupItemByBarcode(barcode: string, storeId?: string): Promise<BarcodeLookupResult | null> {
  const code = (barcode || "").trim();
  if (!code) return null;

  try {
    const hit = await findSalezyItem(code, storeId);
    if (hit) {
      const row = hit.row;
      let categoryName: string | null = null;
      if (row.category_id) {
        const { data: cat } = await supabase.from("salezy_catalog_categories").select("name").eq("id", row.category_id).limit(1);
        categoryName = (cat as any[])?.[0]?.name ?? null;
      }
      const veg = row.is_veg ?? row.is_vegetarian;
      return {
        name: str(row.name),
        price: str(row.price),
        stock: "",
        purchase_unit: str(row.purchase_unit),
        sku: str(row.sku),
        hsn_code: str(row.hsn_code),
        batch_number: str(row.batch_number),
        manufacture_date: dateStr(row.manufacture_date),
        expiry_date: dateStr(row.expiry_date),
        item_type: veg === true ? "veg" : veg === false ? "nonveg" : "na",
        category_id: hit.scoped ? row.category_id ?? null : null,
        category_name: categoryName,
        source: hit.scoped ? "store" : "salezy",
      };
    }
  } catch { /* fall through to catalog */ }

  try {
    let { data } = await catalogClient.from("barcode_catalog").select("item_name").eq("barcode", code).limit(1);
    if (!data || data.length === 0) {
      ({ data } = await catalogClient.from("barcode_catalog").select("item_name").ilike("barcode", code).limit(1));
    }
    const name = data?.[0]?.item_name;
    if (name) {
      return {
        name: String(name), price: "", stock: "", purchase_unit: "", sku: "", hsn_code: "",
        batch_number: "", manufacture_date: "", expiry_date: "", item_type: null,
        category_id: null, category_name: null, source: "catalog",
      };
    }
  } catch { /* ignore */ }
  return null;
}
