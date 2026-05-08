ALTER TABLE public.bill_records 
  ADD COLUMN IF NOT EXISTS stamp_reward_discount NUMERIC,
  ADD COLUMN IF NOT EXISTS stamp_reward_label TEXT;