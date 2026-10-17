/**
 * Data adapter contracts.
 *
 * Both the cloud (Supabase) build and the desktop (Tauri + SQLite) build must
 * implement these interfaces. Feature screens should depend on the repo
 * interfaces below — NOT on `supabase.from(...)` directly — so the same UI can
 * run against either storage backend.
 *
 * Phase 2 (Local plan) wires `SqliteRepos` behind `__APP_TARGET__ === "desktop"`.
 * Today, only the SupabaseRepos implementation is shipped; this file just
 * defines the contract and lets us migrate screens one at a time.
 */

export type Id = string;

// ---------- Orders ----------
export interface Order {
  id: Id;
  order_number: string;
  order_type: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  customer_gst_number?: string | null;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  payment_method?: string | null;
  payment_status: string;
  status: string;
  special_instructions?: string | null;
  counter_name?: string | null;
  created_at: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id?: Id;
  catalog_item_id?: Id | null;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  variant_id?: Id | null;
  modifiers?: unknown;
  special_instructions?: string | null;
}

export interface OrderFilter {
  storeId: Id;
  from?: string;
  to?: string;
  status?: string;
  limit?: number;
}

export interface NewOrder extends Omit<Order, "id" | "created_at"> {}

export interface OrdersRepo {
  list(filter: OrderFilter): Promise<Order[]>;
  get(id: Id): Promise<Order | null>;
  create(input: NewOrder): Promise<Order>;
  update(id: Id, patch: Partial<Order>): Promise<void>;
  void(id: Id, reason: string): Promise<void>;
}

// ---------- Catalog ----------
export interface CatalogItem {
  id: Id;
  name: string;
  category_id?: Id | null;
  price: number;
  stock?: number | null;
  is_available: boolean;
  description?: string | null;
}

export interface CatalogRepo {
  listItems(storeId: Id): Promise<CatalogItem[]>;
  listCategories(storeId: Id): Promise<{ id: Id; name: string }[]>;
  upsertItem(storeId: Id, item: Partial<CatalogItem>): Promise<CatalogItem>;
  deleteItem(id: Id): Promise<void>;
}

// ---------- Inventory ----------
export interface InventoryRepo {
  adjustStock(itemId: Id, delta: number, reason?: string): Promise<void>;
  lowStock(storeId: Id, threshold: number): Promise<CatalogItem[]>;
}

// ---------- Khata (Customer dues) ----------
export interface KhataEntry {
  id: Id;
  customer_phone: string;
  customer_name?: string | null;
  amount: number;
  type: "due" | "payment";
  note?: string | null;
  created_at: string;
}

export interface KhataRepo {
  list(storeId: Id, customerPhone?: string): Promise<KhataEntry[]>;
  add(storeId: Id, entry: Omit<KhataEntry, "id" | "created_at">): Promise<KhataEntry>;
  balance(storeId: Id, customerPhone: string): Promise<number>;
}

// ---------- Cash Register ----------
export interface CashRegisterEntry {
  id: Id;
  type: "open" | "close" | "in" | "out";
  amount: number;
  note?: string | null;
  counter_name?: string | null;
  created_at: string;
}

export interface CashRegisterRepo {
  listForDay(storeId: Id, date: string): Promise<CashRegisterEntry[]>;
  add(storeId: Id, entry: Omit<CashRegisterEntry, "id" | "created_at">): Promise<CashRegisterEntry>;
}

// ---------- Settings ----------
export interface SettingsRepo {
  get<T = unknown>(storeId: Id, key: string): Promise<T | null>;
  set<T = unknown>(storeId: Id, key: string, value: T): Promise<void>;
}

// ---------- Aggregate ----------
export interface Repos {
  orders: OrdersRepo;
  catalog: CatalogRepo;
  inventory: InventoryRepo;
  khata: KhataRepo;
  cashRegister: CashRegisterRepo;
  settings: SettingsRepo;
}

export type AppTarget = "web" | "desktop";
