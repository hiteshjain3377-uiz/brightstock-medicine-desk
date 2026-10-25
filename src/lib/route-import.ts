const RELOAD_KEY = "__SALEzy_chunk_reload__";
const RELOAD_WINDOW_MS = 60_000;

export function isRouteImportError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk .+ failed/i.test(message);
}

export async function loadRoute<T>(factory: () => Promise<T>): Promise<T> {
  try {
    const result = await factory();
    try { sessionStorage.removeItem(RELOAD_KEY); } catch { /* Storage may be unavailable. */ }
    return result;
  } catch (error) {
    if (!isRouteImportError(error) || !navigator.onLine) throw error;
    let canReload = false;
    try {
      const previous = Number(sessionStorage.getItem(RELOAD_KEY));
      canReload = !previous || Date.now() - previous >= RELOAD_WINDOW_MS;
      if (canReload) sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
    } catch { /* Fall through to the visible retry screen instead of a reload loop. */ }
    if (!canReload) throw error;
    window.location.reload();
    return new Promise<T>(() => {});
  }
}