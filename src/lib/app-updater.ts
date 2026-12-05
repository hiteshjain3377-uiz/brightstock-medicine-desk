/**
 * In-app updater for the MEDIco Local desktop app (Tauri 2 updater plugin).
 *
 * Web builds and any non-desktop runtime get safe no-ops. The pharmacy data
 * lives in the folder the user picked (outside the app install folder), so
 * installing an update never touches it.
 */
import { detectLocalPhone, isLocalDesktopRuntime } from "@/lib/local-desktop";
import { isOnlineNow } from "@/lib/offline/connectivity";

export interface AppUpdateInfo {
  currentVersion: string;
  version: string;
  notes: string;
  date: string | null;
}

export interface DownloadProgress {
  downloaded: number;
  total: number | null;
}

type DownloadEvent = {
  event: "Started" | "Progress" | "Finished";
  data?: { contentLength?: number; chunkLength?: number };
};

interface NativeUpdate {
  version: string;
  currentVersion: string;
  body?: string | null;
  date?: string | null;
  download: (onEvent?: (event: DownloadEvent) => void) => Promise<void>;
  install: () => Promise<void>;
}

let pendingUpdate: NativeUpdate | null = null;
let autoCheckStarted = false;

const OFFLINE_MESSAGE = "You are offline. Connect to the internet to check for updates. Your data is safe.";

/** Returns true only the first time per app launch, so automatic checks run once. */
export function consumeAutoCheck(): boolean {
  if (autoCheckStarted) return false;
  autoCheckStarted = true;
  return true;
}

export async function getCurrentVersion(): Promise<string | null> {
  if (!isLocalDesktopRuntime()) return null;
  const { getVersion } = await import("@tauri-apps/api/app");
  return getVersion();
}

/** Asks the update server whether a newer version exists. Returns null when up to date. */
export async function checkForUpdate(): Promise<AppUpdateInfo | null> {
  if (!isLocalDesktopRuntime() || (await detectLocalPhone())) return null;
  if (!isOnlineNow()) throw new Error(OFFLINE_MESSAGE);
  const { check } = await import("@tauri-apps/plugin-updater");
  const update = (await check()) as unknown as NativeUpdate | null;
  pendingUpdate = update;
  if (!update) return null;
  return {
    currentVersion: update.currentVersion,
    version: update.version,
    notes: update.body ?? "",
    date: update.date ?? null,
  };
}

/** Downloads the update found by checkForUpdate. Nothing is installed yet. */
export async function downloadUpdate(onProgress: (progress: DownloadProgress) => void): Promise<void> {
  if (!pendingUpdate) throw new Error("Check for updates first.");
  if (!isOnlineNow()) throw new Error("You are offline. The update was not downloaded. Your data is safe.");
  let total: number | null = null;
  let downloaded = 0;
  await pendingUpdate.download((event) => {
    if (event.event === "Started") {
      total = event.data?.contentLength ?? null;
    } else if (event.event === "Progress") {
      downloaded += event.data?.chunkLength ?? 0;
      onProgress({ downloaded, total });
    } else if (event.event === "Finished") {
      onProgress({ downloaded: total ?? downloaded, total });
    }
  });
}

/** Installs the downloaded update, then restarts the app. */
export async function installUpdate(): Promise<void> {
  if (!pendingUpdate) throw new Error("Download the update first.");
  await pendingUpdate.install();
  const { relaunch } = await import("@tauri-apps/plugin-process");
  await relaunch();
}
