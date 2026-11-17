import { describe, expect, it } from "vitest";
import { validateNewMedicineDates } from "./medicine-entry-validation";

const medicine = () => ({ batch_number: "B-101", expiry_date: "2027-11-17", manufacture_date: "", batches: [] });

describe("new medicine batch/date requirements", () => {
  it("allows an omitted manufacturing date", () => {
    expect(validateNewMedicineDates(medicine())).toBeNull();
  });
  it("requires the medicine's own nonblank batch number", () => {
    expect(validateNewMedicineDates({ ...medicine(), batch_number: "  " })).toBe("Batch number is required");
  });
  it("requires the medicine's own expiry date", () => {
    expect(validateNewMedicineDates({ ...medicine(), expiry_date: "" })).toBe("Expiry date is required");
  });
  it("does not inherit the first medicine's batch/date for another medicine", () => {
    expect([medicine(), { ...medicine(), batch_number: "", expiry_date: "" }].map(validateNewMedicineDates))
      .toEqual([null, "Batch number is required"]);
  });
  it("does not substitute hidden batch rows for required medicine fields", () => {
    expect(validateNewMedicineDates({ ...medicine(), batch_number: "", batches: [{ id: "1", batch_number: "B-1", expiry_date: "2027-11-17", qty: 10 }] })).toBe("Batch number is required");
  });
  it("rejects MFG later than the medicine expiry", () => {
    expect(validateNewMedicineDates({ ...medicine(), manufacture_date: "2028-11-17" })).not.toBeNull();
  });
});
