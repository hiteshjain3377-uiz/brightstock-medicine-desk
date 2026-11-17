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
  if (value.batches.length) {
    for (const [index, batch] of value.batches.entries()) {
      if (!batch.batch_number.trim()) return `Batch ${index + 1}: batch number is required`;
      if (!batch.expiry_date) return `Batch ${index + 1}: expiry date is required`;
      const error = validateDates({ manufacture_date: value.manufacture_date, expiry_date: batch.expiry_date });
      if (error) return `Batch ${index + 1}: ${error}`;
    }
    return null;
  }
  if (!value.batch_number.trim()) return "Batch number is required";
  if (!value.expiry_date) return "Expiry date is required";
  return validateDates(value);
}