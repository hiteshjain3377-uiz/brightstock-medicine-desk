-- 2026-10-15 — Stock-out cost snapshot + supplier return money tracking (shared backend)
-- Idempotent and purely additive. Run once after 2026-10-14_salezy_inventory_stock_out_expiry.sql.

ALTER TABLE public.salezy_inventory_stock_outs
  ADD COLUMN IF NOT EXISTS unit_cost numeric(12,2),
  ADD COLUMN IF NOT EXISTS return_type text,
  ADD COLUMN IF NOT EXISTS refund_amount numeric(12,2),
  ADD COLUMN IF NOT EXISTS refund_status text,
  ADD COLUMN IF NOT EXISTS refund_mode text,
  ADD COLUMN IF NOT EXISTS supplier_name text,
  ADD COLUMN IF NOT EXISTS vendor_id uuid,
  ADD COLUMN IF NOT EXISTS refund_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_received_by text;

-- Entries stay read/insert only. The single allowed change (marking a
-- pending refund as received) goes through this function.
CREATE OR REPLACE FUNCTION public.mark_salezy_stock_out_refund_received(_id uuid, _store_id uuid, _by text DEFAULT NULL, _mode text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE _n integer;
BEGIN
  UPDATE public.salezy_inventory_stock_outs
     SET refund_status = 'Received',
         refund_mode = COALESCE(NULLIF(btrim(_mode), ''), refund_mode),
         refund_received_at = now(),
         refund_received_by = NULLIF(btrim(COALESCE(_by, '')), '')
   WHERE id = _id AND store_id = _store_id AND refund_status = 'Pending';
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN jsonb_build_object('status', CASE WHEN _n > 0 THEN 'ok' ELSE 'not_pending' END);
END;
$$;

GRANT EXECUTE ON FUNCTION public.mark_salezy_stock_out_refund_received(uuid, uuid, text, text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';
