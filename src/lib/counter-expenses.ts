import { cq, ck } from "@/lib/offline/cached-query";
// Counter cash expenses — money paid out of a counter's till.
// Everything recorded here is cash by definition; there is no payment mode.
import { supabase } from "@/lib/supabase";
import { getUnsyncedRows } from "@/lib/offline/writes";
import { isOnlineNow } from "@/lib/offline/connectivity";

export const DEFAULT_EXPENSE_CATEGORIES = [
  "Food & Staff Meals",
  "Transport",
  "Supplies",
  "Maintenance",
  "Tips Paid Out",
  "Miscellaneous",
];

export interface CounterExpense {
  id: string;
  store_id: string;
  counter_name: string;
  business_date: string;
  amount: number;
  category: string;
  note: string;
  cashier_name: string | null;
  created_by_key: string | null;
  created_at: string;
}

/** Stable per-device key so a cashier can only edit entries they created here. */
export function getDeviceKey(): string {
  if (typeof window === "undefined") return "server";
  const k = "counter_expense_device_key";
  let v = localStorage.getItem(k);
  if (!v) {
    v = `dev_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    localStorage.setItem(k, v);
  }
  return v;
}

export async function fetchExpenseCategories(storeId: string): Promise<string[]> {
  const { data } = await cq(ck(storeId, "counter:expense_categories"), () => (supabase as any)
    .from("medico_counter_expense_categories")
    .select("name, is_active, sort_order")
    .eq("store_id", storeId)
    .order("sort_order", { ascending: true }), { fresh: true });

  const rows = (data || []).filter((r: any) => r.is_active !== false);
  if (rows.length > 0) return rows.map((r: any) => r.name as string);

  // Seed defaults on first use, then fall back to them regardless of outcome.
  try {
    if (!isOnlineNow()) return DEFAULT_EXPENSE_CATEGORIES;
    await (supabase as any).from("medico_counter_expense_categories").insert(
      DEFAULT_EXPENSE_CATEGORIES.map((name, i) => ({ store_id: storeId, name, sort_order: i })),
    );
  } catch {
    /* seeding is best-effort */
  }
  return DEFAULT_EXPENSE_CATEGORIES;
}

export async function fetchCounterExpenses(params: {
  storeId: string;
  counterName?: string;
  fromDate: string; // YYYY-MM-DD
  toDate: string; // YYYY-MM-DD
}): Promise<CounterExpense[]> {
  // The counter filter is applied in JS (case/whitespace-insensitive) so a
  // counter saved as "Counter 1 " still matches "counter 1".
  const wanted = params.counterName?.trim().toLowerCase();
  const sameCounter = (c?: string | null) =>
    !wanted || String(c || "").trim().toLowerCase() === wanted;

  const q = (supabase as any)
    .from("medico_counter_expenses")
    .select("*")
    .eq("store_id", params.storeId)
    .gte("business_date", params.fromDate)
    .lte("business_date", params.toDate)
    .order("created_at", { ascending: false });
  const { data, error } = await cq(ck(params.storeId, "counter:expenses", `${params.fromDate}|${params.toDate}`), () => q, { exact: true, fresh: true });

  // Entries created on this device that haven't uploaded yet still belong on
  // the list, so the till total is always right — online or offline.
  const localPending = (await getUnsyncedRows(params.storeId, "counter_expenses")) as any[];
  const pending = localPending.filter((r) => {
    if (!sameCounter(r.counter_name)) return false;
    const d = String(r.business_date || "").slice(0, 10);
    return d >= params.fromDate && d <= params.toDate;
  });

  const server = (error ? [] : data || []).filter((r: any) => sameCounter(r.counter_name));
  const seen = new Set(server.map((r: any) => r.id));
  const merged = [...server, ...pending.filter((r) => !seen.has(r.id))];
  return merged
    .map((r: any) => ({
      ...r,
      amount: Number(r.amount || 0),
      business_date: String(r.business_date || "").slice(0, 10),
    }))
    .sort((a: any, b: any) => String(b.created_at).localeCompare(String(a.created_at))) as CounterExpense[];
}

export const sumExpenses = (rows: CounterExpense[]): number =>
  rows.reduce((s, r) => s + Number(r.amount || 0), 0);

export function groupExpensesBy(
  rows: CounterExpense[],
  key: "category" | "counter_name",
): { label: string; total: number; count: number }[] {
  const map = new Map<string, { label: string; total: number; count: number }>();
  rows.forEach((r) => {
    const label = (r as any)[key] || "Uncategorised";
    const cur = map.get(label) || { label, total: 0, count: 0 };
    cur.total += Number(r.amount || 0);
    cur.count += 1;
    map.set(label, cur);
  });
  return Array.from(map.values()).sort((a, b) => b.total - a.total);
}

/** Per business-date + counter totals, keyed `YYYY-MM-DD__Counter`. */
export function expenseTotalsByDayCounter(
  rows: CounterExpense[],
): Record<string, { total: number; count: number }> {
  const agg: Record<string, { total: number; count: number }> = {};
  rows.forEach((r) => {
    const key = `${r.business_date}__${r.counter_name || ""}`;
    if (!agg[key]) agg[key] = { total: 0, count: 0 };
    agg[key].total += Number(r.amount || 0);
    agg[key].count += 1;
  });
  return agg;
}
