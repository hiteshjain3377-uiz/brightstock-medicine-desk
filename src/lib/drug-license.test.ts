import { describe, expect, it, vi } from "vitest";
const { storeQuery, queryEq, querySingle } = vi.hoisted(() => ({ storeQuery: vi.fn(), queryEq: vi.fn(), querySingle: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: storeQuery } }));
vi.mock("@/lib/offline/cached-query", () => ({ ck: (id: string, name: string) => `${id}:${name}`, cq: (_key: string, run: () => unknown) => run() }));
import { drugLicenseSchema, normalizeDrugLicense, withStoreDrugLicense } from "./drug-license";

describe("optional store drug license", () => {
  it("retains the admin's entered number", () => {
    expect(normalizeDrugLicense("  WB/20B-123 & 21B/456  ")).toBe("WB/20B-123 & 21B/456");
  });
  it("clears the license when left blank", () => {
    expect(normalizeDrugLicense("   ")).toBeNull();
  });
  it("rejects unsafe or oversized input", () => {
    expect(drugLicenseSchema.safeParse("<script>").success).toBe(false);
    expect(drugLicenseSchema.safeParse("A".repeat(201)).success).toBe(false);
  });
  it("reads only the selected store's license", async () => {
    storeQuery.mockReturnValue({ select: () => ({ eq: queryEq }) });
    queryEq.mockReturnValue({ maybeSingle: querySingle });
    querySingle.mockResolvedValue({ data: { drug_license_number: "WB/20B-123" }, error: null });
    const result = await withStoreDrugLicense(Promise.resolve({ data: { name: "Store" }, error: null }), "store-a");
    expect(queryEq).toHaveBeenCalledWith("id", "store-a");
    expect(result.data?.drug_license_number).toBe("WB/20B-123");
  });
  it("keeps billing settings usable when the optional host column is missing", async () => {
    querySingle.mockResolvedValue({ data: null, error: { message: "column does not exist" } });
    const result = await withStoreDrugLicense(Promise.resolve({ data: { name: "Store", gst_percentage: 18 }, error: null }), "store-a");
    expect(result).toEqual({ data: { name: "Store", gst_percentage: 18, drug_license_number: null }, error: null });
  });
});