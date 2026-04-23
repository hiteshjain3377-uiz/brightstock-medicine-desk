-- Loyalty Stamp Card feature
-- Per-store settings + per-customer stamp ledger

CREATE TABLE IF NOT EXISTS public.stamp_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id uuid NOT NULL UNIQUE,
  is_enabled boolean NOT NULL DEFAULT false,
  stamps_required integer NOT NULL DEFAULT 10,
  reward_type text NOT NULL DEFAULT 'flat', -- 'flat' | 'percentage' | 'free_item'
  reward_value numeric NOT NULL DEFAULT 0,
  reward_max_discount numeric,
  reward_item_id uuid, -- menu_items.id when reward_type='free_item'
  reward_label text, -- optional friendly description shown on POS
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT stamp_settings_reward_type_check CHECK (reward_type IN ('flat','percentage','free_item')),
  CONSTRAINT stamp_settings_required_check CHECK (stamps_required BETWEEN 1 AND 100)
);

CREATE TABLE IF NOT EXISTS public.customer_stamps (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id uuid NOT NULL,
  customer_phone text NOT NULL,
  customer_name text,
  stamps integer NOT NULL DEFAULT 0,
  total_earned integer NOT NULL DEFAULT 0,
  total_redeemed integer NOT NULL DEFAULT 0,
  last_stamp_at timestamp with time zone,
  last_redeemed_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT customer_stamps_store_phone_unique UNIQUE (store_id, customer_phone),
  CONSTRAINT customer_stamps_non_negative CHECK (stamps >= 0)
);

CREATE INDEX IF NOT EXISTS idx_customer_stamps_store ON public.customer_stamps(store_id);
CREATE INDEX IF NOT EXISTS idx_customer_stamps_phone ON public.customer_stamps(store_id, customer_phone);

ALTER TABLE public.stamp_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_stamps ENABLE ROW LEVEL SECURITY;

-- Match the rest of the project's open RLS pattern (admin auth handled at app layer)
CREATE POLICY "Allow public access to stamp_settings"
  ON public.stamp_settings FOR ALL USING (true) WITH CHECK (true);

CREATE POLICY "Allow public access to customer_stamps"
  ON public.customer_stamps FOR ALL USING (true) WITH CHECK (true);

CREATE TRIGGER update_stamp_settings_updated_at
  BEFORE UPDATE ON public.stamp_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_customer_stamps_updated_at
  BEFORE UPDATE ON public.customer_stamps
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();