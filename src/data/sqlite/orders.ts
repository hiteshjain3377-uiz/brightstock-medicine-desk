import type {
  Id,
  NewOrder,
  Order,
  OrderFilter,
  OrderItem,
  OrdersRepo,
} from "../types";
import { dbExecute, dbQuery } from "./tauri-bridge";

function uuid(): string {
  // crypto.randomUUID is available in modern WebView2 / WKWebView contexts.
  return (globalThis.crypto as Crypto).randomUUID();
}

function rowToOrder(r: Record<string, unknown>): Order {
  return {
    id: r.id as string,
    order_number: r.order_number as string,
    order_type: r.order_type as string,
    customer_name: (r.customer_name as string) ?? null,
    customer_phone: (r.customer_phone as string) ?? null,
    subtotal: Number(r.subtotal ?? 0),
    tax_amount: Number(r.tax_amount ?? 0),
    discount_amount: Number(r.discount_amount ?? 0),
    total_amount: Number(r.total_amount ?? 0),
    payment_method: (r.payment_method as string) ?? null,
    payment_status: (r.payment_status as string) ?? "pending",
    status: (r.status as string) ?? "pending",
    special_instructions: (r.special_instructions as string) ?? null,
    counter_name: (r.counter_name as string) ?? null,
    created_at: r.created_at as string,
  };
}

function rowToItem(r: Record<string, unknown>): OrderItem {
  let modifiers: unknown = undefined;
  if (r.modifiers_json) {
    try {
      modifiers = JSON.parse(r.modifiers_json as string);
    } catch {
      modifiers = undefined;
    }
  }
  return {
    id: r.id as string,
    catalog_item_id: (r.catalog_item_id as string) ?? null,
    item_name: r.item_name as string,
    quantity: Number(r.quantity ?? 1),
    unit_price: Number(r.unit_price ?? 0),
    total_price: Number(r.total_price ?? 0),
    variant_id: (r.variant_id as string) ?? null,
    modifiers,
    special_instructions: (r.special_instructions as string) ?? null,
  };
}

export const sqliteOrdersRepo: OrdersRepo = {
  async list(filter: OrderFilter): Promise<Order[]> {
    const where: string[] = [];
    const params: unknown[] = [];
    if (filter.from) {
      where.push("created_at >= ?");
      params.push(filter.from);
    }
    if (filter.to) {
      where.push("created_at <= ?");
      params.push(filter.to);
    }
    if (filter.status) {
      where.push("status = ?");
      params.push(filter.status);
    }
    const sql = `
      SELECT * FROM orders
      ${where.length ? "WHERE " + where.join(" AND ") : ""}
      ORDER BY created_at DESC
      LIMIT ${Math.max(1, Math.min(filter.limit ?? 500, 5000))}
    `;
    const rows = await dbQuery(sql, params);
    return rows.map(rowToOrder);
  },

  async get(id: Id): Promise<Order | null> {
    const rows = await dbQuery("SELECT * FROM orders WHERE id = ? LIMIT 1", [id]);
    if (!rows.length) return null;
    const order = rowToOrder(rows[0]);
    const itemRows = await dbQuery(
      "SELECT * FROM order_items WHERE order_id = ? ORDER BY rowid",
      [id],
    );
    order.items = itemRows.map(rowToItem);
    return order;
  },

  async create(input: NewOrder): Promise<Order> {
    const id = uuid();
    const created_at = new Date().toISOString();
    await dbExecute(
      `INSERT INTO orders (
        id, order_number, order_type, customer_name, customer_phone,
        subtotal, tax_amount, discount_amount, total_amount,
        payment_method, payment_status, status, special_instructions,
        counter_name, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        input.order_number,
        input.order_type,
        input.customer_name ?? null,
        input.customer_phone ?? null,
        input.subtotal,
        input.tax_amount,
        input.discount_amount,
        input.total_amount,
        input.payment_method ?? null,
        input.payment_status,
        input.status,
        input.special_instructions ?? null,
        input.counter_name ?? null,
        created_at,
      ],
    );
    for (const it of input.items ?? []) {
      await dbExecute(
        `INSERT INTO order_items (
          id, order_id, catalog_item_id, item_name, quantity,
          unit_price, total_price, variant_id, modifiers_json, special_instructions
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          uuid(),
          id,
          it.catalog_item_id ?? null,
          it.item_name,
          it.quantity,
          it.unit_price,
          it.total_price,
          it.variant_id ?? null,
          it.modifiers ? JSON.stringify(it.modifiers) : null,
          it.special_instructions ?? null,
        ],
      );
    }
    return { ...input, id, created_at };
  },

  async update(id: Id, patch: Partial<Order>): Promise<void> {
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
    const sets: string[] = [];
    const params: unknown[] = [];
    for (const k of allowed) {
      if (k in patch) {
        sets.push(`${k} = ?`);
        params.push(patch[k] ?? null);
      }
    }
    if (!sets.length) return;
    params.push(id);
    await dbExecute(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`, params);
  },

  async void(id: Id, reason: string): Promise<void> {
    await dbExecute(
      "UPDATE orders SET status = 'voided', special_instructions = ? WHERE id = ?",
      [reason, id],
    );
  },
};
