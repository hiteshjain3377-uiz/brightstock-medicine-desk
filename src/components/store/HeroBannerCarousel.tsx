import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { sharedBackendClient } from "@/lib/shared-backend";
import { isDemoMode } from "@/lib/demo-supabase";

interface HeroBanner {
  id: string;
  image_url: string;
  display_order: number;
  is_active: boolean;
}

const HeroBannerCarousel = () => {
  const [banners, setBanners] = useState<HeroBanner[]>([]);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const fetchBanners = async () => {
      // Demo data is local and has no banners, so read the real ones directly.
      const client = isDemoMode() ? sharedBackendClient : supabase;
      let rows: HeroBanner[] = [];
      try {
        const { data } = await client
          .from("medico_hero_banners")
          .select("*")
          .eq("is_active", true)
          .lt("display_order", 1000)
          .order("display_order", { ascending: true });
        rows = (data as HeroBanner[]) || [];
      } catch {
        rows = [];
      }
      setBanners(rows);
    };
    fetchBanners();
  }, []);

  // Auto-slide every 4 seconds
  useEffect(() => {
    if (banners.length <= 1) return;
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % banners.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [banners.length]);

  const goTo = useCallback((index: number) => {
    setCurrent(index);
  }, []);

  if (banners.length === 0) return null;

  return (
    <div className="relative w-full mb-6 rounded-2xl overflow-hidden group">
      {/* Images */}
      <div className="relative aspect-[16/6] bg-muted">
        {banners.map((banner, index) => (
          <img
            key={banner.id}
            src={banner.image_url}
            alt={`Banner ${index + 1}`}
            className={cn(
              "absolute inset-0 w-full h-full object-cover transition-opacity duration-700",
              index === current ? "opacity-100" : "opacity-0"
            )}
          />
        ))}
      </div>

      {/* Navigation arrows */}
      {banners.length > 1 && (
        <>
          <button
            onClick={() => setCurrent((current - 1 + banners.length) % banners.length)}
            className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            onClick={() => setCurrent((current + 1) % banners.length)}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      {/* Dots */}
      {banners.length > 1 && (
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2">
          {banners.map((_, index) => (
            <button
              key={index}
              onClick={() => goTo(index)}
              className={cn(
                "w-2 h-2 rounded-full transition-all",
                index === current ? "bg-white w-6" : "bg-white/50"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export default HeroBannerCarousel;
