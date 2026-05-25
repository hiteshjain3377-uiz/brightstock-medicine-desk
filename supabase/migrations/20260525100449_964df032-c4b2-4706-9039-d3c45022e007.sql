
-- ============================================================
-- 1. Lock down orphaned legacy tables (drop all policies; keep RLS enabled)
-- ============================================================
DO $$
DECLARE
  t text;
  p record;
  legacy_tables text[] := ARRAY[
    'addon_plans','bill_records','cash_register','contact_queries','contact_query_comments',
    'customer_memberships','customer_stamps','customer_wallet_transactions','customers',
    'expenses','food_aggregators','head_admin_settings','hero_banners','installed_addons',
    'linked_stores','orders','platform_softwares','promo_codes','registration_promo_codes',
    'stamp_reminder_logs','store_addon_connections','store_addon_subscriptions',
    'store_admin_otp','store_counters','store_registration_requests','store_softwares',
    'store_subscriptions','stores','subscription_plans','support_tickets',
    'supported_countries','table_reservations','webhook_logs'
  ];
BEGIN
  FOREACH t IN ARRAY legacy_tables LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename=t) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
      FOR p IN
        SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t
      LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', p.policyname, t);
      END LOOP;
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

-- ============================================================
-- 2. Tighten employee-faces storage bucket
-- ============================================================
DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies WHERE schemaname='storage' AND tablename='objects'
      AND (
        qual ILIKE '%employee-faces%' OR with_check ILIKE '%employee-faces%'
        OR policyname ILIKE '%employee%face%' OR policyname ILIKE '%employee-faces%'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', p.policyname);
  END LOOP;
END $$;

UPDATE storage.buckets SET public = false WHERE id = 'employee-faces';

-- ============================================================
-- 3. Revoke EXECUTE on internal SECURITY DEFINER helper functions
-- ============================================================
DO $$
DECLARE
  fn text;
  sig text;
  fns text[] := ARRAY[
    'public.credit_customer_stamp',
    'public.revert_customer_stamp',
    'public.apply_wallet_transaction',
    'public.generate_store_access_code',
    'public.read_email_batch',
    'public.delete_email',
    'public.move_to_dlq',
    'public.enqueue_email'
  ];
BEGIN
  FOREACH fn IN ARRAY fns LOOP
    FOR sig IN
      SELECT format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE (n.nspname || '.' || p.proname) = fn
    LOOP
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', sig);
    END LOOP;
  END LOOP;
END $$;

-- ============================================================
-- 4. Pin search_path on pgmq wrapper functions
-- ============================================================
DO $$
DECLARE
  sig text;
BEGIN
  FOR sig IN
    SELECT format('%I.%I(%s)', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid))
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname='public'
      AND p.proname IN ('read_email_batch','delete_email','move_to_dlq','enqueue_email')
  LOOP
    EXECUTE format('ALTER FUNCTION %s SET search_path = public, pgmq', sig);
  END LOOP;
END $$;
