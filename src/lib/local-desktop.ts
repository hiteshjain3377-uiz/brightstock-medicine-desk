/** Native-only maintenance boundary. No fallback to cloud or browser storage. */
export function isLocalDesktopRuntime(): boolean {
  return typeof __APP_TARGET__ !== "undefined" && __APP_TARGET__ === "desktop" &&
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
let phoneRuntime: boolean | null = null;
const phoneUserAgent = () => typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);
/** True inside the installed Android/iPhone app, which has no in-app updater or folder picker. */
export function isLocalPhoneRuntime(): boolean {
  if (!isLocalDesktopRuntime()) return false;
  return phoneRuntime ?? phoneUserAgent();
}
/** Asks the installed app which system it runs on; the user agent is only a fallback for older installs. */
export async function detectLocalPhone(): Promise<boolean> {
  if (!isLocalDesktopRuntime()) return false;
  if (phoneRuntime !== null) return phoneRuntime;
  try {
    const os = await localDesktopCommand<string>("local_platform");
    phoneRuntime = os === "android" || os === "ios";
  } catch {
    phoneRuntime = phoneUserAgent();
  }
  return phoneRuntime;
}
/** Phone data places: "app" is private app storage, "storage" is the app's own folder in phone storage. */
export type PhoneDataPlace = "app" | "storage";
export interface LocalDesktopStatus {
  folder: string;
  store_id: string;
  schema_version: number;
  unlocked: boolean;
  last_backup: string | null;
  file_bytes: number;
}
export async function localDesktopCommand<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isLocalDesktopRuntime()) throw new Error("Open MEDIco Local on your pharmacy computer.");
  const { invoke } = await import("@tauri-apps/api/core");
  return (invoke as (command: string, args?: Record<string, unknown>) => Promise<unknown>)(command, args) as Promise<T>;
}
export async function chooseLocalDirectory(): Promise<string | null> {
  return localDesktopCommand<string | null>("local_pick_folder");
}
/** Phone only: the per-store data folder in the chosen place, created when missing. */
export async function phoneDataFolder(place: PhoneDataPlace, storeId: string): Promise<string | null> {
  return localDesktopCommand<string | null>("local_pick_folder", { place, storeId });
}
