import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SoftwareOption {
  slug: string;
  name: string;
  dashboardUrl: string | null;
  apiKey: string;
}

export const useSoftwareOptions = () => {
  const [options, setOptions] = useState<SoftwareOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetch = async () => {
      const { data } = await supabase
        .from("connected_products" as any)
        .select("product_slug, product_name, dashboard_url, api_key, is_active")
        .eq("is_active", true)
        .order("product_name");

      if (data) {
        setOptions(
          (data as any[]).map((p) => ({
            slug: p.product_slug,
            name: p.product_name,
            dashboardUrl: p.dashboard_url,
            apiKey: p.api_key,
          }))
        );
      }
      setLoading(false);
    };
    fetch();
  }, []);

  return { options, loading };
};
