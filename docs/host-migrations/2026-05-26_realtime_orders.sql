-- 2026-05-26 — Enable Supabase Realtime for SALEzy_orders and SALEzy_stores.
-- Without these, the Admin Dashboard and Cash Counter new-order alerts only
-- fire after a manual refresh because the postgres_changes channel never
-- receives the INSERT events.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.SALEzy_orders REPLICA IDENTITY FULL;
ALTER TABLE public.SALEzy_stores REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'SALEzy_orders'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.SALEzy_orders';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'SALEzy_stores'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.SALEzy_stores';
  END IF;
END $$;
