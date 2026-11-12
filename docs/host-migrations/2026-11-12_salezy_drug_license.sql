-- Apply to the connected store service, not the application's managed Cloud database.
ALTER TABLE public.salezy_stores ADD COLUMN IF NOT EXISTS drug_license_number text;
COMMENT ON COLUMN public.salezy_stores.drug_license_number IS 'Optional store drug license displayed on customer bills and receipts.';
CREATE OR REPLACE FUNCTION public.validate_salezy_store_drug_license()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.drug_license_number := NULLIF(btrim(NEW.drug_license_number), '');
  IF NEW.drug_license_number IS NOT NULL AND
     (length(NEW.drug_license_number) > 200 OR NEW.drug_license_number ~ '[[:cntrl:]<>]') THEN
    RAISE EXCEPTION 'Invalid drug license number: maximum 200 characters; no control characters or angle brackets';
  END IF;
  RETURN NEW;
END;
$$;
CREATE OR REPLACE TRIGGER validate_salezy_store_drug_license
BEFORE INSERT OR UPDATE OF drug_license_number ON public.salezy_stores
FOR EACH ROW EXECUTE FUNCTION public.validate_salezy_store_drug_license();