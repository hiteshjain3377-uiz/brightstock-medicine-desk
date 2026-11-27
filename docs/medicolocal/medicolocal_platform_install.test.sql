-- Run only in a disposable PostgreSQL database AFTER the install script.
BEGIN;
DO $$ DECLARE n int; BEGIN
  SELECT count(*) INTO n FROM pg_tables WHERE schemaname='public' AND tablename LIKE 'medicolocal\_%';
  IF n <> 20 THEN RAISE EXCEPTION 'Expected 20 platform tables, got %',n; END IF;
  IF EXISTS(SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename IN ('medicolocal_orders','medicolocal_catalog_items','medicolocal_customers','medicolocal_cash_register')) THEN RAISE EXCEPTION 'Pharmacy tables must remain device-only'; END IF;
  IF (SELECT count(*) FROM public.medicolocal_subscription_plans WHERE plan_tier='local')<>3 THEN RAISE EXCEPTION 'Expected 3 Local durations'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.medicolocal_subscription_plans WHERE plan_key='local_3' AND price=799 AND duration_months=3) THEN RAISE EXCEPTION 'Local 3 default mismatch'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.medicolocal_subscription_plans WHERE plan_key='local_6' AND price=1499 AND duration_months=6) THEN RAISE EXCEPTION 'Local 6 default mismatch'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.medicolocal_subscription_plans WHERE plan_key='local_12' AND price=2799 AND duration_months=12) THEN RAISE EXCEPTION 'Local 12 default mismatch'; END IF;
  BEGIN INSERT INTO public.medicolocal_subscription_plans(plan_key,name,duration_months,price,plan_tier) VALUES('pro_12','Pro',12,10,'pro'); RAISE EXCEPTION 'Pro plan insert was allowed'; EXCEPTION WHEN check_violation THEN NULL; END;
  IF has_table_privilege('anon','public.medicolocal_stores','SELECT') THEN RAISE EXCEPTION 'Anon can read accounts'; END IF;
  IF has_table_privilege('authenticated','public.medicolocal_head_admin_settings','SELECT') THEN RAISE EXCEPTION 'Browser can read Head Admin secrets'; END IF;
  IF NOT has_table_privilege('service_role','public.medicolocal_stores','INSERT') THEN RAISE EXCEPTION 'Service cannot save accounts'; END IF;
  IF has_function_privilege('anon','public.medicolocal_generate_store_access_code(text)','EXECUTE') THEN RAISE EXCEPTION 'Anon can execute privileged helper'; END IF;
  IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname LIKE 'medicolocal\_%' AND c.relkind='r' AND NOT c.relrowsecurity) THEN RAISE EXCEPTION 'RLS missing'; END IF;
END $$;
INSERT INTO public.medicolocal_stores(id,name,owner_name,email,access_code) VALUES('11111111-1111-4111-8111-111111111111','Test pharmacy','Owner','owner@example.test','TEST001');
DO $$ BEGIN
  BEGIN INSERT INTO public.medicolocal_store_subscriptions(store_id,plan_type,amount) VALUES('11111111-1111-4111-8111-111111111111','pro_12',100); RAISE EXCEPTION 'Non-local sale was accepted'; EXCEPTION WHEN raise_exception THEN IF SQLERRM <> 'Only the MEDIco Local plan can be sold' THEN RAISE; END IF; END;
END $$;
INSERT INTO public.medicolocal_store_subscriptions(store_id,plan_type,amount,is_legacy) VALUES('11111111-1111-4111-8111-111111111111','pro_12',100,true);
SET LOCAL ROLE anon;
SELECT plan_key,price FROM public.medicolocal_subscription_plans ORDER BY plan_key;
INSERT INTO public.medicolocal_contact_queries(name,email,phone_number,city,business_name) VALUES('Tester','tester@example.test','1234567890','Test city','Test business');
RESET ROLE;
DO $$ BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.medicolocal_contact_queries WHERE email='tester@example.test') THEN RAISE EXCEPTION 'Public contact submission failed'; END IF;
END $$;
ROLLBACK;
