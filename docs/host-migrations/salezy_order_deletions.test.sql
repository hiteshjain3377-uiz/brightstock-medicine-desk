-- Regression fixture for an ISOLATED PostgreSQL database only; never run on a store host.
-- Execute the SALEzy deletion migration between this fixture and the assertions below.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE ROLE service_role;
CREATE TABLE public.salezy_orders (
 id uuid PRIMARY KEY, store_id uuid NOT NULL, order_number text, total_amount numeric,
 created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(), status text,
 payment_status text, payment_method text, customer_phone text, amount_paid numeric, due_amount numeric
);
CREATE TABLE public.salezy_order_items (id uuid PRIMARY KEY, order_id uuid, item_name text);
CREATE TABLE public.salezy_customer_dues (store_id uuid, customer_phone text, balance numeric, updated_at timestamptz);
-- ASSERTIONS
DO $$
DECLARE value numeric; o uuid; h record;
BEGIN
 FOREACH value IN ARRAY ARRAY[NULL::numeric,0,-10,75] LOOP
  o := gen_random_uuid();
  INSERT INTO public.salezy_orders(id,store_id,order_number,total_amount,status,payment_status,payment_method,customer_phone,amount_paid,due_amount)
   VALUES(o,'00000000-0000-0000-0000-000000000001','TEST',120,'completed','partial','cash','test-phone',45,value);
  INSERT INTO public.salezy_customer_dues(store_id,customer_phone,balance)
   VALUES('00000000-0000-0000-0000-000000000001','test-phone',100);
  PERFORM public.salezy_manage_order_deletion('00000000-0000-0000-0000-000000000001','delete','Store Admin',NULL,o,NULL,'Test');
  SELECT * INTO h FROM public.salezy_order_deletions WHERE order_id=o;
  IF h.dues_reversed<>75 OR h.refund_amount<>45 OR h.status<>'approved' THEN
   RAISE EXCEPTION 'Expected dues reversal 75 and refund owed 45 for due_amount %',value;
  END IF;
  IF (SELECT balance FROM public.salezy_customer_dues WHERE customer_phone='test-phone')<>25 THEN
   RAISE EXCEPTION 'Expected remaining customer dues 25';
  END IF;
  IF (SELECT status FROM public.salezy_orders WHERE id=o)<>'deleted' THEN
   RAISE EXCEPTION 'Expected deleted order';
  END IF;
  DELETE FROM public.salezy_customer_dues WHERE customer_phone='test-phone';
 END LOOP;
 IF has_table_privilege('anon','public.salezy_order_deletions','SELECT') OR
    has_function_privilege('authenticated','public.salezy_manage_order_deletion(uuid,text,text,text,uuid,uuid,text)','EXECUTE') THEN
  RAISE EXCEPTION 'Audit data and deletion decisions must remain service-only';
 END IF;
END $$;