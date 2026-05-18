/**
 * Local-plan PostgREST-shaped client backed by IndexedDB.
 *
 * Goal: be a drop-in replacement for `supabase.from(table)` chains for the
 * subset of operations that the cafe / POS screens use, so that Local-plan
 * stores never hit Supabase for domain data.
 *
 * Supported chain:
 *   .select(cols?) .insert(row|rows) .update(patch) .delete() .upsert(row|rows)
 *   .eq .neq .in .gt .gte .lt .lte .is .not .like .ilike .contains .match
 *   .order .limit .range .single .maybeSingle
 *
 * Nested selects (`select("*, items:menufy_order_items(*)")`) are detected and
 * a follow-up read is performed for the most common case (orders ↔ order_items).
 * Anything truly exotic falls back to throwing — the caller can fall back to
 * cloud explicitly if needed.
 *
 * NOT supported: realtime channels, RPC functions, storage. Calls that need
 * those keep using the cloud client unconditionally.
 */
import { ensureLocalStore, getLocalDb, uuid } from "@/data/indexeddb/db";

// ---------- Table-name mapping (menufy_* → IndexedDB store) ----------

const TABLE_MAP: Record<string, string> = {
  menufy_orders: "orders",
  menufy_order_items: "order_items",
  menufy_menu_items: "menu_items",
  menufy_menu_categories: "menu_categories",
  menufy_item_variants: "item_variants",
  menufy_item_modifiers: "item_modifiers",
  menufy_store_counters: "store_counters",
  menufy_cafe_tables: "cafe_tables",
  menufy_table_reservations: "table_reservations",
  menufy_customer_stamps: "customer_stamps",
  menufy_stamp_settings: "stamp_settings",
  menufy_promo_codes: "promo_codes",
  menufy_loyalty_discounts: "loyalty_discounts",
  menufy_discount_milestones: "discount_milestones",
  menufy_expenses: "expenses",
  menufy_food_aggregators: "food_aggregators",
  menufy_cash_register: "cash_register",
  menufy_customers: "customers",
  menufy_khata_entries: "khata_entries",
  menufy_settings: "settings",
  menufy_inventory_movements: "inventory_movements",
  menufy_bill_records: "bill_records",
};

/** Returns true if this table should be stored locally for Local-plan stores. */
export function isLocalRoutable(table: string): boolean {
  return table in TABLE_MAP;
}

// Lazy auto-create stores on demand so we don't need migrations as new tables show up.
async function ensureStore(storeId: string, name: string) {
  const db = await getLocalDb(storeId);
  if (db.objectStoreNames.contains(name)) return db;
  const version = db.version + 1;
  db.close();
  const { openDB } = await import("idb");
  return openDB(`menufy-local-${storeId}`, version, {
    upgrade(udb) {
      if (!udb.objectStoreNames.contains(name)) {
        udb.createObjectStore(name, { keyPath: "id" });
      }
    },
  });
}

// ---------- Filter primitives ----------

type Filter =
  | { kind: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "is" | "like" | "ilike"; col: string; val: unknown }
  | { kind: "in"; col: string; val: unknown[] }
  | { kind: "not"; col: string; op: string; val: unknown }
  | { kind: "contains"; col: string; val: unknown }
  | { kind: "match"; obj: Record<string, unknown> };

function applyFilters(rows: Record<string, unknown>[], filters: Filter[]): Record<string, unknown>[] {
  return rows.filter((r) =>
    filters.every((f) => {
      switch (f.kind) {
        case "eq": return r[f.col] === f.val;
        case "neq": return r[f.col] !== f.val;
        case "gt": return (r[f.col] as number) > (f.val as number);
        case "gte": return (r[f.col] as number) >= (f.val as number);
        case "lt": return (r[f.col] as number) < (f.val as number);
        case "lte": return (r[f.col] as number) <= (f.val as number);
        case "is": return r[f.col] === f.val;
        case "in": return f.val.includes(r[f.col]);
        case "not": return r[f.col] !== f.val;
        case "like":
        case "ilike": {
          const v = String(r[f.col] ?? "");
          const pat = String(f.val).replace(/%/g, ".*").replace(/_/g, ".");
          const re = new RegExp("^" + pat + "$", f.kind === "ilike" ? "i" : "");
          return re.test(v);
        }
        case "contains": {
          const arr = r[f.col] as unknown[];
          const needle = f.val as unknown[];
          if (!Array.isArray(arr) || !Array.isArray(needle)) return false;
          return needle.every((n) => arr.includes(n));
        }
        case "match":
          return Object.entries(f.obj).every(([k, v]) => r[k] === v);
      }
    }),
  );
}

// ---------- Builder ----------

type Op = "select" | "insert" | "update" | "delete" | "upsert";

interface BuilderState {
  storeId: string;
  table: string;          // mapped IndexedDB store name
  rawTable: string;       // original menufy_* name
  op: Op;
  selectCols: string | null;
  filters: Filter[];
  payload?: Record<string, unknown> | Record<string, unknown>[];
  patch?: Record<string, unknown>;
  order?: { col: string; ascending: boolean };
  limit?: number;
  range?: { from: number; to: number };
  single?: boolean;
  maybeSingle?: boolean;
}

function makeBuilder(state: BuilderState): LocalBuilder {
  const exec = async (): Promise<{ data: unknown; error: unknown; count?: number }> => {
    try {
      const db = await ensureStore(state.storeId, state.table);

      if (state.op === "insert" || state.op === "upsert") {
        const rows = Array.isArray(state.payload) ? state.payload : [state.payload!];
        const now = new Date().toISOString();
        const tx = db.transaction(state.table, "readwrite");
        const inserted: Record<string, unknown>[] = [];
        for (const raw of rows) {
          const row = { ...raw };
          if (!row.id) row.id = uuid();
          if (!row.created_at) row.created_at = now;
          if (!row.updated_at) row.updated_at = now;
          if (!row.store_id) row.store_id = state.storeId;
          await tx.store.put(row);
          inserted.push(row);
        }
        await tx.done;
        if (state.selectCols !== null) {
          const data = state.single || state.maybeSingle ? inserted[0] : inserted;
          return { data, error: null };
        }
        return { data: null, error: null };
      }

      if (state.op === "delete") {
        const all = (await db.getAll(state.table)) as Record<string, unknown>[];
        const matched = applyFilters(all, state.filters);
        const tx = db.transaction(state.table, "readwrite");
        for (const r of matched) await tx.store.delete(r.id as IDBValidKey);
        await tx.done;
        return { data: null, error: null };
      }

      if (state.op === "update") {
        const all = (await db.getAll(state.table)) as Record<string, unknown>[];
        const matched = applyFilters(all, state.filters);
        const tx = db.transaction(state.table, "readwrite");
        const updated: Record<string, unknown>[] = [];
        for (const r of matched) {
          const next = { ...r, ...state.patch, updated_at: new Date().toISOString() };
          await tx.store.put(next);
          updated.push(next);
        }
        await tx.done;
        if (state.selectCols !== null) {
          const data = state.single || state.maybeSingle ? updated[0] : updated;
          return { data, error: null };
        }
        return { data: null, error: null };
      }

      // select
      const all = (await db.getAll(state.table)) as Record<string, unknown>[];
      let rows = applyFilters(all, state.filters);
      if (state.order) {
        rows.sort((a, b) => {
          const av = a[state.order!.col];
          const bv = b[state.order!.col];
          if (av === bv) return 0;
          const cmp = (av as number | string) > (bv as number | string) ? 1 : -1;
          return state.order!.ascending ? cmp : -cmp;
        });
      }
      if (state.range) rows = rows.slice(state.range.from, state.range.to + 1);
      if (state.limit) rows = rows.slice(0, state.limit);

      // Nested select: "*, items:menufy_order_items(*)" — perform follow-up join
      if (state.selectCols && /\b\w+:menufy_\w+\(/.test(state.selectCols)) {
        const matches = [...state.selectCols.matchAll(/(\w+):menufy_(\w+)\(/g)];
        for (const m of matches) {
          const alias = m[1];
          const childTable = TABLE_MAP[`menufy_${m[2]}`];
          if (!childTable) continue;
          const cdb = await ensureStore(state.storeId, childTable);
          const childAll = (await cdb.getAll(childTable)) as Record<string, unknown>[];
          for (const row of rows) {
            row[alias] = childAll.filter((c) => c.order_id === row.id || c.parent_id === row.id);
          }
        }
      }

      if (state.single) return { data: rows[0] ?? null, error: rows[0] ? null : { message: "No rows" } };
      if (state.maybeSingle) return { data: rows[0] ?? null, error: null };
      return { data: rows, error: null, count: rows.length };
    } catch (e) {
      return { data: null, error: { message: (e as Error).message } };
    }
  };

  const builder: LocalBuilder = {
    select(cols?: string) { state.selectCols = cols ?? "*"; return builder; },
    insert(payload: Record<string, unknown> | Record<string, unknown>[]) { state.op = "insert"; state.payload = payload; return builder; },
    upsert(payload: Record<string, unknown> | Record<string, unknown>[]) { state.op = "upsert"; state.payload = payload; return builder; },
    update(patch: Record<string, unknown>) { state.op = "update"; state.patch = patch; return builder; },
    delete() { state.op = "delete"; return builder; },
    eq(col: string, val: unknown) { state.filters.push({ kind: "eq", col, val }); return builder; },
    neq(col: string, val: unknown) { state.filters.push({ kind: "neq", col, val }); return builder; },
    gt(col: string, val: unknown) { state.filters.push({ kind: "gt", col, val }); return builder; },
    gte(col: string, val: unknown) { state.filters.push({ kind: "gte", col, val }); return builder; },
    lt(col: string, val: unknown) { state.filters.push({ kind: "lt", col, val }); return builder; },
    lte(col: string, val: unknown) { state.filters.push({ kind: "lte", col, val }); return builder; },
    is(col: string, val: unknown) { state.filters.push({ kind: "is", col, val }); return builder; },
    in(col: string, val: unknown[]) { state.filters.push({ kind: "in", col, val }); return builder; },
    not(col: string, op: string, val: unknown) { state.filters.push({ kind: "not", col, op, val }); return builder; },
    like(col: string, val: unknown) { state.filters.push({ kind: "like", col, val }); return builder; },
    ilike(col: string, val: unknown) { state.filters.push({ kind: "ilike", col, val }); return builder; },
    contains(col: string, val: unknown) { state.filters.push({ kind: "contains", col, val }); return builder; },
    match(obj: Record<string, unknown>) { state.filters.push({ kind: "match", obj }); return builder; },
    filter(col: string, op: string, val: unknown) {
      const map: Record<string, Filter["kind"]> = { eq:"eq", neq:"neq", gt:"gt", gte:"gte", lt:"lt", lte:"lte", like:"like", ilike:"ilike", is:"is" };
      if (map[op]) state.filters.push({ kind: map[op], col, val } as Filter);
      return builder;
    },
    order(col: string, opts?: { ascending?: boolean }) {
      state.order = { col, ascending: opts?.ascending !== false };
      return builder;
    },
    limit(n: number) { state.limit = n; return builder; },
    range(from: number, to: number) { state.range = { from, to }; return builder; },
    single() { state.single = true; return builder; },
    maybeSingle() { state.maybeSingle = true; return builder; },
    then(onFulfilled: (v: { data: unknown; error: unknown }) => unknown, onRejected?: (e: unknown) => unknown) {
      return exec().then(onFulfilled, onRejected);
    },
  };
  return builder;
}

export interface LocalBuilder {
  select: (cols?: string) => LocalBuilder;
  insert: (payload: Record<string, unknown> | Record<string, unknown>[]) => LocalBuilder;
  upsert: (payload: Record<string, unknown> | Record<string, unknown>[]) => LocalBuilder;
  update: (patch: Record<string, unknown>) => LocalBuilder;
  delete: () => LocalBuilder;
  eq: (col: string, val: unknown) => LocalBuilder;
  neq: (col: string, val: unknown) => LocalBuilder;
  gt: (col: string, val: unknown) => LocalBuilder;
  gte: (col: string, val: unknown) => LocalBuilder;
  lt: (col: string, val: unknown) => LocalBuilder;
  lte: (col: string, val: unknown) => LocalBuilder;
  is: (col: string, val: unknown) => LocalBuilder;
  in: (col: string, val: unknown[]) => LocalBuilder;
  not: (col: string, op: string, val: unknown) => LocalBuilder;
  like: (col: string, val: unknown) => LocalBuilder;
  ilike: (col: string, val: unknown) => LocalBuilder;
  contains: (col: string, val: unknown) => LocalBuilder;
  match: (obj: Record<string, unknown>) => LocalBuilder;
  filter: (col: string, op: string, val: unknown) => LocalBuilder;
  order: (col: string, opts?: { ascending?: boolean }) => LocalBuilder;
  limit: (n: number) => LocalBuilder;
  range: (from: number, to: number) => LocalBuilder;
  single: () => LocalBuilder;
  maybeSingle: () => LocalBuilder;
  then: (onFulfilled: (v: { data: unknown; error: unknown }) => unknown, onRejected?: (e: unknown) => unknown) => Promise<unknown>;
}

export function localFrom(storeId: string, rawTable: string): LocalBuilder {
  const mapped = TABLE_MAP[rawTable];
  if (!mapped) throw new Error(`[local-supabase] table ${rawTable} not mapped for local routing`);
  return makeBuilder({
    storeId,
    table: mapped,
    rawTable,
    op: "select",
    selectCols: null,
    filters: [],
  });
}
