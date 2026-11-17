import type { MedicineBatch } from "./medicine-batches";
import { validateDates } from "./variant-entry";

interface MedicineEntryDates {
  batch_number: string;
  expiry_date: string;
  manufacture_date: string;
  batches: MedicineBatch[];
}

/** New medicines use either independent batch rows or the medicine's own batch/date. */
export function validateNewMedicineDates(value: MedicineEntryDates): string | null {
  if (!value.batch_number.trim()) return "Batch number is required";
  if (!value.expiry_date) return "Expiry date is required";
  return validateDates(value);
}