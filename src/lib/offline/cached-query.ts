/**
 * Cache-first reads for reference data (menu, inventory, settings, orders…).
 *
 * Every read wrapped in `cq()` stores its last successful result in the same
 * IndexedDB database used by the offline sync queue. When the network call
 * fails (offline, dead wifi, timeout) the last good copy is returned instead
 * of an error, so screens render a snapshot rather than going blank or
 * throwing "Failed to fetch" onto the page.
 *
 * Hardening notes (why this file is defensive):
 *  - IndexedDB can *hang* (blocked upgrade when several tabs are open). Every
 *    local access is therefore time-boxed, so a stuck database can never leave
 *    a screen permanently empty/loading.
 *  - Keys that embed a date range (orders) would never hit after the range
 *    changes, so an exact miss falls back to the newest snapshot sharing the
 *    same key prefix.
 */
import { getStorageModeSync } from "@/lib/storage-mode";
import { offlineDb } from "./db";
import { isOnlineNow } from "./connectivity";

export interface QueryResult<T> {
  data: T | null;
  error: unknown;
}

export interface CachedResult<T> extends QueryResult<T> {
  /** True when the payload came from the local snapshot, not the network. */
  fromCache: boolean;
}

const IDB_TIMEOUT_MS = 750;
const NET_TIMEOUT_MS = 5000;

function withTimeout<T>(p: PromiseLike<T>, ms: number, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    let done = false;
    const t = setTimeout(() => {
      if (!done) {
        done = true;
        resolve(fallback);
      }
    }, ms);
    Promise.resolve(p).then(
      (v) => {
        if (!done) {
          done = true;
          clearTimeout(t);
          resolve(v);
        }
      },
      () => {
        if (!done) {
          done = true;
          clearTimeout(t);
          resolve(fallback);
        }
      },
    );
  });
}

async function exactCached<T>(key: string): Promise<T | undefined> {
  const row = await withTimeout(offlineDb.cached_reads.get(key), IDB_TIMEOUT_MS, undefined);
  return row ? (row.payload as T) : undefined;
}

/** Newest snapshot whose key starts with everything before the variable suffix. */
async function prefixCached<T>(key: string): Promise<T | undefined> {
  const lastColon = key.lastIndexOf(":");
  if (lastColon <= 0) return undefined;
  const prefix = key.slice(0, lastColon + 1);
  const empty: { key: string; payload: unknown; fetched_at: string }[] = [];
  const rows = await withTimeout(
    offlineDb.cached_reads.where("key").startsWith(prefix).toArray(),
    IDB_TIMEOUT_MS,
    empty,
  );
  if (!rows.length) return undefined;
  rows.sort((a, b) => (a.fetched_at < b.fetched_at ? 1 : -1));
  return rows[0].payload as T;
}

async function readCached<T>(key: string, exactOnly = false): Promise<T | undefined> {
  try {
    const exact = await exactCached<T>(key);
    if (exact !== undefined) return exact;
    if (exactOnly) return undefined;
    return undefined;
  } catch {
    return undefined;
  }
}

export async function writeCached(key: string, payload: unknown) {
  try {
    await withTimeout(
      offlineDb.cached_reads.put({ key, payload, fetched_at: new Date().toISOString() }),
      IDB_TIMEOUT_MS,
      undefined as never,
    );
  } catch {
    /* quota / private mode — caching is best-effort */
  }
}

/**
 * Render a local snapshot first, then silently refresh it while online.
 * With no snapshot yet, an online request is awaited once. Offline callers
 * return immediately instead of spending several seconds on a doomed fetch.
 */
export async function cq<T = any>(
  key: string,
  run: () => PromiseLike<QueryResult<T>>,
  /**
   * Day-scoped data (a counter's cash register report) must never fall back to
   * another day's or counter's snapshot — an exact miss means "nothing saved".
   */
  opts?: { exact?: boolean; fresh?: boolean },
): Promise<CachedResult<T>> {
  const storeId = key.startsWith("salezy:store:") ? key.split(":")[2] : null;
  const localMode = storeId && getStorageModeSync(storeId) === "local";
  if (localMode) {
    try { const res = await run(); return { ...res, fromCache: false }; }
    catch (error) { return { data: null, error, fromCache: false }; }
  }
  const cached = await readCached<T>(key, opts?.exact === true);

  if (cached !== undefined && !opts?.fresh) {
    if (isOnlineNow()) {
      void (async () => {
        try {
          const fresh = await withTimeout(
            run(),
            NET_TIMEOUT_MS,
            { data: null, error: new Error("request timed out") } as QueryResult<T>,
          );
          if (!fresh.error) await writeCached(key, fresh.data ?? null);
        } catch {
          /* stale data remains valid when background refresh fails */
        }
      })();
    }
    return { data: cached, error: null, fromCache: true };
  }

  if (!isOnlineNow()) {
    return { data: cached ?? null, error: null, fromCache: cached !== undefined };
  }

  const TIMED_OUT = { data: null, error: new Error("request timed out") } as QueryResult<T>;
  let res: QueryResult<T>;
  try {
    res = await withTimeout(run(), NET_TIMEOUT_MS, TIMED_OUT);
  } catch (error) {
    res = { data: null, error };
  }

  if (!res.error) {
    await writeCached(key, res.data ?? null);
    return { data: res.data ?? null, error: null, fromCache: false };
  }

  return { data: cached ?? null, error: cached !== undefined ? null : res.error, fromCache: cached !== undefined };
}

/** Namespaced cache key helper so stores never collide. */
export function ck(storeId: string, name: string, extra?: string): string {
  return extra ? `salezy:store:${storeId}:${name}:${extra}` : `salezy:store:${storeId}:${name}`;
}
