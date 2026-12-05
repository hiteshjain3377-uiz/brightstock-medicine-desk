/** Native-only maintenance boundary. No fallback to cloud or browser storage. */
export function isLocalDesktopRuntime(): boolean {
  return typeof __APP_TARGET__ !== "undefined" && __APP_TARGET__ === "desktop" &&
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}
/** True inside the installed Android/iPhone app, which has no in-app updater or folder picker. */
export function isLocalPhoneRuntime(): boolean {
  return isLocalDesktopRuntime() && typeof navigator !== "undefined" && /Android|iPhone|iPad/i.test(navigator.userAgent);
}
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