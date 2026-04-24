import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { supabase } from "@/integrations/supabase/client";
import { decodeCustomerId } from "@/lib/customer-id";
import { getMenuThemePalette, MenuThemePalette } from "@/lib/menu-theme-palette";
import { Stamp, Sparkles, Gift, Loader2, AlertCircle } from "lucide-react";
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

const LoyaltyCard = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<LoyaltyData | null>(null);

  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mouseXSpring = useSpring(x);
  const mouseYSpring = useSpring(y);
  const rotateX = useTransform(mouseYSpring, [-0.5, 0.5], ["10deg", "-10deg"]);
  const rotateY = useTransform(mouseXSpring, [-0.5, 0.5], ["-8deg", "8deg"]);

  const handleMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const mouseX = event.clientX - rect.left;
    const mouseY = event.clientY - rect.top;
    x.set(mouseX / rect.width - 0.5);
    y.set(mouseY / rect.height - 0.5);
  };

  const handleMouseLeave = () => {
    x.set(0);
    y.set(0);
  };

  useEffect(() => {
    document.title = "My Loyalty Card";
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.setAttribute("content", "Track your stamps and unlock rewards.");

    const load = async () => {
      if (!customerId) {
        setError("Invalid loyalty card link.");
        setLoading(false);
        return;
      }
      const decoded = decodeCustomerId(customerId);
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
  }, [customerId]);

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
  const darkShell = isColorDark(p.shellBg);

  // Soft tinted card surface based on primary
  const cardSurface = `${p.primary}0D`; // ~5% tint
  const accentGlow = `${p.primary}08`;
  const cols = Math.min(data.stampsRequired, 5);

  return (
    <div
      className="min-h-screen p-4 sm:p-8 flex flex-col items-center justify-center font-sans overflow-hidden"
      style={{ backgroundColor: p.shellBg, color: p.fg, fontFamily: p.bodyFont }}
    >
      <header className="text-center space-y-2 mb-6">
        {data.storeLogo && (
          <div
            className="mx-auto w-16 h-16 rounded-full bg-white shadow-md flex items-center justify-center overflow-hidden"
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
          className="text-xl sm:text-2xl font-bold"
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

      <div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        className="relative w-full max-w-2xl group"
        style={{ perspective: "1500px" }}
      >
        <motion.div
          style={{
            rotateX,
            rotateY,
            transformStyle: "preserve-3d",
            backgroundColor: cardSurface,
            border: `${isComic ? 2 : 1}px solid ${p.primary}1A`,
            borderRadius: p.rounded,
            boxShadow: `0 1px 3px rgba(0,0,0,0.05), 0 20px 40px ${darkShell ? "rgba(0,0,0,0.35)" : "rgba(0,16,53,0.08)"}`,
            color: p.fg,
            fontFamily: p.bodyFont,
          }}
          className="relative aspect-[5/3] w-full overflow-hidden p-5 sm:p-10 flex flex-col"
        >
          {/* Header */}
          <div className="flex justify-between items-start mb-4 sm:mb-8">
            <div className="space-y-2">
              <p
                className="text-[9px] sm:text-[11px] font-bold uppercase tracking-[0.25em]"
                style={{ color: p.fgMuted }}
              >
                Cardholder
              </p>
              <p
                className="text-base sm:text-2xl font-bold leading-tight"
                style={{ fontFamily: p.displayFont, color: p.fg }}
              >
                {data.customerName}
              </p>
              <p className="text-[10px] sm:text-xs" style={{ color: p.fgMuted }}>
                +91 {data.customerPhone}
              </p>
              <div className="h-[3px] w-6 mt-1" style={{ backgroundColor: p.primary }} />
            </div>
            <div className="text-right space-y-1">
              <span
                className="block font-[900] text-[9px] sm:text-[12px] uppercase tracking-[0.3em]"
                style={{ color: p.fgMuted }}
              >
                Stamps
              </span>
              <p
                className="text-2xl sm:text-4xl font-black tabular-nums"
                style={{ fontFamily: p.displayFont, color: p.primary }}
              >
                {data.stamps}
                <span className="text-sm sm:text-lg" style={{ color: p.fgMuted }}>
                  /{data.stampsRequired}
                </span>
              </p>
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5 mb-4 sm:mb-6">
            <div
              className="flex items-center justify-between text-[9px] sm:text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: p.fgMuted }}
            >
              <span>Progress</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div
              className="h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: `${p.fgMuted}22` }}
            >
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${progress}%`, backgroundColor: p.primary }}
              />
            </div>
          </div>

          {/* Stamps Grid */}
          <div className="flex-1 flex items-center justify-center">
            <div
              className="grid gap-3 sm:gap-6"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: data.stampsRequired }).map((_, i) => {
                const isStamped = i < data.stamps;
                const isReward = i === data.stampsRequired - 1;
                return (
                  <div key={i} className="relative">
                    <div
                      className="w-8 h-8 sm:w-14 sm:h-14 rounded-full flex items-center justify-center transition-all duration-300"
                      style={{
                        backgroundColor: isStamped
                          ? isReward
                            ? p.accent
                            : p.primary
                          : isReward
                          ? `${p.accent}0D`
                          : "transparent",
                        border: `1.5px ${isReward && !isStamped ? "dashed" : "solid"} ${
                          isStamped
                            ? isReward
                              ? p.accent
                              : p.primary
                            : isReward
                            ? `${p.accent}66`
                            : `${p.fgMuted}33`
                        }`,
                      }}
                    >
                      {!isStamped && isReward && (
                        <Gift
                          className="w-1/2 h-1/2"
                          strokeWidth={2}
                          style={{ color: `${p.accent}99` }}
                        />
                      )}
                      {!isStamped && !isReward && (
                        <span
                          className="text-[10px] sm:text-xs font-semibold"
                          style={{ color: `${p.fgMuted}99` }}
                        >
                          {i + 1}
                        </span>
                      )}
                      {isStamped && (
                        <motion.div
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: "spring", stiffness: 300, damping: 20 }}
                          className="w-full h-full flex items-center justify-center"
                          style={{ color: isReward ? p.accentFg : p.primaryFg }}
                        >
                          {isReward ? (
                            <Gift className="w-1/2 h-1/2" strokeWidth={2.5} />
                          ) : (
                            <Stamp className="w-1/2 h-1/2" strokeWidth={2.2} />
                          )}
                        </motion.div>
                      )}
                    </div>

                    <div
                      className="absolute -bottom-3.5 left-1/2 -translate-x-1/2 text-[6px] sm:text-[8px] font-bold uppercase tracking-widest"
                      style={{ color: `${p.fgMuted}66` }}
                    >
                      {String(i + 1).padStart(2, "0")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div
            className="mt-6 sm:mt-auto flex justify-between items-end pt-4 border-t"
            style={{ borderColor: `${p.fgMuted}1A` }}
          >
            <div className="flex items-center">
              <span
                className="font-[900] text-[9px] sm:text-[12px] uppercase tracking-[0.25em]"
                style={{ color: p.fgMuted, fontFamily: p.displayFont }}
              >
                Loyalty Card
              </span>
            </div>

            <div className="flex items-baseline gap-3 sm:gap-4">
              <div className="flex flex-col items-end">
                <span
                  className="text-[6px] sm:text-[8px] font-bold uppercase tracking-[0.2em] mb-1"
                  style={{ color: `${p.fgMuted}99` }}
                >
                  Pass No.
                </span>
                <span
                  className="text-[8px] sm:text-[10px] font-black tabular-nums"
                  style={{ color: p.fgMuted }}
                >
                  #{data.customerPhone.slice(-4)}-{String(data.stamps).padStart(2, "0")}
                </span>
              </div>
              <div className="h-6 w-[1px]" style={{ backgroundColor: `${p.fgMuted}33` }} />
              <div className="flex flex-col items-end">
                <span
                  className="text-[6px] sm:text-[8px] font-bold uppercase tracking-[0.2em] mb-1"
                  style={{ color: p.primary }}
                >
                  Offer
                </span>
                <span
                  className="text-[8px] sm:text-[10px] font-black uppercase leading-none"
                  style={{ color: p.fg }}
                >
                  {data.stampsRequired - 1} + 1 Free
                </span>
              </div>
            </div>
          </div>

          {/* Glow */}
          <div
            className="absolute -bottom-12 -right-12 w-48 h-48 rounded-full blur-3xl pointer-events-none"
            style={{ backgroundColor: accentGlow }}
          />
        </motion.div>
      </div>

      {/* Reward status panel */}
      <div className="w-full max-w-2xl mt-5">
        <div
          className="p-4 text-center space-y-1"
          style={{
            backgroundColor: ready ? `${p.accent}1A` : `${p.primary}0A`,
            border: `1px solid ${ready ? `${p.accent}66` : `${p.primary}26`}`,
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
              {data.storeSlug && (
                <a
                  href={`/menu/${data.storeSlug}`}
                  className="inline-block mt-2 py-2 px-5 text-sm font-semibold transition-transform hover:scale-[1.02] active:scale-[0.98]"
                  style={{
                    backgroundColor: p.accent,
                    color: p.accentFg,
                    borderRadius: p.rounded,
                    fontFamily: p.displayFont,
                  }}
                >
                  Claim Your Reward
                </a>
              )}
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
      </div>

      {/* Powered by BLEU footer */}
      <div className="mt-6 flex justify-center">
        <a
          href="http://bleuaiofficial.in/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-col items-center justify-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity"
          style={{ color: p.fgMuted }}
        >
          <img
            src={darkShell ? bisionnLogoLight : bisionnLogoDark}
            alt="BISIONN"
            className="h-5 w-auto object-contain"
          />
          <span className="text-[10px] font-semibold tracking-[0.25em] uppercase">Powered by BLEU</span>
        </a>
      </div>
    </div>
  );
};

export default LoyaltyCard;
