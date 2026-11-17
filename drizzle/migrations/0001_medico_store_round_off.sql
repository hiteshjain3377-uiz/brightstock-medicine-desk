CREATE TABLE public.medico_store_round_off_settings (store_id uuid PRIMARY KEY, enabled boolean NOT NULL DEFAULT false, updated_at timestamptz NOT NULL DEFAULT now());
GRANT ALL ON public.medico_store_round_off_settings TO service_role;
REVOKE ALL ON public.medico_store_round_off_settings FROM anon, authenticated;
ALTER TABLE public.medico_store_round_off_settings ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.medico_get_store_round_off(_store_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT COALESCE((SELECT enabled FROM public.medico_store_round_off_settings WHERE store_id = _store_id), false) $$;
REVOKE ALL ON FUNCTION public.medico_get_store_round_off(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.medico_get_store_round_off(uuid) TO anon, authenticated, service_role;