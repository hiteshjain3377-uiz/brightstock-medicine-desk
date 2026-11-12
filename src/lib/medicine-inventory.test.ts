import { describe, expect, it } from "vitest";
import { MEDICINE_UNITS, medicineDetails } from "./medicine-inventory";

describe("medicine inventory", () => {
  it("offers only pieces, pair, pack and others", () => {
    expect(MEDICINE_UNITS.map(unit => unit.value)).toEqual(["pcs", "pair", "pack", "others"]);
  });
  it("saves manufacturer independently from brand", () => {
    expect(medicineDetails({ manufacturer: "  Generic manufacturer  ", rack_location: "" })).toEqual({ manufacturer: "Generic manufacturer", rack_location: null });
  });
  it("saves the item's rack location", () => {
    expect(medicineDetails({ manufacturer: "", rack_location: " A-12 " })).toEqual({ manufacturer: null, rack_location: "A-12" });
  });
});