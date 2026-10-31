import { beforeEach, describe, expect, it, vi } from "vitest";
import type { VariantRow } from "./variants";

const mocks = vi.hoisted(() => ({ write: vi.fn(), read: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => ({
  select: () => ({ eq: mocks.read }),
  update: (payload: unknown) => ({ eq: () => mocks.write(payload) }),
  insert: (payload: unknown) => mocks.write(payload),
}) } }));
import { saveItemVariants } from "./variant-persistence";

const row = (threshold: string): VariantRow => ({ id: "medium", name: "M / Red", price: "20", stock: "2",
  cost_price: "", barcode: "123", sku: "", option_values: { Size: "M", Colour: "Red" }, low_stock_threshold: threshold });

beforeEach(() => { vi.clearAllMocks(); mocks.read.mockResolvedValue({ data: [{ id: "medium" }] }); });
describe("variant alert threshold persistence", () => {
  it("persists independent MFG and expiry dates and the inheritance setting", async () => {
    mocks.write.mockResolvedValue({ error: null });
    await saveItemVariants("store", "rice", [{ ...row(""), use_item_dates: false, manufacture_date: "2026-10-01", expiry_date: "2026-11-15" }]);
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ use_item_dates: false, manufacture_date: "2026-10-01", expiry_date: "2026-11-15" }));
  });
  it("does not silently discard unsupported independent dates", async () => {
    const error = { message: "Could not find the 'expiry_date' column" };
    mocks.write.mockResolvedValue({ error });
    expect(await saveItemVariants("store", "rice", [{ ...row(""), use_item_dates: false, expiry_date: "2026-11-15" }])).toEqual({ error });
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
  it("does not silently turn explicitly undated variants into inherited dates", async () => {
    const error = { message: "Could not find the 'use_item_dates' column" };
    mocks.write.mockResolvedValue({ error });
    expect(await saveItemVariants("store", "rice", [{ ...row(""), use_item_dates: false }])).toEqual({ error });
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
  it("persists each variant threshold without changing it to the parent default", async () => {
    mocks.write.mockResolvedValue({ error: null });
    await saveItemVariants("store", "shirt", [row("3")]);
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({ low_stock_threshold: 3, stock: 2 }));
  });
  it("persists blank as inherited and zero as sold-out-only", async () => {
    mocks.write.mockResolvedValue({ error: null });
    await saveItemVariants("store", "shirt", [row("")]);
    expect(mocks.write).toHaveBeenLastCalledWith(expect.objectContaining({ low_stock_threshold: null }));
    await saveItemVariants("store", "shirt", [row("0")]);
    expect(mocks.write).toHaveBeenLastCalledWith(expect.objectContaining({ low_stock_threshold: 0 }));
  });
  it("reports unsupported threshold columns rather than silently discarding the admin setting", async () => {
    const error = { message: "Could not find the 'low_stock_threshold' column" };
    mocks.write.mockResolvedValue({ error });
    expect(await saveItemVariants("store", "shirt", [row("3")])).toEqual({ error });
    expect(mocks.write).toHaveBeenCalledTimes(1);
  });
});