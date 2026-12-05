import { afterEach, describe, expect, it, vi } from "vitest";
import { isLocalDesktopRuntime, localDesktopCommand } from "./local-desktop";

afterEach(() => { vi.unstubAllGlobals(); });
describe("Local desktop isolation", () => {
  it("Starter/Pro web builds never select native storage", () => {
    vi.stubGlobal("__APP_TARGET__", "web");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(isLocalDesktopRuntime()).toBe(false);
  });
  it("a desktop build requires a real native bridge", () => {
    vi.stubGlobal("__APP_TARGET__", "desktop");
    vi.stubGlobal("window", {});
    expect(isLocalDesktopRuntime()).toBe(false);
  });
  it("native desktop selects the isolated maintenance boundary", () => {
    vi.stubGlobal("__APP_TARGET__", "desktop");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    expect(isLocalDesktopRuntime()).toBe(true);
  });
  it("missing native storage never falls back to an online command", async () => {
    vi.stubGlobal("__APP_TARGET__", "web");
    await expect(localDesktopCommand("local_status")).rejects.toThrow("pharmacy computer");
  });
});
describe("Phone detection", () => {
  it("an Android install is recognised from the app itself, even when the browser text hides it", async () => {
    vi.resetModules();
    vi.doMock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async (cmd: string) => (cmd === "local_platform" ? "android" : null)) }));
    vi.stubGlobal("__APP_TARGET__", "desktop");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" });
    const m = await import("./local-desktop");
    expect(await m.detectLocalPhone()).toBe(true);
    expect(m.isLocalPhoneRuntime()).toBe(true);
    vi.doUnmock("@tauri-apps/api/core");
  });
  it("the Windows app is never treated as a phone", async () => {
    vi.resetModules();
    vi.doMock("@tauri-apps/api/core", () => ({ invoke: vi.fn(async () => "windows") }));
    vi.stubGlobal("__APP_TARGET__", "desktop");
    vi.stubGlobal("window", { __TAURI_INTERNALS__: {} });
    vi.stubGlobal("navigator", { userAgent: "Mozilla/5.0 (Windows NT 10.0)" });
    const m = await import("./local-desktop");
    expect(await m.detectLocalPhone()).toBe(false);
    vi.doUnmock("@tauri-apps/api/core");
  });
});
