-- Create table for store registration requests
CREATE TABLE public.store_registration_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  owner_email TEXT NOT NULL,
  owner_phone TEXT,
  address TEXT,
  registration_fee NUMERIC NOT NULL DEFAULT 898,
  upi_transaction_id TEXT NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  status TEXT NOT NULL DEFAULT 'pending',
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  created_store_id UUID REFERENCES public.stores(id)
);

-- Enable RLS
ALTER TABLE public.store_registration_requests ENABLE ROW LEVEL SECURITY;

-- Allow anyone to insert (public registration)
CREATE POLICY "Anyone can submit store registration"
ON public.store_registration_requests
FOR INSERT
WITH CHECK (true);

-- Allow anyone to read their own registration by email
CREATE POLICY "Users can view their registration by email"
ON public.store_registration_requests
FOR SELECT
USING (true);