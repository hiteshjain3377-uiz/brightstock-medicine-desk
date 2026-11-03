import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ demo: false, mode: "cloud", invoke: vi.fn(async () => ({ error: null })) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: state.invoke } } }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: () => state.mode }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => state.demo, DEMO_STORE_ID: "demo-store-00000000-0000-0000-0000" }));
import { fireAddonEvent } from "./addon-webhooks";
import { validateAddonPushInput } from "../../supabase/functions/_shared/addon-push-input";
describe("add-on dispatch isolation", () => {
  beforeEach(() => { state.demo = false; state.mode = "cloud"; state.invoke.mockClear(); });
  it("never sends demo-store events to live functions", async () => {
    await fireAddonEvent("demo-store-00000000-0000-0000-0000", "order.created", {});
    expect(state.invoke).not.toHaveBeenCalled();
  });
  it("never sends events while the demo route is active", async () => {
    state.demo = true;
    await fireAddonEvent("12345678-1234-1234-1234-123456789012", "inventory.snapshot", {});
    expect(state.invoke).not.toHaveBeenCalled();
  });
  it("keeps Local events on the device", async () => {
    state.mode = "local";
    await fireAddonEvent("12345678-1234-1234-1234-123456789012", "order.created", {});
    expect(state.invoke).not.toHaveBeenCalled();
  });
  it("still dispatches real cloud-store events unchanged", async () => {
    await fireAddonEvent("12345678-1234-1234-1234-123456789012", "order.created", { id: "order" });
    expect(state.invoke).toHaveBeenCalledWith("addon-push", { body: { store_id: "12345678-1234-1234-1234-123456789012", event: "order.created", data: { id: "order" } } });
  });
  it("rejects invalid UUIDs before querying the store service", () => {
    expect(validateAddonPushInput({ store_id: "demo-store-00000000-0000-0000-0000", event: "order.created" })).toBe("store_id must be a valid UUID");
    expect(validateAddonPushInput({ store_id: "12345678-1234-1234-1234-123456789012", event: "order.created", data: {} })).toBeNull();
    expect(validateAddonPushInput(null)).toBe("Request body must be an object");
  });
});