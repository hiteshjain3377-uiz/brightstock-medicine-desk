import { describe, expect, it, vi } from "vitest";
import { canRefreshApp, createOnlineUpdateCheck, isAppPreviewHost, isStaffAppPath } from "./app-update-policy";

describe("installed SALEzy update safety", () => {
  const clean = { online: true, visible: true, installed: true, editing: false, blocked: false, queued: 0, dialogOpen: false };
  it("refreshes a clean online installed app", () => expect(canRefreshApp(clean)).toBe(true));
  it("preserves unsaved form changes", () => expect(canRefreshApp({ ...clean, editing: true })).toBe(false));
  it("preserves an active POS bill", () => expect(canRefreshApp({ ...clean, blocked: true })).toBe(false));
  it("preserves pending financial writes", () => expect(canRefreshApp({ ...clean, queued: 1 })).toBe(false));
  it("does not interrupt open checkout or camera dialogs", () => expect(canRefreshApp({ ...clean, dialogOpen: true })).toBe(false));
  it("does not refresh offline", () => expect(canRefreshApp({ ...clean, online: false })).toBe(false));
  it("does not refresh a background app", () => expect(canRefreshApp({ ...clean, visible: false })).toBe(false));
  it("leaves ordinary browser tabs alone", () => expect(canRefreshApp({ ...clean, installed: false })).toBe(false));
  it("allows published custom domains and excludes every preview variant", () => {
    expect(isAppPreviewHost("salezy.bisionn.in")).toBe(false);
    expect(isAppPreviewHost("clock-in-crew-72.lovable.app")).toBe(false);
    expect(isAppPreviewHost("preview-v2--shop.example.com")).toBe(false);
    for (const host of ["localhost", "id-preview--abc.lovable.app", "id-preview-2--abc.lovable.app", "preview-draft--abc.gpt-eng.com", "project--abc-dev.lovable.app", "test.lovableproject-dev.com", "test.beta.lovable.dev"]) {
      expect(isAppPreviewHost(host), host).toBe(true);
    }
    expect(isAppPreviewHost("preview.example.com", "preview.example.com")).toBe(true);
  });
  it("never checks customer or payment pages as staff shells", () => {
    expect(isStaffAppPath("/cash-counter/store/Counter%201")).toBe(true);
    expect(isStaffAppPath("/admin/dashboard")).toBe(true);
    for (const path of ["/bill/store/123", "/loyalty-card/abc", "/catalog/store", "/~oauth", "/checkout/subscription", "/demo/dashboard"]) expect(isStaffAppPath(path)).toBe(false);
  });
  it("checks on opening and a later foreground event, without polling", async () => {
    let now = 0;
    const update = vi.fn().mockResolvedValue(undefined);
    const check = createOnlineUpdateCheck(update, () => true, () => now);
    await check();
    expect(update).toHaveBeenCalledTimes(1);
    await check();
    expect(update).toHaveBeenCalledTimes(1);
    now = 30_000;
    await check();
    expect(update).toHaveBeenCalledTimes(2);
  });
  it("avoids network checks offline and retries failed checks later", async () => {
    let online = false;
    let now = 0;
    const update = vi.fn().mockRejectedValue(new Error("network"));
    const check = createOnlineUpdateCheck(update, () => online, () => now);
    await check();
    expect(update).not.toHaveBeenCalled();
    online = true;
    await expect(check()).resolves.toBeUndefined();
    now = 30_000;
    await check();
    expect(update).toHaveBeenCalledTimes(2);
  });
  it("serializes overlapping foreground checks", async () => {
    let release: (() => void) | undefined;
    let now = 0;
    const update = vi.fn(() => new Promise<void>(resolve => { release = resolve; }));
    const check = createOnlineUpdateCheck(update, () => true, () => now);
    const first = check();
    now = 60_000;
    await check();
    expect(update).toHaveBeenCalledTimes(1);
    release?.();
    await first;
  });
});