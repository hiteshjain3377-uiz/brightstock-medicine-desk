/**
 * Adapter picker.
 *
 * Web build  (default)  → all repos throw with a friendly message; today every
 *                         screen calls `supabase.from(...)` directly, so this
 *                         file is only used by code that has been migrated.
 * Desktop    (Tauri)    → real SQLite repos via `./sqlite/*`.
 *
 * Screens that have been migrated should import from this file:
 *   import { repos } from "@/data";
 *   const orders = await repos.orders.list({ storeId });
 */

import type { AppTarget, Repos, OrdersRepo } from "./types";

declare const __APP_TARGET__: AppTarget | undefined;

const TARGET: AppTarget =
  typeof __APP_TARGET__ !== "undefined" ? __APP_TARGET__ : "web";

function notImplemented(name: string): never {
  throw new Error(
    `[data adapter] ${name} repo is not implemented yet for target=${TARGET}. ` +
      `Screens should keep using their current supabase.from(...) calls until ` +
      `the corresponding adapter ships.`,
  );
}

function makeStub<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get() {
      notImplemented(name);
    },
  });
}

let repos: Repos;

if (TARGET === "desktop") {
  // Desktop build pulls in the SQLite adapters that talk to Tauri `invoke()`.
  // Vite's __APP_TARGET__ define + tree-shaking drop this whole branch from
  // the web bundle, so the dynamic import never reaches the browser.
  //
  // We use a sync require via Function constructor to avoid pulling
  // @tauri-apps/api into the web bundle even at type-resolution time.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const req = (Function("return require") as any)();
  const { sqliteOrdersRepo } = req("./sqlite/orders") as {
    sqliteOrdersRepo: OrdersRepo;
  };
  repos = {
    orders: sqliteOrdersRepo,
    menu: makeStub<Repos["menu"]>("menu"),
    inventory: makeStub<Repos["inventory"]>("inventory"),
    khata: makeStub<Repos["khata"]>("khata"),
    cashRegister: makeStub<Repos["cashRegister"]>("cashRegister"),
    settings: makeStub<Repos["settings"]>("settings"),
  };
} else {
  repos = {
    orders: makeStub<OrdersRepo>("orders"),
    menu: makeStub<Repos["menu"]>("menu"),
    inventory: makeStub<Repos["inventory"]>("inventory"),
    khata: makeStub<Repos["khata"]>("khata"),
    cashRegister: makeStub<Repos["cashRegister"]>("cashRegister"),
    settings: makeStub<Repos["settings"]>("settings"),
  };
}

export { repos };
export const appTarget: AppTarget = TARGET;

export type { Repos } from "./types";
export * from "./types";
