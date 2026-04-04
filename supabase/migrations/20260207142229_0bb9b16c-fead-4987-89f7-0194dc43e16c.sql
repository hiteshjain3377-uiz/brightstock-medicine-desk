-- Add additional fields to store_registration_requests for complete store information
ALTER TABLE public.store_registration_requests
ADD COLUMN IF NOT EXISTS store_email text,
ADD COLUMN IF NOT EXISTS store_contact_number text,
ADD COLUMN IF NOT EXISTS store_whatsapp_number text,
ADD COLUMN IF NOT EXISTS owner_contact_number text,
ADD COLUMN IF NOT EXISTS owner_whatsapp_number text,
ADD COLUMN IF NOT EXISTS second_owner_name text,
ADD COLUMN IF NOT EXISTS second_owner_email text,
ADD COLUMN IF NOT EXISTS second_owner_contact_number text,
ADD COLUMN IF NOT EXISTS second_owner_whatsapp_number text;

-- Make upi_transaction_id nullable since we're removing payment requirement
ALTER TABLE public.store_registration_requests
ALTER COLUMN upi_transaction_id DROP NOT NULL;