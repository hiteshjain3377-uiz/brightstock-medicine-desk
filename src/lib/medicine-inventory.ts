/** Inventory-only choices; historical measured units remain untouched elsewhere. */
export const MEDICINE_UNITS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "pair", label: "Pair" },
  { value: "pack", label: "Pack" },
  { value: "others", label: "Others" },
] as const;

/** How the tax % is applied: added on top of the MRP, or already included in it. */
export const TAX_MODES = [
  { value: "exclusive", label: "Exclusive (tax added on top)" },
  { value: "inclusive", label: "Inclusive (tax inside MRP)" },
] as const;
export type TaxMode = (typeof TAX_MODES)[number]["value"];

export function medicineCommercialDetails(form: { cost_price: string; tax_mode: string }) {
  const raw = form.cost_price.trim();
  const cost = raw === "" ? NaN : Number(raw);
  return {
    cost_price: Number.isFinite(cost) && cost >= 0 ? cost : null,
    tax_mode: (form.tax_mode === "inclusive" ? "inclusive" : "exclusive") as TaxMode,
  };
}

export function medicineDetails(form: { manufacturer: string; rack_location: string }) {
  return {
    manufacturer: form.manufacturer.trim() || null,
    rack_location: form.rack_location.trim() || null,
  };
}