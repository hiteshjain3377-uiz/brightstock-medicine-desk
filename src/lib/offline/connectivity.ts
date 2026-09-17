/** Simple connectivity probe used by counter screens. */
export function isOnlineNow(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
}
