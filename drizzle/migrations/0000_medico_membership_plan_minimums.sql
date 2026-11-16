CREATE TABLE public.medico_membership_plan_minimums (
 store_id uuid NOT NULL,
 tier text NOT NULL CHECK (tier IN ('bronze','silver','gold')),
 min_order_value numeric(12,2) CHECK (min_order_value >= 0),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (store_id, tier)
);
GRANT ALL ON public.medico_membership_plan_minimums TO service_role;
ALTER TABLE public.medico_membership_plan_minimums ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.medico_get_membership_plan_minimums(_store_id uuid)
RETURNS TABLE(tier text, min_order_value numeric)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT m.tier, m.min_order_value FROM public.medico_membership_plan_minimums m WHERE m.store_id = _store_id $$;
REVOKE ALL ON FUNCTION public.medico_get_membership_plan_minimums(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.medico_get_membership_plan_minimums(uuid) TO anon, authenticated, service_role;