import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ online: false, mode: "cloud", demo: false,
  generate: vi.fn(), invoke: vi.fn() }));
vi.mock("qrcode", () => ({ default: { toDataURL: state.generate, create: () => ({ modules: { size: 1, data: [1] } }) } }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: state.invoke } } }));
vi.mock("./storage-mode", () => ({ getStorageModeSync: () => state.mode }));
vi.mock("./demo-supabase", () => ({ isDemoMode: () => state.demo }));
vi.mock("./offline/connectivity", () => ({ isOnlineNow: () => state.online }));
import { getStaticUpiQr, saveStaticUpiQr, syncStaticUpiQr } from "./upi-qr-cache";
const png = (text: string) => `data:image/png;base64,${btoa(text)}`;
beforeEach(() => {
  localStorage.clear(); state.online = false; state.mode = "cloud"; state.demo = false;
  state.generate.mockReset().mockImplementation(async text => png(text));
  state.invoke.mockReset().mockResolvedValue({ data: { success: true, publicUrl: "https://example.com/qr.png" }, error: null });
});
describe("SALEzy persistent offline QR", () => {
  it("stores a static PNG under the SALEzy store key and reuses it without network", async () => {
    const image = await saveStaticUpiQr("store-a", " shop@upi ", "Shop");
    expect(image).toBe(png("upi://pay?pa=shop%40upi&pn=Shop&cu=INR"));
    expect(JSON.parse(localStorage.getItem("salezy:upi-qr:store-a") || "{}").png).toBe(image);
    expect(getStaticUpiQr("store-a", "shop@upi", "Shop")).toBe(image);
    await saveStaticUpiQr("store-a", "shop@upi", "Shop");
    expect(state.generate).toHaveBeenCalledTimes(1); expect(state.invoke).not.toHaveBeenCalled();
  });
  it("does not reuse another store's PNG", async () => {
    await saveStaticUpiQr("store-a", "a@upi", "A");
    expect(getStaticUpiQr("store-b", "a@upi", "A")).toMatch(/^data:image\/svg\+xml/);
    expect(localStorage.getItem("salezy:upi-qr:store-b")).toBeNull();
  });
  it("regenerates when either payment ID or payee name changes", async () => {
    const old = await saveStaticUpiQr("store-a", "a@upi", "A");
    expect(getStaticUpiQr("store-a", "b@upi", "A")).not.toBe(old);
    await syncStaticUpiQr("store-a", "b@upi", "B");
    expect(getStaticUpiQr("store-a", "b@upi", "B")).toBe(png("upi://pay?pa=b%40upi&pn=B&cu=INR"));
    expect(getStaticUpiQr("store-a", "b@upi", "C")).not.toBe(getStaticUpiQr("store-a", "b@upi", "B"));
  });
  it("clears only the matching store when UPI is removed", async () => {
    await saveStaticUpiQr("store-a", "a@upi", "A"); await saveStaticUpiQr("store-b", "b@upi", "B");
    await syncStaticUpiQr("store-a", "", "A");
    expect(getStaticUpiQr("store-a", "", "A")).toBe("");
    expect(localStorage.getItem("salezy:upi-qr:store-a")).toBeNull();
    expect(localStorage.getItem("salezy:upi-qr:store-b")).not.toBeNull();
  });
  it("keeps Local-plan QRs device-only even on a connected settings save", async () => {
    state.online = true; state.mode = "local";
    await syncStaticUpiQr("store-a", "a@upi", "A", { upload: true });
    expect(state.invoke).not.toHaveBeenCalled(); expect(getStaticUpiQr("store-a", "a@upi", "A")).toMatch(/^data:image\/png/);
  });
  it("does not upload from demo or an unrelated logged-in store", async () => {
    state.online = true; localStorage.setItem("currentStore", JSON.stringify({ id: "store-b", access_code: "test" }));
    await syncStaticUpiQr("store-a", "a@upi", "A", { upload: true }); expect(state.invoke).not.toHaveBeenCalled();
    state.demo = true; localStorage.setItem("currentStore", JSON.stringify({ id: "store-a", access_code: "test" }));
    await syncStaticUpiQr("store-a", "a@upi", "A", { upload: true }); expect(state.invoke).not.toHaveBeenCalled();
  });
  it("backs up through the managed asset function only when explicitly requested", async () => {
    state.online = true; localStorage.setItem("currentStore", JSON.stringify({ id: "store-a", access_code: "test" }));
    await syncStaticUpiQr("store-a", "a@upi", "A"); expect(state.invoke).not.toHaveBeenCalled();
    await syncStaticUpiQr("store-a", "a@upi", "A", { upload: true });
    expect(state.invoke).toHaveBeenCalledWith("upload-public-asset", expect.objectContaining({ body: expect.objectContaining({ storeId: "store-a", contentType: "image/png", fileName: expect.stringMatching(/^salezy-store-a-upi-qr-/) }) }));
  });
  it("keeps the offline PNG when its backup fails", async () => {
    state.online = true; state.invoke.mockRejectedValue(new Error("Network error"));
    localStorage.setItem("currentStore", JSON.stringify({ id: "store-a", access_code: "test" }));
    await syncStaticUpiQr("store-a", "a@upi", "A", { upload: true });
    expect(getStaticUpiQr("store-a", "a@upi", "A")).toBe(png("upi://pay?pa=a%40upi&pn=A&cu=INR"));
  });
  it("does not overwrite newer payment details with a slow earlier generation", async () => {
    let finish: ((s: string) => void) | undefined;
    state.generate.mockImplementationOnce(() => new Promise<string>(resolve => { finish = resolve; }));
    const first = saveStaticUpiQr("store-a", "old@upi", "Old");
    await saveStaticUpiQr("store-a", "new@upi", "New");
    finish?.(png("old")); await first;
    expect(getStaticUpiQr("store-a", "new@upi", "New")).toBe(png("upi://pay?pa=new%40upi&pn=New&cu=INR"));
  });
});