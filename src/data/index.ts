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

function makeStub<T>(name: string): T {
  return new Proxy({} as T, {
    get() {
      notImplemented(name);
    },
  });
}

let repos: Repos;

if (TARGET === "desktop") {
  // Eagerly bind the desktop repos. Each one is a tiny module that talks to
  // Tauri `invoke()`. Importing them in the web bundle would pull in
  // @tauri-apps/api, so we only do it on the desktop branch.
  //
  // Using require-style dynamic resolution keeps Vite from trying to follow
  // these imports when building the web bundle. (Vite's tree-shaking + the
  // __APP_TARGET__ define drops this whole branch on the web build.)
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { sqliteOrdersRepo } = require("./sqlite/orders") as {
    sqliteOrdersRepo: OrdersRepo;
  };
  repos = {
    orders: sqliteOrdersRepo,
    menu: makeStub("menu"),
    inventory: makeStub("inventory"),
    khata: makeStub("khata"),
    cashRegister: makeStub("cashRegister"),
    settings: makeStub("settings"),
  };
} else {
  repos = {
    orders: makeStub<OrdersRepo>("orders"),
    menu: makeStub("menu"),
    inventory: makeStub("inventory"),
    khata: makeStub("khata"),
    cashRegister: makeStub("cashRegister"),
    settings: makeStub("settings"),
  };
}

export { repos };
export const appTarget: AppTarget = TARGET;

export type { Repos } from "./types";
export * from "./types";
