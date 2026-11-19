import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { sharedBackendClient } from "@/lib/shared-backend";
import { isDemoMode } from "@/lib/demo-supabase";
import demoBannerAsset from "@/assets/medico-share.jpg.asset.json";

interface DashboardBanner {
  id: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
}

const DashboardBannerCarousel = () => {
  const [banners, setBanners] = useState<DashboardBanner[]>([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const fetchBanners = async () => {
      const demo = isDemoMode();
      // Demo data is local and has no banners, so read the real ones directly.
      const client = demo ? sharedBackendClient : supabase;
      let rows: any[] = [];
      try {
        const { data } = await client
          .from("medico_hero_banners")
          .select("*")
          .eq("is_active", true)
          .gte("display_order", 1000)
          .order("display_order", { ascending: true });
        rows = (data as any[]) || [];
      } catch {
        rows = [];
      }
      if (demo && rows.length === 0) {
        rows = [{ id: "demo-banner", image_url: demoBannerAsset.url, display_order: 1000, is_active: true }];
      }
      setBanners(rows);
    };
    fetchBanners();
  }, []);

  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [banners.length]);

  const goTo = useCallback((index: number) => setCurrent(index), []);

  return (
    <div className="relative w-full h-full rounded-xl overflow-hidden group bg-muted aspect-[3/4]">
      {banners.length === 0 ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground">
          <ImageIcon className="w-8 h-8 mb-2 opacity-50" />
          <p className="text-xs">No banner images</p>
        </div>
      ) : (
        <>
          {banners.map((banner, index) => (
            <img
              key={banner.id}
              src={banner.image_url}
              alt={`Dashboard banner ${index + 1}`}
              className={cn(
                "absolute inset-0 w-full h-full object-cover transition-opacity duration-700",
                index === current ? "opacity-100" : "opacity-0"
              )}
            />
          ))}

          {banners.length > 1 && (
            <>
              <button
                onClick={() => setCurrent((current - 1 + banners.length) % banners.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setCurrent((current + 1) % banners.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                {banners.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => goTo(index)}
                    className={cn(
                      "h-1.5 rounded-full transition-all",
                      index === current ? "bg-white w-5" : "bg-white/50 w-1.5"
                    )}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
};

export default DashboardBannerCarousel;
