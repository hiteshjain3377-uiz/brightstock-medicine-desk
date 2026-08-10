-- 2026-05-18 — Allow Local plan in SALEzy_store_subscriptions.plan_type
--
-- The legacy CHECK constraint only permitted starter_/pro_/growth_ values, so
-- SuperAdmin → Subscriptions → Assign Plan fails with
--   new row for relation "SALEzy_store_subscriptions"
--   violates check constraint "SALEzy_store_subscriptions_plan_type_check"
-- whenever the chosen plan is Local (local_3 / local_6 / local_12).
--
-- This migration drops the old constraint and re-adds it including the Local
-- tier. Idempotent — safe to re-run.

ALTER TABLE public.SALEzy_store_subscriptions
  DROP CONSTRAINT IF EXISTS SALEzy_store_subscriptions_plan_type_check;

ALTER TABLE public.SALEzy_store_subscriptions
  ADD CONSTRAINT SALEzy_store_subscriptions_plan_type_check
  CHECK (plan_type IN (
    'starter_3', 'starter_6', 'starter_12',
    'pro_3',     'pro_6',     'pro_12',
    'local_3',   'local_6',   'local_12',
    'growth_6',
    '3_months'
  ));
