# SALEzy ↔ Add-on Integration Contract (v1)

This document is the public spec every add-on (Accountancy, Payroll,
Attendance, Purchase, etc.) must implement so SALEzy stores can connect to
it on a per-branch basis without any custom integration work per add-on.

The same spec also applies to any future source software that wants to
connect to those add-ons (Salon, Hotel, Medicine, etc.) — they all play
identical roles.

---

## Roles

- **Source software** — owns the operational data (orders, expenses,
  cash register, customers). SALEzy is the reference implementation.
- **Add-on** — wants to consume that data (Accountancy, Payroll, …). The
  add-on **issues** the API key.
- **Branch** — one physical location of one client. One installed add-on
  row exists per `(branch, add-on, key)` triple, so a single Accountancy
  account can hold many branches across many softwares.

---

## Key ownership

The **add-on** generates the API key. Format suggestion:

```
acc_live_<store8>_<random32>
```

Where `acc` = three-letter add-on slug, `store8` = first 8 chars of the
add-on store id, and `random32` is a CSPRNG-generated alphanumeric
string. The add-on stores only the SHA-256 hash + a 12-char display
prefix; it shows the raw key once at generation.

---

## Endpoints the add-on MUST expose

Base URL is whatever the add-on publishes (HeadAdmin sets it on SALEzy's
side as `platform_softwares.addon_supabase_url`).

### `POST {base_url}/verify`

Called by the source software the moment a client pastes a key into
"My Softwares → Add Software → \[Add-on\]".

Request:
```http
POST /verify
Authorization: Bearer <pasted_key>
Content-Type: application/json

{
  "source_software_slug": "SALEzy",
  "source_store_id": "uuid-of-the-SALEzy-store",
  "source_store_name": "Andheri Outlet"
}
```

Successful response (HTTP 200):
```json
{
  "verified": true,
  "addon_slug": "accountancy",
  "addon_name": "Accountancy",
  "permissions": ["sales", "orders", "expenses", "cash_register"],
  "client_branch_id": "uuid-of-the-row-on-the-addon-side"
}
```

Failure: any non-200 with `{ "error": "..." }`. The source software
displays this verbatim and aborts the install.

### `POST {base_url}/ingest`

Called by the source software whenever a relevant event happens
(order completed, expense created, cash register closed, …).

Request:
```http
POST /ingest
Authorization: Bearer <pasted_key>
X-Source-Software: SALEzy
X-Source-Store: <store_id>
X-Event: order.completed

{
  "source_software": "SALEzy",
  "source_store_id": "...",
  "event": "order.completed",
  "occurred_at": "2026-05-01T10:11:12Z",
  "data": { /* event-specific payload */ }
}
```

Response: `{ "received": true }` (HTTP 200) — or any non-200 with
`{ "error": "..." }` to mark the connection as errored.

---

## Standard event types

| Event                   | Required permission |
| ----------------------- | ------------------- |
| `order.created`         | `orders`            |
| `order.completed`       | `orders`            |
| `expense.created`       | `expenses`          |
| `cash_register.closed`  | `cash_register`     |
| `customer.created`      | `customers`         |

If the add-on doesn't grant the matching permission in its `/verify`
response, the source MUST NOT push that event.

---

## Standard permission slugs

`sales`, `orders`, `expenses`, `cash_register`, `inventory`, `customers`,
`staff`. Add-ons may grant any subset and may add their own slugs.

---

## What SALEzy stores at rest

Table `installed_addons`:

- `api_key_hash` — SHA-256 of the pasted key (used for fast lookup).
- `api_key_encrypted` — AES-GCM ciphertext of the raw key. Required so
  SALEzy can re-emit the key in the `Authorization` header when pushing.
  The encryption key is derived (SHA-256) from `SUPABASE_SERVICE_ROLE_KEY`
  unless `ADDON_KEY_ENCRYPTION_SECRET` is provided.
- `granted_permissions` — exactly what `/verify` returned.

The raw key is shown to the user only once (at the add-on side, when
generated). SALEzy never logs the raw key.

---

## Backwards-compatible direction (legacy)

The original direction — SALEzy generating `mfy_live_…` keys and the
add-on calling `SALEzy-api/{verify,sales,orders,…}` — still works and is
unchanged. Both directions can coexist for the same `(store, software)`
pair if you want both pull and push.

---

## Accuracy contract for KPIs and date ranges (v1.1)

This is the contract every consuming add-on (Accountancy, Payroll, etc.) MUST
follow so the numbers shown in the add-on match the source of truth in
SALEzy. If you ignore these rules, your KPI cards will drift.

### 1. Use `/sales` totals as source of truth

`GET /SALEzy-api/sales` now returns:

```json
{
  "basis": "dashboard | paid",
  "timezone": "Asia/Kolkata",
  "range": { "preset": "...", "from_date": "YYYY-MM-DD", "to_date": "YYYY-MM-DD",
             "from_utc": "...", "to_utc_exclusive": "..." },
  "totals": {
    "total_orders": ...,
    "gross_revenue": ...,
    "tax_collected": ...,
    "discount_given": ...,
    "net_revenue": ...,
    "online_revenue": ...,
    "offline_revenue": ...,
    "online_orders": ...,
    "offline_orders": ...
  },
  "data": [ { "date": "YYYY-MM-DD", "total_orders": ..., "gross_revenue": ..., ... } ]
}
```

KPI cards in the add-on UI MUST read from `totals.*`, not recompute from
`data[]`. The `data[]` array is for charts only.

### 2. Presets vs custom ranges

Pass one of:

- `preset=today`
- `preset=yesterday`
- `preset=last_7_days`
- `preset=this_month`
- `preset=this_year`
- `preset=custom&from_date=YYYY-MM-DD&to_date=YYYY-MM-DD`

`to_date` is inclusive. The server converts to/from UTC using the requested
`timezone` (default `Asia/Kolkata`).

### 3. `basis`

- `basis=dashboard` (default) — matches SALEzy's Analytics cards
  (all non-cancelled active orders).
- `basis=paid` — financial books only (paid orders). Use this for
  Accountancy ledgers.

### 4. `/orders`

`/orders` accepts the same `preset` / `from_date` / `to_date` / `timezone`
parameters as `/sales`. Always paginate using `limit` and `offset` until the
returned rows are fewer than `limit` or you reach `count`.

### 5. Realtime push

SALEzy now pushes complete payloads for these events:

- `order.created` — manual platform/online order created.
- `order.completed` — POS order placed, order completed in OrderManagement,
  or pending order paid in Cash Register.

Every payload includes: `order_id`, `order_number`, `order_type`,
`status`, `payment_status`, `payment_method`, `subtotal`, `tax_amount`,
`discount_amount`, `total_amount`, `is_online_order`, `online_platform`,
`customer_name`, `customer_phone`, `created_at`, `completed_at`, and (when
the source has them) `items[]`.

The add-on MUST upsert by `(source_software, source_store_id, order_id)`
to avoid double-counting if both pull and push are enabled.

### 6. Reconciliation

For any date range shown in the add-on UI, also fetch
`GET /SALEzy-api/sales?...&basis=dashboard` and display the difference
between local stored totals and `totals.*`. If non-zero, expose a
"Re-sync from SALEzy" button.

---

## Reverse channel — Add-on writes back into the source (v1.1)

Source softwares (SALEzy, Salon, Medicine, …) issue an **inbound key**
to each add-on at install time. The add-on uses it to write specific data
back into the source store. Today only one reverse permission exists:
`inventory.write` (used by the Expense add-on to mirror expense line-items
into Inventory).

### Receiving the inbound key

The source's install response (in SALEzy that's `addon-install`) returns,
in addition to the existing fields:

```json
{
  "inbound_api_key": "SALEzy_in_<store8>_<rand32>",
  "inbound_api_key_prefix": "SALEzy_in_xxxxx",
  "inbound_permissions": ["inventory.write"],
  "inbound_endpoint": "https://<source-project>.supabase.co/functions/v1/addon-inbound-inventory"
}
```

Show `inbound_api_key` to the operator **once**, then store it encrypted on
the add-on side under the installed-client row (`source_inbound_key_encrypted`).

### `POST {inbound_endpoint}` — write inventory items

```http
POST {inbound_endpoint}
Authorization: Bearer <inbound_api_key>
Content-Type: application/json

{
  "expense_id":   "uuid",
  "expense_date": "2026-05-06",
  "vendor_name":  "Acme Foods",
  "items": [
    { "name": "Tomato", "quantity": 5, "unit_price": 30,
      "category": "Raw Materials", "unit": "kg" }
  ]
}
```

Response: `{ "ok": true, "created": 1, "updated": 2 }`

To revert (e.g. expense edited or deleted) send the same `expense_id` with
`"tombstone": true` and no items — the source will roll back the stock
delta it applied. Connections without `inventory.write` get HTTP 403.
