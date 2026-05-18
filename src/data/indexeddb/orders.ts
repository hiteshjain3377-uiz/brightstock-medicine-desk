/**
 * IndexedDB-backed Orders adapter for the Local plan.
 *
 * Same contract as `sqliteOrdersRepo` / `supabaseOrdersRepo` — the React UI
 * doesn't care which one it's talking to.
 */
import type {
  Id,
  NewOrder,
  Order,
  OrderFilter,
  OrderItem,
  OrdersRepo,
} from "../types";
import { getLocalDb, uuid } from "./db";

type StoredOrder = Order & { store_id: string };
type StoredItem = OrderItem & { id: string; order_id: string };

function stripItems(o: StoredOrder): Order {
  const { ...rest } = o;
  return rest;
}

export function makeIndexedDbOrdersRepo(storeId: string): OrdersRepo {
  if (!storeId) throw new Error("makeIndexedDbOrdersRepo: storeId required");

  return {
    async list(filter: OrderFilter): Promise<Order[]> {
      const db = await getLocalDb(storeId);
      const all = (await db.getAll("orders")) as StoredOrder[];
      let rows = all;
      if (filter.from) rows = rows.filter((r) => r.created_at >= filter.from!);
      if (filter.to) rows = rows.filter((r) => r.created_at <= filter.to!);
      if (filter.status) rows = rows.filter((r) => r.status === filter.status);
      rows.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
      const limit = Math.max(1, Math.min(filter.limit ?? 500, 5000));
      return rows.slice(0, limit).map(stripItems);
    },

    async get(id: Id): Promise<Order | null> {
      const db = await getLocalDb(storeId);
      const row = (await db.get("orders", id)) as StoredOrder | undefined;
      if (!row) return null;
      const items = (await db.getAllFromIndex(
        "order_items",
        "byOrder",
        id,
      )) as StoredItem[];
      const order = stripItems(row);
      order.items = items;
      return order;
    },

    async create(input: NewOrder): Promise<Order> {
      const db = await getLocalDb(storeId);
      const id = uuid();
      const created_at = new Date().toISOString();
      const order: StoredOrder = {
        ...input,
        id,
        created_at,
        store_id: storeId,
      };

      const tx = db.transaction(["orders", "order_items"], "readwrite");
      await tx.objectStore("orders").put(order);
      for (const it of input.items ?? []) {
        const item: StoredItem = {
          ...it,
          id: it.id ?? uuid(),
          order_id: id,
        };
        await tx.objectStore("order_items").put(item);
      }
      await tx.done;

      return { ...order, items: input.items };
    },

    async update(id: Id, patch: Partial<Order>): Promise<void> {
      const db = await getLocalDb(storeId);
      const row = (await db.get("orders", id)) as StoredOrder | undefined;
      if (!row) return;
      const allowed: (keyof Order)[] = [
        "order_type",
        "customer_name",
        "customer_phone",
        "subtotal",
        "tax_amount",
        "discount_amount",
        "total_amount",
        "payment_method",
        "payment_status",
        "status",
        "special_instructions",
        "counter_name",
      ];
      const next = { ...row } as unknown as Record<string, unknown>;
      for (const k of allowed) {
        if (k in patch) next[k] = (patch as Record<string, unknown>)[k] ?? null;
      }
      await db.put("orders", next as unknown as StoredOrder);
      return;
      await db.put("orders", next);
    },

    async void(id: Id, reason: string): Promise<void> {
      const db = await getLocalDb(storeId);
      const row = (await db.get("orders", id)) as StoredOrder | undefined;
      if (!row) return;
      row.status = "voided";
      row.special_instructions = reason;
      await db.put("orders", row);
    },
  };
}
