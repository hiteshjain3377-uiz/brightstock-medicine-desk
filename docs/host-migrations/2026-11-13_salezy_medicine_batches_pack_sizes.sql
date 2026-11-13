-- MEDIco: batch-level expiry and extra pack sizes. Idempotent, additive.
-- medicine_batches: [{id, batch_number, expiry_date (YYYY-MM-DD), qty (base units)}]
-- pack_options:     [{units, price, label}] extra sizes sold from the same base-unit stock.
ALTER TABLE public.salezy_catalog_items
  ADD COLUMN IF NOT EXISTS medicine_batches jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS pack_options jsonb NOT NULL DEFAULT '[]'::jsonb;

-- Records which batches a bill line used (earliest expiry first).
ALTER TABLE public.salezy_order_items
  ADD COLUMN IF NOT EXISTS batch_allocations jsonb;

CREATE OR REPLACE FUNCTION public.salezy_deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _units integer := COALESCE(NEW.stock_units, NEW.quantity);
  _batches jsonb;
  _left integer;
  _b jsonb;
  _take integer;
  _alloc jsonb := '[]'::jsonb;
  _next jsonb := '[]'::jsonb;
BEGIN
  IF NEW.catalog_item_id IS NULL THEN RETURN NEW; END IF;

  SELECT medicine_batches INTO _batches FROM public.salezy_catalog_items
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL FOR UPDATE;

  IF _batches IS NOT NULL AND jsonb_typeof(_batches) = 'array' AND jsonb_array_length(_batches) > 0 AND NEW.variant_id IS NULL THEN
    _left := _units;
    -- First-expiry-first-out over unexpired batches; undated batches last.
    FOR _b IN
      SELECT value FROM jsonb_array_elements(_batches)
      ORDER BY (value->>'expiry_date' IS NULL OR value->>'expiry_date' = ''), value->>'expiry_date'
    LOOP
      _take := 0;
      IF _left > 0 AND COALESCE((_b->>'qty')::int, 0) > 0
         AND (_b->>'expiry_date' IS NULL OR _b->>'expiry_date' = '' OR (_b->>'expiry_date')::date >= CURRENT_DATE) THEN
        _take := LEAST((_b->>'qty')::int, _left);
        _left := _left - _take;
        _alloc := _alloc || jsonb_build_object('batch_id', _b->>'id', 'batch_number', _b->>'batch_number', 'expiry_date', _b->>'expiry_date', 'qty', _take);
      END IF;
      _next := _next || jsonb_set(_b, '{qty}', to_jsonb(COALESCE((_b->>'qty')::int, 0) - _take));
    END LOOP;

    UPDATE public.salezy_catalog_items
    SET medicine_batches = _next,
        expiry_date = (SELECT min((value->>'expiry_date')::date) FROM jsonb_array_elements(_next)
                       WHERE COALESCE((value->>'qty')::int, 0) > 0 AND COALESCE(value->>'expiry_date', '') <> '')
    WHERE id = NEW.catalog_item_id;

    UPDATE public.salezy_order_items SET batch_allocations = _alloc WHERE id = NEW.id;
  END IF;

  UPDATE public.salezy_catalog_items
  SET stock = GREATEST(stock - _units, 0)
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

  UPDATE public.salezy_catalog_items
  SET is_available = false
  WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  RETURN NEW;
END;
$$;
