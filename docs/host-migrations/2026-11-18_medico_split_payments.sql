-- MEDIco split payments (Cash / UPI / Card in one bill).
-- Apply on the shared host that holds medico_orders. Idempotent and additive:
-- no table is dropped, no data is deleted, existing grants/policies are unchanged.
ALTER TABLE public.medico_orders ADD COLUMN IF NOT EXISTS payment_breakdown jsonb;
ALTER TABLE public.medico_dues_audit_log ADD COLUMN IF NOT EXISTS payment_breakdown jsonb;
COMMENT ON COLUMN public.medico_orders.payment_breakdown IS 'Bill-only Cash/UPI/Card allocation in rupees; prior dues are recorded separately in the dues audit log.';

CREATE OR REPLACE FUNCTION public.validate_medico_payment_breakdown() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
DECLARE c numeric; u numeric; d numeric; payable numeric;
BEGIN
  IF NEW.payment_breakdown IS NULL THEN RETURN NEW; END IF;
  IF jsonb_typeof(NEW.payment_breakdown) <> 'object' OR NOT (NEW.payment_breakdown ?& ARRAY['cash','upi','card']) OR (SELECT count(*) FROM jsonb_object_keys(NEW.payment_breakdown)) <> 3 THEN
    RAISE EXCEPTION 'Invalid split payment allocation';
  END IF;
  IF jsonb_typeof(NEW.payment_breakdown->'cash') <> 'number' OR jsonb_typeof(NEW.payment_breakdown->'upi') <> 'number' OR jsonb_typeof(NEW.payment_breakdown->'card') <> 'number' THEN RAISE EXCEPTION 'Invalid split payment amount'; END IF;
  c := (NEW.payment_breakdown->>'cash')::numeric; u := (NEW.payment_breakdown->>'upi')::numeric; d := (NEW.payment_breakdown->>'card')::numeric;
  IF c < 0 OR u < 0 OR d < 0 OR round(c,2) <> c OR round(u,2) <> u OR round(d,2) <> d THEN RAISE EXCEPTION 'Invalid split payment precision'; END IF;
  payable := CASE WHEN NEW.payment_status IN ('paid','completed') THEN NEW.total_amount ELSE greatest(0,coalesce(NEW.amount_paid,0)-coalesce(NEW.previous_dues_cleared,0)) END - least(coalesce(NEW.wallet_paid_amount,0),NEW.total_amount);
  IF NEW.payment_status IS NULL OR NEW.payment_status NOT IN ('paid','partial','completed') OR NEW.payment_method IS DISTINCT FROM 'split' OR payable IS NULL OR payable < 0 OR c + u + d <> payable THEN RAISE EXCEPTION 'Split payments must match the collected bill balance'; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS validate_medico_payment_breakdown ON public.medico_orders;
CREATE TRIGGER validate_medico_payment_breakdown BEFORE INSERT OR UPDATE ON public.medico_orders FOR EACH ROW EXECUTE FUNCTION public.validate_medico_payment_breakdown();

-- Invoker rights keep the caller's existing order policies. The row lock makes
-- a partial split collection and its customer-dues entry one transaction.
CREATE OR REPLACE FUNCTION public.collect_medico_split_due(
  _store_id uuid, _order_id uuid, _expected_total numeric, _due_amount numeric,
  _parts jsonb, _customer_name text, _customer_phone text, _counter_name text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE o public.medico_orders%ROWTYPE; due_result jsonb; paid numeric;
BEGIN
  SELECT * INTO o FROM public.medico_orders WHERE id = _order_id AND store_id = _store_id FOR UPDATE;
  IF NOT FOUND OR coalesce(o.payment_status,'pending') NOT IN ('pending','unpaid') OR o.status IN ('deleted','rejected','cancelled') OR o.total_amount IS DISTINCT FROM _expected_total THEN
    RAISE EXCEPTION 'Order changed or already settled';
  END IF;
  IF _due_amount IS NULL OR _due_amount <= 0 OR _due_amount >= o.total_amount OR round(_due_amount,2) <> _due_amount OR length(btrim(coalesce(_customer_name,''))) = 0 OR _customer_phone IS NULL OR _customer_phone !~ '^[0-9]{10}$' THEN
    RAISE EXCEPTION 'Invalid partial due collection';
  END IF;
  paid := o.total_amount - _due_amount;
  UPDATE public.medico_orders SET payment_status='partial', payment_method='split', payment_breakdown=_parts,
    due_amount=_due_amount, amount_paid=paid, wallet_paid_amount=0, previous_dues_cleared=0,
    customer_name=_customer_name, customer_phone=_customer_phone,
    counter_name=coalesce(_counter_name,counter_name)
  WHERE id=_order_id AND store_id=_store_id RETURNING * INTO o;
  due_result := public.medico_apply_customer_due(_store_id,_customer_phone,_customer_name,_order_id,o.order_number,_due_amount,0);
  IF due_result->>'status' IS DISTINCT FROM 'ok' THEN RAISE EXCEPTION 'Could not record customer dues'; END IF;
  INSERT INTO public.medico_dues_audit_log (store_id,order_id,order_number,customer_phone,customer_name,actor_counter,action,bill_total,previous_due_balance,previous_dues_cleared,new_due_amount,amount_paid,remaining_dues_after)
  VALUES (_store_id,_order_id,o.order_number,_customer_phone,_customer_name,_counter_name,'mark_due',o.total_amount,greatest(0,(due_result->>'balance')::numeric-_due_amount),0,_due_amount,paid,(due_result->>'balance')::numeric);
  RETURN jsonb_build_object('status','ok','order',to_jsonb(o));
END $$;
REVOKE ALL ON FUNCTION public.collect_medico_split_due(uuid,uuid,numeric,numeric,jsonb,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.collect_medico_split_due(uuid,uuid,numeric,numeric,jsonb,text,text,text) TO anon, authenticated, service_role;
