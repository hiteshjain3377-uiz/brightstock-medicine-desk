import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Stamp, Sparkles, Gift, Check } from "lucide-react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";

interface StampCardAnimationProps {
  storeId?: string;
  storeName?: string;
  customerName?: string;
  customerPhone?: string;
  /**
   * Unique order identifier for this confirmation. Used to guarantee that
   * exactly ONE stamp is credited per order, even if the dialog/component
   * remounts (React Strict Mode, navigation, refresh, etc.).
   */
  orderNumber?: string;
  orderTotal?: number;
  theme?: string;
  swapped?: boolean;
  catalogPrimaryColor?: string | null;
}

// Module-level guard: dedupes concurrent credit attempts within the same
// browser session (covers the React Strict Mode double-invoke case where
// localStorage hasn't been written yet between the two effect runs).
const inFlightCredits = new Set<string>();

interface StampState {
  stampsRequired: number;
  previousStamps: number; // before this order
  newStamps: number;      // after this order
  rewardLabel: string | null;
  rewardEarned: boolean;
}

const themePalette = (theme?: string, swapped?: boolean, primary?: string | null) => {
  switch (theme) {
    case "comic":
      return {
        cardBg: swapped ? "#FFFBF0" : "#FFFDE7",
        border: "#000000",
        text: "#000000",
        accent: "#E63946",
        slotBg: "rgba(0,0,0,0.05)",
        slotBorder: "#000000",
        font: "'Bangers', cursive",
        bodyFont: "'Comic Sans MS', cursive",
        shadow: "4px 4px 0 #000",
      };
    case "minimal":
      return {
        cardBg: swapped ? "#1A1A1A" : "#FFFFFF",
        border: swapped ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)",
        text: swapped ? "#FFFFFF" : "#111111",
        accent: swapped ? "#FFFFFF" : "#111111",
        slotBg: swapped ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
        slotBorder: swapped ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.12)",
        font: "'Inter', sans-serif",
        bodyFont: "'Inter', sans-serif",
        shadow: "none",
      };
    case "elegant":
      return {
        cardBg: swapped ? "#8B7332" : "#FFFDF7",
        border: "rgba(212, 175, 55, 0.4)",
        text: swapped ? "#FFFDF7" : "#5C4A1F",
        accent: "#D4AF37",
        slotBg: swapped ? "rgba(255,253,247,0.08)" : "rgba(212, 175, 55, 0.08)",
        slotBorder: "rgba(212, 175, 55, 0.4)",
        font: "'Playfair Display', Georgia, serif",
        bodyFont: "'Cormorant Garamond', Georgia, serif",
        shadow: "0 8px 24px rgba(212, 175, 55, 0.15)",
      };
    case "coffee":
      return {
        cardBg: swapped ? "#5e2c1e" : "#ddc4a6",
        border: "rgba(112, 52, 36, 0.35)",
        text: swapped ? "#d9bd9c" : "#703424",
        accent: "#703424",
        slotBg: swapped ? "rgba(217,189,156,0.08)" : "rgba(112, 52, 36, 0.08)",
        slotBorder: "rgba(112, 52, 36, 0.35)",
        font: "'Playfair Display', Georgia, serif",
        bodyFont: "'Playfair Display', Georgia, serif",
        shadow: "0 8px 24px rgba(112, 52, 36, 0.18)",
      };
    case "fresh":
      return {
        cardBg: swapped ? "#fff6d5" : "#134230",
        border: swapped ? "rgba(19,66,48,0.25)" : "rgba(255,246,213,0.25)",
        text: swapped ? "#134230" : "#fff6d5",
        accent: swapped ? "#134230" : "#fff6d5",
        slotBg: swapped ? "rgba(19,66,48,0.06)" : "rgba(255,246,213,0.06)",
        slotBorder: swapped ? "rgba(19,66,48,0.25)" : "rgba(255,246,213,0.25)",
        font: "'Inter', sans-serif",
        bodyFont: "'Inter', sans-serif",
        shadow: "0 8px 24px rgba(0,0,0,0.12)",
      };
    case "cloud":
      return {
        cardBg: swapped ? "#E8F4FD" : "#F5F0E8",
        border: "rgba(124,185,232,0.35)",
        text: "#5A4E3C",
        accent: "#7CB9E8",
        slotBg: "rgba(124,185,232,0.08)",
        slotBorder: "rgba(124,185,232,0.35)",
        font: "'Quicksand', sans-serif",
        bodyFont: "'Quicksand', sans-serif",
        shadow: "0 8px 24px rgba(124,185,232,0.2)",
      };
    default:
      return {
        cardBg: swapped ? "#FFFFFF" : "#001635",
        border: swapped ? "rgba(0,0,0,0.08)" : "rgba(255,255,255,0.12)",
        text: swapped ? "#001635" : "#FFFFFF",
        accent: primary || (swapped ? "#001635" : "#FFFFFF"),
        slotBg: swapped ? "rgba(0,0,0,0.04)" : "rgba(255,255,255,0.06)",
        slotBorder: swapped ? "rgba(0,0,0,0.12)" : "rgba(255,255,255,0.18)",
        font: "'Inter', sans-serif",
        bodyFont: "'Inter', sans-serif",
        shadow: "0 8px 24px rgba(0,0,0,0.18)",
      };
  }
};

const StampCardAnimation = ({
  storeId,
  storeName,
  customerName,
  customerPhone,
  orderNumber,
  orderTotal,
  theme,
  swapped,
  catalogPrimaryColor,
}: StampCardAnimationProps) => {
  const [state, setState] = useState<StampState | null>(null);
  const [loading, setLoading] = useState(true);
  const [animatedCount, setAnimatedCount] = useState(0);
  const [showLanding, setShowLanding] = useState(false);

  const palette = themePalette(theme, swapped, catalogPrimaryColor);

  useEffect(() => {
    const run = async () => {
      if (!storeId || !customerPhone) {
        setLoading(false);
        return;
      }

      try {
        const { data: settings } = await supabase
          .from("medico_stamp_settings")
          .select("is_enabled, stamps_required, reward_label, reward_type, reward_value, min_order_value")
          .eq("store_id", storeId)
          .maybeSingle();

        if (!settings || !settings.is_enabled) {
          setLoading(false);
          return;
        }

        const stampsRequired = settings.stamps_required ?? 10;
        const minOrderValue = Number(settings.min_order_value) || 0;
        const orderMeetsMinimum = (Number(orderTotal) || 0) >= minOrderValue;
        const rewardLabel =
          settings.reward_label ||
          (settings.reward_type === "percentage"
            ? `${settings.reward_value}% OFF`
            : settings.reward_type === "flat"
            ? `Flat ${settings.reward_value} OFF`
            : "Free Reward");

        // Stamps are no longer credited at order placement time.
        // The store admin must ACCEPT the order from the Orders tab before a
        // stamp is awarded. Here we only display the customer's current
        // stamp count; the realtime subscription below will animate the
        // increment as soon as the admin accepts the order.
        const { data: existing } = await supabase
          .from("medico_customer_stamps")
          .select("stamps")
          .eq("store_id", storeId)
          .eq("customer_phone", customerPhone)
          .maybeSingle();

        const currentStamps = existing?.stamps ?? 0;

        // Visual-only optimistic stamp: show the next tick filling in for
        // customer feedback when an order is placed from the QR catalog. The
        // actual stamp is still credited only when the store ACCEPTS the
        // order (handled server-side via credit_customer_stamp). To avoid
        // falsely showing the reward as earned, we cap the optimistic
        // preview at stampsRequired - 1 — the final stamp / reward only
        // appears once the admin accepts.
        const optimisticTarget =
          orderMeetsMinimum && currentStamps < stampsRequired - 1
            ? currentStamps + 1
            : currentStamps;

        setState({
          stampsRequired,
          previousStamps: currentStamps,
          newStamps: optimisticTarget,
          rewardLabel,
          rewardEarned: false,
        });
      } catch (e) {
        console.error("Stamp card error:", e);
      } finally {
        setLoading(false);
      }
    };
    run();
  }, [storeId, customerPhone, customerName, orderNumber, orderTotal]);


  // Realtime + polling fallback: keep the stamp card in sync if the row changes elsewhere
  const channelRef = useRef<RealtimeChannel | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const realtimeConnectedRef = useRef(false);
  // Hysteresis: prevent rapid flapping between realtime and polling
  const lastModeSwitchAtRef = useRef<number>(0);
  const pendingPollingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recentDisconnectsRef = useRef<number[]>([]);
  const MIN_MODE_SWITCH_INTERVAL_MS = 8000;
  const POLL_DEBOUNCE_MS = 2000;

  useEffect(() => {
    if (!storeId || !customerPhone) return;

    let cancelled = false;

    const syncFromDb = async () => {
      if (cancelled) return;
      const [{ data: settings }, { data: latest }] = await Promise.all([
        supabase
          .from("medico_stamp_settings")
          .select("is_enabled, stamps_required, reward_label, reward_type, reward_value")
          .eq("store_id", storeId)
          .maybeSingle(),
        supabase
          .from("medico_customer_stamps")
          .select("stamps")
          .eq("store_id", storeId)
          .eq("customer_phone", customerPhone)
          .maybeSingle(),
      ]);

      if (cancelled || !settings || !settings.is_enabled) return;

      const stampsRequired = settings.stamps_required ?? 10;
      const liveStamps = latest?.stamps ?? 0;
      const rewardLabel =
        settings.reward_label ||
        (settings.reward_type === "percentage"
          ? `${settings.reward_value}% OFF`
          : settings.reward_type === "flat"
          ? `Flat ${settings.reward_value} OFF`
          : "Free Reward");

      setState((prev) => {
        // Skip update if nothing changed to avoid re-renders / animation loops
        if (
          prev &&
          prev.newStamps === liveStamps &&
          prev.stampsRequired === stampsRequired &&
          prev.rewardLabel === rewardLabel
        ) {
          return prev;
        }
        // Preserve optimistic preview: if the DB count hasn't moved past
        // previousStamps (i.e., the admin hasn't accepted yet), keep the
        // visual +1 we showed at order placement. Only sync to liveStamps
        // when it actually advanced (admin accepted) or reset (reward
        // redeemed).
        if (
          prev &&
          liveStamps === prev.previousStamps &&
          prev.newStamps > liveStamps
        ) {
          return prev;
        }
        // If reward was just earned (we showed >= required) and DB reset to 0,
        // keep the celebration state visible until the dialog closes.
        if (
          prev &&
          prev.newStamps >= stampsRequired &&
          liveStamps === 0
        ) {
          return prev;
        }
        return {
          stampsRequired,
          previousStamps: prev?.newStamps ?? liveStamps,
          newStamps: liveStamps,
          rewardLabel,
          rewardEarned: liveStamps === 0 && (prev?.newStamps ?? 0) >= stampsRequired,
        };
      });
      setAnimatedCount(liveStamps);
    };

    const startPolling = () => {
      if (pollingRef.current) return;
      lastModeSwitchAtRef.current = Date.now();
      pollingRef.current = setInterval(() => {
        if (!realtimeConnectedRef.current) syncFromDb();
      }, 30000);
    };

    const stopPolling = () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
        lastModeSwitchAtRef.current = Date.now();
      }
      if (pendingPollingTimerRef.current) {
        clearTimeout(pendingPollingTimerRef.current);
        pendingPollingTimerRef.current = null;
      }
    };

    // Schedule polling with debounce so a brief disconnect/reconnect doesn't flip modes
    const schedulePolling = () => {
      if (pollingRef.current || pendingPollingTimerRef.current) return;

      // Track recent disconnects (within last 30s)
      const now = Date.now();
      recentDisconnectsRef.current = recentDisconnectsRef.current.filter(
        (t) => now - t < 30_000
      );
      recentDisconnectsRef.current.push(now);

      // If we just switched modes very recently, wait longer to dampen flapping
      const sinceLastSwitch = now - lastModeSwitchAtRef.current;
      const flapping = recentDisconnectsRef.current.length >= 3;
      const delay = flapping
        ? Math.max(POLL_DEBOUNCE_MS, MIN_MODE_SWITCH_INTERVAL_MS - sinceLastSwitch)
        : POLL_DEBOUNCE_MS;

      pendingPollingTimerRef.current = setTimeout(() => {
        pendingPollingTimerRef.current = null;
        if (!realtimeConnectedRef.current) startPolling();
      }, Math.max(delay, 0));
    };

    // Cleanup any prior subscription before creating a new one (prevents double-subscribe)
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
    realtimeConnectedRef.current = false;

    const channel = supabase
      .channel(`stamp-card-${storeId}-${customerPhone}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "medico_customer_stamps",
          filter: `store_id=eq.${storeId}`,
        },
        async (payload) => {
          const row: any = payload.new ?? payload.old;
          // Scope: only react to this customer for the current store
          if (!row || row.store_id !== storeId || row.customer_phone !== customerPhone) return;
          await syncFromDb();
        }
      )
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          realtimeConnectedRef.current = true;
          stopPolling();
        } else if (
          status === "CHANNEL_ERROR" ||
          status === "TIMED_OUT" ||
          status === "CLOSED"
        ) {
          realtimeConnectedRef.current = false;
          schedulePolling();
        }
      });

    channelRef.current = channel;

    // Safety net: if realtime never connects within 4s, start polling anyway
    const fallbackTimer = setTimeout(() => {
      if (!realtimeConnectedRef.current) startPolling();
    }, 4000);

    return () => {
      cancelled = true;
      clearTimeout(fallbackTimer);
      stopPolling();
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
      realtimeConnectedRef.current = false;
    };
  }, [storeId, customerPhone]);

  // Animate: show previous stamps first, then drop newly earned stamps in sequence
  const [landingIndexes, setLandingIndexes] = useState<number[]>([]);

  useEffect(() => {
    if (!state) return;

    const start = Math.max(0, state.previousStamps);
    const end = Math.max(start, state.newStamps);
    const newlyEarned = end - start;

    // Reset visible count to "before" state
    setAnimatedCount(start);
    setLandingIndexes([]);
    setShowLanding(false);

    if (newlyEarned <= 0) return;

    const STAGGER_MS = 350; // delay between each new stamp drop
    const INITIAL_DELAY_MS = 350;
    const DROP_DURATION_MS = 700;

    const timers: ReturnType<typeof setTimeout>[] = [];

    for (let step = 0; step < newlyEarned; step++) {
      const slotIndex = start + step;
      const startAt = INITIAL_DELAY_MS + step * STAGGER_MS;

      // Show landing animation on this specific slot
      timers.push(
        setTimeout(() => {
          setShowLanding(true);
          setLandingIndexes((prev) => [...prev, slotIndex]);
        }, startAt)
      );

      // After this drop completes, mark slot as filled and remove from landing set
      timers.push(
        setTimeout(() => {
          setAnimatedCount(slotIndex + 1);
          setLandingIndexes((prev) => prev.filter((i) => i !== slotIndex));
        }, startAt + DROP_DURATION_MS)
      );
    }

    // Final cleanup: ensure landing flag is off after the last drop finishes
    timers.push(
      setTimeout(() => {
        setShowLanding(false);
      }, INITIAL_DELAY_MS + (newlyEarned - 1) * STAGGER_MS + DROP_DURATION_MS + 50)
    );

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [state]);

  if (loading || !state) return null;

  // Total slots = stamps required. The LAST slot is both the final stamp
  // AND the reward icon (e.g., 10th stamp on a 10-stamp card shows the gift).
  const totalSlots = state.stampsRequired;
  const slots = Array.from({ length: totalSlots });
  const landingSet = new Set(landingIndexes);
  const isEmpty = state.newStamps === 0 && state.previousStamps === 0;

  // Choose grid columns based on total slots so the layout stays balanced
  const gridCols =
    totalSlots <= 6 ? "grid-cols-3" : totalSlots <= 8 ? "grid-cols-4" : "grid-cols-5";

  return (
    <Card3D
      palette={palette}
      storeName={storeName}
      customerName={customerName}
      customerPhone={customerPhone}
      orderNumber={orderNumber}
      totalSlots={totalSlots}
      animatedCount={animatedCount}
      landingSet={landingSet}
      rewardEarned={state.rewardEarned}
      rewardLabel={state.rewardLabel}
      remaining={Math.max(0, state.stampsRequired - state.newStamps)}
      isEmpty={isEmpty}
    />
  );
};

interface Card3DProps {
  palette: ReturnType<typeof themePalette>;
  storeName?: string;
  customerName?: string;
  customerPhone?: string;
  orderNumber?: string;
  totalSlots: number;
  animatedCount: number;
  landingSet: Set<number>;
  rewardEarned: boolean;
  rewardLabel: string | null;
  remaining: number;
  isEmpty: boolean;
}

const Card3D = ({
  palette,
  storeName,
  customerName,
  customerPhone,
  orderNumber,
  totalSlots,
  animatedCount,
  landingSet,
  rewardEarned,
  rewardLabel,
  remaining,
  isEmpty,
}: Card3DProps) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const mx = useSpring(x, { stiffness: 200, damping: 20 });
  const my = useSpring(y, { stiffness: 200, damping: 20 });
  const rotateX = useTransform(my, [-0.5, 0.5], ["12deg", "-12deg"]);
  const rotateY = useTransform(mx, [-0.5, 0.5], ["-12deg", "12deg"]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    x.set((e.clientX - r.left) / r.width - 0.5);
    y.set((e.clientY - r.top) / r.height - 0.5);
  };
  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!cardRef.current || !e.touches[0]) return;
    const r = cardRef.current.getBoundingClientRect();
    x.set((e.touches[0].clientX - r.left) / r.width - 0.5);
    y.set((e.touches[0].clientY - r.top) / r.height - 0.5);
  };
  const handleLeave = () => {
    x.set(0);
    y.set(0);
  };

  const accent = palette.accent;
  const cardBg = palette.cardBg;
  const text = palette.text;

  // Pick a small validation code from orderNumber if available
  const validationCode = orderNumber
    ? `#${String(orderNumber).replace(/[^a-zA-Z0-9]/g, "").slice(-6).padStart(4, "0")}`
    : "#0000";

  // Grid columns: stay on a single row when possible for the 3D look
  const gridCols =
    totalSlots <= 5
      ? `repeat(${totalSlots}, minmax(0, 1fr))`
      : totalSlots <= 8
      ? "repeat(4, minmax(0, 1fr))"
      : "repeat(5, minmax(0, 1fr))";

  return (
    <div className="w-full animate-fade-in" style={{ perspective: "1000px" }}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleLeave}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
          backgroundColor: cardBg,
          color: text,
          boxShadow: `0 20px 50px -15px ${accent}55, 0 8px 24px rgba(0,0,0,0.18)`,
          borderColor: palette.border,
        }}
        className="group relative w-full aspect-[1.6/1] rounded-3xl px-4 sm:px-6 py-4 overflow-hidden border cursor-pointer select-none"
      >
        {/* Layered gradient background using accent */}
        <div
          className="absolute inset-0 z-0"
          style={{
            background: `linear-gradient(135deg, ${accent} 0%, ${cardBg} 140%)`,
            opacity: 0.92,
          }}
        />
        <div
          className="absolute inset-0 z-10 pointer-events-none mix-blend-overlay"
          style={{
            background:
              "radial-gradient(ellipse at top right, rgba(255,255,255,0.25), transparent 60%)",
          }}
        />

        {/* Content */}
        <div
          className="relative z-30 h-full flex flex-col justify-between"
          style={{ transform: "translateZ(40px)" }}
        >
          {/* Header */}
          <div className="flex justify-between items-start">
            <div className="space-y-0.5 min-w-0 pr-2">
              <p
                className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.25em] opacity-70"
                style={{ fontFamily: palette.bodyFont }}
              >
                Loyalty Card
              </p>
              <h4
                className="text-base sm:text-xl font-extrabold leading-tight truncate"
                style={{ fontFamily: palette.font }}
              >
                {storeName || "Stamp Card"}
              </h4>
            </div>
            <div className="flex flex-col items-end shrink-0">
              <p
                className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.25em] opacity-50"
                style={{ fontFamily: palette.bodyFont }}
              >
                Validated
              </p>
              <p
                className="text-[10px] sm:text-xs font-mono font-bold tracking-widest opacity-70"
                style={{ fontFamily: palette.bodyFont }}
              >
                {validationCode}
              </p>
            </div>
          </div>

          {/* Customer */}
          <div
            className="flex justify-between items-center text-[10px] sm:text-xs opacity-80 border-t border-b py-1.5 my-1"
            style={{ borderColor: `${text}22`, fontFamily: palette.bodyFont }}
          >
            <span className="font-semibold truncate">{customerName || "Guest"}</span>
            <span className="opacity-80">{customerPhone}</span>
          </div>

          {/* Stamps */}
          <div className="flex-1 flex items-center justify-center py-1">
            <div
              className="grid gap-1.5 sm:gap-2.5 w-full"
              style={{ gridTemplateColumns: gridCols }}
            >
              {Array.from({ length: totalSlots }).map((_, i) => {
                const isReward = i === totalSlots - 1;
                const filled = i < animatedCount;
                const landing = landingSet.has(i);
                const rewardUnlocked = isReward && (filled || rewardEarned);
                return (
                  <div
                    key={i}
                    className="aspect-square rounded-full flex items-center justify-center transition-all duration-300 relative"
                    style={{
                      backgroundColor: filled || rewardUnlocked
                        ? "rgba(255,255,255,0.22)"
                        : "rgba(255,255,255,0.06)",
                      border: `1.5px solid ${
                        filled || rewardUnlocked
                          ? "rgba(255,255,255,0.55)"
                          : "rgba(255,255,255,0.22)"
                      }`,
                      boxShadow: filled || rewardUnlocked
                        ? "inset 0 2px 4px rgba(0,0,0,0.15)"
                        : "none",
                    }}
                  >
                    {landing && (
                      <div
                        className="absolute inset-0 rounded-full flex items-center justify-center"
                        style={{
                          backgroundColor: "rgba(255,255,255,0.3)",
                          border: "1.5px solid rgba(255,255,255,0.7)",
                          animation:
                            "stamp-drop 0.7s cubic-bezier(0.5, 1.6, 0.4, 1) forwards",
                        }}
                      >
                        {isReward ? (
                          <Gift className="w-1/2 h-1/2" style={{ color: text }} strokeWidth={2.5} />
                        ) : (
                          <Check className="w-1/2 h-1/2" style={{ color: text }} strokeWidth={2.8} />
                        )}
                        <Sparkles
                          className="absolute -top-1 -right-1 h-3 w-3 animate-ping"
                          style={{ color: text }}
                        />
                      </div>
                    )}
                    {!landing && filled && !isReward && (
                      <Check
                        className="w-1/2 h-1/2 animate-scale-in"
                        style={{ color: text }}
                        strokeWidth={2.8}
                      />
                    )}
                    {!landing && isReward && (
                      <Gift
                        className={`w-1/2 h-1/2 ${rewardUnlocked ? "animate-scale-in" : "opacity-70"}`}
                        style={{ color: text }}
                        strokeWidth={2}
                      />
                    )}
                    {!filled && !isReward && !landing && (
                      <div
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: "rgba(255,255,255,0.25)" }}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-between items-end gap-2 pt-1">
            <div className="min-w-0">
              <p
                className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] opacity-50"
                style={{ fontFamily: palette.bodyFont }}
              >
                Status
              </p>
              <p
                className="text-[11px] sm:text-sm font-bold leading-tight"
                style={{ fontFamily: palette.font }}
              >
                {rewardEarned
                  ? `🎉 ${rewardLabel} unlocked`
                  : isEmpty
                  ? `Earn ${rewardLabel || "a reward"}`
                  : `${remaining} more for ${rewardLabel}`}
              </p>
            </div>
            <div
              className="text-[8px] sm:text-[10px] font-bold uppercase tracking-[0.2em] whitespace-nowrap opacity-60 shrink-0"
              style={{ fontFamily: palette.bodyFont }}
            >
              {totalSlots - 1}+1 FREE
            </div>
          </div>
        </div>

        {/* Decorative glow */}
        <div
          className="absolute -right-8 -bottom-8 w-40 h-40 rounded-full blur-3xl z-20 pointer-events-none"
          style={{ backgroundColor: `${accent}40` }}
        />
        <div
          className="absolute -left-10 -top-10 w-32 h-32 rounded-full blur-3xl z-20 pointer-events-none"
          style={{ backgroundColor: "rgba(255,255,255,0.15)" }}
        />
      </motion.div>

      <style>{`
        @keyframes stamp-drop {
          0% { transform: scale(3) translateY(-40px) rotate(-15deg); opacity: 0; }
          60% { transform: scale(1.3) translateY(0) rotate(5deg); opacity: 1; }
          100% { transform: scale(1) translateY(0) rotate(0deg); opacity: 1; }
        }
      `}</style>
    </div>
  );
};

export default StampCardAnimation;
