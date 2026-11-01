import { z } from "zod";

export const customerEntrySchema = z.object({
  name: z.string().trim().min(1, "Enter a customer name.").max(100, "Customer name must be 100 characters or fewer.")
    .refine(value => !/[\u0000-\u001f<>]/.test(value), "Enter a valid customer name."),
  phone: z.string().trim().max(30).refine(value => /^[+\d\s()-]+$/.test(value), "Enter a valid phone number.")
    .transform(value => {
      const digits = value.replace(/\D/g, "");
      return digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
    }).pipe(z.string().regex(/^\d{10}$/, "Enter a 10-digit phone number.")),
});

export type CustomerEntry = z.infer<typeof customerEntrySchema>;
export const CUSTOMER_TEMPLATE = "\uFEFFCustomer Name,Phone Number\r\n";

export function validateCustomerRows(rows: unknown[][], existingPhones: string[] = []) {
  const headers = (rows[0] || []).map(value => String(value ?? "").trim().toLowerCase());
  const nameIndex = headers.indexOf("customer name");
  const phoneIndex = headers.indexOf("phone number");
  if (headers.length !== 2 || nameIndex < 0 || phoneIndex < 0) {
    throw new Error("The template must contain only Customer Name and Phone Number columns.");
  }
  const entries: CustomerEntry[] = [];
  const errors: string[] = [];
  const seen = new Set(existingPhones.map(phone => {
    const result = customerEntrySchema.shape.phone.safeParse(phone);
    return result.success ? result.data : phone;
  }));
  let skipped = 0;
  const filledRows = rows.slice(1).filter(row => row.some(value => String(value ?? "").trim()));
  if (filledRows.length > 1000) throw new Error("Upload up to 1,000 customers at a time.");
  rows.slice(1).forEach((row, index) => {
    if (!row.some(value => String(value ?? "").trim())) return;
    const parsed = customerEntrySchema.safeParse({ name: String(row[nameIndex] ?? ""), phone: String(row[phoneIndex] ?? "") });
    if (!parsed.success) {
      errors.push(`Row ${index + 2}: ${parsed.error.issues[0]?.message || "Invalid customer."}`);
    } else if (seen.has(parsed.data.phone)) {
      skipped += 1;
    } else {
      seen.add(parsed.data.phone);
      entries.push(parsed.data);
    }
  });
  return { entries, errors, skipped };
}