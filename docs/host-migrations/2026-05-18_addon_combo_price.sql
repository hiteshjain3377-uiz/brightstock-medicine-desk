-- 2026-05-18 Add-on Combo Discount Price
-- Adds an optional combo price for the full add-on bundle (all 4 add-ons:
-- whatsapp_bill + loyalty_card + membership + virtual_wallet) on the host
-- SALEzy_head_admin_settings row. When set and > 0 and the customer selects
-- ALL active add-ons at checkout, the checkout will replace the sum of the
-- individual add-on prices with this single combo price and show the
-- difference as a "Combo Discount" line in the order summary.
--
-- Idempotent.

ALTER TABLE public.SALEzy_head_admin_settings
  ADD COLUMN IF NOT EXISTS addon_combo_price numeric(10,2);

COMMENT ON COLUMN public.SALEzy_head_admin_settings.addon_combo_price IS
  'Combo price for the full 4-addon bundle (12-month). NULL or 0 disables the combo.';
