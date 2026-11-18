-- Additive update for the CONNECTED operational MEDIco host.
-- Does not change unrelated software or rewrite historical bills.
CREATE TABLE IF NOT EXISTS public.medico_stock_movements (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), store_id uuid NOT NULL,
 catalog_item_id uuid NOT NULL, item_name text NOT NULL, batch_id text NOT NULL,
 batch_number text NOT NULL, movement_type text NOT NULL, quantity numeric NOT NULL,
 stock_before numeric NOT NULL, stock_after numeric NOT NULL,
 mrp numeric, price_units integer, purchase_rate numeric, supplier text, reason text,
 performed_by text NOT NULL, source_id text, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medico_stock_movements TO service_role;
REVOKE ALL ON public.medico_stock_movements FROM anon, authenticated;
ALTER TABLE public.medico_stock_movements ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS medico_stock_movements_store_date ON public.medico_stock_movements(store_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.medico_immutable_movement()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN RAISE EXCEPTION 'Stock movement history cannot be edited or deleted'; END $$;
CREATE OR REPLACE TRIGGER medico_immutable_movement BEFORE UPDATE OR DELETE
ON public.medico_stock_movements FOR EACH ROW EXECUTE FUNCTION public.medico_immutable_movement();

CREATE OR REPLACE FUNCTION public.medico_receive_stock(_store_id uuid, _item_id uuid, _receipt jsonb, _actor text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE item public.medico_catalog_items%ROWTYPE; batches jsonb; b jsonb; next_batches jsonb;
 request_id uuid := (_receipt->>'request_id')::uuid; number text := upper(trim(_receipt->>'batch_number'));
 expiry date := (_receipt->>'expiry_date')::date; mfg date := NULLIF(_receipt->>'manufacture_date','')::date;
 q numeric := (_receipt->>'quantity')::numeric; mrp numeric := (_receipt->>'mrp')::numeric;
 price_units integer := (_receipt->>'price_units')::integer; cost numeric := NULLIF(_receipt->>'purchase_rate','')::numeric;
 status text := CASE WHEN COALESCE((_receipt->>'quarantine')::boolean,false) THEN 'quarantined' ELSE 'active' END;
 confirmed boolean := COALESCE((_receipt->>'confirm_conflict')::boolean,false);
 matched text; conflict boolean := false; before_stock numeric; after_stock numeric;
BEGIN
 IF COALESCE(number,'')='' OR expiry IS NULL OR q IS NULL OR q<=0 OR q<>trunc(q) OR mrp IS NULL OR mrp<0 OR price_units IS NULL OR price_units<1 OR cost<0 THEN RAISE EXCEPTION 'Valid batch, expiry, whole quantity and price are required'; END IF;
 IF mfg>expiry THEN RAISE EXCEPTION 'MFG cannot be later than expiry'; END IF;
 IF expiry<CURRENT_DATE AND status<>'quarantined' THEN RAISE EXCEPTION 'Expired stock must be received into quarantine'; END IF;
 -- Lock the medicine before checking the idempotency key: concurrent retries serialize.
 SELECT * INTO item FROM public.medico_catalog_items WHERE id=_item_id AND store_id=_store_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found in this store'; END IF;
 IF EXISTS(SELECT 1 FROM public.medico_stock_movements WHERE id=request_id AND store_id=_store_id AND catalog_item_id=_item_id) THEN RETURN jsonb_build_object('replayed',true); END IF;
 IF EXISTS(SELECT 1 FROM public.medico_stock_movements WHERE id=request_id) THEN RAISE EXCEPTION 'Request ID already used'; END IF;
 IF item.stock IS NULL OR item.stock<>trunc(item.stock) THEN RAISE EXCEPTION 'Tracked whole-base-unit stock is required'; END IF;
 batches := COALESCE(item.medicine_batches,'[]'::jsonb);
 IF batches='[]'::jsonb AND item.stock>0 THEN
   batches := jsonb_build_array(jsonb_build_object('id','item:'||item.id,'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',item.stock,'mrp',item.price,'price_units',GREATEST(COALESCE(item.units_per_pack,1),1),'legacy_price',true));
 END IF;
 IF COALESCE((SELECT sum((value->>'qty')::numeric) FROM jsonb_array_elements(batches)),0)<>item.stock THEN RAISE EXCEPTION 'Stock and batch quantities do not reconcile. Review before restocking'; END IF;
 FOR b IN SELECT value FROM jsonb_array_elements(batches) LOOP
   IF (b->>'qty')::numeric<>trunc((b->>'qty')::numeric) THEN RAISE EXCEPTION 'Batch quantity must contain whole base units'; END IF;
   IF upper(trim(b->>'batch_number'))=number THEN
     IF NULLIF(b->>'expiry_date','')::date IS DISTINCT FROM expiry THEN conflict:=true; END IF;
     IF NULLIF(b->>'expiry_date','')::date=expiry AND COALESCE((b->>'mrp')::numeric,item.price)=mrp
       AND COALESCE((b->>'price_units')::integer,GREATEST(COALESCE(item.units_per_pack,1),1))=price_units
       AND COALESCE(b->>'status','active')=status THEN matched:=b->>'id';
     ELSE conflict:=true; END IF;
   END IF;
 END LOOP;
 IF conflict AND NOT confirmed THEN RAISE EXCEPTION 'Batch expiry or MRP differs. Refresh and confirm a separate lot'; END IF;
 before_stock:=item.stock; after_stock:=before_stock+q;
 IF matched IS NOT NULL THEN
   SELECT jsonb_agg(CASE WHEN value->>'id'=matched THEN jsonb_set(value,'{qty}',to_jsonb((value->>'qty')::numeric+q)) ELSE value END ORDER BY ord)
   INTO next_batches FROM jsonb_array_elements(batches) WITH ORDINALITY x(value,ord);
 ELSE
   matched:='receipt:'||request_id;
   next_batches:=batches||jsonb_build_array(jsonb_build_object('id',matched,'batch_number',number,'expiry_date',expiry,'manufacture_date',mfg,'qty',q,'mrp',mrp,'price_units',price_units,'purchase_rate',cost,'supplier',NULLIF(trim(_receipt->>'supplier'),''),'status',status));
 END IF;
 UPDATE public.medico_catalog_items SET medicine_batches=next_batches,stock=after_stock WHERE id=_item_id AND store_id=_store_id;
 INSERT INTO public.medico_stock_movements(id,store_id,catalog_item_id,item_name,batch_id,batch_number,movement_type,quantity,stock_before,stock_after,mrp,price_units,purchase_rate,supplier,reason,performed_by)
 VALUES(request_id,_store_id,_item_id,item.name,matched,number,'purchase',q,before_stock,after_stock,mrp,price_units,cost,NULLIF(trim(_receipt->>'supplier'),''),CASE WHEN confirmed THEN 'Confirmed separate lot' WHEN status='quarantined' THEN 'Quarantined receipt' END,_actor);
 RETURN jsonb_build_object('batch_id',matched,'stock',after_stock);
END $$;
REVOKE ALL ON FUNCTION public.medico_receive_stock(uuid,uuid,jsonb,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_receive_stock(uuid,uuid,jsonb,text) TO service_role;