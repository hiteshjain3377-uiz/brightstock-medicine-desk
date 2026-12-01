/** Server-signed store sign-in proof; it lets this store read only its own online account records. */
const KEY = "medicolocal:store-session";
type Saved = { token: string; expiresAt: number };
export function saveStoreSession(session: unknown) {
  const s = session as Partial<Saved> | null;
  if (s && typeof s.token === "string" && typeof s.expiresAt === "number") localStorage.setItem(KEY, JSON.stringify(s));
}
export function getStoreSessionToken(): string | undefined {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null;
    if (s && s.expiresAt > Date.now() && typeof s.token === "string") return s.token;
  } catch { /* no session */ }
  localStorage.removeItem(KEY);
}
export function clearStoreSession() { localStorage.removeItem(KEY); }
