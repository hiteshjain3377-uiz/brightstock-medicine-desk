import { useEffect, useRef, useState, MouseEvent } from "react";
import { useLocation, useParams } from "react-router-dom";
import { motion, useMotionValue, useTransform, useSpring } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { decodeCustomerId } from "@/lib/customer-id";
import { getMenuThemePalette, MenuThemePalette } from "@/lib/menu-theme-palette";
import { Stamp, Sparkles, Gift, Check, Loader2, AlertCircle } from "lucide-react";
import bisionnLogoDark from "@/assets/bisionn-logo.png";
import bisionnLogoLight from "@/assets/bisionn-logo-white.png";

// Detect if a hex/rgb color is dark (returns true for dark backgrounds)
const isColorDark = (color: string): boolean => {
  if (!color) return false;
  let r = 255, g = 255, b = 255;
  const hex = color.trim();
  if (hex.startsWith("#")) {
    const h = hex.slice(1);
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0").slice(0, 6);
    r = parseInt(full.slice(0, 2), 16);
    g = parseInt(full.slice(2, 4), 16);
    b = parseInt(full.slice(4, 6), 16);
  } else {
    const m = hex.match(/\d+(\.\d+)?/g);
    if (m && m.length >= 3) {
      r = parseFloat(m[0]);
      g = parseFloat(m[1]);
      b = parseFloat(m[2]);
    }
  }
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5;
};

interface LoyaltyData {
  storeName: string;
  storeLogo: string | null;
  storeSlug: string | null;
  customerName: string;
  customerPhone: string;
  stamps: number;
  stampsRequired: number;
  rewardLabel: string;
  rewardType: string;
  palette: MenuThemePalette;
}

const getSafeToken = (value: string) => {
  const cleanValue = value.replace(/\/+$/, "").trim();
  try {
    return decodeURIComponent(cleanValue).trim();
  } catch {
    return cleanValue;
  }
};

const LoyaltyCard = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const location = useLocation();
  const pathToken = location.pathname.match(/^\/(?:loyality-card|loyalty-card)\/(.+)$/)?.[1] || "";
  const loyaltyToken = getSafeToken(customerId || pathToken);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<LoyaltyData | null>(null);

  useEffect(() => {
    document.title = "My Loyalty Card";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Track your stamps and unlock rewards.");

    const load = async () => {
      if (!loyaltyToken) {
        setError("Invalid loyalty card link.");
        setLoading(false);
        return;
      }
      const decoded = decodeCustomerId(loyaltyToken);
      if (!decoded) {
        setError("This loyalty card link is invalid or expired.");
        setLoading(false);
        return;
      }
      const { storeId, phone } = decoded;
      try {
        const [storeRes, settingsRes, stampsRes, ordersRes] = await Promise.all([
          supabase
            .from("stores")
            .select("name, logo_url, slug, menu_logo_url, menu_theme, menu_colors_swapped, menu_primary_color, menu_bg_color, menu_text_color, menu_card_color")
            .eq("id", storeId)
            .maybeSingle(),
          supabase
            .from("stamp_settings")
            .select("stamps_required, reward_type, reward_value, reward_label")
            .eq("store_id", storeId)
            .maybeSingle(),
          supabase
            .from("customer_stamps")
            .select("stamps, customer_name")
            .eq("store_id", storeId)
            .eq("customer_phone", phone)
            .maybeSingle(),
          supabase
            .from("orders")
            .select("customer_name")
            .eq("store_id", storeId)
            .eq("customer_phone", phone)
            .order("created_at", { ascending: false })
            .limit(1),
        ]);

        if (!storeRes.data) {
          setError("Store not found.");
          setLoading(false);
          return;
        }
        const store: any = storeRes.data;
        const s: any = settingsRes.data || {};
        let label = s.reward_label || "";
        if (!label) {
          if (s.reward_type === "percentage") label = `${s.reward_value}% off`;
          else if (s.reward_type === "flat") label = `flat discount`;
          else if (s.reward_type === "free_item") label = `a free item`;
          else label = "a special reward";
        }
        const customerName =
          stampsRes.data?.customer_name ||
          ordersRes.data?.[0]?.customer_name ||
          "Valued Guest";

        const palette = getMenuThemePalette(store.menu_theme, store.menu_colors_swapped, {
          primary: store.menu_primary_color,
          bg: store.menu_bg_color,
          text: store.menu_text_color,
          card: store.menu_card_color,
        });

        setData({
          storeName: store.name,
          storeLogo: store.menu_logo_url || store.logo_url,
          storeSlug: store.slug,
          customerName,
          customerPhone: phone,
          stamps: Number(stampsRes.data?.stamps) || 0,
          stampsRequired: Number(s.stamps_required) || 10,
          rewardLabel: label,
          rewardType: s.reward_type || "flat",
          palette,
        });
      } catch (e) {
        console.error("Loyalty load error:", e);
        setError("Could not load your loyalty card. Please try again.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [loyaltyToken]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
          <h1 className="text-xl font-bold">Card Unavailable</h1>
          <p className="text-sm text-muted-foreground">{error || "Unknown error"}</p>
        </div>
      </div>
    );
  }

  const p = data.palette;
  const remaining = Math.max(data.stampsRequired - data.stamps, 0);
  const progress = Math.min((data.stamps / data.stampsRequired) * 100, 100);
  const ready = remaining === 0 && data.stamps > 0;
  const isComic = p.key === "comic";
  const isFresh = p.key === "fresh";
  const isCloud = p.key === "cloud";

  // Theme-specific button styles
  const buttonStyle: React.CSSProperties = {
    backgroundColor: ready ? p.accent : p.primary,
    color: ready ? p.accentFg : p.primaryFg,
    fontFamily: p.displayFont,
    borderRadius: isFresh ? "999px" : p.rounded,
    border: isComic ? `2px solid ${p.border}` : "none",
    boxShadow: isComic ? `3px 3px 0px ${p.border}` : p.shadow,
    letterSpacing: p.key === "elegant" || p.key === "minimal" ? "0.1em" : "normal",
    textTransform: p.key === "elegant" || p.key === "minimal" || isComic ? "uppercase" : "none",
  };

  const cardStyle: React.CSSProperties = {
    backgroundColor: p.surface,
    border: `${isComic ? 2 : 1}px solid ${p.border}`,
    borderRadius: p.rounded,
    boxShadow: p.shadow,
    color: p.fg,
    fontFamily: p.bodyFont,
  };

  return (
    <div
      className="min-h-screen p-4 sm:p-6 flex items-center justify-center"
      style={{ backgroundColor: p.shellBg, color: p.fg, fontFamily: p.bodyFont }}
    >
      <main className="w-full max-w-md mx-auto space-y-4">
        <header className="text-center space-y-2">
          {data.storeLogo && (
            <div
              className="mx-auto w-20 h-20 rounded-full bg-white shadow-md flex items-center justify-center overflow-hidden"
              style={{ border: `2px solid ${p.primary}66` }}
            >
              <img
                src={data.storeLogo}
                alt={`${data.storeName} logo`}
                className="max-w-[85%] max-h-[85%] object-contain"
              />
            </div>
          )}
          <h1
            className="text-2xl font-bold"
            style={{
              fontFamily: p.displayFont,
              color: p.fg,
              letterSpacing: p.key === "elegant" || p.key === "minimal" ? "0.12em" : "normal",
              textTransform: p.key === "elegant" || p.key === "minimal" || isComic ? "uppercase" : "none",
            }}
          >
            {data.storeName}
          </h1>
          <p className="text-sm" style={{ color: p.fgMuted }}>
            Your Personal Loyalty Card
          </p>
        </header>

        <div className="overflow-hidden" style={cardStyle}>
          {/* Header strip */}
          <div
            className="p-5"
            style={{
              backgroundColor: p.primary,
              color: p.primaryFg,
              borderBottom: isComic ? `2px solid ${p.border}` : "none",
            }}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider opacity-80" style={{ fontFamily: p.bodyFont }}>
                  Cardholder
                </p>
                <p className="text-lg font-semibold" style={{ fontFamily: p.displayFont }}>
                  {data.customerName}
                </p>
                <p className="text-xs opacity-80">+91 {data.customerPhone}</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wider opacity-80">Stamps</p>
                <p className="text-3xl font-bold" style={{ fontFamily: p.displayFont }}>
                  {data.stamps}
                  <span className="text-base opacity-80">/{data.stampsRequired}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs" style={{ color: p.fgMuted }}>
                <span>Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div
                className="h-2 rounded-full overflow-hidden"
                style={{ backgroundColor: p.surfaceAlt }}
              >
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${progress}%`,
                    backgroundColor: p.primary,
                  }}
                />
              </div>
            </div>

            {/* Stamp grid */}
            <div
              className="grid gap-2"
              style={{
                gridTemplateColumns: `repeat(${Math.min(data.stampsRequired, 5)}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: data.stampsRequired }).map((_, i) => {
                const filled = i < data.stamps;
                const isReward = i === data.stampsRequired - 1;
                const stampStyle: React.CSSProperties = filled
                  ? isReward
                    ? {
                        backgroundColor: p.accent,
                        borderColor: p.accent,
                        color: p.accentFg,
                        boxShadow: isComic ? `2px 2px 0 ${p.border}` : `0 2px 8px ${p.accent}55`,
                      }
                    : {
                        backgroundColor: `${p.primary}26`,
                        borderColor: p.primary,
                        color: p.primary,
                      }
                  : {
                      borderColor: isReward ? p.accent : p.border,
                      color: isReward ? `${p.accent}99` : p.fgMuted,
                      borderStyle: "dashed",
                    };
                return (
                  <div
                    key={i}
                    className="aspect-square rounded-full flex items-center justify-center border-2 transition-all"
                    style={stampStyle}
                  >
                    {isReward ? (
                      <Gift className="w-4 h-4" />
                    ) : filled ? (
                      <Stamp className="w-4 h-4" />
                    ) : (
                      <span className="text-xs font-medium">{i + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Reward status */}
            <div
              className="p-4 text-center space-y-1"
              style={{
                backgroundColor: ready ? `${p.accent}26` : p.surfaceAlt,
                border: `1px solid ${ready ? p.accent : p.border}`,
                borderRadius: p.rounded,
                color: p.fg,
              }}
            >
              {ready ? (
                <>
                  <Gift className="w-6 h-6 mx-auto" style={{ color: p.accent }} />
                  <p className="font-bold" style={{ color: p.accent, fontFamily: p.displayFont }}>
                    Reward Ready! 🎉
                  </p>
                  <p className="text-sm">
                    Visit us to claim <span className="font-semibold">{data.rewardLabel}</span>
                  </p>
                </>
              ) : data.stamps === 0 ? (
                <>
                  <Sparkles className="w-6 h-6 mx-auto" style={{ color: p.primary }} />
                  <p className="font-semibold" style={{ fontFamily: p.displayFont }}>
                    Start Earning Stamps
                  </p>
                  <p className="text-sm" style={{ color: p.fgMuted }}>
                    Collect {data.stampsRequired} stamps to unlock {data.rewardLabel}
                  </p>
                </>
              ) : (
                <>
                  <Stamp className="w-6 h-6 mx-auto" style={{ color: p.primary }} />
                  <p className="font-semibold" style={{ fontFamily: p.displayFont }}>
                    {remaining} more {remaining === 1 ? "stamp" : "stamps"} to go!
                  </p>
                  <p className="text-sm" style={{ color: p.fgMuted }}>
                    Reward: <span className="font-medium">{data.rewardLabel}</span>
                  </p>
                </>
              )}
            </div>

            {data.storeSlug && ready && (
              <a
                href={`/menu/${data.storeSlug}`}
                className="block w-full text-center py-3 px-4 font-semibold transition-transform hover:scale-[1.01] active:scale-[0.99]"
                style={buttonStyle}
              >
                Claim Your Reward
              </a>
            )}
          </div>

          {/* Powered by BLEU footer */}
          <div className="mt-6 mb-2 flex justify-center">
            <a
              href="http://bleuaiofficial.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex flex-col items-center justify-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity"
              style={{ color: p.fgMuted }}
            >
              <img
                src={isColorDark(p.bg) ? bisionnLogoLight : bisionnLogoDark}
                alt="BISIONN"
                className="h-5 w-auto object-contain"
              />
              <span className="text-[10px] font-semibold tracking-[0.25em] uppercase">Powered by BLEU</span>
            </a>
          </div>
        </div>
      </main>
    </div>
  );
};

export default LoyaltyCard;
