/** Desktop-only: remembers on this computer the store password that was verified online at sign-in,
 * so the pharmacy data file opens without asking for a second password. */
import { openDB } from "idb";
import { isLocalDesktopRuntime } from "@/lib/local-desktop";

export interface DesktopUnlock {
  storeId: string;
  /** Store password verified online at the last sign-in. New data files are created with it. */
  loginPassword: string;
  /** Only set for data files created before this sign-in flow; entered once and remembered. */
  dataPassword?: string;
  savedAt: string;
}

const DB_NAME = "medico-desktop-unlock";
const STORE = "unlock";

function database() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: "storeId" });
    },
  });
}

export async function getDesktopUnlock(storeId: string): Promise<DesktopUnlock | undefined> {
  if (!isLocalDesktopRuntime()) return undefined;
  const db = await database();
  return (await db.get(STORE, storeId)) as DesktopUnlock | undefined;
}

export async function rememberLoginPassword(storeId: string, loginPassword: string): Promise<void> {
  if (!isLocalDesktopRuntime()) return;
  const db = await database();
  const current = (await db.get(STORE, storeId)) as DesktopUnlock | undefined;
  const entry: DesktopUnlock = { ...current, storeId, loginPassword, savedAt: new Date().toISOString() };
  await db.put(STORE, entry);
}

export async function rememberDataPassword(storeId: string, dataPassword: string): Promise<void> {
  if (!isLocalDesktopRuntime()) return;
  const db = await database();
  const current = (await db.get(STORE, storeId)) as DesktopUnlock | undefined;
  if (!current) return;
  await db.put(STORE, { ...current, dataPassword });
}
