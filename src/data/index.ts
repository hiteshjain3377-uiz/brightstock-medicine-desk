/**
 * Adapter picker.
 *
 * Today both targets resolve to the Supabase implementation (Local plan is not
 * yet wired). Once the Tauri build is compiled with `__APP_TARGET__ = "desktop"`,
 * the import on that branch will switch to `./sqlite` which lives outside the
 * web bundle and calls Tauri `invoke()` under the hood.
 *
 * Screens should import from this file:
 *   import { repos } from "@/data";
 *   const orders = await repos.orders.list({ storeId });
 */

import type { Repos, AppTarget } from "./types";

declare const __APP_TARGET__: AppTarget | undefined;

const TARGET: AppTarget =
  typeof __APP_TARGET__ !== "undefined" ? __APP_TARGET__ : "web";

// NOTE: ./supabase and ./sqlite are intentionally NOT implemented yet.
// This file is the seam — feature screens can begin importing `repos` and
// we'll fill in the concrete adapters incrementally without touching them.
//
// When SqliteRepos is ready (desktop build only), uncomment the dynamic
// import below and remove the stub.

const stubRepos: Repos = new Proxy({} as Repos, {
  get() {
    throw new Error(
      "[data adapter] Repos not yet wired. Screens should keep using their " +
      "current supabase.from(...) calls until adapters are implemented."
    );
  },
});

export const repos: Repos = stubRepos;
export const appTarget: AppTarget = TARGET;

export type { Repos } from "./types";
export * from "./types";
