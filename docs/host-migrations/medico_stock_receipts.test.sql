-- Run only in a disposable test database after 2026-11-18_medico_stock_receipts.sql.
INSERT INTO public.medico_catalog_items(id,store_id,category_id,name,price,units_per_pack,stock,medicine_batches)
VALUES('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa','Medicine',50,10,10,
'[{"id":"original","batch_number":"A1","expiry_date":"2099-05-01","qty":10,"mrp":50,"price_units":10}]');
DO $$ DECLARE r jsonb := '{"request_id":"33333333-3333-4333-8333-333333333333","batch_number":" a1 ","expiry_date":"2099-05-01","quantity":20,"mrp":50,"price_units":10}'; s numeric; n integer;
BEGIN
 PERFORM medico_receive_stock('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',r,'Admin');
 PERFORM medico_receive_stock('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',r,'Admin');
 SELECT stock,jsonb_array_length(medicine_batches) INTO s,n FROM medico_catalog_items;
 IF s<>30 OR n<>1 THEN RAISE EXCEPTION 'Same batch / 20 tablets / retry failed'; END IF;
 SELECT count(*) INTO n FROM medico_stock_movements;
 IF n<>1 THEN RAISE EXCEPTION 'Retry duplicated movement'; END IF;
 BEGIN
  PERFORM medico_receive_stock('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',r||'{"request_id":"44444444-4444-4444-8444-444444444444","quantity":1.5}','Admin');
  RAISE EXCEPTION 'Fractional stock accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Fractional stock accepted' THEN RAISE; END IF; END;
 BEGIN
  PERFORM medico_receive_stock('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',r||'{"request_id":"55555555-5555-4555-8555-555555555555","mrp":60}','Admin');
  RAISE EXCEPTION 'Unconfirmed price change accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Unconfirmed price change accepted' THEN RAISE; END IF; END;
 PERFORM medico_receive_stock('22222222-2222-4222-8222-222222222222','11111111-1111-4111-8111-111111111111',r||'{"request_id":"55555555-5555-4555-8555-555555555555","mrp":60,"confirm_conflict":true}','Admin');
 SELECT stock,jsonb_array_length(medicine_batches) INTO s,n FROM medico_catalog_items;
 IF s<>50 OR n<>2 THEN RAISE EXCEPTION 'Separate price lot failed'; END IF;
 BEGIN
  UPDATE medico_stock_movements SET quantity=1;
  RAISE EXCEPTION 'Immutable history was editable';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Immutable history was editable' THEN RAISE; END IF; END;
 IF has_function_privilege('anon','public.medico_receive_stock(uuid,uuid,jsonb,text)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous receipt access'; END IF;
 IF has_table_privilege('authenticated','public.medico_stock_movements','SELECT') THEN RAISE EXCEPTION 'Unverified history access'; END IF;
END $$;