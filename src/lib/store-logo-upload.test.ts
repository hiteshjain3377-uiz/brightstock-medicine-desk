import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ demo: false, edge: vi.fn(), data: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: state.edge } } }));
vi.mock("@/lib/supabase", () => ({ supabase: { functions: { invoke: state.data } } }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: () => state.demo }));
import { uploadStoreLogo } from "./store-logo-upload";

beforeEach(() => { state.demo = false; state.edge.mockReset(); state.data.mockReset(); });
describe("store logo upload destination", () => {
  it("sends real store logos to the managed function, not the data host", async () => {
    const body = { storeId: "store-a", bucket: "store-logos", contentType: "image/webp" };
    state.edge.mockResolvedValue({ data: { success: true }, error: null });
    await uploadStoreLogo(body);
    expect(state.edge).toHaveBeenCalledWith("upload-public-asset", { body });
    expect(state.data).not.toHaveBeenCalled();
  });
  it("keeps demo logo requests on the intercepted demo client", async () => {
    state.demo = true;
    await uploadStoreLogo({ storeId: "demo" });
    expect(state.edge).not.toHaveBeenCalled();
    expect(state.data).toHaveBeenCalledWith("upload-public-asset", { body: { storeId: "demo" } });
  });
});