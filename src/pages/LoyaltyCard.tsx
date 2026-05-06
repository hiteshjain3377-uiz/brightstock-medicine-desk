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
      <main className="w-full max-w-lg mx-auto space-y-5">
        <InteractiveLoyaltyCard
          storeName={data.storeName}
          storeLogo={data.storeLogo}
          customerName={data.customerName}
          cardNumber={`#${data.customerPhone.slice(-6)}`}
          stamps={data.stamps}
          stampsRequired={data.stampsRequired}
          rewardLabel={data.rewardLabel}
          palette={p}
        />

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

        <div className="flex justify-center">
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
      </main>
    </div>
  );
};

interface InteractiveLoyaltyCardProps {
  storeName: string;
  storeLogo: string | null;
  customerName: string;
  cardNumber: string;
  stamps: number;
  stampsRequired: number;
  rewardLabel: string;
  palette: MenuThemePalette;
}

function InteractiveLoyaltyCard({
  storeName,
  storeLogo,
  customerName,
  cardNumber,
  stamps,
  stampsRequired,
  rewardLabel,
  palette,
}: InteractiveLoyaltyCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [0.5, -0.5], [-12, 12]), { stiffness: 150, damping: 20 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-12, 12]), { stiffness: 150, damping: 20 });
  const shineX = useTransform(x, [-0.5, 0.5], ["0%", "100%"]);
  const shineY = useTransform(y, [-0.5, 0.5], ["0%", "100%"]);
  const shineBg = useTransform([shineX, shineY], ([sx, sy]: any) =>
    `radial-gradient(circle at ${sx} ${sy}, rgba(255,255,255,0.35) 0%, transparent 60%)`
  );

  function handleMouseMove(e: MouseEvent<HTMLDivElement>) {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    x.set((e.clientX - rect.left) / rect.width - 0.5);
    y.set((e.clientY - rect.top) / rect.height - 0.5);
  }
  function handleMouseLeave() {
    x.set(0);
    y.set(0);
  }

  const total = stampsRequired;
  const cols = Math.min(total, 5);

  return (
    <div style={{ perspective: 1200 }}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
          background: `linear-gradient(135deg, ${palette.surface} 0%, ${palette.surfaceAlt} 100%)`,
          borderRadius: palette.rounded,
          border: `1px solid ${palette.border}`,
          color: palette.fg,
          fontFamily: palette.bodyFont,
        }}
        className="relative w-full aspect-[1.55/1] overflow-hidden shadow-2xl"
      >
        {/* Dynamic shine */}
        <motion.div className="absolute inset-0 pointer-events-none" style={{ background: shineBg as any }} />

        {/* Decorative blob */}
        <div
          className="absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-30 pointer-events-none"
          style={{ backgroundColor: palette.primary }}
        />

        {/* Content */}
        <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {storeLogo ? (
                <div
                  className="w-11 h-11 rounded-lg bg-white flex items-center justify-center overflow-hidden shrink-0"
                  style={{ border: `1px solid ${palette.border}` }}
                >
                  <img src={storeLogo} alt={storeName} className="max-w-[85%] max-h-[85%] object-contain" />
                </div>
              ) : null}
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em]" style={{ color: palette.fgMuted }}>
                  {storeName}
                </p>
                <p className="text-sm font-bold" style={{ fontFamily: palette.displayFont, color: palette.primary }}>
                  Loyalty Card
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.2em] font-bold" style={{ color: palette.fg }}>
                Loyalty Card
              </p>
              <p className="text-[10px] font-mono mt-1" style={{ color: palette.fgMuted }}>
                {cardNumber}
              </p>
            </div>
          </div>

          {/* Stamp grid */}
          <div
            className="grid gap-2 sm:gap-3 my-3"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: total }).map((_, i) => {
              const filled = i < stamps;
              const isReward = i === total - 1;
              return (
                <div key={i} className="flex flex-col items-center gap-1">
                  <div
                    className="w-full aspect-square rounded-full flex items-center justify-center border-2 transition-all"
                    style={
                      isReward
                        ? {
                            backgroundColor: `${palette.accent}26`,
                            borderColor: palette.accent,
                            color: palette.accent,
                          }
                        : filled
                        ? {
                            backgroundColor: palette.primary,
                            borderColor: palette.primary,
                            color: palette.primaryFg,
                            boxShadow: `0 4px 14px ${palette.primary}55`,
                          }
                        : {
                            backgroundColor: "transparent",
                            borderColor: `${palette.border}`,
                            color: palette.fgMuted,
                          }
                    }
                  >
                    {isReward ? (
                      <Gift className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : filled ? (
                      <Check className="w-4 h-4 sm:w-5 sm:h-5" />
                    ) : null}
                  </div>
                  <span className="text-[8px] sm:text-[9px] font-medium" style={{ color: palette.fgMuted }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-end justify-between pt-2 border-t" style={{ borderColor: palette.border }}>
            <div>
              <p className="text-[9px] uppercase tracking-[0.2em]" style={{ color: palette.fgMuted }}>
                Card Holder
              </p>
              <p className="text-sm font-semibold" style={{ fontFamily: palette.displayFont }}>
                {customerName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[9px] uppercase tracking-[0.2em] font-bold" style={{ color: palette.primary }}>
                Offer
              </p>
              <p className="text-xs font-bold" style={{ color: palette.primary }}>
                {stampsRequired - 1} + 1 FREE
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

export default LoyaltyCard;
