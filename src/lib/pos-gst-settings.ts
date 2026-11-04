import { supabase } from "@/lib/supabase";
import { cq, ck, writeCached } from "@/lib/offline/cached-query";

export interface PosGstSettings { prices_include_gst: boolean; gst_enabled: boolean }

/** Old stores retain their existing GST gate until the independent flag is saved. */
export function resolvePosGstSettings(row?: { prices_include_gst?: boolean; gst_enabled?: boolean | null } | null): PosGstSettings {
  return { prices_include_gst: row?.prices_include_gst === true, gst_enabled: row?.gst_enabled ?? row?.prices_include_gst === true };
}

export async function readPosGstSettings(storeId: string): Promise<PosGstSettings> {
  const { data, error } = await cq(ck(storeId, "store:gst_mode"), async () => {
    const result = await (supabase as any).from("salezy_stores").select("prices_include_gst, gst_enabled").eq("id", storeId).maybeSingle();
    if (result.error && /gst_enabled/i.test(result.error.message)) {
      return (supabase as any).from("salezy_stores").select("prices_include_gst").eq("id", storeId).maybeSingle();
    }
    return result;
  }, { fresh: true });
  if (error) throw new Error(String(error));
  return resolvePosGstSettings(data);
}

export async function savePosGstSetting(storeId: string, field: keyof PosGstSettings, next: boolean): Promise<PosGstSettings> {
  const previous = await readPosGstSettings(storeId);
  // Materialize the old gate before changing price treatment, preserving independence.
  const patch = field === "prices_include_gst" ? { prices_include_gst: next, gst_enabled: previous.gst_enabled } : { gst_enabled: next };
  const { data, error } = await (supabase as any).from("salezy_stores").update(patch).eq("id", storeId).select("prices_include_gst, gst_enabled").single();
  if (error) throw new Error(/gst_enabled/i.test(error.message) ? "The store service needs the supplied GST settings SQL update before these separate controls can be saved." : error.message);
  if (!data || data[field] !== next) throw new Error("GST setting was not saved. Please try again.");
  const settings = resolvePosGstSettings(data);
  await writeCached(ck(storeId, "store:gst_mode"), settings);
  return settings;
}