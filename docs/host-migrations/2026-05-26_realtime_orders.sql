-- 2026-05-26 — Enable Supabase Realtime for menufy_orders and menufy_stores.
-- Without these, the Admin Dashboard and Cash Counter new-order alerts only
-- fire after a manual refresh because the postgres_changes channel never
-- receives the INSERT events.
--
-- Idempotent: safe to re-run.

ALTER TABLE public.menufy_orders REPLICA IDENTITY FULL;
ALTER TABLE public.menufy_stores REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'menufy_orders'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.menufy_orders';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'menufy_stores'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.menufy_stores';
  END IF;
END $$;
