
CREATE TABLE public.installed_addons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id uuid NOT NULL,
  addon_slug text NOT NULL,
  addon_name text NOT NULL,
  addon_base_url text NOT NULL,
  api_key_hash text NOT NULL,
  api_key_prefix text NOT NULL,
  api_key_encrypted text NOT NULL,
  granted_permissions text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'active',
  last_pushed_at timestamptz,
  last_error text,
  connection_label text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX installed_addons_store_slug_hash_idx
  ON public.installed_addons (store_id, addon_slug, api_key_hash);

CREATE INDEX installed_addons_store_status_idx
  ON public.installed_addons (store_id, status);

ALTER TABLE public.installed_addons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access to installed_addons"
  ON public.installed_addons
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE TRIGGER update_installed_addons_updated_at
  BEFORE UPDATE ON public.installed_addons
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
