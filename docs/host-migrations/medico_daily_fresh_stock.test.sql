-- Run in an isolated disposable database after the daily stock update and stock-out audit.
INSERT INTO medico_catalog_items(id,store_id,name,stock,price,cost_price,units_per_pack,is_available,medicine_batches)
VALUES('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','Test Medicine',175.000,50,30,10,true,
'[{"id":"b1","batch_number":"A","expiry_date":"2099-01-01","qty":100.000,"mrp":50,"price_units":10,"purchase_rate":30},{"id":"b2","batch_number":"B","expiry_date":"2099-02-01","qty":75.000,"mrp":60,"price_units":10,"purchase_rate":40}]');
DO $$ DECLARE s uuid:='22222222-2222-4222-8222-222222222222'; m uuid:='11111111-1111-4111-8111-111111111111';
 p jsonb; qty numeric; n integer;
BEGIN
 IF EXISTS(SELECT 1 FROM medico_daily_fresh_settings WHERE enabled) THEN RAISE EXCEPTION 'Not default off'; END IF;
 PERFORM medico_daily_fresh_command(s,'settings','{"request_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","enabled":true}');
 PERFORM medico_daily_fresh_command(s,'enroll',jsonb_build_object('request_id','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','item_id',m,'expected_stock',175));
 SELECT stock INTO qty FROM medico_catalog_items WHERE id=m;IF qty<>175 THEN RAISE EXCEPTION 'Enrollment changed stock'; END IF;
 p:=jsonb_build_object('request_id','cccccccc-cccc-4ccc-8ccc-cccccccccccc','rows',jsonb_build_array(
 jsonb_build_object('item_id',m,'batch_id','b1','expected_remaining',100,'kind','waste','quantity',3,'note','Damaged'),
 jsonb_build_object('item_id',m,'batch_id','b2','expected_remaining',75,'kind','return','quantity',2,'note','Return reviewed','supplier','Supplier A')));
 PERFORM medico_daily_fresh_command(s,'close',p);PERFORM medico_daily_fresh_command(s,'close',p);
 SELECT stock INTO qty FROM medico_catalog_items WHERE id=m;IF qty<>170 THEN RAISE EXCEPTION 'Multi-batch or retry quantity mismatch';END IF;
 SELECT count(*) INTO n FROM medico_stock_movements WHERE store_id=s;IF n<>2 THEN RAISE EXCEPTION 'Retry duplicated movements';END IF;
 SELECT count(*) INTO n FROM medico_inventory_stock_outs WHERE store_id=s;IF n<>2 THEN RAISE EXCEPTION 'History not linked';END IF;
 IF NOT EXISTS(SELECT 1 FROM medico_inventory_stock_outs WHERE store_id=s AND reason='Return' AND refund_amount=8 AND refund_status='Pending' AND debit_note_number IS NOT NULL) THEN RAISE EXCEPTION 'Supplier unit cost or debit-note failed';END IF;
 BEGIN
  PERFORM medico_daily_fresh_command(s,'close',p||jsonb_build_object('rows',jsonb_build_array(jsonb_build_object('item_id',m,'batch_id','b1','expected_remaining',97,'kind','waste','quantity',1,'note','Different'))));
  RAISE EXCEPTION 'Reused ID accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Reused ID accepted' THEN RAISE;END IF;END;
 BEGIN
  PERFORM medico_daily_fresh_command(s,'close',jsonb_build_object('request_id','dddddddd-dddd-4ddd-8ddd-dddddddddddd','rows',jsonb_build_array(jsonb_build_object('item_id',m,'batch_id','b1','expected_remaining',97,'kind','waste','quantity',1,'note','First'),jsonb_build_object('item_id',m,'batch_id','b2','expected_remaining',75,'kind','waste','quantity',1,'note','Stale'))));
  RAISE EXCEPTION 'Stale stock accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Stale stock accepted' THEN RAISE;END IF;END;
 SELECT stock INTO qty FROM medico_catalog_items WHERE id=m;IF qty<>170 THEN RAISE EXCEPTION 'Partial rollback';END IF;
 BEGIN
  PERFORM medico_daily_fresh_command(s,'close',jsonb_build_object('request_id','eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','rows',jsonb_build_array(jsonb_build_object('item_id',m,'batch_id','b1','expected_remaining',97,'kind','adjust','quantity',1.5,'note','Fractional'))));
  RAISE EXCEPTION 'Fractional stock accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Fractional stock accepted' THEN RAISE;END IF;END;
 PERFORM medico_daily_fresh_command(s,'close',jsonb_build_object('request_id','ffffffff-ffff-4fff-8fff-ffffffffffff','rows',jsonb_build_array(jsonb_build_object('item_id',m,'batch_id','b1','expected_remaining',97,'kind','adjust','quantity',3,'note','Counted'))));
 SELECT stock INTO qty FROM medico_catalog_items WHERE id=m;IF qty<>173 THEN RAISE EXCEPTION 'Signed correction failed';END IF;
 PERFORM medico_daily_fresh_command(s,'settings','{"request_id":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab","enabled":false}');
 IF (SELECT jsonb_array_length(enrollments) FROM medico_daily_fresh_settings WHERE store_id=s)<>1 THEN RAISE EXCEPTION 'Disable lost enrollment';END IF;
 IF (SELECT count(*) FROM medico_daily_fresh_events WHERE store_id=s)<>3 THEN RAISE EXCEPTION 'Disable lost audit';END IF;
 BEGIN UPDATE medico_daily_fresh_events SET event='{}' WHERE store_id=s; RAISE EXCEPTION 'Mutable daily history'; EXCEPTION WHEN OTHERS THEN IF SQLERRM='Mutable daily history' THEN RAISE;END IF;END;
 IF has_function_privilege('anon','public.medico_daily_fresh_command(uuid,text,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous commands';END IF;
 IF has_table_privilege('authenticated','public.medico_daily_fresh_events','SELECT') THEN RAISE EXCEPTION 'Unverified history reads';END IF;
END $$;
