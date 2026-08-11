-- =============================================================================
-- Port DB functions + triggers from old host to new host (SALEzy_* tables)
-- =============================================================================
-- Run this in the NEW project (tgvnfnsrmbupoginoyqm) SQL editor.
-- Idempotent — safe to re-run. All functions are CREATE OR REPLACE; triggers
-- are DROP IF EXISTS + CREATE.
--
-- Fixes: "Could not find the function public.generate_store_access_code"
-- and the same class of missing-function errors for orders, stamps, wallet,
-- and contact queries on the new host.
-- =============================================================================

-- ---------- updated_at helper (already created by auth scaffold; safe to re-declare)
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;

-- =============================================================================
-- 1. Store access code generator + autofill trigger
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_store_access_code(_store_name text)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefix text;
  candidate text;
  suffix text;
  attempts integer := 0;
BEGIN
  prefix := upper(left(regexp_replace(coalesce(_store_name, ''), '[^A-Za-z]', '', 'g'), 3));
  IF length(prefix) = 0 THEN prefix := 'STR'; END IF;
  prefix := rpad(prefix, 3, 'X');

  LOOP
    suffix := lpad(floor(random() * 1000)::text, 3, '0');
    candidate := prefix || suffix;
    IF NOT EXISTS (SELECT 1 FROM public.SALEzy_stores WHERE access_code = candidate) THEN
      RETURN candidate;
    END IF;
    attempts := attempts + 1;
    IF attempts >= 5000 THEN
      RAISE EXCEPTION 'Unable to generate a unique store access code for store %', _store_name;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.autofill_store_access_code()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.access_code IS NULL OR btrim(NEW.access_code) = '' THEN
    NEW.access_code := public.generate_store_access_code(NEW.name);
  END IF;
  IF NEW.admin_password IS NULL OR btrim(NEW.admin_password) = '' THEN
    NEW.admin_password := NEW.access_code;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_SALEzy_stores_autofill_access_code ON public.SALEzy_stores;
CREATE TRIGGER trg_SALEzy_stores_autofill_access_code
  BEFORE INSERT ON public.SALEzy_stores
  FOR EACH ROW EXECUTE FUNCTION public.autofill_store_access_code();

-- =============================================================================
-- 2. Store slug generator
-- =============================================================================
CREATE OR REPLACE FUNCTION public.generate_store_slug()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.slug IS NULL THEN
    NEW.slug := lower(regexp_replace(NEW.name, '[^a-zA-Z0-9]+', '-', 'g'));
    WHILE EXISTS (SELECT 1 FROM public.SALEzy_stores WHERE slug = NEW.slug AND id != NEW.id) LOOP
      NEW.slug := NEW.slug || '-' || substr(md5(random()::text), 1, 4);
    END LOOP;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_SALEzy_stores_generate_slug ON public.SALEzy_stores;
CREATE TRIGGER trg_SALEzy_stores_generate_slug
  BEFORE INSERT ON public.SALEzy_stores
  FOR EACH ROW EXECUTE FUNCTION public.generate_store_slug();

-- =============================================================================
-- 3. Stock deduction on order items
-- =============================================================================
CREATE OR REPLACE FUNCTION public.deduct_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_item_id IS NOT NULL THEN
    UPDATE public.SALEzy_catalog_items
    SET stock = GREATEST(stock - NEW.quantity, 0)
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL;

    UPDATE public.SALEzy_catalog_items
    SET is_available = false
    WHERE id = NEW.catalog_item_id AND stock IS NOT NULL AND stock <= 0;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_SALEzy_order_items_deduct_stock ON public.SALEzy_order_items;
CREATE TRIGGER trg_SALEzy_order_items_deduct_stock
  AFTER INSERT ON public.SALEzy_order_items
  FOR EACH ROW EXECUTE FUNCTION public.deduct_stock_on_order();

-- =============================================================================
-- 4. Loyalty stamps (credit + revert)
-- =============================================================================
CREATE OR REPLACE FUNCTION public.credit_customer_stamp(
  _store_id uuid, _customer_phone text, _order_id uuid,
  _customer_name text DEFAULT NULL::text, _stamps_required integer DEFAULT 10
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.SALEzy_customer_stamps%ROWTYPE;
  _new_stamps integer;
  _new_earned integer;
  _reward_earned boolean := false;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' OR _order_id IS NULL THEN
    RETURN jsonb_build_object('status', 'invalid_input');
  END IF;

  BEGIN
    INSERT INTO public.SALEzy_stamp_credit_log (order_id, store_id, customer_phone)
    VALUES (_order_id, _store_id, _customer_phone);
  EXCEPTION WHEN unique_violation THEN
    RETURN jsonb_build_object('status', 'already_credited_for_order');
  END;

  SELECT * INTO _row FROM public.SALEzy_customer_stamps
   WHERE store_id = _store_id AND customer_phone = _customer_phone FOR UPDATE;

  IF NOT FOUND THEN
    _new_stamps := 1;
    _reward_earned := (_new_stamps >= _stamps_required);
    INSERT INTO public.SALEzy_customer_stamps (
      store_id, customer_phone, customer_name, stamps, total_earned, last_stamp_at
    ) VALUES (
      _store_id, _customer_phone, _customer_name,
      CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END, 1, now()
    );
    RETURN jsonb_build_object('status','credited','previous_stamps',0,
      'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      'total_earned',1,'reward_earned',_reward_earned);
  END IF;

  _new_stamps := COALESCE(_row.stamps,0) + 1;
  _new_earned := COALESCE(_row.total_earned,0) + 1;
  _reward_earned := (_new_stamps >= _stamps_required);

  UPDATE public.SALEzy_customer_stamps
  SET stamps = CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
      total_earned = _new_earned,
      customer_name = COALESCE(_customer_name, customer_name),
      last_stamp_at = now(),
      updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object('status','credited','previous_stamps',_row.stamps,
    'stamps', CASE WHEN _reward_earned THEN 0 ELSE _new_stamps END,
    'total_earned',_new_earned,'reward_earned',_reward_earned);
END;
$$;

CREATE OR REPLACE FUNCTION public.revert_customer_stamp(
  _store_id uuid, _customer_phone text, _order_id uuid DEFAULT NULL::uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.SALEzy_customer_stamps%ROWTYPE;
  _new_stamps integer;
  _new_earned integer;
BEGIN
  IF _store_id IS NULL OR _customer_phone IS NULL OR btrim(_customer_phone) = '' THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;

  IF _order_id IS NOT NULL THEN
    BEGIN
      INSERT INTO public.SALEzy_stamp_revert_log (order_id, store_id, customer_phone)
      VALUES (_order_id, _store_id, _customer_phone);
    EXCEPTION WHEN unique_violation THEN
      RETURN jsonb_build_object('status','already_reverted_for_order');
    END;
  END IF;

  SELECT * INTO _row FROM public.SALEzy_customer_stamps
   WHERE store_id = _store_id AND customer_phone = _customer_phone FOR UPDATE;

  IF NOT FOUND THEN RETURN jsonb_build_object('status','no_row'); END IF;

  IF COALESCE(_row.stamps,0) <= 0 AND COALESCE(_row.total_earned,0) <= 0 THEN
    RETURN jsonb_build_object('status','already_zero','stamps',0,'total_earned',0);
  END IF;

  _new_stamps := GREATEST(COALESCE(_row.stamps,0) - 1, 0);
  _new_earned := GREATEST(COALESCE(_row.total_earned,0) - 1, 0);

  UPDATE public.SALEzy_customer_stamps
  SET stamps = _new_stamps, total_earned = _new_earned, updated_at = now()
  WHERE id = _row.id;

  RETURN jsonb_build_object('status','reverted','previous_stamps',_row.stamps,
    'previous_total_earned',_row.total_earned,'stamps',_new_stamps,'total_earned',_new_earned);
END;
$$;

-- =============================================================================
-- 5. Virtual wallet transactions
-- =============================================================================
CREATE OR REPLACE FUNCTION public.apply_wallet_transaction(
  _customer_id uuid, _type text, _amount numeric,
  _order_id uuid DEFAULT NULL::uuid, _payment_method text DEFAULT NULL::text,
  _note text DEFAULT NULL::text, _created_by text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _row public.SALEzy_customers%ROWTYPE;
  _new_balance numeric(10,2);
BEGIN
  IF _customer_id IS NULL OR _amount IS NULL OR _amount <= 0 THEN
    RETURN jsonb_build_object('status','invalid_input');
  END IF;
  IF _type NOT IN ('recharge','deduct','refund') THEN
    RETURN jsonb_build_object('status','invalid_type');
  END IF;

  SELECT * INTO _row FROM public.SALEzy_customers WHERE id = _customer_id FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('status','customer_not_found'); END IF;

  IF _type = 'deduct' THEN
    IF COALESCE(_row.wallet_balance,0) < _amount THEN
      RETURN jsonb_build_object('status','insufficient_balance','balance',_row.wallet_balance);
    END IF;
    _new_balance := COALESCE(_row.wallet_balance,0) - _amount;
  ELSE
    _new_balance := COALESCE(_row.wallet_balance,0) + _amount;
  END IF;

  UPDATE public.SALEzy_customers
  SET wallet_balance = _new_balance, updated_at = now()
  WHERE id = _customer_id;

  INSERT INTO public.SALEzy_customer_wallet_transactions
    (store_id, customer_id, type, amount, balance_after, order_id, payment_method, note, created_by)
  VALUES
    (_row.store_id, _customer_id, _type, _amount, _new_balance, _order_id, _payment_method, _note, _created_by);

  RETURN jsonb_build_object('status','ok','balance_after',_new_balance);
END;
$$;

-- =============================================================================
-- 6. Contact query validation + comment-preview sync
-- =============================================================================
CREATE OR REPLACE FUNCTION public.validate_contact_query()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.name := btrim(COALESCE(NEW.name, ''));
  NEW.email := lower(btrim(COALESCE(NEW.email, '')));
  NEW.phone_number := btrim(COALESCE(NEW.phone_number, ''));
  NEW.city := btrim(COALESCE(NEW.city, ''));
  NEW.business_name := btrim(COALESCE(NEW.business_name, ''));
  NEW.message := NULLIF(btrim(COALESCE(NEW.message, '')), '');
  NEW.status := COALESCE(NULLIF(btrim(COALESCE(NEW.status, '')), ''), 'new');
  NEW.lifecycle_state := lower(COALESCE(NULLIF(btrim(COALESCE(NEW.lifecycle_state, '')), ''), 'active'));
  NEW.lead_stage := lower(COALESCE(NULLIF(btrim(COALESCE(NEW.lead_stage, '')), ''), 'fresh'));
  NEW.closed_outcome := lower(NULLIF(btrim(COALESCE(NEW.closed_outcome, '')), ''));
  NEW.last_comment_preview := NULLIF(btrim(COALESCE(NEW.last_comment_preview, '')), '');
  NEW.interest_percentage := COALESCE(NEW.interest_percentage, 15);

  IF length(NEW.name) < 2 OR length(NEW.name) > 100 THEN RAISE EXCEPTION 'Name must be between 2 and 100 characters'; END IF;
  IF NEW.email !~* '^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$' OR length(NEW.email) > 255 THEN RAISE EXCEPTION 'Invalid email address'; END IF;
  IF NEW.phone_number !~ '^[0-9+()\-\s]{7,20}$' THEN RAISE EXCEPTION 'Invalid phone number'; END IF;
  IF length(NEW.city) < 2 OR length(NEW.city) > 80 THEN RAISE EXCEPTION 'City must be between 2 and 80 characters'; END IF;
  IF length(NEW.business_name) < 2 OR length(NEW.business_name) > 120 THEN RAISE EXCEPTION 'Business name must be between 2 and 120 characters'; END IF;
  IF NEW.message IS NOT NULL AND length(NEW.message) > 1000 THEN RAISE EXCEPTION 'Message must be 1000 characters or less'; END IF;
  IF NEW.last_comment_preview IS NOT NULL AND length(NEW.last_comment_preview) > 1000 THEN RAISE EXCEPTION 'Comment preview must be 1000 characters or less'; END IF;
  IF NEW.status NOT IN ('new','reviewed','contacted','closed') THEN RAISE EXCEPTION 'Invalid query status'; END IF;
  IF NEW.lifecycle_state NOT IN ('active','hold','inactive') THEN RAISE EXCEPTION 'Invalid lifecycle state'; END IF;
  IF NEW.lead_stage NOT IN ('fresh','contacted','qualified','demo','follow_up','negotiation','closed_won','closed_lost') THEN RAISE EXCEPTION 'Invalid lead stage'; END IF;
  IF NEW.interest_percentage < 0 OR NEW.interest_percentage > 100 THEN RAISE EXCEPTION 'Interest percentage must be between 0 and 100'; END IF;

  IF TG_OP = 'INSERT' OR NEW.interest_percentage IS DISTINCT FROM OLD.interest_percentage THEN
    NEW.interest_updated_at := now();
  END IF;

  IF NEW.lead_stage IN ('closed_won','closed_lost') THEN
    IF NEW.closed_outcome IS NULL THEN
      NEW.closed_outcome := CASE WHEN NEW.lead_stage = 'closed_won' THEN 'won' ELSE 'lost' END;
    END IF;
    NEW.lifecycle_state := 'inactive';
  ELSIF NEW.closed_outcome IS NOT NULL THEN
    RAISE EXCEPTION 'Closed outcome can only be set when lead stage is closed_won or closed_lost';
  END IF;

  IF NEW.first_contacted_at IS NULL AND NEW.lead_stage <> 'fresh' THEN
    NEW.first_contacted_at := now();
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_SALEzy_contact_queries_validate ON public.SALEzy_contact_queries;
CREATE TRIGGER trg_SALEzy_contact_queries_validate
  BEFORE INSERT OR UPDATE ON public.SALEzy_contact_queries
  FOR EACH ROW EXECUTE FUNCTION public.validate_contact_query();

CREATE OR REPLACE FUNCTION public.sync_contact_query_comment_preview()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.SALEzy_contact_queries
       SET last_comment_preview = NEW.comment_text, updated_at = now()
     WHERE id = NEW.query_id;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    UPDATE public.SALEzy_contact_queries
       SET last_comment_preview = (
         SELECT comment_text FROM public.SALEzy_contact_query_comments
          WHERE query_id = OLD.query_id ORDER BY created_at DESC LIMIT 1
       ), updated_at = now()
     WHERE id = OLD.query_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_SALEzy_contact_query_comments_sync ON public.SALEzy_contact_query_comments;
CREATE TRIGGER trg_SALEzy_contact_query_comments_sync
  AFTER INSERT OR DELETE ON public.SALEzy_contact_query_comments
  FOR EACH ROW EXECUTE FUNCTION public.sync_contact_query_comment_preview();

-- =============================================================================
-- 7. Email queue wrappers (pgmq) — no table-name changes needed
-- =============================================================================
CREATE OR REPLACE FUNCTION public.enqueue_email(queue_name text, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN pgmq.send(queue_name, payload);
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN pgmq.send(queue_name, payload);
END;
$$;

CREATE OR REPLACE FUNCTION public.read_email_batch(queue_name text, batch_size integer, vt integer)
RETURNS TABLE(msg_id bigint, read_ct integer, message jsonb)
LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN QUERY SELECT r.msg_id, r.read_ct, r.message FROM pgmq.read(queue_name, vt, batch_size) r;
EXCEPTION WHEN undefined_table THEN
  PERFORM pgmq.create(queue_name);
  RETURN;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_email(queue_name text, message_id bigint)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  RETURN pgmq.delete(queue_name, message_id);
EXCEPTION WHEN undefined_table THEN
  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.move_to_dlq(source_queue text, dlq_name text, message_id bigint, payload jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE new_id BIGINT;
BEGIN
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  PERFORM pgmq.delete(source_queue, message_id);
  RETURN new_id;
EXCEPTION WHEN undefined_table THEN
  BEGIN PERFORM pgmq.create(dlq_name); EXCEPTION WHEN OTHERS THEN NULL; END;
  SELECT pgmq.send(dlq_name, payload) INTO new_id;
  BEGIN PERFORM pgmq.delete(source_queue, message_id); EXCEPTION WHEN undefined_table THEN NULL; END;
  RETURN new_id;
END;
$$;

-- =============================================================================
-- Done. Run, then retry "Add Store" in HeadAdmin — it should succeed.
-- Note: the pgmq email functions require the `pgmq` extension. If the new
-- host doesn't have it enabled yet, enable it once via:
--     CREATE EXTENSION IF NOT EXISTS pgmq;
-- (Skip if you're not using the email queue on the new host yet.)
-- =============================================================================
