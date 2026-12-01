// Signed, short-lived proof that a store's code and password were verified server-side.
const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
async function key() {
  const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret) throw new Error('Signing key unavailable');
  return crypto.subtle.importKey('raw', enc.encode(`medicolocal-store-session:${secret}`), {name:'HMAC',hash:'SHA-256'}, false, ['sign','verify']);
}
export const STORE_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
export async function signStoreSession(storeId: string) {
  const expiresAt = Date.now() + STORE_SESSION_TTL_MS;
  const body = b64(enc.encode(JSON.stringify({sid: storeId, exp: expiresAt})));
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', await key(), enc.encode(body)));
  return {token: `${body}.${b64(sig)}`, expiresAt};
}
export async function verifyStoreSession(token: unknown): Promise<string | undefined> {
  if (typeof token !== 'string' || token.length > 512) return;
  const [body, sig] = token.split('.');
  if (!body || !sig) return;
  try {
    if (!await crypto.subtle.verify('HMAC', await key(), unb64(sig), enc.encode(body))) return;
    const {sid, exp} = JSON.parse(new TextDecoder().decode(unb64(body)));
    if (typeof sid === 'string' && typeof exp === 'number' && exp > Date.now()) return sid;
  } catch { /* invalid token */ }
}
