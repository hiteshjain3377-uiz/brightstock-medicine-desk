import { supabase } from "@/lib/supabase";

export const BARCODE_PREFIX = "BSN";

/** BSN + 10 random digits, e.g. BSN9472947293 */
function randomBarcode(): string {
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  let digits = "";
  for (const b of bytes) digits += String(b % 10);
  return `${BARCODE_PREFIX}${digits}`;
}

/** Generates a barcode not already used in medico_catalog_items nor in `exclude`. */
export async function generateUniqueBarcode(exclude: (string | null | undefined)[] = []): Promise<string> {
  const taken = new Set(exclude.filter(Boolean).map((c) => String(c).trim().toUpperCase()));
  for (let attempt = 0; attempt < 12; attempt++) {
    const candidate = randomBarcode();
    if (taken.has(candidate)) continue;
    try {
      const { data, error } = await supabase.from("medico_catalog_items").select("id").eq("barcode", candidate).limit(1);
      if (error || !data || data.length === 0) return candidate;
    } catch {
      return candidate;
    }
  }
  return `${BARCODE_PREFIX}${String(Date.now()).slice(-10)}`;
}
