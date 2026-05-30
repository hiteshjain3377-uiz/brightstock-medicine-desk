-- 2026-05-30 — Store Hold feature
--
-- Adds a "hold" toggle to menufy_stores. When a store is on hold:
--   • Every feature (POS, Orders, Digital Menu, Cash Counter, external links…)
--     is blocked.
--   • Subscription + add-on timelines freeze (we pause the countdown by
--     extending end_date by the held duration when the hold is released).
--
-- Columns:
--   is_on_hold        boolean   — true while the store is paused
--   hold_started_at   timestamp — when the current hold started (NULL otherwise)
--
-- Idempotent — safe to re-run.

ALTER TABLE public.menufy_stores
  ADD COLUMN IF NOT EXISTS is_on_hold boolean NOT NULL DEFAULT false;

ALTER TABLE public.menufy_stores
  ADD COLUMN IF NOT EXISTS hold_started_at timestamptz NULL;

CREATE INDEX IF NOT EXISTS idx_menufy_stores_is_on_hold
  ON public.menufy_stores (is_on_hold)
  WHERE is_on_hold = true;
