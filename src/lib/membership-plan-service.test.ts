import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ demo: false, local: false, from: vi.fn(), rpc: vi.fn(), invoke: vi.fn(), cached: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc, functions: { invoke: mocks.invoke } } }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => mocks.demo }));
vi.mock("@/lib/current-local-store", () => ({ shouldRouteLocal: () => mocks.local, getCurrentLocalStoreId: () => "store-a" }));
vi.mock("@/lib/offline/cached-query", () => ({ ck: (id: string, key: string) => `${id}:${key}`, cq: (_: string, run: () => unknown) => run(), writeCached: mocks.cached }));
import { readMembershipMinimums, saveMembershipPlan } from "./membership-plan-service";
describe("membership minimum routing", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.demo = false; mocks.local = false; localStorage.clear(); });
  it("reads only the requested Cloud store", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ tier: "gold", min_order_value: "500" }], error: null });
    expect(await readMembershipMinimums("store-a")).toEqual({ gold: 500 });
    expect(mocks.rpc).toHaveBeenCalledWith("medico_get_membership_plan_minimums", { _store_id: "store-a" });
  });
  it("does not silently remove the restriction after a failed read", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    await expect(readMembershipMinimums("store-a")).rejects.toThrow("unavailable");
  });
  it.each(["demo", "local"] as const)("keeps %s reads away from Cloud", async mode => {
    mocks[mode] = true;
    const eq = vi.fn().mockResolvedValue({ data: [{ tier: "silver", min_order_value: 299 }], error: null });
    mocks.from.mockReturnValue({ select: () => ({ eq }) });
    expect(await readMembershipMinimums("store-a")).toEqual({ silver: 299 });
    expect(eq).toHaveBeenCalledWith("store_id", "store-a");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("cannot save using another store's stored credentials", async () => {
    localStorage.setItem("currentStore", JSON.stringify({ id: "store-b", admin_password: "test-only" }));
    await expect(saveMembershipPlan("store-a", "gold", {}, 500)).rejects.toThrow("Sign in");
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});