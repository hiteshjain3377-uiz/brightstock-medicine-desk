
-- 1) Lock down expenses tables
DROP POLICY IF EXISTS "expenses dashboard read" ON public.expenses;
DROP POLICY IF EXISTS "SALEzy_expenses read" ON public.SALEzy_expenses;
DROP POLICY IF EXISTS "SALEzy_expenses write" ON public.SALEzy_expenses;

ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.SALEzy_expenses ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.expenses FROM anon, authenticated;
REVOKE ALL ON public.SALEzy_expenses FROM anon, authenticated;
GRANT ALL ON public.expenses TO service_role;
GRANT ALL ON public.SALEzy_expenses TO service_role;

-- 2) Remove SALEzy_expenses from realtime publication
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname='supabase_realtime' AND schemaname='public' AND tablename='SALEzy_expenses'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.SALEzy_expenses;
  END IF;
END $$;

-- 3) Revoke execute on SECURITY DEFINER functions from anon/authenticated.
REVOKE EXECUTE ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.credit_customer_stamp(uuid, text, uuid, text, integer) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.revert_customer_stamp(uuid, text, uuid) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.revert_customer_stamp(uuid, text) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.deduct_stock_on_order() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.generate_store_access_code(text) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.email_queue_dispatch() FROM anon, authenticated, PUBLIC;
REVOKE EXECUTE ON FUNCTION public.email_queue_wake() FROM anon, authenticated, PUBLIC;

GRANT EXECUTE ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.credit_customer_stamp(uuid, text, uuid, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.revert_customer_stamp(uuid, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.revert_customer_stamp(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.generate_store_access_code(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.email_queue_dispatch() TO service_role;
GRANT EXECUTE ON FUNCTION public.email_queue_wake() TO service_role;
