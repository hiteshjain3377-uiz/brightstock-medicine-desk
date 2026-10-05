-- SALEzy: "Payment QR on Bill" + "Order Receipt Pop-up" module toggles (run once in the shared project's SQL Editor; safe to re-run)
ALTER TABLE public.salezy_stores ADD COLUMN IF NOT EXISTS bill_qr_enabled boolean NOT NULL DEFAULT true;
ALTER TABLE public.salezy_stores ADD COLUMN IF NOT EXISTS receipt_popup_enabled boolean NOT NULL DEFAULT true;
NOTIFY pgrst, 'reload schema';
