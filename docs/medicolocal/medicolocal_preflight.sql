-- Read-only inventory on your existing shared project (no business rows or credentials).
SELECT tablename FROM pg_tables WHERE schemaname='public'
AND (tablename LIKE 'medico\_%' OR tablename LIKE 'medicolocal\_%') ORDER BY tablename;
SELECT table_name,column_name,data_type,is_nullable,column_default
FROM information_schema.columns WHERE table_schema='public'
AND table_name IN ('medico_stores','medico_store_subscriptions','medico_head_admin_settings',
  'medico_subscription_plans','medico_trusted_showcase','medico_homepage_sections')
ORDER BY table_name,ordinal_position;
SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND (proname LIKE 'medico\_%' OR proname LIKE 'medicolocal\_%') ORDER BY proname;
SELECT id,public FROM storage.buckets WHERE id LIKE 'medico-%' OR id LIKE 'medicolocal-%';
