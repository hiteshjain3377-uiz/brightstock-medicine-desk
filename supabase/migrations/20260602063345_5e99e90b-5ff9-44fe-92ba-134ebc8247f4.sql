DELETE FROM public.addon_plans
WHERE addon_key = 'virtual_wallet' AND duration_months IN (3, 6);