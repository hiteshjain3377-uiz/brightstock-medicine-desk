-- 2026-06-30 — Order Edit History (Add-Only Edit feature)
--
-- Adds an edit_history JSONB column to SALEzy_orders to track every
-- post-acceptance edit (additional items, increased quantities) made
-- from the Orders tab "Edit Order" action.
--
-- Each entry shape:
-- {
--   "at": "2026-06-30T12:34:56.000Z",
--   "by": "Admin",                       -- staff label if available
--   "added_items": [{ "name": "...", "quantity": 2, "unit_price": 120 }],
--   "incremented_items": [{ "name": "...", "delta": 1, "new_quantity": 3 }],
--   "subtotal_before": 350,
--   "subtotal_after":  590,
--   "total_before":    392.94,
--   "total_after":     660.32
-- }
--
-- Idempotent: safe to re-run.

ALTER TABLE public.SALEzy_orders
  ADD COLUMN IF NOT EXISTS edit_history JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.SALEzy_orders.edit_history IS
  'Append-only audit log of post-acceptance order edits (added items / qty increments) from the Orders tab.';
