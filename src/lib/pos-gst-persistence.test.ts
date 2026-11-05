import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ local: false, online: true, row: { prices_include_gst: true, gst_enabled: false } as Record<string, unknown>, writes: [] as Record<string, unknown>[], cloud: vi.fn(), cache: vi.fn() }));
function query() {
  const q = {
    select: () => q, eq: () => q,
    update: (patch: Record<string, unknown>) => { state.writes.push(patch); state.row = { ...state.row, ...patch }; return q; },
    upsert: (patch: Record<string, unknown>) => { state.writes.push(patch); state.row = { ...state.row, ...patch }; return q; },
    maybeSingle: async () => ({ data: state.row, error: null }),
    single: async () => ({ data: state.row, error: null }),
  };
  return q;
}
vi.mock("@/lib/supabase", () => ({ supabase: { from: (...args: unknown[]) => { state.cloud(...args); return query(); } } }));
vi.mock("@/lib/local-supabase", () => ({ localFrom: () => query() }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => false }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: () => state.local ? "local" : "cloud" }));
vi.mock("@/lib/offline/connectivity", () => ({ isOnlineNow: () => state.online }));
vi.mock("@/lib/offline/cached-query", () => ({ ck: (s: string, k: string) => `${s}:${k}`, cq: (_k: string, run: () => unknown) => run(), writeCached: state.cache }));
import { readPosGstSettings, savePosGstSetting } from "./pos-gst-settings";

beforeEach(() => { vi.clearAllMocks(); state.local = false; state.online = true; state.row = { prices_include_gst: true, gst_enabled: false }; state.writes = []; });
describe("separate GST persistence", () => {
  it("changing Settings preserves the disabled POS GST gate", async () => {
    expect(await savePosGstSetting("store-a", "prices_include_gst", false)).toEqual({ prices_include_gst: false, gst_enabled: false });
    expect(state.writes).toEqual([{ prices_include_gst: false, gst_enabled: false }]);
  });
  it("changing POS enablement never changes price treatment", async () => {
    expect(await savePosGstSetting("store-a", "gst_enabled", true)).toEqual({ prices_include_gst: true, gst_enabled: true });
    expect(state.writes).toEqual([{ gst_enabled: true }]);
  });
  it("rejects offline Cloud saves before any reads or writes", async () => {
    state.online = false;
    await expect(savePosGstSetting("store-a", "gst_enabled", true)).rejects.toThrow("Connect");
    expect(state.cloud).not.toHaveBeenCalled();
    expect(state.writes).toEqual([]);
  });
  it("saves and reads both independent flags offline on Local without Cloud", async () => {
    state.local = true; state.online = false;
    await savePosGstSetting("local-a", "gst_enabled", true);
    expect(await readPosGstSettings("local-a")).toEqual({ prices_include_gst: true, gst_enabled: true });
    expect(state.writes[0]).toEqual({ id: "pos-gst:local-a", store_id: "local-a", prices_include_gst: true, gst_enabled: true });
    expect(state.cloud).not.toHaveBeenCalled();
  });
});