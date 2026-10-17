-- Includes the optional columns so this can also be run before the GST field update.
ALTER TABLE public.salezy_orders ADD COLUMN IF NOT EXISTS customer_gst_number text;
ALTER TABLE public.salezy_bill_records ADD COLUMN IF NOT EXISTS customer_gst_number text;

CREATE OR REPLACE FUNCTION public.salezy_validate_customer_gstin()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.customer_gst_number := NULLIF(upper(btrim(NEW.customer_gst_number)), '');
  IF NEW.customer_gst_number IS NOT NULL AND
     NEW.customer_gst_number !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' THEN
    RAISE EXCEPTION 'Invalid Customer GST: enter a valid 15-character GSTIN or leave it blank.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.salezy_orders
FOR EACH ROW EXECUTE FUNCTION public.salezy_validate_customer_gstin();
CREATE OR REPLACE TRIGGER validate_customer_gstin
BEFORE INSERT OR UPDATE OF customer_gst_number ON public.salezy_bill_records
FOR EACH ROW EXECUTE FUNCTION public.salezy_validate_customer_gstin();
NOTIFY pgrst, 'reload schema';