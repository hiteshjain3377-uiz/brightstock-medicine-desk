-- Apply after receipts and batch bill commit; log existing stock-out writes in the same transaction.
CREATE OR REPLACE FUNCTION public.medico_audit_batch_stock_out()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b jsonb; item public.medico_catalog_items%ROWTYPE;
BEGIN
 IF NEW.batch_id IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO item FROM medico_catalog_items WHERE id=NEW.catalog_item_id AND store_id=NEW.store_id;
 SELECT value INTO b FROM jsonb_array_elements(COALESCE(item.medicine_batches,'[]'::jsonb)) WHERE value->>'id'=NEW.batch_id;
 INSERT INTO medico_stock_movements(store_id,catalog_item_id,item_name,batch_id,batch_number,movement_type,quantity,stock_before,stock_after,mrp,price_units,purchase_rate,supplier,reason,performed_by,source_id)
 VALUES(NEW.store_id,NEW.catalog_item_id,NEW.item_name,NEW.batch_id,COALESCE(NEW.batch_number,''),'stock-out',-NEW.quantity,NEW.stock_before,NEW.stock_after,COALESCE((b->>'mrp')::numeric,item.price),COALESCE((b->>'price_units')::integer,item.units_per_pack,1),NULLIF(b->>'purchase_rate','')::numeric,NEW.supplier_name,NEW.reason,COALESCE(NEW.performed_by,'Verified admin'),NEW.id::text);
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER medico_audit_batch_stock_out AFTER INSERT ON medico_inventory_stock_outs
FOR EACH ROW EXECUTE FUNCTION medico_audit_batch_stock_out();

-- Record initial stock only as an opening balance, never a fabricated past purchase.
CREATE OR REPLACE FUNCTION public.medico_audit_opening_batches()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE b jsonb; running numeric:=0;
BEGIN
 FOR b IN SELECT value FROM jsonb_array_elements(COALESCE(NEW.medicine_batches,'[]'::jsonb)) LOOP
  INSERT INTO medico_stock_movements(store_id,catalog_item_id,item_name,batch_id,batch_number,movement_type,quantity,stock_before,stock_after,mrp,price_units,performed_by,source_id)
  VALUES(NEW.store_id,NEW.id,NEW.name,b->>'id',COALESCE(b->>'batch_number',''),'opening',(b->>'qty')::numeric,running,running+(b->>'qty')::numeric,NULLIF(b->>'mrp','')::numeric,COALESCE((b->>'price_units')::integer,NEW.units_per_pack,1),'Medicine entry',NEW.id::text);
  running:=running+(b->>'qty')::numeric;
 END LOOP;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER medico_audit_opening_batches AFTER INSERT ON medico_catalog_items
FOR EACH ROW EXECUTE FUNCTION medico_audit_opening_batches();
-- Use the selected batch price/cost on existing stock-out history and debit notes.
CREATE OR REPLACE FUNCTION public.medico_stock_out_batches(
 _store_id uuid, _removals jsonb, _reason text, _note text, _supplier text, _actor text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 r jsonb; item public.medico_catalog_items%ROWTYPE; batches jsonb; batch jsonb;
 next_batches jsonb; q integer; remaining integer; new_stock integer; cost numeric;
 debit_note text := 'DN-' || to_char(CURRENT_DATE,'YYYYMMDD') || '-' || substr(gen_random_uuid()::text,1,8);
BEGIN
 IF jsonb_typeof(_removals) <> 'array' OR jsonb_array_length(_removals) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Select 1 to 100 batches'; END IF;
 IF _reason NOT IN ('Return','Expired','Damaged','Lost / Stolen','Other') THEN RAISE EXCEPTION 'A valid reason is required'; END IF;
 IF _reason = 'Other' AND COALESCE(trim(_note),'') = '' THEN RAISE EXCEPTION 'A note is required'; END IF;
 IF _reason = 'Return' AND COALESCE(trim(_supplier),'') = '' THEN RAISE EXCEPTION 'Supplier is required'; END IF;
 IF EXISTS (SELECT 1 FROM jsonb_array_elements(_removals) x GROUP BY x->>'item_id', x->>'batch_id' HAVING count(*) > 1) THEN RAISE EXCEPTION 'Duplicate batch selection'; END IF;
 -- Consistent row lock order; the complete request is one atomic transaction.
 FOR r IN SELECT value FROM jsonb_array_elements(_removals) ORDER BY value->>'item_id', value->>'batch_id' LOOP
   IF COALESCE(r->>'quantity','') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'Whole quantity required'; END IF;
   q := (r->>'quantity')::integer;
   SELECT * INTO item FROM public.medico_catalog_items WHERE id = (r->>'item_id')::uuid AND store_id = _store_id FOR UPDATE;
   IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found in this store'; END IF;
   batches := item.medicine_batches;
   IF batches IS NULL OR batches = '[]'::jsonb THEN
     batches := jsonb_build_array(jsonb_build_object('id','item:' || item.id, 'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',COALESCE(item.stock,0)));
   END IF;
   SELECT value INTO batch FROM jsonb_array_elements(batches) WHERE value->>'id' = r->>'batch_id';
   IF batch IS NULL THEN RAISE EXCEPTION 'Batch no longer exists. Refresh stock'; END IF;
   -- Stock columns are numeric(…,3): JSON can contain 175.000, not just 175.
   -- Validate before converting so genuine fractional tablets are never rounded.
   IF COALESCE((batch->>'qty')::numeric,0) <> trunc(COALESCE((batch->>'qty')::numeric,0))
      OR COALESCE(item.stock,0) <> trunc(COALESCE(item.stock,0)) THEN
     RAISE EXCEPTION 'Medicine batch stock must contain whole base units';
   END IF;
   remaining := COALESCE((batch->>'qty')::numeric,0)::integer;
   IF q <= 0 OR q > remaining OR q > COALESCE(item.stock,0) THEN RAISE EXCEPTION 'Quantity exceeds remaining batch stock. Refresh and retry'; END IF;
   SELECT jsonb_agg(CASE WHEN value->>'id' = r->>'batch_id' THEN jsonb_set(value,'{qty}',to_jsonb(remaining-q)) ELSE value END ORDER BY ord)
   INTO next_batches FROM jsonb_array_elements(batches) WITH ORDINALITY x(value,ord);
   new_stock := item.stock - q;
   cost := COALESCE(NULLIF(batch->>'purchase_rate','')::numeric,item.cost_price) / GREATEST(COALESCE((batch->>'price_units')::integer,item.units_per_pack,1),1);
   UPDATE public.medico_catalog_items SET medicine_batches = next_batches, stock = new_stock,
     is_available = CASE WHEN new_stock = 0 THEN false ELSE is_available END
   WHERE id = item.id AND store_id = _store_id;
   INSERT INTO public.medico_inventory_stock_outs(store_id,catalog_item_id,item_name,quantity,reason,note,performed_by,stock_before,stock_after,unit_price,unit_cost,batch_id,batch_number,expiry_date,return_type,supplier_name,refund_amount,refund_status,debit_note_number)
   VALUES (_store_id,item.id,item.name,q,_reason,NULLIF(trim(_note),''),_actor,item.stock,new_stock,COALESCE((batch->>'mrp')::numeric,item.price)/GREATEST(COALESCE((batch->>'price_units')::integer,item.units_per_pack,1),1),cost,r->>'batch_id',batch->>'batch_number',NULLIF(batch->>'expiry_date','')::date,
     CASE WHEN _reason='Return' THEN 'supplier' END,CASE WHEN _reason='Return' THEN _supplier END,
     CASE WHEN _reason='Return' AND cost IS NOT NULL THEN round(q*cost,2) END,CASE WHEN _reason='Return' THEN 'Pending' END,CASE WHEN _reason='Return' THEN debit_note END);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) TO service_role;

