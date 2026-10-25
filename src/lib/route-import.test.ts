import { beforeEach, describe, expect, it, vi } from "vitest";
import { isRouteImportError, loadRoute } from "./route-import";

describe("route import recovery", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("recognizes the reported demo import failure", () => {
    expect(isRouteImportError(new TypeError("Failed to fetch dynamically imported module: /src/pages/DemoDashboard.tsx"))).toBe(true);
    expect(isRouteImportError(new Error("Invalid customer data"))).toBe(false);
  });

  it("clears the old reload marker after a successful import", async () => {
    sessionStorage.setItem("__SALEzy_chunk_reload__", "1");
    const page = { default: "demo" };
    expect(await loadRoute(async () => page)).toBe(page);
    expect(sessionStorage.getItem("__SALEzy_chunk_reload__")).toBeNull();
  });

  it("does not automatically reload twice within sixty seconds", async () => {
    sessionStorage.setItem("__SALEzy_chunk_reload__", String(Date.now()));
    const error = new TypeError("Failed to fetch dynamically imported module");
    await expect(loadRoute(() => Promise.reject(error))).rejects.toBe(error);
  });

  it("preserves unrelated application errors", async () => {
    const error = new Error("Invalid customer data");
    await expect(loadRoute(() => Promise.reject(error))).rejects.toBe(error);
    expect(sessionStorage.getItem("__SALEzy_chunk_reload__")).toBeNull();
  });
});