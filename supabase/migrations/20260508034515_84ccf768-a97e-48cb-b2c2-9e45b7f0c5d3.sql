ALTER TABLE public.catalog_items
  ADD COLUMN IF NOT EXISTS expense_id uuid;

CREATE INDEX IF NOT EXISTS idx_catalog_items_store_expense
  ON public.catalog_items (store_id, expense_id)
  WHERE expense_id IS NOT NULL;