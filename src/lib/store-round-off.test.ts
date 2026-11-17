import { beforeEach, describe, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ rpc: vi.fn(), invoke: vi.fn(), cached: vi.fn(), online: true, mode: "cloud", demo: false, localFrom: vi.fn(), demoFrom: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: m.rpc, functions: { invoke: m.invoke } } }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: m.demoFrom } }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => m.demo }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: () => m.mode }));
vi.mock("@/lib/local-supabase", () => ({ localFrom: m.localFrom }));
vi.mock("@/lib/offline/connectivity", () => ({ isOnlineNow: () => m.online }));
vi.mock("@/lib/offline/cached-query", () => ({ ck: (id: string, key: string) => `${id}:${key}`, cq: (_: string, read: () => unknown) => read(), writeCached: m.cached }));
import { readStoreRoundOff, saveStoreRoundOff } from "./store-round-off";
describe("store-scoped round-off persistence", () => {
  beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); m.online = true; m.mode = "cloud"; m.demo = false; });
  it("keeps Local preferences on the existing device settings adapter", async () => {
    m.mode = "local";
    m.localFrom.mockReturnValue({ upsert: vi.fn().mockResolvedValue({ error: null }) });
    await saveStoreRoundOff("local-store", true);
    expect(m.localFrom).toHaveBeenCalledWith("local-store", "medico_settings");
    expect(m.invoke).not.toHaveBeenCalled();
  });
  it("never sends demo preferences to real services", async () => {
    m.demo = true;
    m.demoFrom.mockReturnValue({ upsert: vi.fn().mockResolvedValue({ error: null }) });
    await saveStoreRoundOff("demo-store", false);
    expect(m.demoFrom).toHaveBeenCalledWith("medico_settings");
    expect(m.invoke).not.toHaveBeenCalled();
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("reads one store via public RPC, not direct listing", async () => {
    m.rpc.mockResolvedValue({ data: true, error: null });
    expect(await readStoreRoundOff("store-a")).toBe(true);
    expect(m.rpc).toHaveBeenCalledWith("medico_get_store_round_off", { _store_id: "store-a" });
  });
  it("defaults to off only on a successful unset preference", async () => {
    m.rpc.mockResolvedValue({ data: false, error: null });
    expect(await readStoreRoundOff("store-a")).toBe(false);
  });
  it("does not silently disable rounding on a failed read", async () => {
    m.rpc.mockResolvedValue({ data: null, error: new Error("offline") });
    await expect(readStoreRoundOff("store-a")).rejects.toThrow("Could not load");
  });
  it("saves through verified service and caches only confirmed success", async () => {
    localStorage.setItem("currentStore", JSON.stringify({ id: "store-a", access_code: "test-access" }));
    m.invoke.mockResolvedValue({ data: { enabled: true }, error: null });
    await saveStoreRoundOff("store-a", true);
    expect(m.invoke).toHaveBeenCalledWith("medico-manage-store-round-off", { body: { store_id: "store-a", password: "test-access", enabled: true } });
    expect(m.cached).toHaveBeenCalledWith("store-a:store:round_off", true);
  });
  it("rejects missing store access without writing", async () => {
    await expect(saveStoreRoundOff("store-a", true)).rejects.toThrow("Sign in");
    expect(m.invoke).not.toHaveBeenCalled();
  });
  it("rejects offline saves and leaves cached preference intact", async () => {
    m.online = false;
    await expect(saveStoreRoundOff("store-a", true)).rejects.toThrow("Connect");
    expect(m.cached).not.toHaveBeenCalled();
  });
});