# Prompt for the Accountancy software — reverse sales & GST on SALEzy customer returns

Copy everything below the line into the Accountancy project.

---

SALEzy (a retail POS that lives in the SAME backend project as you, tables prefixed `salezy_`) now records customer returns. When a customer returns items, the sale and its GST must be REDUCED in Accountancy, using the exact GST % each item was sold at — the mirror image of how `order.completed` adds them today.

## 1. New push event: `return.created`

SALEzy POSTs to your existing `{base_url}/ingest` with the same headers/auth as `order.completed` (`X-Event: return.created`). It is sent to connections that granted the `orders` permission. Payload `data`:

```json
{
  "return_group_id": "uuid",            // unique per return — use as idempotency key
  "credit_note_number": "CN-12345678",
  "order_id": "uuid | null",            // original sale, if linked
  "order_number": "string | null",
  "customer_name": "string | null",
  "customer_phone": "string | null",
  "refund_mode": "Cash | UPI | Card | Wallet | Adjust against dues | No refund (exchange)",
  "taxable_amount": 1000.00,            // value of goods returned, excl. GST
  "tax_amount": 180.00,                 // total GST to reverse
  "cgst_amount": 90.00,
  "sgst_amount": 90.00,
  "refund_amount": 1180.00,             // money given back to customer
  "returned_at": "ISO timestamp",
  "items": [
    { "catalog_item_id": "uuid", "item_name": "Shirt", "quantity": 1,
      "unit_price": 1000, "gst_rate": 18, "taxable_amount": 1000,
      "tax_amount": 180, "refund_amount": 1180, "restocked": true }
  ]
}
```

`order.completed` items now also carry `catalog_item_id`, `gst_rate` and `tax_amount` per line.

## 2. Database migration (run in the shared project)

```sql
CREATE TABLE IF NOT EXISTS public.acc_sales_returns (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  acc_store_id        uuid NOT NULL,          -- your connected-branch/client row id
  source_software     text NOT NULL DEFAULT 'salezy',
  source_store_id     uuid NOT NULL,
  return_group_id     uuid NOT NULL,
  credit_note_number  text,
  source_order_id     uuid,
  source_order_number text,
  customer_name       text,
  customer_phone      text,
  refund_mode         text,
  taxable_amount      numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount          numeric(12,2) NOT NULL DEFAULT 0,
  cgst_amount         numeric(12,2) NOT NULL DEFAULT 0,
  sgst_amount         numeric(12,2) NOT NULL DEFAULT 0,
  refund_amount       numeric(12,2) NOT NULL DEFAULT 0,
  returned_at         timestamptz NOT NULL DEFAULT now(),
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_software, source_store_id, return_group_id)
);

CREATE TABLE IF NOT EXISTS public.acc_sales_return_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_id        uuid NOT NULL REFERENCES public.acc_sales_returns(id) ON DELETE CASCADE,
  catalog_item_id  uuid,
  item_name        text NOT NULL,
  quantity         numeric(14,3) NOT NULL DEFAULT 0,
  unit_price       numeric(12,2) NOT NULL DEFAULT 0,
  gst_rate         numeric(5,2),
  taxable_amount   numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount       numeric(12,2) NOT NULL DEFAULT 0,
  refund_amount    numeric(12,2) NOT NULL DEFAULT 0,
  restocked        boolean
);

CREATE INDEX IF NOT EXISTS acc_sales_returns_store_date_idx
  ON public.acc_sales_returns (acc_store_id, returned_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.acc_sales_returns, public.acc_sales_return_items TO authenticated;
GRANT ALL ON public.acc_sales_returns, public.acc_sales_return_items TO service_role;
ALTER TABLE public.acc_sales_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acc_sales_return_items ENABLE ROW LEVEL SECURITY;
-- Add read policies matching how your other acc_ tables are scoped (same rule as your sales table).

NOTIFY pgrst, 'reload schema';
```

(Adjust `acc_store_id` / policy rules to match your existing `acc_` naming.)

## 3. Ingest handling

In `/ingest`, add a `return.created` branch:
1. Verify the key exactly like `order.completed`; resolve the connected branch.
2. Upsert into `acc_sales_returns` ON CONFLICT `(source_software, source_store_id, return_group_id)` DO NOTHING — duplicates must never reduce twice.
3. Insert each `items[]` row into `acc_sales_return_items`.
4. Use the amounts SALEzy sends. Do NOT recompute GST from the store's default rate — each item already carries the exact `gst_rate` and `tax_amount` it was sold at.

## 4. Reports & KPIs (subtract returns)

For any date range (by `returned_at`, same timezone as sales, default Asia/Kolkata):
- Net Sales = Sales taxable − Σ `taxable_amount` of returns
- Net GST / Output GST payable = GST collected − Σ `tax_amount` of returns (CGST and SGST each reduced separately)
- GST rate-wise summary (GSTR-1 style): group return items by `gst_rate` and subtract from the same-rate sales bucket
- Show a "Sales Returns / Credit Notes" list (credit note no., original order, customer, taxable, GST, refund, refund mode)
- Cash book: only `refund_mode = 'Cash'` reduces cash; UPI/Card reduce bank; Wallet / dues / exchange don't move cash

A return is recorded on the day it happened, not by editing the original sale.

## 5. Re-sync / backfill (pull from shared tables)

Since both apps share the backend, add a "Re-sync returns from SALEzy" action reading `public.salezy_customer_returns` for the connected `store_id` and date range, grouping by `return_group_id`. Per row use:
- taxable = `taxable_amount` (or `unit_price * quantity` if null)
- GST = `line_tax_amount` (or `tax_amount * quantity` if null — `tax_amount` there is per unit)
- `gst_rate` (or `tax_amount / unit_price * 100` if null)
Upsert with the same unique key so re-syncing is safe.
