
-- Add stock column to catalog_items
ALTER TABLE public.catalog_items ADD COLUMN stock integer DEFAULT NULL;

-- Create a function to deduct stock when order items are inserted
CREATE OR REPLACE FUNCTION public.deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Only deduct if catalog_item_id is set and the item has stock tracking enabled (stock is not null)
  IF NEW.catalog_item_id IS NOT NULL THEN
    UPDATE public.catalog_items
    SET stock = GREATEST(stock - NEW.quantity, 0)
    WHERE id = NEW.catalog_item_id
      AND stock IS NOT NULL;
    
    -- Auto mark as unavailable if stock reaches 0
    UPDATE public.catalog_items
    SET is_available = false
    WHERE id = NEW.catalog_item_id
      AND stock IS NOT NULL
      AND stock <= 0;
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger on order_items insert
CREATE TRIGGER deduct_stock_on_order_insert
AFTER INSERT ON public.order_items
FOR EACH ROW
EXECUTE FUNCTION public.deduct_stock_on_order();
