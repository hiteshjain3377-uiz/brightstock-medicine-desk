import { describe, expect, it } from "vitest";
import { MEDICINE_CATEGORIES, medicineCategoryChoices, defaultMedicineCategoryName } from "./medicine-categories";

describe("medicine categories", () => {
  it("offers every category from both supplied images by default", () => {
    expect(medicineCategoryChoices([]).map(category => category.name)).toEqual([
      "None", "Capsule", "Cream", "Drop", "Emulsion", "Gel", "Granules",
      "Infusion", "Inhaler", "Injection", "Lotion", "Ointment", "Other",
      "Patch", "Powder", "Solution", "Spray", "Suppository", "Suspension", "Syrup", "Tablet",
    ]);
  });
  it("reuses saved category IDs and preserves custom categories", () => {
    const choices = medicineCategoryChoices([{ id: "saved", name: " tablet " }, { id: "custom", name: "Custom medicine" }]);
    expect(choices.filter(category => category.name.trim().toLowerCase() === "tablet")).toEqual([{ id: "saved", name: " tablet " }]);
    expect(choices.at(-1)).toEqual({ id: "custom", name: "Custom medicine" });
  });
  it("resolves only valid default choices for persistence", () => {
    for (const choice of medicineCategoryChoices([])) expect(defaultMedicineCategoryName(choice.id)).toBe(choice.name);
    expect(defaultMedicineCategoryName("saved-id")).toBeUndefined();
    expect(defaultMedicineCategoryName("__medicine_category__:Unknown")).toBeUndefined();
    expect(MEDICINE_CATEGORIES).toHaveLength(21);
  });
});