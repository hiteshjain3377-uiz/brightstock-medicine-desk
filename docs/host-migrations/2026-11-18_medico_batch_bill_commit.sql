-- Apply after the existing corrected batch stock-out/FEFO update and stock receipts update.
-- Optional marker is server-controlled; old bills remain unchanged.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS batch_commit boolean NOT NULL DEFAULT false;
CREATE OR REPLACE FUNCTION public.medico_commit_batch_bill(_store_id uuid,_order jsonb,_lines jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE order_row public.medico_orders%ROWTYPE; line_row public.medico_order_items%ROWTYPE;
 item public.medico_catalog_items%ROWTYPE; l jsonb; a jsonb; b jsonb; batches jsonb; next_batches jsonb;
 taken numeric; total_taken numeric; batch_mrp numeric; batch_price_units integer;
BEGIN
 IF jsonb_typeof(_lines)<>'array' OR jsonb_array_length(_lines) NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'Invalid bill lines'; END IF;
 IF (_order->>'store_id')::uuid<>_store_id THEN RAISE EXCEPTION 'Bill store mismatch'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_order->>'id',0));
 SELECT * INTO order_row FROM medico_orders WHERE id=(_order->>'id')::uuid;
 IF FOUND THEN
  IF order_row.store_id<>_store_id OR NOT order_row.batch_commit THEN RAISE EXCEPTION 'Bill ID already used'; END IF;
  RETURN jsonb_build_object('replayed',true);
 END IF;
 -- Lock all touched medicines in stable order before validating allocations.
 PERFORM 1 FROM medico_catalog_items WHERE store_id=_store_id AND id IN
 (SELECT (value->>'catalog_item_id')::uuid FROM jsonb_array_elements(_lines) WHERE NULLIF(value->>'catalog_item_id','') IS NOT NULL) ORDER BY id FOR UPDATE;
 order_row:=jsonb_populate_record(NULL::medico_orders,_order||jsonb_build_object('batch_commit',true,'created_at',COALESCE(NULLIF(_order->>'created_at','')::timestamptz,now()),'updated_at',now()));
 IF order_row.total_amount<0 OR order_row.subtotal<0 OR order_row.total_amount IS NULL THEN RAISE EXCEPTION 'Invalid bill amount'; END IF;
 INSERT INTO medico_orders SELECT (order_row).*;
 FOR l IN SELECT value FROM jsonb_array_elements(_lines) LOOP
  IF (l->>'order_id')::uuid<>order_row.id THEN RAISE EXCEPTION 'Line bill mismatch'; END IF;
  IF COALESCE(jsonb_array_length(l->'batch_allocations'),0)>0 THEN
   SELECT * INTO item FROM medico_catalog_items WHERE id=(l->>'catalog_item_id')::uuid AND store_id=_store_id;
   IF NOT FOUND OR item.is_available IS FALSE THEN RAISE EXCEPTION 'Medicine unavailable in this store'; END IF;
   IF NULLIF(l->>'variant_id','') IS NOT NULL THEN RAISE EXCEPTION 'Variant batch allocation is not supported'; END IF;
   batches:=item.medicine_batches; total_taken:=0;
   FOR a IN SELECT value FROM jsonb_array_elements(l->'batch_allocations') LOOP
    SELECT value INTO b FROM jsonb_array_elements(batches) WHERE value->>'id'=a->>'batch_id';
    taken:=(a->>'qty')::numeric;
    IF b IS NULL OR taken<=0 OR taken<>trunc(taken) OR taken>(b->>'qty')::numeric THEN RAISE EXCEPTION 'Batch stock changed; review the bill'; END IF;
    IF NULLIF(b->>'expiry_date','')::date<CURRENT_DATE OR COALESCE(b->>'status','active')<>'active' OR COALESCE((b->>'quarantined')::boolean,false) OR COALESCE((b->>'is_quarantined')::boolean,false) THEN RAISE EXCEPTION 'Batch is no longer sellable'; END IF;
    batch_mrp:=COALESCE((b->>'mrp')::numeric,item.price); batch_price_units:=COALESCE((b->>'price_units')::integer,GREATEST(COALESCE(item.units_per_pack,1),1));
    IF (a->>'mrp')::numeric IS DISTINCT FROM batch_mrp OR (a->>'price_units')::integer IS DISTINCT FROM batch_price_units THEN RAISE EXCEPTION 'Batch MRP changed; refresh and confirm the bill'; END IF;
    SELECT jsonb_agg(CASE WHEN value->>'id'=b->>'id' THEN jsonb_set(value,'{qty}',to_jsonb((value->>'qty')::numeric-taken)) ELSE value END ORDER BY ord) INTO next_batches FROM jsonb_array_elements(batches) WITH ORDINALITY x(value,ord);
    INSERT INTO medico_stock_movements(store_id,catalog_item_id,item_name,batch_id,batch_number,movement_type,quantity,stock_before,stock_after,mrp,price_units,purchase_rate,performed_by,source_id)
    VALUES(_store_id,item.id,item.name,b->>'id',b->>'batch_number','sale',-taken,item.stock-total_taken,item.stock-total_taken-taken,batch_mrp,batch_price_units,NULLIF(b->>'purchase_rate','')::numeric,'Verified staff',l->>'id');
    total_taken:=total_taken+taken; batches:=next_batches;
   END LOOP;
   IF total_taken<>COALESCE((l->>'stock_units')::numeric,(l->>'quantity')::numeric) OR total_taken>item.stock THEN RAISE EXCEPTION 'Line base quantities do not reconcile'; END IF;
   UPDATE medico_catalog_items SET medicine_batches=batches,stock=stock-total_taken,is_available=CASE WHEN stock-total_taken<=0 THEN false ELSE is_available END WHERE id=item.id AND store_id=_store_id;
  END IF;
  line_row:=jsonb_populate_record(NULL::medico_order_items,l||jsonb_build_object('status','pending','kot_printed',false,'created_at',now()));
  INSERT INTO medico_order_items SELECT (line_row).*;
 END LOOP;
 RETURN jsonb_build_object('order_id',order_row.id);
END $$;
REVOKE ALL ON FUNCTION public.medico_commit_batch_bill(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_commit_batch_bill(uuid,jsonb,jsonb) TO service_role;

-- Replace only the function body: retain existing trigger attachment and legacy FEFO.
CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 item public.medico_catalog_items%ROWTYPE; b jsonb; batches jsonb; next_batches jsonb := '[]'::jsonb;
 allocations jsonb := '[]'::jsonb; units integer := COALESCE(NEW.stock_units,NEW.quantity);
 left_units integer; take integer; variant_expiry date;
BEGIN
 IF NEW.batch_allocations IS NOT NULL AND EXISTS(SELECT 1 FROM medico_orders WHERE id=NEW.order_id AND batch_commit) THEN
   IF NOT EXISTS(SELECT 1 FROM medico_stock_movements WHERE source_id=NEW.id::text AND movement_type='sale') AND NEW.catalog_item_id IS NOT NULL THEN RAISE EXCEPTION 'Batch deduction evidence missing'; END IF;
   RETURN NEW;
 END IF;
 IF NEW.catalog_item_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO item FROM public.medico_catalog_items WHERE id = NEW.catalog_item_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found'; END IF;
 IF units <= 0 OR (item.stock IS NOT NULL AND units > item.stock) THEN RAISE EXCEPTION 'Insufficient medicine stock'; END IF;
 IF NEW.variant_id IS NOT NULL THEN
   SELECT CASE WHEN v.use_item_dates IS FALSE THEN v.expiry_date ELSE item.expiry_date END INTO variant_expiry
   FROM public.medico_item_variants v WHERE v.id=NEW.variant_id AND v.catalog_item_id=item.id;
   IF variant_expiry < CURRENT_DATE THEN RAISE EXCEPTION 'Expired medicine cannot be sold'; END IF;
 ELSE
   batches := item.medicine_batches;
   IF batches IS NULL OR batches='[]'::jsonb THEN
     IF item.expiry_date < CURRENT_DATE THEN RAISE EXCEPTION 'Expired medicine cannot be sold'; END IF;
     IF item.expiry_date IS NOT NULL AND item.stock IS NOT NULL THEN
       batches := jsonb_build_array(jsonb_build_object('id','item:' || item.id,'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',item.stock));
     END IF;
   END IF;
   IF batches IS NOT NULL AND jsonb_array_length(batches)>0 THEN
     left_units := units;
     FOR b IN SELECT value FROM jsonb_array_elements(batches) ORDER BY NULLIF(value->>'expiry_date','') NULLS LAST,value->>'id' LOOP
       IF COALESCE((b->>'qty')::numeric,0) <> trunc(COALESCE((b->>'qty')::numeric,0)) THEN
         RAISE EXCEPTION 'Medicine batch stock must contain whole base units';
       END IF;
       take := 0;
       IF left_units>0 AND COALESCE(b->>'status','active')='active' AND NOT COALESCE((b->>'quarantined')::boolean,false) AND NOT COALESCE((b->>'is_quarantined')::boolean,false) AND (NULLIF(b->>'expiry_date','') IS NULL OR (b->>'expiry_date')::date >= CURRENT_DATE) THEN
         take := LEAST(GREATEST(COALESCE((b->>'qty')::numeric,0)::integer,0),left_units);
         left_units := left_units-take;
       END IF;
       IF take>0 THEN allocations := allocations || jsonb_build_object('batch_id',b->>'id','batch_number',b->>'batch_number','expiry_date',b->>'expiry_date','qty',take); END IF;
       next_batches := next_batches || jsonb_set(b,'{qty}',to_jsonb(COALESCE((b->>'qty')::numeric,0)::integer-take));
     END LOOP;
     IF left_units>0 THEN RAISE EXCEPTION 'Insufficient unexpired batch stock'; END IF;
     UPDATE public.medico_catalog_items SET medicine_batches=next_batches WHERE id=item.id;
     UPDATE public.medico_order_items SET batch_allocations=allocations WHERE id=NEW.id;
   END IF;
 END IF;
 UPDATE public.medico_catalog_items SET stock=stock-units,is_available=CASE WHEN stock-units<=0 THEN false ELSE is_available END WHERE id=item.id AND stock IS NOT NULL;
 RETURN NEW;
END $$;

-- The marker is not client authorization. Only a privileged transaction may set it.
CREATE OR REPLACE FUNCTION public.medico_protect_batch_commit_marker()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF NEW.batch_commit AND (TG_OP='INSERT' OR NEW.batch_commit IS DISTINCT FROM OLD.batch_commit)
    AND current_user NOT IN ('postgres','service_role') AND COALESCE(auth.role(),'')<>'service_role' THEN
   RAISE EXCEPTION 'Batch checkout marker requires verified server access';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER medico_protect_batch_commit_marker BEFORE INSERT OR UPDATE ON medico_orders
FOR EACH ROW EXECUTE FUNCTION public.medico_protect_batch_commit_marker();