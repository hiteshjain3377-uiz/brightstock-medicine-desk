
-- Create a table to store bill data for the public bill page
CREATE TABLE public.bill_records (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id TEXT NOT NULL,
  store_slug TEXT NOT NULL,
  order_number TEXT NOT NULL,
  store_name TEXT NOT NULL,
  store_address TEXT,
  store_phone TEXT,
  logo_url TEXT,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  order_total NUMERIC NOT NULL,
  subtotal NUMERIC,
  gst_amount NUMERIC,
  packing_charge NUMERIC,
  discount_amount NUMERIC,
  payment_method TEXT,
  items JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.bill_records ENABLE ROW LEVEL SECURITY;

-- Allow anyone to read bill records (public bill page)
CREATE POLICY "Anyone can view bill records"
  ON public.bill_records
  FOR SELECT
  USING (true);

-- Allow anyone to insert bill records (generated at order time)
CREATE POLICY "Anyone can insert bill records"
  ON public.bill_records
  FOR INSERT
  WITH CHECK (true);
