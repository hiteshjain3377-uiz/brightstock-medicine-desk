/**
 * Per-store data-adapter picker.
 *
 * Each store row has a `storage_mode`:
 *   - "cloud"   → Supabase Postgres (Starter / Pro plans)
 *   - "local"   → IndexedDB on the user's device (Local plan, browser)
 *
 * If we're running inside the Tauri desktop shell (`__APP_TARGET__ ===
 * "desktop"`) Local-mode stores get the SQLite adapters instead, so the same
 * UI works against a real `.db` file on disk.
 *
 *   const repos = await getReposFor(storeId);
 *   const orders = await repos.orders.list({ storeId });
 *
 * Login + subscription/license checks should keep calling Supabase directly —
 * this picker is only for *domain* data (orders, catalog, inventory, khata, etc.).
 */
import { getStorageMode, getStorageModeSync, type StorageMode } from "@/lib/storage-mode";
import { makeIndexedDbOrdersRepo } from "./indexeddb/orders";
import type {
  AppTarget,
  OrdersRepo,
  Repos,
} from "./types";

declare const __APP_TARGET__: AppTarget | undefined;

const TARGET: AppTarget =
  typeof __APP_TARGET__ !== "undefined" ? __APP_TARGET__ : "web";

function notImplemented(name: string, mode: StorageMode): never {
  throw new Error(
    `[data adapter] ${name} repo is not implemented yet for storage_mode="${mode}". ` +
      `Migrate the calling screen feature-by-feature, or keep using supabase.from(...) ` +
      `directly for now.`,
  );
}

function makeStub<T extends object>(name: string, mode: StorageMode): T {
  return new Proxy({} as T, {
    get() {
      notImplemented(name, mode);
    },
  });
}

function buildIndexedDbRepos(storeId: string): Repos {
  return {
    orders: makeIndexedDbOrdersRepo(storeId),
    catalog: makeStub<Repos["catalog"]>("catalog", "local"),
    inventory: makeStub<Repos["inventory"]>("inventory", "local"),
    khata: makeStub<Repos["khata"]>("khata", "local"),
    cashRegister: makeStub<Repos["cashRegister"]>("cashRegister", "local"),
    settings: makeStub<Repos["settings"]>("settings", "local"),
  };
}

function buildSqliteRepos(): Repos {
  // Desktop build only. Dynamic require keeps Tauri off the web bundle.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const req = (Function("return require") as any)();
  const { sqliteOrdersRepo } = req("./sqlite/orders") as {
    sqliteOrdersRepo: OrdersRepo;
  };
  return {
    orders: sqliteOrdersRepo,
    catalog: makeStub<Repos["catalog"]>("catalog", "local"),
    inventory: makeStub<Repos["inventory"]>("inventory", "local"),
    khata: makeStub<Repos["khata"]>("khata", "local"),
    cashRegister: makeStub<Repos["cashRegister"]>("cashRegister", "local"),
    settings: makeStub<Repos["settings"]>("settings", "local"),
  };
}

function buildCloudRepos(): Repos {
  // Cloud (Supabase) adapters are migrated feature-by-feature. Today every
  // cloud screen still calls `supabase.from(...)` directly, so these stubs
  // are a safety net that fires only if someone calls `repos.x.*` against a
  // cloud store before the corresponding adapter has shipped.
  return {
    orders: makeStub<OrdersRepo>("orders", "cloud"),
    catalog: makeStub<Repos["catalog"]>("catalog", "cloud"),
    inventory: makeStub<Repos["inventory"]>("inventory", "cloud"),
    khata: makeStub<Repos["khata"]>("khata", "cloud"),
    cashRegister: makeStub<Repos["cashRegister"]>("cashRegister", "cloud"),
    settings: makeStub<Repos["settings"]>("settings", "cloud"),
  };
}

/** Async picker. Reads `stores.storage_mode` (cached). */
export async function getReposFor(storeId: string): Promise<Repos> {
  const mode = await getStorageMode(storeId);
  if (mode === "local") {
    return TARGET === "desktop" ? buildSqliteRepos() : buildIndexedDbRepos(storeId);
  }
  return buildCloudRepos();
}

/** Sync picker. Uses the last-known cached mode; defaults to cloud. */
export function getReposForSync(storeId: string): Repos {
  const mode = getStorageModeSync(storeId);
  if (mode === "local") {
    return TARGET === "desktop" ? buildSqliteRepos() : buildIndexedDbRepos(storeId);
  }
  return buildCloudRepos();
}

export const appTarget: AppTarget = TARGET;

export type { Repos } from "./types";
export * from "./types";
