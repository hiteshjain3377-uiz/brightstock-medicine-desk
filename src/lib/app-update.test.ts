import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  register: vi.fn().mockResolvedValue(undefined), update: vi.fn().mockResolvedValue(undefined),
  events: {} as Record<string, (event: { isUpdate?: boolean }) => void>,
  queue: vi.fn().mockResolvedValue(0), legacy: vi.fn().mockResolvedValue([]),
  toast: vi.fn(), installed: vi.fn().mockReturnValue(true),
}));
vi.mock("workbox-window", () => ({ Workbox: class {
  register = mocks.register;
  update = mocks.update;
  addEventListener(name: string, cb: (event: { isUpdate?: boolean }) => void) { mocks.events[name] = cb; }
} }));
vi.mock("sonner", () => ({ toast: { info: mocks.toast } }));
vi.mock("./offline/db", () => ({ offlineDb: { sync_queue: { count: mocks.queue } } }));
vi.mock("./offline-db", () => ({ getUnsyncedOrders: mocks.legacy }));
vi.mock("./counter-pwa", () => ({ isStandaloneApp: mocks.installed }));
// Exercise the registrar in production independently of jsdom's localhost origin.
vi.mock("./app-update-policy", async importOriginal => ({
  ...await importOriginal<typeof import("./app-update-policy")>(), isAppPreviewHost: () => false,
}));

describe("online update registrar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PROD", true);
    vi.stubGlobal("__APP_TARGET__", "web");
    window.history.replaceState({}, "", "/admin/dashboard");
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { getRegistrations: vi.fn().mockResolvedValue([]) } });
  });
  it("checks on open and foreground, then defers activation when existing work was edited", async () => {
    const clock = vi.spyOn(Date, "now").mockReturnValue(100_000);
    const { setupAppUpdates } = await import("./app-update");
    await setupAppUpdates();
    expect(mocks.register).toHaveBeenCalledTimes(1);
    expect(mocks.update).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(160_000);
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2));
    document.dispatchEvent(new Event("input"));
    mocks.events.activated?.({ isUpdate: true });
    await vi.waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(1));
    expect(mocks.queue).toHaveBeenCalled();
    expect(mocks.legacy).toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it("unregisters only the app worker in preview without touching messaging workers", async () => {
    vi.stubEnv("PROD", false);
    const appRemove = vi.fn();
    const messagingRemove = vi.fn();
    navigator.serviceWorker.getRegistrations = vi.fn().mockResolvedValue([
      { active: { scriptURL: `${location.origin}/sw.js` }, unregister: appRemove },
      { active: { scriptURL: `${location.origin}/firebase-messaging-sw.js` }, unregister: messagingRemove },
    ]);
    const { setupAppUpdates } = await import("./app-update");
    await setupAppUpdates();
    expect(appRemove).toHaveBeenCalledTimes(1);
    expect(messagingRemove).not.toHaveBeenCalled();
    expect(mocks.register).not.toHaveBeenCalled();
  });
  it("never registers on public customer links", async () => {
    window.history.replaceState({}, "", "/bill/store/123");
    const { setupAppUpdates } = await import("./app-update");
    await setupAppUpdates();
    expect(mocks.register).not.toHaveBeenCalled();
  });
});