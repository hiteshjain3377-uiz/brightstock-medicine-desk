-- SALEzy desktop (Local plan) — initial SQLite schema.
-- Mirrors the in-scope Supabase tables, minus auth/multi-tenant columns.
-- A single install = a single shop.

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_version (
  version    INTEGER PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- Catalog ----------
CREATE TABLE IF NOT EXISTS catalog_categories (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  sort_order  INTEGER DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS catalog_items (
  id            TEXT PRIMARY KEY,
  category_id   TEXT REFERENCES catalog_categories(id) ON DELETE SET NULL,
  name          TEXT NOT NULL,
  description   TEXT,
  price         REAL NOT NULL DEFAULT 0,
  stock         INTEGER,
  is_available  INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS catalog_item_variants (
  id           TEXT PRIMARY KEY,
  item_id      TEXT NOT NULL REFERENCES catalog_items(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  price_delta  REAL NOT NULL DEFAULT 0
);

-- ---------- Orders ----------
CREATE TABLE IF NOT EXISTS orders (
  id                   TEXT PRIMARY KEY,
  order_number         TEXT NOT NULL,
  order_type           TEXT NOT NULL,
  customer_name        TEXT,
  customer_phone       TEXT,
  subtotal             REAL NOT NULL DEFAULT 0,
  tax_amount           REAL NOT NULL DEFAULT 0,
  discount_amount      REAL NOT NULL DEFAULT 0,
  total_amount         REAL NOT NULL DEFAULT 0,
  payment_method       TEXT,
  payment_status       TEXT NOT NULL DEFAULT 'pending',
  status               TEXT NOT NULL DEFAULT 'pending',
  special_instructions TEXT,
  counter_name         TEXT,
  created_at           TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_status     ON orders(status);

CREATE TABLE IF NOT EXISTS order_items (
  id                   TEXT PRIMARY KEY,
  order_id             TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  catalog_item_id         TEXT,
  item_name            TEXT NOT NULL,
  quantity             INTEGER NOT NULL DEFAULT 1,
  unit_price           REAL NOT NULL DEFAULT 0,
  total_price          REAL NOT NULL DEFAULT 0,
  variant_id           TEXT,
  modifiers_json       TEXT,
  special_instructions TEXT
);

-- ---------- Khata ----------
CREATE TABLE IF NOT EXISTS khata_entries (
  id              TEXT PRIMARY KEY,
  customer_phone  TEXT NOT NULL,
  customer_name   TEXT,
  amount          REAL NOT NULL,
  type            TEXT NOT NULL CHECK (type IN ('due','payment')),
  note            TEXT,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_khata_phone ON khata_entries(customer_phone);

-- ---------- Cash register ----------
CREATE TABLE IF NOT EXISTS cash_register_entries (
  id           TEXT PRIMARY KEY,
  type         TEXT NOT NULL CHECK (type IN ('open','close','in','out')),
  amount       REAL NOT NULL DEFAULT 0,
  note         TEXT,
  counter_name TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- Promo codes ----------
CREATE TABLE IF NOT EXISTS promo_codes (
  id            TEXT PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('flat','percent')),
  discount      REAL NOT NULL,
  active        INTEGER NOT NULL DEFAULT 1,
  expires_at    TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- Settings (key/value) ----------
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- ---------- License cache ----------
CREATE TABLE IF NOT EXISTS license_cache (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  license_key     TEXT,
  install_id      TEXT,
  plan_key        TEXT,
  expires_at      TEXT,
  last_checked_at TEXT,
  last_valid      INTEGER NOT NULL DEFAULT 0
);

INSERT OR IGNORE INTO schema_version (version) VALUES (1);
