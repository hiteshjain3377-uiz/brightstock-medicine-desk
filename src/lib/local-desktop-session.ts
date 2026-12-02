/** Opens the pharmacy data file for a Local store and rebuilds the app's working copy from it. */
import { ensureLocalStore, getLocalDb } from "@/data/indexeddb/db";
import { setDesktopMirrorActive, type MirrorChange } from "@/data/indexeddb/desktop-mirror";
import { localDesktopCommand, type LocalDesktopStatus } from "@/lib/local-desktop";

export async function currentDesktopStatus(): Promise<LocalDesktopStatus | null> {
  try { return await localDesktopCommand<LocalDesktopStatus>("local_status"); } catch { return null; }
}

/** File is authoritative. A brand-new empty file is first filled from this computer's existing Local data. */
export async function hydrateFromDesktopFile(storeId: string): Promise<{ imported: number; loaded: number }> {
  setDesktopMirrorActive(false);
  const dump = await localDesktopCommand<Record<string, Record<string, unknown>[]>>("local_dump");
  const existing = await getLocalDb(storeId);
  let imported = 0;
  if (Object.keys(dump).length === 0) {
    const changes: MirrorChange[] = [];
    for (const name of Array.from(existing.objectStoreNames) as string[]) {
      const keyPath = existing.transaction(name).store.keyPath;
      for (const row of (await existing.getAll(name)) as Record<string, unknown>[]) {
        const key = typeof keyPath === "string" ? row[keyPath] : undefined;
        if (typeof key === "string" || typeof key === "number") changes.push({ collection: name, key: String(key), value: row });
      }
    }
    for (let i = 0; i < changes.length; i += 5000) {
      await localDesktopCommand("local_mirror", { requestId: crypto.randomUUID(), changes: changes.slice(i, i + 5000) });
    }
    imported = changes.length;
  } else {
    const names = Object.keys(dump);
    const db = await ensureLocalStore(storeId, names[0], names);
    const all = Array.from(db.objectStoreNames) as string[];
    const tx = db.transaction(all, "readwrite");
    for (const name of all) {
      const store = tx.objectStore(name);
      await store.clear();
      for (const row of dump[name] ?? []) await store.put(row);
    }
    await tx.done;
  }
  setDesktopMirrorActive(true);
  return { imported, loaded: Object.values(dump).reduce((n, rows) => n + rows.length, 0) };
}
