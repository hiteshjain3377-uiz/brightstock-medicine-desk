# MENUfy ↔ Add-on Integration Contract (v1)

This document is the public spec every add-on (Accountancy, Payroll,
Attendance, Purchase, etc.) must implement so MENUfy stores can connect to
it on a per-branch basis without any custom integration work per add-on.

The same spec also applies to any future source software that wants to
connect to those add-ons (Salon, Hotel, Medicine, etc.) — they all play
identical roles.

---

## Roles

- **Source software** — owns the operational data (orders, expenses,
  cash register, customers). MENUfy is the reference implementation.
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

Base URL is whatever the add-on publishes (HeadAdmin sets it on MENUfy's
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
  "source_software_slug": "menufy",
  "source_store_id": "uuid-of-the-menufy-store",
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
X-Source-Software: menufy
X-Source-Store: <store_id>
X-Event: order.completed

{
  "source_software": "menufy",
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

## What MENUfy stores at rest

Table `installed_addons`:

- `api_key_hash` — SHA-256 of the pasted key (used for fast lookup).
- `api_key_encrypted` — AES-GCM ciphertext of the raw key. Required so
  MENUfy can re-emit the key in the `Authorization` header when pushing.
  The encryption key is derived (SHA-256) from `SUPABASE_SERVICE_ROLE_KEY`
  unless `ADDON_KEY_ENCRYPTION_SECRET` is provided.
- `granted_permissions` — exactly what `/verify` returned.

The raw key is shown to the user only once (at the add-on side, when
generated). MENUfy never logs the raw key.

---

## Backwards-compatible direction (legacy)

The original direction — MENUfy generating `mfy_live_…` keys and the
add-on calling `menufy-api/{verify,sales,orders,…}` — still works and is
unchanged. Both directions can coexist for the same `(store, software)`
pair if you want both pull and push.
