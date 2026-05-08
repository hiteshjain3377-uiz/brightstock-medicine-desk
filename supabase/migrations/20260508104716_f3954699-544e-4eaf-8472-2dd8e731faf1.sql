ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS milestone_discount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS milestone_percent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS membership_discount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS membership_percent numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS membership_label text,
  ADD COLUMN IF NOT EXISTS promo_discount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS promo_code text,
  ADD COLUMN IF NOT EXISTS packing_charge numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stamp_reward_discount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS stamp_reward_label text;