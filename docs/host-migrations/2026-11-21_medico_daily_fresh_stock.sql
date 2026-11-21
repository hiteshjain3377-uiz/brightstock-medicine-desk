-- MEDIco DAILY FRESH STOCK. Apply to the separate operational MEDIco host.
-- Requires the existing batch receipt, batch bill commit and movement audit updates.
-- Additive: no replacement of POS triggers, medicine batches, expiry dates or other software.
BEGIN;
DO $$ BEGIN
 IF to_regclass('public.medico_catalog_items') IS NULL OR to_regclass('public.medico_stock_movements') IS NULL OR to_regclass('public.medico_inventory_stock_outs') IS NULL THEN
  RAISE EXCEPTION 'Install the existing MEDIco batch stock and movement audit updates first';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.medico_inventory_stock_outs'::regclass AND tgname='medico_audit_batch_stock_out' AND NOT tgisinternal) THEN
  RAISE EXCEPTION 'Install MEDIco stock movement audit before enabling daily stock';
 END IF;
END $$;
CREATE TABLE IF NOT EXISTS public.medico_daily_fresh_settings (
 store_id uuid PRIMARY KEY, enabled boolean NOT NULL DEFAULT false,
 enrollments jsonb NOT NULL DEFAULT '[]'::jsonb, updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medico_daily_fresh_settings TO service_role;
ALTER TABLE public.medico_daily_fresh_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medico_daily_fresh_settings FROM anon,authenticated;
CREATE TABLE IF NOT EXISTS public.medico_daily_fresh_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),store_id uuid NOT NULL,
 request_id uuid NOT NULL,event jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.medico_daily_fresh_events TO service_role;
ALTER TABLE public.medico_daily_fresh_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medico_daily_fresh_events FROM anon,authenticated;
CREATE INDEX IF NOT EXISTS medico_daily_fresh_events_store ON public.medico_daily_fresh_events(store_id,created_at,id);
CREATE TABLE IF NOT EXISTS public.medico_daily_fresh_requests (
 store_id uuid NOT NULL,request_id uuid NOT NULL, action text NOT NULL,payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(store_id,request_id)
);
GRANT ALL ON public.medico_daily_fresh_requests TO service_role;
ALTER TABLE public.medico_daily_fresh_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.medico_daily_fresh_requests FROM anon,authenticated;
CREATE OR REPLACE FUNCTION public.medico_daily_fresh_immutable()
RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ BEGIN RAISE EXCEPTION 'Daily stock audit history cannot be changed or deleted'; END $$;
CREATE OR REPLACE TRIGGER medico_daily_fresh_events_immutable BEFORE UPDATE OR DELETE ON public.medico_daily_fresh_events FOR EACH ROW EXECUTE FUNCTION public.medico_daily_fresh_immutable();
CREATE OR REPLACE TRIGGER medico_daily_fresh_requests_immutable BEFORE UPDATE OR DELETE ON public.medico_daily_fresh_requests FOR EACH ROW EXECUTE FUNCTION public.medico_daily_fresh_immutable();
CREATE OR REPLACE FUNCTION public.medico_daily_fresh_command(_store_id uuid,_action text,_payload jsonb)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE prefs public.medico_daily_fresh_settings%ROWTYPE; existing public.medico_daily_fresh_requests%ROWTYPE;
 item public.medico_catalog_items%ROWTYPE; batches jsonb; b jsonb; next_batches jsonb; r jsonb;
 request uuid:=(_payload->>'request_id')::uuid; remaining numeric; q numeric; delta numeric; new_stock numeric;
 stockout_id uuid; movement_id uuid; unitcost numeric; expiry date;
BEGIN
 IF _store_id IS NULL OR request IS NULL OR _action NOT IN ('settings','enroll','close') THEN RAISE EXCEPTION 'Invalid daily stock command'; END IF;
 -- Store-wide lock serializes retries and daily closes, followed by catalog locks in ID order.
 INSERT INTO medico_daily_fresh_settings(store_id) VALUES(_store_id) ON CONFLICT DO NOTHING;
 SELECT * INTO prefs FROM medico_daily_fresh_settings WHERE store_id=_store_id FOR UPDATE;
 SELECT * INTO existing FROM medico_daily_fresh_requests WHERE store_id=_store_id AND request_id=request;
 IF FOUND THEN IF existing.action<>_action OR existing.payload<>_payload THEN RAISE EXCEPTION 'Request ID reused with different values'; END IF; RETURN; END IF;
 IF _action='settings' THEN
  IF jsonb_typeof(_payload->'enabled') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Choose on or off'; END IF;
  UPDATE medico_daily_fresh_settings SET enabled=(_payload->>'enabled')::boolean,updated_at=now() WHERE store_id=_store_id;
 ELSE
  IF NOT prefs.enabled THEN RAISE EXCEPTION 'Enable Daily Fresh Stock first'; END IF;
  IF _action='enroll' THEN
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(prefs.enrollments) x WHERE x->>'item_id'=_payload->>'item_id') THEN RAISE EXCEPTION 'Medicine already tracked'; END IF;
   SELECT * INTO item FROM medico_catalog_items WHERE store_id=_store_id AND id=(_payload->>'item_id')::uuid FOR UPDATE;
   IF NOT FOUND OR item.stock IS NULL OR item.stock<>(_payload->>'expected_stock')::numeric OR item.stock<>trunc(item.stock) THEN RAISE EXCEPTION 'Opening stock changed. Refresh and review'; END IF;
   batches:=item.medicine_batches;
   IF batches IS NULL OR batches='[]'::jsonb THEN batches:=jsonb_build_array(jsonb_build_object('id','item:'||item.id,'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',item.stock)); END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(batches) x WHERE COALESCE(x->>'expiry_date','')='' OR COALESCE(trim(x->>'batch_number'),'')='' OR (x->>'qty')::numeric<0 OR (x->>'qty')::numeric<>trunc((x->>'qty')::numeric)) OR (SELECT sum((x->>'qty')::numeric) FROM jsonb_array_elements(batches) x) IS DISTINCT FROM item.stock THEN RAISE EXCEPTION 'Review batch numbers, expiry dates and stock before tracking'; END IF;
   UPDATE medico_daily_fresh_settings SET enrollments=enrollments||jsonb_build_array(jsonb_build_object('item_id',item.id,'name',item.name,'enrolled_at',now(),'batches',batches)),updated_at=now() WHERE store_id=_store_id;
  ELSE
   IF jsonb_typeof(_payload->'rows') IS DISTINCT FROM 'array' OR jsonb_array_length(_payload->'rows') NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Select 1 to 100 batches'; END IF;
   IF EXISTS(SELECT 1 FROM jsonb_array_elements(_payload->'rows') x GROUP BY x->>'item_id',x->>'batch_id' HAVING count(*)>1) THEN RAISE EXCEPTION 'Duplicate batch selection'; END IF;
   FOR r IN SELECT value FROM jsonb_array_elements(_payload->'rows') ORDER BY value->>'item_id',value->>'batch_id' LOOP
    IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(prefs.enrollments) x WHERE x->>'item_id'=r->>'item_id') THEN RAISE EXCEPTION 'Track this medicine before daily close'; END IF;
    SELECT * INTO item FROM medico_catalog_items WHERE store_id=_store_id AND id=(r->>'item_id')::uuid FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Medicine not found in this store'; END IF;
    batches:=item.medicine_batches;
    IF batches IS NULL OR batches='[]'::jsonb THEN batches:=jsonb_build_array(jsonb_build_object('id','item:'||item.id,'batch_number',item.batch_number,'expiry_date',item.expiry_date,'qty',item.stock)); END IF;
    SELECT value INTO b FROM jsonb_array_elements(batches) WHERE value->>'id'=r->>'batch_id';
    remaining:=(b->>'qty')::numeric; q:=(r->>'quantity')::numeric;
    IF b IS NULL OR remaining IS NULL OR remaining<>trunc(remaining) OR remaining<>(r->>'expected_remaining')::numeric OR item.stock IS DISTINCT FROM (SELECT sum((x->>'qty')::numeric) FROM jsonb_array_elements(batches) x) THEN RAISE EXCEPTION 'Batch stock changed. Refresh and review the count'; END IF;
    IF q IS NULL OR q<>trunc(q) OR abs(q)>2147483647 OR COALESCE(trim(r->>'note'),'')='' OR length(r->>'note')>300 THEN RAISE EXCEPTION 'A whole-unit quantity and reason are required'; END IF;
    expiry:=NULLIF(b->>'expiry_date','')::date;
    IF r->>'kind'='carry' THEN
     IF q<>0 OR remaining<=0 OR expiry IS NULL OR expiry<(now() AT TIME ZONE 'Asia/Kolkata')::date OR COALESCE(b->>'status','active')<>'active' OR COALESCE((b->>'quarantined')::boolean,false) OR COALESCE((b->>'is_quarantined')::boolean,false) THEN RAISE EXCEPTION 'Only usable, unexpired stock can be carried forward'; END IF;
     delta:=0;
    ELSIF r->>'kind'='adjust' THEN IF q=0 OR remaining+q<0 THEN RAISE EXCEPTION 'Invalid signed count correction'; END IF;delta:=q;
    ELSIF r->>'kind' IN ('return','waste') THEN
     IF q<=0 OR q>remaining THEN RAISE EXCEPTION 'Removal exceeds remaining batch stock'; END IF;
     IF r->>'kind'='return' AND COALESCE(trim(r->>'supplier'),'')='' THEN RAISE EXCEPTION 'Supplier required'; END IF;delta:=-q;
    ELSE RAISE EXCEPTION 'Invalid daily close action'; END IF;
    movement_id:=NULL;new_stock:=item.stock+delta;
    IF new_stock<0 OR new_stock>2147483647 THEN RAISE EXCEPTION 'Invalid stock total'; END IF;
    IF delta<>0 THEN
     SELECT jsonb_agg(CASE WHEN value->>'id'=r->>'batch_id' THEN jsonb_set(value,'{qty}',to_jsonb(remaining+delta)) ELSE value END ORDER BY ord) INTO next_batches FROM jsonb_array_elements(batches) WITH ORDINALITY x(value,ord);
     UPDATE medico_catalog_items SET medicine_batches=next_batches,stock=new_stock,is_available=CASE WHEN new_stock=0 THEN false ELSE is_available END,updated_at=now() WHERE store_id=_store_id AND id=item.id;
     unitcost:=COALESCE(NULLIF(b->>'purchase_rate','')::numeric,item.cost_price)/GREATEST(COALESCE((b->>'price_units')::integer,item.units_per_pack,1),1);
     IF r->>'kind' IN ('return','waste') THEN
      INSERT INTO medico_inventory_stock_outs(store_id,catalog_item_id,item_name,quantity,reason,note,performed_by,stock_before,stock_after,unit_price,unit_cost,batch_id,batch_number,expiry_date,return_type,supplier_name,refund_amount,refund_status,debit_note_number)
      VALUES(_store_id,item.id,item.name,q,CASE WHEN r->>'kind'='return' THEN 'Return' ELSE 'Other' END,r->>'note','Store Admin',item.stock,new_stock,COALESCE((b->>'mrp')::numeric,item.price)/GREATEST(COALESCE((b->>'price_units')::integer,item.units_per_pack,1),1),unitcost,r->>'batch_id',b->>'batch_number',expiry,CASE WHEN r->>'kind'='return' THEN 'supplier' END,NULLIF(r->>'supplier',''),CASE WHEN r->>'kind'='return' THEN round(q*unitcost,2) END,CASE WHEN r->>'kind'='return' THEN 'Pending' END,CASE WHEN r->>'kind'='return' THEN 'DN-'||to_char(now(),'YYYYMMDD')||'-'||substr(gen_random_uuid()::text,1,8) END) RETURNING id INTO stockout_id;
      SELECT id INTO movement_id FROM medico_stock_movements WHERE store_id=_store_id AND source_id=stockout_id::text AND catalog_item_id=item.id;
      IF movement_id IS NULL THEN RAISE EXCEPTION 'Stock movement audit not installed'; END IF;
     ELSE
      INSERT INTO medico_stock_movements(store_id,catalog_item_id,item_name,batch_id,batch_number,movement_type,quantity,stock_before,stock_after,mrp,price_units,purchase_rate,reason,performed_by,source_id)
      VALUES(_store_id,item.id,item.name,r->>'batch_id',b->>'batch_number','daily-adjust',delta,item.stock,new_stock,COALESCE((b->>'mrp')::numeric,item.price),COALESCE((b->>'price_units')::integer,item.units_per_pack,1),NULLIF(b->>'purchase_rate','')::numeric,r->>'note','Store Admin',request::text) RETURNING id INTO movement_id;
     END IF;
    END IF;
    INSERT INTO medico_daily_fresh_events(store_id,request_id,event) VALUES(_store_id,request,r||jsonb_build_object('movement_id',movement_id));
   END LOOP;
  END IF;
 END IF;
 INSERT INTO medico_daily_fresh_requests(store_id,request_id,action,payload) VALUES(_store_id,request,_action,_payload);
END $$;
REVOKE ALL ON FUNCTION public.medico_daily_fresh_command(uuid,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.medico_daily_fresh_command(uuid,text,jsonb) TO service_role;
COMMIT;
