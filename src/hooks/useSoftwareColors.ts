import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface SoftwareColorEntry {
  slug: string;
  name: string;
  brandColor: string;
}

const DEFAULT_COLOR = "#E53935";

let cachedColors: SoftwareColorEntry[] | null = null;
let fetchPromise: Promise<SoftwareColorEntry[]> | null = null;

const fetchColors = async (): Promise<SoftwareColorEntry[]> => {
  const { data } = await supabase
    .from("connected_products" as any)
    .select("product_slug, product_name, brand_color, is_active")
    .eq("is_active", true)
    .order("product_name");

  const entries = ((data as any[]) || []).map((p) => ({
    slug: p.product_slug as string,
    name: p.product_name as string,
    brandColor: (p.brand_color as string) || DEFAULT_COLOR,
  }));
  cachedColors = entries;
  return entries;
};

export const useSoftwareColors = () => {
  const [colors, setColors] = useState<SoftwareColorEntry[]>(cachedColors || []);
  const [loading, setLoading] = useState(!cachedColors);

  useEffect(() => {
    if (cachedColors) {
      setColors(cachedColors);
      setLoading(false);
    }

    if (!fetchPromise) {
      fetchPromise = fetchColors().finally(() => { fetchPromise = null; });
    }

    fetchPromise.then((entries) => {
      setColors(entries);
      setLoading(false);
    });
  }, []);

  const getColor = (slug?: string | null): string => {
    if (!slug) return DEFAULT_COLOR;
    const entry = colors.find((c) => c.slug === slug.toLowerCase());
    return entry?.brandColor || DEFAULT_COLOR;
  };

  const colorMap: Record<string, string> = {};
  colors.forEach((c) => { colorMap[c.slug] = c.brandColor; });

  return { colors, loading, getColor, colorMap, DEFAULT_COLOR };
};

/** Invalidate cache so next mount re-fetches */
export const invalidateSoftwareColorCache = () => {
  cachedColors = null;
  fetchPromise = null;
};
