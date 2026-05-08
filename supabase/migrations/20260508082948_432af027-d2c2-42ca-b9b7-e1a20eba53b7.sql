ALTER TABLE public.bill_records
  ADD COLUMN IF NOT EXISTS milestone_discount numeric,
  ADD COLUMN IF NOT EXISTS milestone_percent numeric,
  ADD COLUMN IF NOT EXISTS membership_discount numeric,
  ADD COLUMN IF NOT EXISTS membership_percent numeric,
  ADD COLUMN IF NOT EXISTS membership_label text,
  ADD COLUMN IF NOT EXISTS promo_discount numeric,
  ADD COLUMN IF NOT EXISTS promo_code text;