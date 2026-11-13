import catalogue from "@/assets/medicines/index.json";

export const medicineNameKey = (value: string) => value.trim().toLowerCase();

export function matchMedicineNames(names: string[], query: string, limit = 20): string[] {
  const prefix = medicineNameKey(query);
  if (!prefix) return [];
  return [...new Map(names.filter(name => medicineNameKey(name).startsWith(prefix)).map(name => [medicineNameKey(name), name])).values()].slice(0, limit);
}

const loaded = new Map<string, Promise<string[]>>();
export async function loadMedicineNames(query: string): Promise<string[]> {
  const first = medicineNameKey(query).slice(0, 1);
  const url = (catalogue as Record<string, string>)[first];
  if (!url) return [];
  let request = loaded.get(first);
  if (!request) {
    request = fetch(url).then(async response => {
      if (!response.ok) throw new Error("Medicine suggestions unavailable");
      return await response.json() as string[];
    }).catch(error => { loaded.delete(first); throw error; });
    loaded.set(first, request);
  }
  return request;
}

/** Copy only stable store-owned fields; new batch quantities and dates stay untouched. */
export function previousMedicineDetails(record: Record<string, unknown>): Record<string, string | boolean> {
  const fields = ["category_id", "purchase_unit", "price", "barcode", "hsn_code", "gst_rate", "sku", "manufacturer", "rack_location"];
  const out: Record<string, string | boolean> = Object.fromEntries(fields.map(field => [field, record[field] == null ? "" : String(record[field])]));
  if (record.base_unit) {
    for (const f of ["base_unit", "pack_unit", "units_per_pack", "packs_per_box", "content_size_value", "content_size_unit"]) out[f] = record[f] == null ? "" : String(record[f]);
    out.allow_loose_sale = record.allow_loose_sale === true;
    out.packaging_touched = true;
  }
  return out;
}