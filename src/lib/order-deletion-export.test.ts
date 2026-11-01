import { describe, expect, it } from "vitest";
import { deletionRecordsCsv, filterDeletionRecords } from "./order-deletion-export";
import type { OrderDeletion } from "./order-deletion";

const row = { id: "record", store_id: "store", order_id: "order", order_number: "123", status: "approved",
  order_amount: 120, refund_amount: 45, dues_reversed: 75, reason: 'Duplicate, "bill"', requested_by: "Store Admin" } as OrderDeletion;

describe("deletion exports", () => {
  it("keeps status and search filters together", () => {
    const pending = { ...row, id: "pending", status: "pending" as const };
    expect(filterDeletionRecords([row, pending], "approved", "ADMIN")).toEqual([row]);
    expect(filterDeletionRecords([row, pending], "pending", "missing")).toEqual([]);
  });
  it("preserves quoted reasons and exact financial values", () => {
    const csv = deletionRecordsCsv([row]);
    expect(csv).toContain('"Duplicate, ""bill"""');
    expect(csv).toContain('"120.00"');
    expect(csv).toContain('"45.00"');
    expect(csv).toContain('"75.00"');
  });
  it.each(["=SUM(1,2)", " +1", "@command", "-1"])("neutralizes spreadsheet formula %s", reason => {
    expect(deletionRecordsCsv([{ ...row, reason }])).toContain(`"'${reason}"`);
  });
});