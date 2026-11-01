// Short-lived, server-signed staff proof. The current password fingerprint
// invalidates sessions on password rotation without a connected-host migration.
export interface StaffClaims { storeId: string; mode: "admin" | "counter"; counterName: string | null; expiresAt: number; fingerprint: string }
const encoder = new TextEncoder();
const encode = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decode = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function key(secret: string) {
  if (!secret) throw new Error("Session signing unavailable");
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}
export async function credentialFingerprint(credential: string, secret: string) {
  return encode(new Uint8Array(await crypto.subtle.sign("HMAC", await key(secret), encoder.encode(`credential:${credential}`))));
}
export async function signStaffSession(claims: StaffClaims, secret: string) {
  const payload = encode(encoder.encode(JSON.stringify(claims)));
  const signature = await crypto.subtle.sign("HMAC", await key(secret), encoder.encode(payload));
  return `${payload}.${encode(new Uint8Array(signature))}`;
}
export async function verifyStaffSession(token: string, secret: string, scope: { storeId: string; mode: string; counterName?: string | null }, credential: string, now = Date.now()): Promise<boolean> {
  try {
    if (token.length > 2000 || !credential) return false;
    const parts = token.split(".");
    if (parts.length !== 2) return false;
    const [payload, signature] = parts;
    if (!await crypto.subtle.verify("HMAC", await key(secret), decode(signature), encoder.encode(payload))) return false;
    const c: StaffClaims = JSON.parse(new TextDecoder().decode(decode(payload)));
    return c.storeId === scope.storeId && c.mode === scope.mode && c.counterName === (scope.mode === "counter" ? scope.counterName : null)
      && Number.isFinite(c.expiresAt) && c.expiresAt > now && c.fingerprint === await credentialFingerprint(credential, secret);
  } catch { return false; }
}