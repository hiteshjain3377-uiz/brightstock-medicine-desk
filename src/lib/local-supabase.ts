/**
 * Local-plan PostgREST-shaped client backed by IndexedDB.
 *
 * Goal: be a drop-in replacement for `supabase.from(table)` chains for the
 * subset of operations that the store / POS screens use, so that Local-plan
 * stores never hit Supabase for domain data.
 *
 * Supported chain:
 *   .select(cols?) .insert(row|rows) .update(patch) .delete() .upsert(row|rows)
 *   .eq .neq .in .gt .gte .lt .lte .is .not .like .ilike .contains .match
 *   .order .limit .range .single .maybeSingle
 *
 * Nested selects (`select("*, items:medico_order_items(*)")`) are detected and
 * a follow-up read is performed for the most common case (orders ↔ order_items).
 * Anything truly exotic falls back to throwing — the caller can fall back to
 * cloud explicitly if needed.
 *
 * NOT supported: realtime channels, RPC functions, storage. Calls that need
 * those keep using the cloud client unconditionally.
 */
import { ensureLocalStore, uuid } from "@/data/indexeddb/db";
import { sharedBackendClient } from "@/lib/shared-backend";

// ---------- Table-name mapping (SALEzy_* → IndexedDB store) ----------

const TABLE_MAP: Record<string, string> = {
  medico_orders: "orders",
  medico_order_items: "order_items",
  medico_catalog_items: "catalog_items",
  medico_catalog_categories: "catalog_categories",
  SALEzy_categories: "catalog_categories",
  medico_item_variants: "item_variants",
  medico_item_modifiers: "item_modifiers",
  medico_store_counters: "store_counters",
  medico_store_tables: "store_tables",
  medico_table_reservations: "table_reservations",
  medico_customer_stamps: "customer_stamps",
  medico_stamp_settings: "stamp_settings",
  medico_promo_codes: "promo_codes",
  medico_loyalty_discounts: "loyalty_discounts",
  medico_discount_milestones: "discount_milestones",
  medico_expenses: "expenses",
  medico_food_aggregators: "food_aggregators",
  medico_cash_register: "cash_register",
  medico_customers: "customers",
  medico_customer_dues: "customer_dues",
  medico_customer_due_ledger: "customer_due_ledger",
  medico_dues_audit_log: "dues_audit_log",
  medico_customer_memberships: "customer_memberships",
  medico_membership_plans: "membership_plans",
  medico_membership_settings: "membership_settings",
  medico_stamp_reminder_logs: "stamp_reminder_logs",
  SALEzy_khata_entries: "khata_entries",
  SALEzy_settings: "settings",
  medico_settings: "settings",
  SALEzy_inventory_movements: "inventory_movements",
  medico_bill_records: "bill_records",
  medico_customer_wallet_transactions: "customer_wallet_transactions",
};

const BOOTSTRAP_STORES = Array.from(new Set(Object.values(TABLE_MAP)));
const MENU_SEED_TABLES = ["medico_catalog_categories", "medico_catalog_items", "medico_item_variants", "medico_item_modifiers"];
const catalogSeedLocks = new Map<string, Promise<void>>();

/** Returns true if this table should be stored locally for Local-plan stores. */
export function isLocalRoutable(table: string): boolean {
  return table in TABLE_MAP;
}

async function ensureStore(storeId: string, name: string) {
  return ensureLocalStore(storeId, name, BOOTSTRAP_STORES);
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
      if (f.kind === "match") return Object.entries(f.obj).every(([k, v]) => r[k] === v);
      const current = (f.val === true && (f.col === "is_available" || f.col === "is_active") && (r[f.col] === undefined || r[f.col] === null))
        ? true
        : r[f.col];
      switch (f.kind) {
        case "eq": return current === f.val;
        case "neq": return current !== f.val;
        case "gt": return (current as number) > (f.val as number);
        case "gte": return (current as number) >= (f.val as number);
        case "lt": return (current as number) < (f.val as number);
        case "lte": return (current as number) <= (f.val as number);
        case "is": return current === f.val;
        case "in": return f.val.includes(current);
        case "not": return current !== f.val;
        case "like":
        case "ilike": {
          const v = String(current ?? "");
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
      }
    }),
  );
}

function normalizeRowForLocal(raw: Record<string, unknown>, state: BuilderState, now: string): Record<string, unknown> {
  const row = { ...raw };
  if (!row.id) row.id = uuid();
  if (!row.created_at) row.created_at = now;
  if (!row.updated_at) row.updated_at = now;
  if (!row.store_id) row.store_id = state.storeId;
  if (state.table === "catalog_items") {
    if (row.is_available === undefined || row.is_available === null) row.is_available = true;
    if (row.is_vegetarian === undefined || row.is_vegetarian === null) row.is_vegetarian = false;
    if (row.is_bestseller === undefined || row.is_bestseller === null) row.is_bestseller = false;
    if (row.tax_percentage === undefined || row.tax_percentage === null) row.tax_percentage = 0;
    if (row.display_order === undefined || row.display_order === null) row.display_order = 0;
  }
  if (state.table === "catalog_categories") {
    if (row.is_active === undefined || row.is_active === null) row.is_active = true;
    if (row.display_order === undefined || row.display_order === null) row.display_order = 0;
  }
  if ((state.table === "item_variants" || state.table === "item_modifiers") && (row.is_available === undefined || row.is_available === null)) {
    row.is_available = true;
  }
  return row;
}

async function seedLocalCatalogFromCloudIfNeeded(storeId: string) {
  const key = `SALEzy:local-catalog-seeded:${storeId}`;
  try {
    if (localStorage.getItem(key) === "1") return;
  } catch {
    // ignore storage access errors
  }

  const existing = catalogSeedLocks.get(storeId);
  if (existing) return existing;

  const seed = (async () => {
    const db = await ensureStore(storeId, "catalog_items");
    const [localItems, localCategories] = await Promise.all([
      db.getAll("catalog_items"),
      db.getAll("catalog_categories"),
    ]);
    if (localItems.length > 0 || localCategories.length > 0) {
      try { localStorage.setItem(key, "1"); } catch {}
      return;
    }

    const now = new Date().toISOString();
    for (const rawTable of MENU_SEED_TABLES) {
      const mapped = TABLE_MAP[rawTable];
      const { data, error } = await (sharedBackendClient as any)
        .from(rawTable)
        .select("*")
        .eq("store_id", storeId);
      if (error || !data?.length) continue;
      const state: BuilderState = { storeId, table: mapped, rawTable, op: "insert", selectCols: null, filters: [] };
      const tx = db.transaction(mapped, "readwrite");
      for (const raw of data as Record<string, unknown>[]) {
        await tx.store.put(normalizeRowForLocal(raw, state, now));
      }
      await tx.done;
    }
    try { localStorage.setItem(key, "1"); } catch {}
  })();

  catalogSeedLocks.set(storeId, seed);
  try {
    await seed;
  } finally {
    if (catalogSeedLocks.get(storeId) === seed) catalogSeedLocks.delete(storeId);
  }
}

// ---------- Builder ----------

type Op = "select" | "insert" | "update" | "delete" | "upsert";

interface BuilderState {
  storeId: string;
  table: string;          // mapped IndexedDB store name
  rawTable: string;       // original SALEzy_* name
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
      if (state.op === "select" && ["catalog_items", "catalog_categories", "item_variants", "item_modifiers"].includes(state.table)) {
        await seedLocalCatalogFromCloudIfNeeded(state.storeId);
      }

      if (state.op === "insert" || state.op === "upsert") {
        const rows = Array.isArray(state.payload) ? state.payload : [state.payload!];
        const now = new Date().toISOString();
        const tx = db.transaction(state.table, "readwrite");
        const inserted: Record<string, unknown>[] = [];
        for (const raw of rows) {
          const row = normalizeRowForLocal(raw, state, now);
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

      // Nested select: "*, items:medico_order_items(*)" — perform follow-up join
      if (state.selectCols && /\b\w+:medico_\w+\(/.test(state.selectCols)) {
        const matches = [...state.selectCols.matchAll(/(\w+):medico_(\w+)\(/g)];
        for (const m of matches) {
          const alias = m[1];
          const childTable = TABLE_MAP[`medico_${m[2]}`];
          if (!childTable) continue;
          const cdb = await ensureStore(state.storeId, childTable);
          const childAll = (await cdb.getAll(childTable)) as Record<string, unknown>[];
          for (const row of rows) {
            row[alias] = childAll.filter((c) => c.order_id === row.id || c.parent_id === row.id);
          }
        }
      }

      if (state.single) return { data: rows[0] ?? null, error: rows[0] ? null : { message: "No rows" }, count: rows.length };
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
    then(onFulfilled: (v: { data: unknown; error: unknown; count?: number }) => unknown, onRejected?: (e: unknown) => unknown) {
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
  then: (onFulfilled: (v: { data: unknown; error: unknown; count?: number }) => unknown, onRejected?: (e: unknown) => unknown) => Promise<unknown>;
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

export async function localRpc(storeId: string, fn: string, args: Record<string, unknown> = {}) {
  if (fn === "medico_apply_wallet_transaction") {
    return localApplyWalletTransaction(storeId, args);
  }
  if (fn !== "medico_apply_customer_due") {
    return { data: null, error: { message: `[local-supabase] rpc ${fn} not mapped for local routing` } };
  }

  try {
    const now = new Date().toISOString();
    const phone = String(args._customer_phone ?? "").trim();
    if (!storeId || !phone) return { data: { status: "invalid_input" }, error: null };
    const addAmt = Math.max(0, Number(args._add ?? 0) || 0);
    const clearAmtInput = Math.max(0, Number(args._clear ?? 0) || 0);
    const customerName = (args._customer_name as string | null) || null;
    const orderId = (args._order_id as string | null) || null;
    const orderNumber = (args._order_number as string | null) || null;
    const db = await ensureStore(storeId, "customer_dues");
    const dues = ((await db.getAll("customer_dues")) as Record<string, unknown>[])
      .find((row) => row.store_id === storeId && row.customer_phone === phone);
    const previousBalance = Number(dues?.balance ?? 0) || 0;
    const clearAmt = Math.min(clearAmtInput, previousBalance);
    const newBalance = Math.max(previousBalance - clearAmt + addAmt, 0);
    const dueRow = {
      ...(dues || {}),
      id: (dues?.id as string) || uuid(),
      store_id: storeId,
      customer_phone: phone,
      customer_name: customerName || dues?.customer_name || null,
      balance: newBalance,
      last_due_at: addAmt > 0 ? now : dues?.last_due_at || null,
      last_cleared_at: clearAmt > 0 ? now : dues?.last_cleared_at || null,
      created_at: dues?.created_at || now,
      updated_at: now,
    };
    const tx = db.transaction(["customer_dues", "customer_due_ledger"], "readwrite");
    await tx.objectStore("customer_dues").put(dueRow);
    if (clearAmt > 0) {
      await tx.objectStore("customer_due_ledger").put({
        id: uuid(),
        store_id: storeId,
        customer_phone: phone,
        customer_name: customerName,
        order_id: orderId,
        order_number: orderNumber,
        event_type: newBalance === 0 && addAmt === 0 ? "clear_full" : "clear_partial",
        amount: clearAmt,
        balance_after: Math.max(previousBalance - clearAmt, 0),
        created_at: now,
      });
    }
    if (addAmt > 0) {
      await tx.objectStore("customer_due_ledger").put({
        id: uuid(),
        store_id: storeId,
        customer_phone: phone,
        customer_name: customerName,
        order_id: orderId,
        order_number: orderNumber,
        event_type: "add",
        amount: addAmt,
        balance_after: newBalance,
        created_at: now,
      });
    }
    await tx.done;
    return { data: { status: "ok", previous_balance: previousBalance, balance: newBalance }, error: null };
  } catch (e) {
    return { data: null, error: { message: (e as Error).message } };
  }
}

// Local mirror of medico_apply_wallet_transaction: maintains per-customer
// wallet balance + ledger entirely in the device's IndexedDB.
async function localApplyWalletTransaction(storeId: string, args: Record<string, unknown>) {
  try {
    const now = new Date().toISOString();
    const phone = String(args._customer_phone ?? "").trim();
    const type = String(args._type ?? "recharge");
    const amount = Math.max(0, Number(args._amount ?? 0) || 0);
    if (!storeId || !phone || !amount) {
      return { data: { status: "invalid_input" }, error: null };
    }
    const db = await ensureStore(storeId, "customers");
    await ensureStore(storeId, "customer_wallet_transactions");

    const customers = ((await db.getAll("customers")) as Record<string, unknown>[]) || [];
    let cust = customers.find((c) => c.store_id === storeId && c.phone === phone);
    if (!cust) {
      cust = {
        id: uuid(),
        store_id: storeId,
        phone,
        name: (args._customer_name as string | null) || null,
        wallet_balance: 0,
        created_at: now,
        updated_at: now,
      };
    } else if (args._customer_name && !cust.name) {
      cust.name = args._customer_name;
    }

    const prev = Number(cust.wallet_balance ?? 0) || 0;
    let next = prev;
    if (type === "recharge" || type === "refund") next = prev + amount;
    else if (type === "deduct") {
      if (prev < amount) {
        return { data: null, error: { message: "Insufficient wallet balance" } };
      }
      next = prev - amount;
    }
    cust.wallet_balance = next;
    cust.updated_at = now;

    const tx = db.transaction(["customers", "customer_wallet_transactions"], "readwrite");
    await tx.objectStore("customers").put(cust);
    await tx.objectStore("customer_wallet_transactions").put({
      id: uuid(),
      store_id: storeId,
      customer_id: cust.id,
      customer_phone: phone,
      customer_name: cust.name,
      type,
      amount,
      balance_after: next,
      payment_method: (args._payment_method as string | null) || null,
      note: (args._note as string | null) || null,
      counter_name: (args._counter_name as string | null) || null,
      order_id: (args._order_id as string | null) || null,
      order_number: (args._order_number as string | null) || null,
      created_at: now,
    });
    await tx.done;

    return {
      data: { status: "ok", balance: next, previous_balance: prev, customer_id: cust.id },
      error: null,
    };
  } catch (e) {
    return { data: null, error: { message: (e as Error).message } };
  }
}
