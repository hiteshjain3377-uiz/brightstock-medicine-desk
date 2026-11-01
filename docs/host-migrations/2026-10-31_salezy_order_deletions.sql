-- Apply ONLY to the connected SALEzy inventory/order host. Existing SALEzy tables required.
-- No anonymous/client access to customer audit snapshots or decisions.
CREATE TABLE IF NOT EXISTS public.salezy_order_deletions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL, order_id uuid NOT NULL,
 order_number text, order_amount numeric(12,2) NOT NULL DEFAULT 0, order_created_at timestamptz,
 previous_status text, order_snapshot jsonb NOT NULL DEFAULT '{}', source text NOT NULL DEFAULT 'admin',
 requested_by text NOT NULL, counter_name text, reason text NOT NULL, status text NOT NULL DEFAULT 'pending',
 reviewed_by text, reviewed_at timestamptz, refund_amount numeric(12,2) NOT NULL DEFAULT 0,
 refund_method text, dues_reversed numeric(12,2) NOT NULL DEFAULT 0,
 counter_seen boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.salezy_order_deletions TO service_role;
ALTER TABLE public.salezy_order_deletions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.salezy_order_deletions FROM anon, authenticated;
CREATE UNIQUE INDEX IF NOT EXISTS salezy_order_deletions_open_key ON public.salezy_order_deletions(order_id) WHERE status IN ('pending','approved');
CREATE INDEX IF NOT EXISTS salezy_order_deletions_store_time ON public.salezy_order_deletions(store_id,created_at DESC);

-- One atomic, service-only operation. The edge function verifies the password against persisted store/counter records.
CREATE OR REPLACE FUNCTION public.salezy_manage_order_deletion(
 _store_id uuid, _action text, _actor text, _counter text DEFAULT NULL,
 _order_id uuid DEFAULT NULL, _request_id uuid DEFAULT NULL, _reason text DEFAULT NULL
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.salezy_orders%ROWTYPE; d public.salezy_order_deletions%ROWTYPE;
 snap jsonb; paid numeric := 0; owed numeric := 0; cut numeric := 0; balance_now numeric := 0;
BEGIN
 IF _action = 'list' THEN
  RETURN COALESCE((SELECT jsonb_agg(to_jsonb(x)) FROM (SELECT * FROM public.salezy_order_deletions WHERE store_id=_store_id AND (_counter IS NULL OR counter_name=_counter) ORDER BY created_at DESC LIMIT 500) x),'[]');
 END IF;
 IF _action = 'seen' THEN
  UPDATE public.salezy_order_deletions SET counter_seen=true WHERE id=_request_id AND store_id=_store_id AND counter_name=_counter AND status<>'pending'; RETURN '{"ok":true}';
 END IF;
 IF _action NOT IN ('delete','request','approve','reject') THEN RAISE EXCEPTION 'Invalid action'; END IF;
 IF _action IN ('delete','request') AND (length(trim(COALESCE(_reason,'')))=0 OR length(_reason)>500) THEN RAISE EXCEPTION 'Please enter a reason (up to 500 characters).'; END IF;
 IF _action IN ('approve','reject') THEN
  SELECT * INTO d FROM public.salezy_order_deletions WHERE id=_request_id AND store_id=_store_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Request not found'; END IF;
  _order_id := d.order_id;
 END IF;
 -- Always lock parent before request, including competing direct deletes and decisions.
 SELECT * INTO o FROM public.salezy_orders WHERE id=_order_id AND store_id=_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
 IF o.status='deleted' THEN RAISE EXCEPTION 'This order is already deleted.'; END IF;
 IF _action IN ('approve','reject') THEN
  SELECT * INTO d FROM public.salezy_order_deletions WHERE id=_request_id AND store_id=_store_id FOR UPDATE;
  IF d.status<>'pending' THEN RAISE EXCEPTION 'This request was already decided.'; END IF;
 ELSE
  SELECT * INTO d FROM public.salezy_order_deletions WHERE order_id=o.id AND store_id=_store_id AND status IN ('pending','approved') FOR UPDATE;
  IF FOUND AND (_action='request' OR d.status='approved') THEN RAISE EXCEPTION 'A deletion request for this order already exists.'; END IF;
 END IF;
 IF _action='reject' THEN
  UPDATE public.salezy_order_deletions SET status='rejected',reviewed_by=_actor,reviewed_at=now(),counter_seen=false WHERE id=d.id; RETURN '{"ok":true}';
 END IF;
 snap := to_jsonb(o) || jsonb_build_object('items',COALESCE((SELECT jsonb_agg(to_jsonb(i)) FROM public.salezy_order_items i WHERE i.order_id=o.id),'[]'));
 IF _action='request' THEN
  INSERT INTO public.salezy_order_deletions(store_id,order_id,order_number,order_amount,order_created_at,previous_status,order_snapshot,source,requested_by,counter_name,reason)
   VALUES(_store_id,o.id,o.order_number,o.total_amount,o.created_at,o.status,snap,'counter',_actor,_counter,trim(_reason)); RETURN '{"ok":true}';
 END IF;
 paid := CASE WHEN lower(o.payment_status) IN ('paid','completed') THEN GREATEST(o.total_amount,0) WHEN lower(o.payment_status)='partial' THEN LEAST(GREATEST(COALESCE((to_jsonb(o)->>'amount_paid')::numeric,0),0),GREATEST(o.total_amount,0)) ELSE 0 END;
 IF lower(o.payment_status) IN ('due','partial') AND COALESCE(o.customer_phone,'')<>'' THEN
  owed := CASE WHEN COALESCE((to_jsonb(o)->>'due_amount')::numeric,0)>0
   THEN (to_jsonb(o)->>'due_amount')::numeric
   ELSE GREATEST(COALESCE(o.total_amount,0)-COALESCE((to_jsonb(o)->>'amount_paid')::numeric,0),0) END;
  SELECT balance INTO balance_now FROM public.salezy_customer_dues WHERE store_id=_store_id AND customer_phone=o.customer_phone FOR UPDATE;
  IF FOUND THEN
   cut := LEAST(GREATEST(balance_now,0),owed);
   UPDATE public.salezy_customer_dues SET balance=balance-cut,updated_at=now() WHERE store_id=_store_id AND customer_phone=o.customer_phone;
  END IF;
 END IF;
 IF d.id IS NULL THEN
  INSERT INTO public.salezy_order_deletions(store_id,order_id,order_number,order_amount,order_created_at,previous_status,order_snapshot,source,requested_by,reason,status,reviewed_by,reviewed_at,refund_amount,refund_method,dues_reversed)
   VALUES(_store_id,o.id,o.order_number,o.total_amount,o.created_at,o.status,snap,'admin',_actor,trim(_reason),'approved',_actor,now(),paid,o.payment_method,cut);
 ELSE
  UPDATE public.salezy_order_deletions SET status='approved',reviewed_by=_actor,reviewed_at=now(),order_snapshot=snap,refund_amount=paid,refund_method=o.payment_method,dues_reversed=cut,counter_seen=false WHERE id=d.id;
 END IF;
 UPDATE public.salezy_orders SET status='deleted',updated_at=now() WHERE id=o.id;
 RETURN '{"ok":true}';
END $$;
REVOKE ALL ON FUNCTION public.salezy_manage_order_deletion(uuid,text,text,text,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.salezy_manage_order_deletion(uuid,text,text,text,uuid,uuid,text) TO service_role;
NOTIFY pgrst, 'reload schema';
