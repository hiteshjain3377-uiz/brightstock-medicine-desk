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
  it("accepts complete separate batch rows without duplicated medicine-level fields", () => {
    expect(validateNewMedicineDates({ ...medicine(), batch_number: "", expiry_date: "", batches: [
      { id: "1", batch_number: "B-1", expiry_date: "2027-11-17", qty: 10 },
      { id: "2", batch_number: "B-2", expiry_date: "2028-11-17", qty: 0 },
    ] })).toBeNull();
  });
  it("requires a batch number on every batch row, including empty drafts", () => {
    expect(validateNewMedicineDates({ ...medicine(), batches: [
      { id: "1", batch_number: "B-1", expiry_date: "2027-11-17", qty: 10 },
      { id: "2", batch_number: "", expiry_date: null, qty: 0 },
    ] })).toBe("Batch 2: batch number is required");
  });
  it("requires expiry on every batch row even when medicine-level expiry exists", () => {
    expect(validateNewMedicineDates({ ...medicine(), batches: [
      { id: "1", batch_number: "B-1", expiry_date: null, qty: 10 },
    ] })).toBe("Batch 1: expiry date is required");
  });
  it("still rejects an entered MFG date later than a batch expiry", () => {
    expect(validateNewMedicineDates({ ...medicine(), manufacture_date: "2028-11-17", batches: [
      { id: "1", batch_number: "B-1", expiry_date: "2027-11-17", qty: 10 },
    ] })).not.toBeNull();
  });
});