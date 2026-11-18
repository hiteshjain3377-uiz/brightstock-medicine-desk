-- Disposable database only, after the bill-commit update.
DO $$ DECLARE o jsonb := '{"id":"66666666-6666-4666-8666-666666666666","store_id":"22222222-2222-4222-8222-222222222222","order_number":"TEST-BATCH","order_type":"takeaway","subtotal":50,"total_amount":50,"milestone_discount":0,"milestone_percent":0,"membership_discount":0,"membership_percent":0,"promo_discount":0,"packing_charge":0,"stamp_reward_discount":0}';
 ls jsonb := '[{"id":"77777777-7777-4777-8777-777777777777","order_id":"66666666-6666-4666-8666-666666666666","catalog_item_id":"11111111-1111-4111-8111-111111111111","item_name":"Medicine","quantity":10,"unit_price":5,"total_price":50,"batch_allocations":[{"batch_id":"original","batch_number":"A1","expiry_date":"2099-05-01","qty":10,"mrp":50,"price_units":10}]}]';
 s numeric; n integer;
BEGIN
 PERFORM medico_commit_batch_bill('22222222-2222-4222-8222-222222222222',o,ls);
 SELECT stock INTO s FROM medico_catalog_items;
 IF s<>40 THEN RAISE EXCEPTION 'Batch bill stock deduction failed'; END IF;
 PERFORM medico_commit_batch_bill('22222222-2222-4222-8222-222222222222',o,ls);
 SELECT stock INTO s FROM medico_catalog_items;
 IF s<>40 THEN RAISE EXCEPTION 'Repeated bill deducted twice'; END IF;
 SELECT count(*) INTO n FROM medico_order_items;
 IF n<>1 THEN RAISE EXCEPTION 'Repeated bill duplicated lines'; END IF;
 BEGIN
  PERFORM medico_commit_batch_bill('22222222-2222-4222-8222-222222222222',o||'{"id":"88888888-8888-4888-8888-888888888888"}',jsonb_build_array((ls->0)||'{"id":"99999999-9999-4999-8999-999999999999","order_id":"88888888-8888-4888-8888-888888888888","batch_allocations":[{"batch_id":"original","qty":100,"mrp":50,"price_units":10}]}'));
  RAISE EXCEPTION 'Oversell accepted';
 EXCEPTION WHEN OTHERS THEN IF SQLERRM='Oversell accepted' THEN RAISE; END IF; END;
 SELECT count(*) INTO n FROM medico_orders;
 IF n<>1 THEN RAISE EXCEPTION 'Failed bill parent was not rolled back'; END IF;
 SELECT stock INTO s FROM medico_catalog_items;
 IF s<>40 THEN RAISE EXCEPTION 'Failed bill changed stock'; END IF;
 IF has_function_privilege('anon','medico_commit_batch_bill(uuid,jsonb,jsonb)','EXECUTE') THEN RAISE EXCEPTION 'Public batch checkout permitted'; END IF;
END $$;