export const MEDICINE_CATEGORIES = [
  "None", "Capsule", "Cream", "Drop", "Emulsion", "Gel", "Granules",
  "Infusion", "Inhaler", "Injection", "Lotion", "Ointment", "Other",
  "Patch", "Powder", "Solution", "Spray", "Suppository", "Suspension",
  "Syrup", "Tablet",
] as const;

const PREFIX = "__medicine_category__:";
type Category = { id: string; name: string };
const key = (name: string) => name.trim().toLowerCase();

// Defaults remain local choices until selected for a saved medicine.
export function medicineCategoryChoices(categories: Category[]): Category[] {
  const defaults = MEDICINE_CATEGORIES.map(name =>
    categories.find(category => key(category.name) === key(name)) ?? { id: PREFIX + name, name },
  );
  return [...defaults, ...categories.filter(category =>
    !MEDICINE_CATEGORIES.some(name => key(name) === key(category.name)),
  )];
}

export function defaultMedicineCategoryName(id: string): string | undefined {
  if (!id.startsWith(PREFIX)) return undefined;
  return MEDICINE_CATEGORIES.find(name => PREFIX + name === id);
}