-- Add wifi_network_name column to stores table for WiFi detection feature
ALTER TABLE public.stores ADD COLUMN IF NOT EXISTS wifi_network_name text DEFAULT NULL;