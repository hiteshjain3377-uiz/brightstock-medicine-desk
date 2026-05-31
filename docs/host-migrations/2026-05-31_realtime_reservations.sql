-- Enable Supabase Realtime for menufy_table_reservations.
-- Without this, the Admin Dashboard Reservations tab and new-reservation alerts
-- only update after a manual refresh.
-- Idempotent: safe to re-run.

ALTER TABLE public.menufy_table_reservations REPLICA IDENTITY FULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND tablename = 'menufy_table_reservations'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.menufy_table_reservations';
  END IF;
END $$;
