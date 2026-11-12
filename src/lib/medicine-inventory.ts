/** Inventory-only choices; historical measured units remain untouched elsewhere. */
export const MEDICINE_UNITS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "pair", label: "Pair" },
  { value: "pack", label: "Pack" },
  { value: "others", label: "Others" },
] as const;

export function medicineDetails(form: { manufacturer: string; rack_location: string }) {
  return {
    manufacturer: form.manufacturer.trim() || null,
    rack_location: form.rack_location.trim() || null,
  };
}