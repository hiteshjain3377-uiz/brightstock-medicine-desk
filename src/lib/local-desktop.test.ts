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