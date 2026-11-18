import { expect, it } from "vitest";
import { duplicateMedicineGroups } from "./medicine-identity";
const medicine = { name: "Paracetamol 500mg Tablet", manufacturer: "Cipla", base_unit: "Tablet", pack_unit: "Strip", units_per_pack: 10 };
it("identifies matching product records without merging them", () => expect(duplicateMedicineGroups([{ ...medicine, id: "a" }, { ...medicine, id: "b" }])[0]?.map(r => r.id)).toEqual(["a", "b"]));
it("keeps different strengths separate", () => expect(duplicateMedicineGroups([medicine, { ...medicine, name: "Paracetamol 650mg Tablet" }])).toEqual([]));
it("keeps different manufacturers separate", () => expect(duplicateMedicineGroups([medicine, { ...medicine, manufacturer: "Other" }])).toEqual([]));
it("keeps different packing separate", () => expect(duplicateMedicineGroups([medicine, { ...medicine, units_per_pack: 15 }])).toEqual([]));
it("keeps different barcodes separate", () => expect(duplicateMedicineGroups([{ ...medicine, barcode: "1" }, { ...medicine, barcode: "2" }])).toEqual([]));