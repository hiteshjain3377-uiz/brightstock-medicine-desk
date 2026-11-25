/**
 * MEDIco Local desktop write-through.
 *
 * On the desktop app, every committed IndexedDB transaction made by the existing
 * Local adapters is copied atomically into the pharmacy's own data file
 * (medico.db in the folder the admin chose). The file is authoritative: after
 * unlock the webview cache is rebuilt from it. Nothing here touches the network.
 */
import type { IDBPDatabase } from "idb";
import { isLocalDesktopRuntime, localDesktopCommand } from "@/lib/local-desktop";

export interface MirrorChange { collection: string; key: string; value: Record<string, unknown> | null }

let active = false;
let failureListener: ((message: string) => void) | null = null;
const wrapped = new WeakMap<object, IDBPDatabase>();

/** Turned on only after the data file is unlocked and hydrated. */
export function setDesktopMirrorActive(on: boolean) { active = on; }
export function onDesktopMirrorFailure(listener: ((message: string) => void) | null) { failureListener = listener; }
export function desktopMirrorEnabled() { return active && isLocalDesktopRuntime(); }

export function recordKey(value: unknown, keyPath: unknown, explicitKey?: unknown): string | null {
  const key = explicitKey ?? (typeof keyPath === "string" && value && typeof value === "object"
    ? (value as Record<string, unknown>)[keyPath] : undefined);
  return typeof key === "string" || typeof key === "number" ? String(key) : null;
}

async function flush(changes: MirrorChange[]) {
  if (!changes.length) return;
  try {
    await localDesktopCommand("local_mirror", { requestId: crypto.randomUUID(), changes });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[medico-local] could not save to the data file", message);
    failureListener?.(message);
  }
}

function wrapStore(store: any, collection: string, changes: MirrorChange[]) {
  return new Proxy(store, {
    get(target, prop) {
      const original = Reflect.get(target, prop, target);
      if (prop === "put" || prop === "add") {
        return async (value: Record<string, unknown>, key?: unknown) => {
          const result = await original.call(target, value, key);
          const k = recordKey(value, target.keyPath, key ?? result);
          if (k) changes.push({ collection, key: k, value: JSON.parse(JSON.stringify(value)) });
          return result;
        };
      }
      if (prop === "delete") {
        return async (key: unknown) => {
          const result = await original.call(target, key);
          const k = recordKey(null, null, key);
          if (k) changes.push({ collection, key: k, value: null });
          else console.warn("[medico-local] range delete is not mirrored", collection);
          return result;
        };
      }
      if (prop === "clear") {
        return async () => { const r = await original.call(target); changes.push({ collection, key: "*", value: null }); return r; };
      }
      return typeof original === "function" ? original.bind(target) : original;
    },
  });
}

function wrapTx(tx: any, mode: string | undefined) {
  if (mode !== "readwrite") return tx;
  const changes: MirrorChange[] = [];
  tx.done.then(() => flush(changes), () => undefined);
  return new Proxy(tx, {
    get(target, prop) {
      if (prop === "objectStore") return (name: string) => wrapStore(target.objectStore(name), name, changes);
      if (prop === "store") { const single = target.store; return single ? wrapStore(single, single.name, changes) : single; }
      const original = Reflect.get(target, prop, target);
      return typeof original === "function" ? original.bind(target) : original;
    },
  });
}

export function withDesktopMirror(db: IDBPDatabase): IDBPDatabase {
  if (!isLocalDesktopRuntime()) return db;
  const cached = wrapped.get(db);
  if (cached) return cached;
  const proxy = new Proxy(db, {
    get(target, prop) {
      const original = Reflect.get(target, prop, target) as any;
      if (prop === "transaction") {
        return (names: string | string[], mode?: IDBTransactionMode, opts?: unknown) =>
          active ? wrapTx(original.call(target, names, mode, opts), mode) : original.call(target, names, mode, opts);
      }
      if (prop === "put" || prop === "add" || prop === "delete" || prop === "clear") {
        return async (name: string, ...args: unknown[]) => {
          if (!active) return original.call(target, name, ...args);
          const tx = wrapTx(target.transaction(name, "readwrite"), "readwrite");
          const store = tx.objectStore(name);
          const result = await (store as any)[prop](...args);
          await tx.done;
          return result;
        };
      }
      return typeof original === "function" ? original.bind(target) : original;
    },
  }) as IDBPDatabase;
  wrapped.set(db, proxy);
  return proxy;
}
