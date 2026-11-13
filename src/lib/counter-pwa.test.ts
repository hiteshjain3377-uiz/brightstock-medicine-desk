import { beforeEach, describe, expect, it } from "vitest";
import { applyCounterManifest, counterIosInstallUrl, counterManifest, counterStartUrl, readCounterTarget, rememberCounterTarget } from "./counter-pwa";
import { counterTarget } from "../../public/counter-install.js";

describe("SALEzy counter installation isolation", () => {
  beforeEach(() => {
    localStorage.clear();
    document.head.innerHTML = '<title>SALEzy</title><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/admin.png">';
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "Chrome Android" });
  });
  it("launches the selected counter directly with encoded special characters", () => {
    expect(counterStartUrl({ storeId: "store-1", counterName: "Till A / 50%" })).toBe("/cash-counter/store-1/Till%20A%20%2F%2050%25");
  });
  it("carries the exact counter on the iPhone install URL without storage", () => {
    const path = "/cash-counter/store-1/Till%20A%20%2F%2050%25";
    const install = counterIosInstallUrl(path);
    expect(install).toBe("/counter-install.html?counter=%2Fcash-counter%2Fstore-1%2FTill%2520A%2520%252F%252050%2525");
    expect(counterTarget(new URL(install || "", window.location.origin).search, window.location.origin)).toBe(path);
    expect(localStorage.getItem("medico_counter_app_target")).toBeNull();
  });
  it.each(["/admin/dashboard", "https://example.com/cash-counter/s/c", "//example.com/cash-counter/s/c", "/cash-counter/s/..", "/cash-counter/s/%2e%2e", "/cash-counter/s/%", "/cash-counter/s/%20", "/cash-counter/s/c?admin=true", "/cash-counter/s/c#admin", "/cash-counter/s/c\\admin", "/cash-counter/s/%00"])("rejects unsafe iPhone launch target %s", path => {
    expect(counterIosInstallUrl(path)).toBeNull();
    expect(counterTarget(new URLSearchParams({ counter: path }).toString(), window.location.origin)).toBeNull();
  });
  it("rejects an install page without a counter", () => {
    expect(counterTarget("", window.location.origin)).toBeNull();
  });
  it("gives different counters separate identities without an Admin start URL", () => {
    const a = counterManifest({ storeId: "store-1", counterName: "Counter 1" });
    const b = counterManifest({ storeId: "store-1", counterName: "Counter 2" });
    expect(a.start_url).toBe("/cash-counter/store-1/Counter%201");
    expect(a.id).not.toBe(b.id);
    expect(a.scope).toBe(a.start_url);
  });
  it("stores only counter identity under SALEzy and rejects non-counter launch targets", () => {
    rememberCounterTarget({ storeId: "store-1", counterName: "Counter 1" });
    expect(readCounterTarget()?.path).toBe("/cash-counter/store-1/Counter%201");
    expect(localStorage.getItem("menufy_counter_app_target")).toBeNull();
    localStorage.setItem("medico_counter_app_target", JSON.stringify({ path: "/admin/dashboard" }));
    expect(readCounterTarget()).toBeNull();
  });
  it("keeps Safari on the exact counter page rather than the Admin manifest", () => {
    Object.defineProperty(navigator, "userAgent", { configurable: true, value: "iPhone Safari" });
    const restore = applyCounterManifest({ storeId: "store-1", counterName: "Counter 1" });
    expect(document.querySelector('link[rel="manifest"]')).toBeNull();
    expect(readCounterTarget()?.path).toBe("/cash-counter/store-1/Counter%201");
    restore();
  });
  it("restores the Admin installation identity after leaving the counter", () => {
    const restore = applyCounterManifest({ storeId: "store-1", counterName: "Counter 1" });
    expect(document.querySelector('link[rel="manifest"]')?.id).toBe("salezy-counter-manifest");
    restore();
    expect(document.querySelector('link[rel="manifest"]')?.getAttribute("href")).toBe("/manifest.webmanifest");
  });
});