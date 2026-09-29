/** Purchase units offered for inventory items. Measured groups open a sub-unit picker. */
export const PURCHASE_UNITS: { value: string; label: string }[] = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "pair", label: "Pair" },
  { value: "dozen", label: "Dozen" },
  { value: "weight", label: "Weight (g / kg)" },
  { value: "volume", label: "Volume (ml / L)" },
  { value: "length", label: "Length (mm / cm / m)" },
  { value: "others", label: "Others" },
];

/** Specific sub-units for measured groups (value is what gets saved). */
export const SUB_UNITS: Record<string, { value: string; label: string }[]> = {
  weight: [{ value: "g", label: "Gram (g)" }, { value: "kg", label: "Kilogram (kg)" }],
  volume: [{ value: "ml", label: "Millilitre (ml)" }, { value: "l", label: "Litre (L)" }],
  length: [{ value: "mm", label: "Millimetre (mm)" }, { value: "cm", label: "Centimetre (cm)" }, { value: "m", label: "Metre (m)" }],
};

export const PURCHASE_UNIT_GROUPS = [{ label: "Units", units: PURCHASE_UNITS }];

const ALL_SUB = Object.values(SUB_UNITS).flat();

const ALIASES: Record<string, string> = {
  pc: "pcs", piece: "pcs", pieces: "pcs", nos: "pcs", no: "pcs", unit: "pcs", units: "pcs",
  pairs: "pair", doz: "dozen",
  gm: "g", gms: "g", gram: "g", grams: "g", mg: "g",
  kgs: "kg", kilo: "kg", kilogram: "kg", kilograms: "kg",
  ltr: "l", ltrs: "l", litre: "l", litres: "l", liter: "l", liters: "l",
  millilitre: "ml", milliliter: "ml",
  mtr: "m", meter: "m", metre: "m", meters: "m", metres: "m",
  other: "others",
};

/** Returns the group (weight/volume/length) of a unit, or the unit itself. */
export function unitGroup(u?: string | null): string {
  const v = String(u ?? "").toLowerCase();
  const key = ALIASES[v] ?? v;
  for (const [g, subs] of Object.entries(SUB_UNITS)) if (subs.some(s => s.value === key)) return g;
  return key;
}

export function normalizePurchaseUnit(raw: unknown): string | null {
  const v = String(raw ?? "").trim().toLowerCase();
  if (!v) return null;
  const key = ALIASES[v] ?? v;
  if (ALL_SUB.some(s => s.value === key) || PURCHASE_UNITS.some(u => u.value === key)) return key;
  const hit = [...PURCHASE_UNITS, ...ALL_SUB].find(u => u.label.toLowerCase() === v);
  return hit ? hit.value : "others";
}

export function purchaseUnitLabel(value: string | null | undefined): string {
  if (!value) return "";
  const v = value.toLowerCase();
  const key = ALIASES[v] ?? v;
  return ALL_SUB.find(s => s.value === key)?.label ?? PURCHASE_UNITS.find(u => u.value === key)?.label ?? value;
}

export const MEASURED_UNITS = ["weight", "volume", "length"];
export const isMeasuredUnit = (u?: string | null) => !!u && MEASURED_UNITS.includes(unitGroup(u));

/** Plain decimal entry: keeps digits and a single dot (no auto-shifting). */
export function formatMeasuredInput(raw: string): string {
  const cleaned = raw.replace(/[^\d.]/g, "");
  const [a, ...rest] = cleaned.split(".");
  return rest.length ? `${a}.${rest.join("")}` : a;
}

export function stockForUnit(stock: string, _unit?: string | null): string {
  return stock ?? "";
}
