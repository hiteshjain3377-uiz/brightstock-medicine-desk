/** Only staff shells participate; customer links and desktop packages stay network-only. */
export const isStaffAppPath = (path: string) => /^\/(admin|cash-counter|counter-app|shared)(\/|$)/.test(path);

export function isAppPreviewHost(host: string, delegatedHost?: string): boolean {
  const hostname = host.toLowerCase();
  return hostname === delegatedHost?.toLowerCase() ||
    /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(hostname) ||
    /(^|\.)(lovableproject(?:-dev)?\.com|beta\.lovable\.dev)$/.test(hostname) ||
    (/\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(hostname) &&
      /^(?:(?:id-preview|preview)(?:-[a-z0-9]+)?--.+|project--.+-dev)$/.test(hostname.split('.')[0]));
}

export function canRefreshApp(state: {
  online: boolean; visible: boolean; installed: boolean; editing: boolean;
  blocked: boolean; queued: number; dialogOpen: boolean;
}): boolean {
  return state.online && state.visible && state.installed && !state.editing &&
    !state.blocked && state.queued === 0 && !state.dialogOpen;
}

/** One request at a time; event-driven only, never background version polling. */
export function createOnlineUpdateCheck(update: () => Promise<unknown>, available: () => boolean, now = Date.now) {
  let running = false;
  let lastCheck = -Infinity;
  return async () => {
    if (!available() || running || now() - lastCheck < 30_000) return;
    running = true;
    lastCheck = now();
    try { await update(); } catch { /* Offline/captive portal: keep the current app usable. */ }
    finally { running = false; }
  };
}