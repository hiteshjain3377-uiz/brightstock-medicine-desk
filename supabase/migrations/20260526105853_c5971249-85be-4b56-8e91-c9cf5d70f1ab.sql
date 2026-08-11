-- ========================================================================
-- 1. Lock down orphaned legacy unprefixed tables (data lives on host now)
-- ========================================================================
DO $$
DECLARE
  t text;
  legacy_tables text[] := ARRAY[
    'store_tables','combo_items','combos','discount_milestones',
    'item_modifiers','item_variants','loyalty_discounts',
    'membership_plans','membership_settings','catalog_categories','catalog_items',
    'occasion_catalog_items','occasion_catalogs','order_items',
    'stamp_credit_log','stamp_revert_log','stamp_settings','ticket_replies'
  ];
  pol record;
BEGIN
  FOREACH t IN ARRAY legacy_tables LOOP
    IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename=t) THEN
      FOR pol IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP
        EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', pol.policyname, t);
      END LOOP;
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', t);
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END $$;

-- ========================================================================
-- 2. SALEzy_dashboard_banners — keep public SELECT for active, lock writes
-- ========================================================================
DROP POLICY IF EXISTS "Public can view active dashboard banners" ON public.SALEzy_dashboard_banners;
DROP POLICY IF EXISTS "Anyone can view all dashboard banners (admin)" ON public.SALEzy_dashboard_banners;
DROP POLICY IF EXISTS "Anyone can insert dashboard banners" ON public.SALEzy_dashboard_banners;
DROP POLICY IF EXISTS "Anyone can update dashboard banners" ON public.SALEzy_dashboard_banners;
DROP POLICY IF EXISTS "Anyone can delete dashboard banners" ON public.SALEzy_dashboard_banners;

CREATE POLICY "Public can view active dashboard banners"
  ON public.SALEzy_dashboard_banners FOR SELECT
  USING (is_active = true);

-- ========================================================================
-- 3. SALEzy_hero_banners — add public SELECT (active), keep writes locked
-- ========================================================================
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_tables WHERE schemaname='public' AND tablename='SALEzy_hero_banners') THEN
    EXECUTE 'ALTER TABLE public.SALEzy_hero_banners ENABLE ROW LEVEL SECURITY';
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname='public' AND tablename='SALEzy_hero_banners'
        AND policyname='Public can view active hero banners'
    ) THEN
      EXECUTE $p$CREATE POLICY "Public can view active hero banners"
        ON public.SALEzy_hero_banners FOR SELECT
        USING (COALESCE(is_active, true) = true)$p$;
    END IF;
  END IF;
END $$;

-- ========================================================================
-- 4. Storage policies: remove unrestricted DELETE/UPDATE
-- ========================================================================
DROP POLICY IF EXISTS "Anyone can delete bills" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete software logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can delete store logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update software logos" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can update store logos" ON storage.objects;

-- ========================================================================
-- 5. Revoke EXECUTE from public roles on sensitive SECURITY DEFINER fns
-- ========================================================================
DO $$
DECLARE
  fn record;
  sensitive text[] := ARRAY[
    'credit_customer_stamp','revert_customer_stamp','apply_wallet_transaction',
    'generate_store_access_code','autofill_store_access_code','generate_store_slug',
    'deduct_stock_on_order','validate_contact_query','sync_contact_query_comment_preview',
    'enqueue_email','read_email_batch','delete_email','move_to_dlq'
  ];
BEGIN
  FOR fn IN
    SELECT n.nspname, p.proname, oidvectortypes(p.proargtypes) AS args
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = ANY(sensitive)
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%I(%s) FROM anon, authenticated, PUBLIC',
                   fn.proname, fn.args);
  END LOOP;
END $$;