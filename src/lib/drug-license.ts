import { z } from "zod";
import { supabase } from "@/lib/supabase";
import { cq, ck } from "@/lib/offline/cached-query";

// License formats differ by issuing authority; preserve punctuation and case.
export const drugLicenseSchema = z.string().trim().max(200, "Drug license number must be 200 characters or less.").refine(
  value => !/[\u0000-\u001f\u007f<>]/.test(value),
  "Enter a drug license number without control characters or angle brackets.",
);

export function normalizeDrugLicense(value: unknown): string | null {
  const result = drugLicenseSchema.safeParse(value ?? "");
  return result.success ? result.data || null : null;
}

export function drugLicenseHtml(value: unknown): string {
  const license = normalizeDrugLicense(value);
  if (!license) return "";
  const escaped = license.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
  return `Drug License No.: ${escaped}`;
}

export async function readStoreDrugLicense(storeId: string) {
  return cq(ck(storeId, "store:drug_license"), () => supabase.from("salezy_stores")
    .select("drug_license_number").eq("id", storeId).maybeSingle(), { fresh: true, offlineOnlyFallback: true });
}

// An unapplied connected-host migration must not break existing store reads.
export async function withStoreDrugLicense<T extends object>(query: PromiseLike<{ data: T | null; error: unknown }>, storeId: string) {
  const [result, license] = await Promise.all([query, readStoreDrugLicense(storeId)]);
  return { ...result, data: result.data ? { ...result.data, drug_license_number: normalizeDrugLicense(license.data?.drug_license_number) } : null };
}