-- Run on the connected operational host, not the separate managed-email Cloud.
-- Additive, MEDIco-only. No existing medicines, bills or batches are deleted.
ALTER TABLE public.medico_inventory_stock_outs
 ADD COLUMN IF NOT EXISTS batch_id text,
 ADD COLUMN IF NOT EXISTS batch_number text,
 ADD COLUMN IF NOT EXISTS expiry_date date,
 ADD COLUMN IF NOT EXISTS debit_note_number text;

CREATE OR REPLACE FUNCTION public.medico_protect_batch_adjustments()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'INSERT' THEN
   IF NEW.batch_id IS NOT NULL AND current_user NOT IN ('postgres', 'service_role') AND COALESCE(auth.role(), '') <> 'service_role' THEN
     RAISE EXCEPTION 'Batch adjustments require verified admin access';
   END IF;
   RETURN NEW;
 END IF;
 IF OLD.batch_id IS NOT NULL THEN RAISE EXCEPTION 'Past batch stock adjustments cannot be edited or deleted'; END IF;
 IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS medico_protect_batch_adjustments ON public.medico_inventory_stock_outs;
CREATE TRIGGER medico_protect_batch_adjustments BEFORE INSERT OR UPDATE OR DELETE
ON public.medico_inventory_stock_outs FOR EACH ROW EXECUTE FUNCTION public.medico_protect_batch_adjustments();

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
   cost := item.cost_price / GREATEST(COALESCE(item.units_per_pack,1),1);
   UPDATE public.medico_catalog_items SET medicine_batches = next_batches, stock = new_stock,
     is_available = CASE WHEN new_stock = 0 THEN false ELSE is_available END
   WHERE id = item.id AND store_id = _store_id;
   INSERT INTO public.medico_inventory_stock_outs(store_id,catalog_item_id,item_name,quantity,reason,note,performed_by,stock_before,stock_after,unit_price,unit_cost,batch_id,batch_number,expiry_date,return_type,supplier_name,refund_amount,refund_status,debit_note_number)
   VALUES (_store_id,item.id,item.name,q,_reason,NULLIF(trim(_note),''),_actor,item.stock,new_stock,item.price/GREATEST(COALESCE(item.units_per_pack,1),1),cost,r->>'batch_id',batch->>'batch_number',NULLIF(batch->>'expiry_date','')::date,
     CASE WHEN _reason='Return' THEN 'supplier' END,CASE WHEN _reason='Return' THEN _supplier END,
     CASE WHEN _reason='Return' AND cost IS NOT NULL THEN round(q*cost,2) END,CASE WHEN _reason='Return' THEN 'Pending' END,CASE WHEN _reason='Return' THEN debit_note END);
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_stock_out_batches(uuid,jsonb,text,text,text,text) TO service_role;

-- Restore FEFO (the older full install ended by overwriting it with a plain deduction).
CREATE OR REPLACE FUNCTION public.medico_deduct_stock_on_order()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
 item public.medico_catalog_items%ROWTYPE; b jsonb; batches jsonb; next_batches jsonb := '[]'::jsonb;
 allocations jsonb := '[]'::jsonb; units integer := COALESCE(NEW.stock_units,NEW.quantity);
 left_units integer; take integer; variant_expiry date;
BEGIN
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
       IF left_units>0 AND (NULLIF(b->>'expiry_date','') IS NULL OR (b->>'expiry_date')::date >= CURRENT_DATE) THEN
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