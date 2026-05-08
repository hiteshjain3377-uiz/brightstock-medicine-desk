ALTER TABLE public.menu_items
  ADD COLUMN IF NOT EXISTS expense_id uuid;

CREATE INDEX IF NOT EXISTS idx_menu_items_store_expense
  ON public.menu_items (store_id, expense_id)
  WHERE expense_id IS NOT NULL;