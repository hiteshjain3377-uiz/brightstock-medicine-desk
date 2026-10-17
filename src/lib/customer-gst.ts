import { z } from "zod";

export const GSTIN_ERROR = "Enter a valid 15-character GSTIN, e.g. 27AAPFU0939F1ZV, or leave this field blank.";
// Two state digits, PAN (five letters/four digits/one letter), entity code,
// mandatory Z and one alphanumeric check character. Format only, not registration verification.
export const customerGstSchema = z.string().trim().toUpperCase().refine(
  value => value === "" || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(value),
  { message: GSTIN_ERROR },
);

export function getCustomerGstError(value: string): string | null {
  const result = customerGstSchema.safeParse(value);
  return result.success ? null : GSTIN_ERROR;
}

/** Registration details only: never participates in order tax calculations. */
export function normalizeCustomerGst(value: unknown): string | null {
  if (typeof value !== "string") return null;
  return value.trim().toUpperCase() || null;
}

export function customerGstHtml(value: unknown): string {
  const gst = normalizeCustomerGst(value);
  if (!gst) return "";
  const escaped = gst.replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char] ?? char);
  return `Customer GST: ${escaped}`;
}