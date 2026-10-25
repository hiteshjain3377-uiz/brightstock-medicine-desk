/**
 * Real connectivity detection.
 *
 * `navigator.onLine` lies (it reports true on a connected-but-dead network),
 * so it is only used as a fast negative signal. The source of truth is a cheap
 * periodic reachability probe against the shared backend.
 */
import { useEffect, useState, useSyncExternalStore } from "react";
import { SHARED_BACKEND_URL_EXPORT } from "@/lib/shared-backend";

const PING_INTERVAL_MS = 12_000;
const PING_TIMEOUT_MS = 6_000;

type Listener = () => void;

let online = typeof navigator === "undefined" ? true : navigator.onLine;
let lastCheckedAt = 0;
const listeners = new Set<Listener>();
let timer: ReturnType<typeof setInterval> | null = null;
let probing = false;

function emit() {
  listeners.forEach((l) => l());
}

function setOnline(next: boolean) {
  lastCheckedAt = Date.now();
  if (next === online) return;
  online = next;
  emit();
}

function probeUrl(): string | null {
  const base = SHARED_BACKEND_URL_EXPORT;
  if (!base) return null;
  return `${String(base).replace(/\/$/, "")}/auth/v1/health`;
}

export async function probeConnectivity(): Promise<boolean> {
  if (probing) return online;
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    setOnline(false);
    return false;
  }
  const url = probeUrl();
  if (!url) {
    setOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    return online;
  }
  probing = true;
  const controller = new AbortController();
  const t = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);
  try {
    await fetch(`${url}?t=${Date.now()}`, {
      method: "GET",
      cache: "no-store",
      mode: "cors",
      signal: controller.signal,
    });
    // Any HTTP answer (even 4xx) proves the network path is alive.
    setOnline(true);
  } catch {
    setOnline(false);
  } finally {
    clearTimeout(t);
    probing = false;
  }
  return online && (typeof navigator === "undefined" || navigator.onLine !== false);
}

function start() {
  if (timer || typeof window === "undefined") return;
  window.addEventListener("online", () => void probeConnectivity());
  window.addEventListener("offline", () => setOnline(false));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void probeConnectivity();
  });
  timer = setInterval(() => void probeConnectivity(), PING_INTERVAL_MS);
  void probeConnectivity();
}

export function isOnlineNow(): boolean {
  return online && (typeof navigator === "undefined" || navigator.onLine !== false);
}

export function lastConnectivityCheck(): number {
  return lastCheckedAt;
}

export function subscribeConnectivity(listener: Listener): () => void {
  start();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Single source of truth for "are we actually online". */
export function useConnectivity(): { isOnline: boolean } {
  const isOnline = useSyncExternalStore(
    subscribeConnectivity,
    () => online,
    () => true,
  );
  return { isOnline };
}

/** Convenience for non-React code that wants the engine running. */
export function ensureConnectivityMonitor() {
  start();
}

/** Small helper: true when an error looks like a transport failure. */
export function isNetworkError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err ?? "");
  return (
    /Failed to fetch|NetworkError|Load failed|ERR_INTERNET|ERR_NETWORK|timeout|AbortError|fetch failed/i.test(
      msg,
    ) || !isOnlineNow()
  );
}

export function useIsOnlineWithHeartbeat() {
  const { isOnline } = useConnectivity();
  const [, force] = useState(0);
  useEffect(() => {
    const i = setInterval(() => force((n) => n + 1), 30_000);
    return () => clearInterval(i);
  }, []);
  return isOnline;
}
