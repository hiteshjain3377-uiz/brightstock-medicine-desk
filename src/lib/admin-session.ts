import { supabase as cloud } from "@/integrations/supabase/client";

const KEY = "storeAdminSessionToken";

export function getSessionToken(): string {
  let t = localStorage.getItem(KEY);
  if (!t) {
    t = crypto.randomUUID() + crypto.randomUUID();
    localStorage.setItem(KEY, t);
  }
  return t;
}

export function clearSessionToken() {
  localStorage.removeItem(KEY);
}

export function describeDevice(): string {
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome"
    : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Windows/.test(ua) ? "Windows" : /Android/.test(ua) ? "Android" : /iPhone|iPad|iPod/.test(ua) ? "iOS"
    : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Unknown OS";
  const kind = /Mobi|iPhone|Android/.test(ua) ? "Mobile" : /iPad|Tablet/.test(ua) ? "Tablet" : "Computer";
  return `${browser} on ${os} (${kind})`;
}

export async function callSessions(action: string, storeId: string, extra: Record<string, unknown> = {}) {
  const { data, error } = await cloud.functions.invoke("manage-store-sessions", {
    body: { action, store_id: storeId, session_token: getSessionToken(), ...extra },
  });
  if (error) {
    let msg = error.message;
    try { const b = await (error as any).context?.json(); if (b?.error) msg = b.error; } catch { /* ignore */ }
    throw new Error(msg);
  }
  return data;
}
