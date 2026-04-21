-- Add email verification tracking to stores table
ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;

-- Add attempts tracking to store_admin_otp
ALTER TABLE public.store_admin_otp
  ADD COLUMN IF NOT EXISTS attempts INTEGER NOT NULL DEFAULT 0;