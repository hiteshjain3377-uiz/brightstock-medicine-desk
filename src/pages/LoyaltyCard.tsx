import { useEffect, useRef, useState, MouseEvent } from "react";
import { useLocation, useParams } from "react-router-dom";
import { motion, useMotionValue, useTransform, useSpring } from "framer-motion";
import { supabase } from "@/lib/supabase";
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
            .from("menufy_stores")
            .select("name, logo_url, slug, menu_logo_url, menu_theme, menu_colors_swapped, menu_primary_color, menu_bg_color, menu_text_color, menu_card_color")
            .eq("id", storeId)
            .maybeSingle(),
          supabase
            .from("menufy_stamp_settings")
            .select("stamps_required, reward_type, reward_value, reward_label")
            .eq("store_id", storeId)
            .maybeSingle(),
          supabase
            .from("menufy_customer_stamps")
            .select("stamps, customer_name")
            .eq("store_id", storeId)
            .eq("customer_phone", phone)
            .maybeSingle(),
          supabase
            .from("menufy_orders")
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
      style={{ backgroundColor: "#ffffff", color: p.fg, fontFamily: p.bodyFont }}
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
            backgroundColor: ready ? `${p.accent}26` : p.surface,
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
              <p className="font-semibold" style={{ fontFamily: p.displayFont, color: p.fg }}>
                Start Earning Stamps
              </p>
              <p className="text-sm" style={{ color: p.fg, opacity: 0.75 }}>
                Collect {data.stampsRequired} stamps to unlock {data.rewardLabel}
              </p>
            </>
          ) : (
            <>
              <Stamp className="w-6 h-6 mx-auto" style={{ color: p.primary }} />
              <p className="font-semibold" style={{ fontFamily: p.displayFont, color: p.fg }}>
                {remaining} more {remaining === 1 ? "stamp" : "stamps"} to go!
              </p>
              <p className="text-sm" style={{ color: p.fg, opacity: 0.75 }}>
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
    <div style={{ perspective: 1000 }} className="py-6 flex justify-center">
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="group relative w-full max-w-[440px] aspect-[1.57/1] rounded-3xl px-4 sm:px-8 py-4 sm:py-7 shadow-2xl overflow-hidden border border-white/10 cursor-pointer bg-[#c12534]"
      >
        {/* Background Gradient */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#a81d2b] via-[#c12534] to-[#a81d2b] z-0" />
        {/* Texture overlay */}
        <div className="absolute inset-0 opacity-10 mix-blend-overlay pointer-events-none z-10 bg-black/20" />
        {/* Dynamic shine */}
        <motion.div
          className="absolute inset-0 z-20 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500"
          style={{ background: shineBg as any }}
        />

        {/* Content */}
        <div
          className="relative z-30 h-full flex flex-col justify-between text-white font-sans"
          style={{ transform: "translateZ(50px)" }}
        >
          {/* Header */}
          <div className="flex justify-between items-start mb-2">
            <div className="space-y-1">
              {storeLogo ? (
                <img
                  src={storeLogo}
                  alt={storeName}
                  className="h-9 w-auto object-contain mb-1 rounded bg-white/95 p-1"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <p className="text-[11px] uppercase tracking-[0.2em] text-white/70">{storeName}</p>
              )}
              <p className="text-lg font-bold tracking-tight text-white/90">Loyalty Card</p>
            </div>
            <div className="flex flex-col items-end">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/40">Validated</p>
              <p className="text-xs font-mono font-bold tracking-widest text-white/60">{cardNumber}</p>
            </div>
          </div>

          {/* Stamps */}
          <div className="flex-1 flex items-center justify-center">
            <div
              className="grid gap-1.5 sm:gap-3 w-full"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: total }).map((_, i) => {
                const filled = i < stamps;
                const isReward = i === total - 1;
                return (
                  <div
                    key={i}
                    className={`aspect-square rounded-full border-2 flex items-center justify-center transition-all duration-300 max-w-[44px] sm:max-w-none mx-auto w-full ${
                      filled
                        ? "bg-white/20 border-white/40 shadow-inner"
                        : "bg-white/5 border-white/20"
                    }`}
                  >
                    {filled ? (
                      <Check className="w-3.5 h-3.5 sm:w-6 sm:h-6 text-white" />
                    ) : isReward ? (
                      <Gift className="w-3.5 h-3.5 sm:w-6 sm:h-6 text-white/60 group-hover:text-amber-400 group-hover:scale-110 transition-all" />
                    ) : (
                      <div className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full bg-white/10" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-2 flex justify-between items-end">
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/40">Card Holder</p>
              <p className="text-sm font-bold tracking-wide uppercase text-white/80">{customerName}</p>
            </div>
            <div className="flex gap-3 items-center">
              <img
                src={bisionnLogoLight}
                alt="Bisionn"
                className="h-5 w-auto object-contain opacity-50"
                referrerPolicy="no-referrer"
              />
              <div className="h-5 w-[1px] bg-white/10" />
              <div className="text-[10px] font-bold text-white/30 uppercase tracking-[0.1em]">
                {stampsRequired - 1}+1 FREE
              </div>
            </div>
          </div>
        </div>

        {/* Decorative corner */}
        <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-white/5 rounded-full blur-2xl z-20 pointer-events-none" />
      </motion.div>
    </div>
  );
}

export default LoyaltyCard;
