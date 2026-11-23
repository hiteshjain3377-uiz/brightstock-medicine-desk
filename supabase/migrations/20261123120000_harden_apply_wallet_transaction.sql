-- Harden public.apply_wallet_transaction so anonymous and unentitled callers
-- cannot credit, debit, or modify customer wallet balances.

DO $$
DECLARE
  v_ret_type text := 'jsonb';
  v_proc_oid oid;
BEGIN
  SELECT p.oid, pg_catalog.format_type(p.prorettype, NULL)
    INTO v_proc_oid, v_ret_type
  FROM pg_catalog.pg_proc p
  JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'apply_wallet_transaction'
    AND pg_catalog.oidvectortypes(p.proargtypes) = 'uuid, text, numeric, uuid, text, text, text'
  LIMIT 1;

  IF v_ret_type IS NULL OR v_ret_type NOT IN ('json', 'jsonb') THEN
    v_ret_type := 'jsonb';
  END IF;

  EXECUTE format($fn$
    CREATE OR REPLACE FUNCTION public.apply_wallet_transaction(
      _customer_id uuid,
      _type text,
      _amount numeric,
      _order_id uuid DEFAULT NULL::uuid,
      _payment_method text DEFAULT NULL::text,
      _note text DEFAULT NULL::text,
      _created_by text DEFAULT NULL::text
    )
    RETURNS %s
    LANGUAGE plpgsql
    SECURITY DEFINER
    SET search_path = public
    AS $body$
    DECLARE
      v_store_id uuid;
      v_prev_balance numeric := 0;
      v_next_balance numeric := 0;
      v_wallet_enabled boolean := false;
      v_has_entitlement boolean := false;
      v_jwt_role text := COALESCE(current_setting('request.jwt.claim.role', true), '');
      v_result jsonb;
    BEGIN
      -- Require trusted server-side execution (service_role). Direct anon or
      -- unverified client RPC invocations are rejected.
      IF v_jwt_role <> 'service_role' AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
        RAISE EXCEPTION 'Unauthorized: wallet transactions require server authorization'
          USING ERRCODE = '42501';
      END IF;

      IF _customer_id IS NULL THEN
        RAISE EXCEPTION 'Customer ID is required' USING ERRCODE = '22023';
      END IF;

      IF _amount IS NULL OR _amount <= 0 THEN
        RAISE EXCEPTION 'Transaction amount must be positive' USING ERRCODE = '22023';
      END IF;

      IF _type IS NULL OR _type NOT IN ('recharge', 'deduct', 'refund') THEN
        RAISE EXCEPTION 'Invalid wallet transaction type' USING ERRCODE = '22023';
      END IF;

      -- Lock the customer row and resolve its owning store.
      SELECT c.store_id, COALESCE(c.wallet_balance, 0)
        INTO v_store_id, v_prev_balance
      FROM public.customers c
      WHERE c.id = _customer_id
      FOR UPDATE;

      IF v_store_id IS NULL THEN
        RAISE EXCEPTION 'Customer not found' USING ERRCODE = 'P0002';
      END IF;

      -- Verify the store has virtual wallet enabled.
      SELECT COALESCE(s.wallet_enabled, false)
        INTO v_wallet_enabled
      FROM public.stores s
      WHERE s.id = v_store_id;

      IF NOT COALESCE(v_wallet_enabled, false) THEN
        RAISE EXCEPTION 'Virtual wallet is not enabled for this store'
          USING ERRCODE = '42501';
      END IF;

      -- Verify the store has an active paid virtual wallet add-on subscription.
      SELECT EXISTS (
        SELECT 1
        FROM public.store_subscriptions sub
        WHERE sub.store_id = v_store_id
          AND sub.plan_type IN ('addon_virtual_wallet', 'virtual_wallet')
          AND sub.payment_status IN ('completed', 'paid')
          AND (sub.end_date IS NULL OR sub.end_date > now())
      ) INTO v_has_entitlement;

      IF NOT v_has_entitlement AND to_regclass('public.store_addon_subscriptions') IS NOT NULL THEN
        EXECUTE $q$
          SELECT EXISTS (
            SELECT 1
            FROM public.store_addon_subscriptions sub
            WHERE sub.store_id = $1
              AND (sub.addon_key = 'virtual_wallet' OR sub.plan_type IN ('addon_virtual_wallet', 'virtual_wallet'))
              AND sub.payment_status IN ('completed', 'paid')
              AND (sub.end_date IS NULL OR sub.end_date > now())
          )
        $q$ INTO v_has_entitlement USING v_store_id;
      END IF;

      IF NOT COALESCE(v_has_entitlement, false) THEN
        RAISE EXCEPTION 'Active Virtual Wallet add-on subscription required'
          USING ERRCODE = '42501';
      END IF;

      IF _type = 'deduct' THEN
        IF v_prev_balance < _amount THEN
          v_result := jsonb_build_object(
            'status', 'insufficient_balance',
            'balance', v_prev_balance,
            'previous_balance', v_prev_balance,
            'customer_id', _customer_id
          );
          RETURN v_result::%s;
        END IF;
        v_next_balance := ROUND((v_prev_balance - _amount)::numeric, 2);
      ELSE
        v_next_balance := ROUND((v_prev_balance + _amount)::numeric, 2);
      END IF;

      UPDATE public.customers
         SET wallet_balance = v_next_balance,
             updated_at = now()
       WHERE id = _customer_id;

      INSERT INTO public.customer_wallet_transactions (
        store_id,
        customer_id,
        type,
        amount,
        balance_after,
        order_id,
        payment_method,
        note,
        created_by
      ) VALUES (
        v_store_id,
        _customer_id,
        _type,
        _amount,
        v_next_balance,
        _order_id,
        _payment_method,
        _note,
        _created_by
      );

      v_result := jsonb_build_object(
        'status', 'ok',
        'balance', v_next_balance,
        'balance_after', v_next_balance,
        'previous_balance', v_prev_balance,
        'customer_id', _customer_id
      );
      RETURN v_result::%s;
    END;
    $body$;
  $fn$, v_ret_type, v_ret_type, v_ret_type);
END $$;

REVOKE ALL ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) FROM anon;
REVOKE ALL ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) FROM authenticated;
GRANT EXECUTE ON FUNCTION public.apply_wallet_transaction(uuid, text, numeric, uuid, text, text, text) TO service_role;

DO $$
BEGIN
  IF to_regclass('public.customers') IS NOT NULL THEN
    ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
  END IF;
  IF to_regclass('public.customer_wallet_transactions') IS NOT NULL THEN
    ALTER TABLE public.customer_wallet_transactions ENABLE ROW LEVEL SECURITY;
  END IF;
END $$;
