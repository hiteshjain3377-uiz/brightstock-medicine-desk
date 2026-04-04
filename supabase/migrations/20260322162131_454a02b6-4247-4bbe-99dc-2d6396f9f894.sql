ALTER TABLE synced_leads ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
ALTER TABLE synced_leads ADD COLUMN IF NOT EXISTS lifecycle_state text DEFAULT 'active';
ALTER TABLE synced_leads ADD COLUMN IF NOT EXISTS interest_percentage integer DEFAULT 15;