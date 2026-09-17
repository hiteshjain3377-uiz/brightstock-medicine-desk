/**
 * Tiny read-through cache for counter screens.
 *
 * `cq(key, fetcher)` runs the Supabase query when online and keeps the last
 * successful result in localStorage, so a dropped connection still renders the
 * most recent data instead of an empty screen.
 */
import { isOnlineNow } from "./connectivity";

export function ck(storeId: string, scope: string, suffix = ""): string {
  return `oc:${storeId}:${scope}${suffix ? `:${suffix}` : ""}`;
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / unavailable — cache is best-effort */
  }
}

export async function cq<T = any>(
  key: string,
  fetcher: () => PromiseLike<{ data: any; error: any }>,
): Promise<{ data: T | null; error: any; fromCache: boolean }> {
  if (!isOnlineNow()) {
    return { data: readCache<T>(key), error: null, fromCache: true };
  }
  try {
    const { data, error } = await fetcher();
    if (error) {
      const cached = readCache<T>(key);
      return { data: cached, error: cached ? null : error, fromCache: !!cached };
    }
    if (data !== null && data !== undefined) writeCache(key, data);
    return { data: data as T, error: null, fromCache: false };
  } catch (e) {
    const cached = readCache<T>(key);
    return { data: cached, error: cached ? null : e, fromCache: !!cached };
  }
}
