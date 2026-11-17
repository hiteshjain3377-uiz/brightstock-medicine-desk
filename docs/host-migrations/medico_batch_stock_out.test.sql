-- Disposable fixture schema only: never run this fixture against production.
CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
CREATE SCHEMA auth;
CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role'::text $$;
CREATE TABLE public.medico_catalog_items(id uuid PRIMARY KEY, store_id uuid, name text, medicine_batches jsonb, stock numeric(12,3), is_available boolean, cost_price numeric, price numeric, units_per_pack integer, batch_number text, expiry_date date);
CREATE TABLE public.medico_inventory_stock_outs(id uuid DEFAULT gen_random_uuid(),store_id uuid,catalog_item_id uuid,item_name text,quantity integer,reason text,note text,performed_by text,stock_before integer,stock_after integer,unit_price numeric,unit_cost numeric,return_type text,supplier_name text,refund_amount numeric,refund_status text);
CREATE TABLE public.medico_item_variants(id uuid,catalog_item_id uuid,use_item_dates boolean,expiry_date date);
CREATE TABLE public.medico_order_items(id uuid PRIMARY KEY,catalog_item_id uuid,variant_id uuid,stock_units integer,quantity integer,batch_allocations jsonb);
\ir 2026-11-17_medico_batch_stock_out.sql
CREATE TRIGGER test_deduct AFTER INSERT ON public.medico_order_items FOR EACH ROW EXECUTE FUNCTION public.medico_deduct_stock_on_order();
INSERT INTO public.medico_catalog_items VALUES ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','Medicine',jsonb_build_array(jsonb_build_object('id','expired','batch_number','OLD','expiry_date',CURRENT_DATE-1,'qty',20),jsonb_build_object('id','safe','batch_number','SAFE','expiry_date',CURRENT_DATE+30,'qty',10)),30,true,30,50,10,'OLD',CURRENT_DATE-1);
SELECT public.medico_stock_out_batches('00000000-0000-0000-0000-000000000002','[{"item_id":"00000000-0000-0000-0000-000000000001","batch_id":"expired","quantity":3}]','Damaged','','','Store Admin');
DO $$ BEGIN
 IF (SELECT stock FROM medico_catalog_items) <> 27 THEN RAISE EXCEPTION 'Partial removal failed'; END IF;
 IF (SELECT unit_cost*quantity FROM medico_inventory_stock_outs) <> 9 THEN RAISE EXCEPTION 'Base-unit purchase loss failed'; END IF;
 BEGIN
   PERFORM medico_stock_out_batches('00000000-0000-0000-0000-000000000002','[{"item_id":"00000000-0000-0000-0000-000000000001","batch_id":"expired","quantity":1},{"item_id":"00000000-0000-0000-0000-000000000001","batch_id":"safe","quantity":11}]','Expired','','','Store Admin');
   RAISE EXCEPTION 'Oversized request succeeded';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM = 'Oversized request succeeded' THEN RAISE; END IF; END;
 IF (SELECT stock FROM medico_catalog_items) <> 27 THEN RAISE EXCEPTION 'Transaction did not roll back'; END IF;
 BEGIN UPDATE medico_inventory_stock_outs SET quantity=1; RAISE EXCEPTION 'Audit was editable';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Audit was editable' THEN RAISE; END IF; END;
 IF has_function_privilege('anon','medico_stock_out_batches(uuid,jsonb,text,text,text,text)','EXECUTE') THEN RAISE EXCEPTION 'Public execution allowed'; END IF;
END $$;
-- Reproduce the connected host's 175.000 stock and empty legacy batch JSON.
INSERT INTO medico_catalog_items VALUES ('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000002','Decimal-backed tablets','[]',175.000,true,30,50,10,'DECIMAL',CURRENT_DATE+30);
SELECT medico_stock_out_batches('00000000-0000-0000-0000-000000000002','[{"item_id":"00000000-0000-0000-0000-000000000003","batch_id":"item:00000000-0000-0000-0000-000000000003","quantity":3}]','Damaged','','','Store Admin');
DO $$ BEGIN
 IF (SELECT stock FROM medico_catalog_items WHERE batch_number='DECIMAL') <> 172.000 THEN RAISE EXCEPTION 'Decimal-backed stock removal failed'; END IF;
 IF (SELECT quantity FROM medico_inventory_stock_outs WHERE batch_number='DECIMAL') <> 3 THEN RAISE EXCEPTION 'Decimal-backed audit quantity failed'; END IF;
END $$;
-- Saved batch JSON also retains decimals; FEFO must accept whole numeric values.
UPDATE medico_catalog_items SET medicine_batches='[{"id":"decimal","batch_number":"DECIMAL","expiry_date":"2099-01-01","qty":172.000}]' WHERE batch_number='DECIMAL';
INSERT INTO medico_order_items VALUES(gen_random_uuid(),'00000000-0000-0000-0000-000000000003',NULL,2,2,NULL);
DO $$ BEGIN
 IF (SELECT stock FROM medico_catalog_items WHERE batch_number='DECIMAL') <> 170.000 THEN RAISE EXCEPTION 'Decimal-backed FEFO failed'; END IF;
 IF (SELECT (medicine_batches->0->>'qty')::numeric FROM medico_catalog_items WHERE batch_number='DECIMAL') <> 170 THEN RAISE EXCEPTION 'Decimal-backed FEFO batch failed'; END IF;
END $$;
UPDATE medico_catalog_items SET medicine_batches='[{"id":"decimal","batch_number":"DECIMAL","expiry_date":"2099-01-01","qty":170.500}]' WHERE batch_number='DECIMAL';
DO $$ BEGIN
 BEGIN
   PERFORM medico_stock_out_batches('00000000-0000-0000-0000-000000000002','[{"item_id":"00000000-0000-0000-0000-000000000003","batch_id":"decimal","quantity":1}]','Damaged','','','Store Admin');
   RAISE EXCEPTION 'Fractional stock was rounded';
 EXCEPTION WHEN OTHERS THEN
   IF SQLERRM <> 'Medicine batch stock must contain whole base units' THEN RAISE; END IF;
 END;
 IF (SELECT stock FROM medico_catalog_items WHERE batch_number='DECIMAL') <> 170.000 THEN RAISE EXCEPTION 'Fractional rejection changed stock'; END IF;
END $$;
INSERT INTO medico_order_items VALUES(gen_random_uuid(),'00000000-0000-0000-0000-000000000001',NULL,5,5,NULL);
DO $$ BEGIN
 IF (SELECT medicine_batches->0->>'qty' FROM medico_catalog_items) <> '17' THEN RAISE EXCEPTION 'Expired batch was sold'; END IF;
 IF (SELECT stock FROM medico_catalog_items) <> 22 THEN RAISE EXCEPTION 'FEFO deduction failed'; END IF;
 BEGIN INSERT INTO medico_order_items VALUES(gen_random_uuid(),'00000000-0000-0000-0000-000000000001',NULL,6,6,NULL); RAISE EXCEPTION 'Expired stock allowed';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Expired stock allowed' THEN RAISE; END IF; END;
 IF (SELECT stock FROM medico_catalog_items) <> 22 THEN RAISE EXCEPTION 'Rejected sale changed stock'; END IF;
END $$;