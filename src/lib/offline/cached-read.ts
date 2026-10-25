/**
 * Read-side caching for dashboard / analytics screens.
 *
 * Keeps the last successfully-fetched snapshot in IndexedDB so an offline
 * screen shows real (slightly stale) numbers with a "Last updated Xm ago"
 * label instead of a blank or broken view. Write paths never use this.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { offlineDb } from "./db";
import { isOnlineNow, useConnectivity } from "./connectivity";

export async function readCache<T>(key: string): Promise<{ payload: T; fetchedAt: string } | null> {
  try {
    const row = await offlineDb.cached_reads.get(key);
    if (!row) return null;
    return { payload: row.payload as T, fetchedAt: row.fetched_at };
  } catch {
    return null;
  }
}

export async function writeCache(key: string, payload: unknown) {
  try {
    await offlineDb.cached_reads.put({ key, payload, fetched_at: new Date().toISOString() });
  } catch {
    /* quota / private mode — caching is best-effort */
  }
}

/**
 * Fetch with fallback: returns fresh data when the call succeeds (and caches
 * it), otherwise the last cached snapshot.
 */
export async function cachedFetch<T>(
  key: string,
  fetcher: () => Promise<T>,
): Promise<{ data: T | null; fromCache: boolean; fetchedAt: string | null }> {
  if (isOnlineNow()) {
    try {
      const fresh = await fetcher();
      await writeCache(key, fresh);
      return { data: fresh, fromCache: false, fetchedAt: new Date().toISOString() };
    } catch {
      /* fall through to cache */
    }
  }
  const cached = await readCache<T>(key);
  if (cached) return { data: cached.payload, fromCache: true, fetchedAt: cached.fetchedAt };
  return { data: null, fromCache: false, fetchedAt: null };
}

export function formatAgo(iso: string | null): string {
  if (!iso) return "";
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

/** Hook version for screens that just need the snapshot + staleness label. */
export function useCachedSnapshot<T>(key: string, fetcher: () => Promise<T>, deps: unknown[] = []) {
  const { isOnline } = useConnectivity();
  const [data, setData] = useState<T | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const reload = useCallback(async () => {
    setLoading(true);
    const res = await cachedFetch<T>(key, () => fetcherRef.current());
    setData(res.data);
    setFromCache(res.fromCache);
    setFetchedAt(res.fetchedAt);
    setLoading(false);
  }, [key]);

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, isOnline, ...deps]);

  return {
    data,
    loading,
    isStale: fromCache || !isOnline,
    staleLabel: fromCache ? `Last updated ${formatAgo(fetchedAt)} — offline` : "",
    reload,
  };
}
