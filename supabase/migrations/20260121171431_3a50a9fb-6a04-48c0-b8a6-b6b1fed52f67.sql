-- Add columns for food delivery platform API keys
ALTER TABLE public.stores
ADD COLUMN IF NOT EXISTS zomato_api_key text,
ADD COLUMN IF NOT EXISTS swiggy_api_key text,
ADD COLUMN IF NOT EXISTS other_platform_name text,
ADD COLUMN IF NOT EXISTS other_platform_api_key text;