import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { openDB } from "idb";

const invoke = vi.fn(async () => undefined);
vi.mock("@tauri-apps/api/core", () => ({ invoke }));

async function setup() {
  vi.stubGlobal("__APP_TARGET__", "desktop");
  (window as any).__TAURI_INTERNALS__ = {};
  const m = await import("./desktop-mirror");
  const raw = await openDB(`t-${Math.random()}`, 1, { upgrade(db) { db.createObjectStore("orders", { keyPath: "id" }); db.createObjectStore("settings", { keyPath: "key" }); } });
  return { m, db: m.withDesktopMirror(raw) };
}
const flushed = () => new Promise((r) => setTimeout(r, 20));
afterEach(() => { invoke.mockClear(); vi.unstubAllGlobals(); });

describe("Local desktop data file write-through", () => {
  it("saves one committed bill transaction to the data file in one call", async () => {
    const { m, db } = await setup();
    m.setDesktopMirrorActive(true);
    const tx = db.transaction(["orders", "settings"], "readwrite");
    await tx.objectStore("orders").put({ id: "b1", total_amount: 30 });
    await tx.objectStore("settings").put({ key: "gst", value: 5 });
    await tx.done; await flushed();
    expect(invoke).toHaveBeenCalledTimes(1);
    const [, args] = invoke.mock.calls[0] as unknown as [string, { changes: unknown[] }];
    expect(args.changes).toEqual([
      { collection: "orders", key: "b1", value: { id: "b1", total_amount: 30 } },
      { collection: "settings", key: "gst", value: { key: "gst", value: 5 } },
    ]);
  });
  it("an aborted transaction writes nothing to the data file", async () => {
    const { m, db } = await setup();
    m.setDesktopMirrorActive(true);
    const tx = db.transaction("orders", "readwrite");
    await tx.objectStore("orders").put({ id: "b2" });
    tx.abort();
    await tx.done.catch(() => undefined); await flushed();
    expect(invoke).not.toHaveBeenCalled();
  });
  it("deletes and shortcut writes are saved; nothing is saved before unlock", async () => {
    const { m, db } = await setup();
    m.setDesktopMirrorActive(false);
    await db.put("orders", { id: "early" }); await flushed();
    expect(invoke).not.toHaveBeenCalled();
    m.setDesktopMirrorActive(true);
    await db.delete("orders", "early"); await flushed();
    expect((invoke.mock.calls[0] as any)[1].changes).toEqual([{ collection: "orders", key: "early", value: null }]);
  });
});
