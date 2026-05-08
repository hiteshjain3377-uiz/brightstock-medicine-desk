import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Stamp, Sparkles, Gift } from "lucide-react";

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
  menuPrimaryColor?: string | null;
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
  menuPrimaryColor,
}: StampCardAnimationProps) => {
  const [state, setState] = useState<StampState | null>(null);
  const [loading, setLoading] = useState(true);
  const [animatedCount, setAnimatedCount] = useState(0);
  const [showLanding, setShowLanding] = useState(false);

  const palette = themePalette(theme, swapped, menuPrimaryColor);

  useEffect(() => {
    const run = async () => {
      if (!storeId || !customerPhone) {
        setLoading(false);
        return;
      }

      // Idempotency key — guarantees one stamp per order even if this
      // component remounts (Strict Mode, dialog reopen, refresh, back-nav).
      const creditKey = orderNumber
        ? `stamp-credited:${storeId}:${customerPhone}:${orderNumber}`
        : null;

      try {
        const { data: settings } = await supabase
          .from("stamp_settings")
          .select("is_enabled, stamps_required, reward_label, reward_type, reward_value, min_order_value")
          .eq("store_id", storeId)
          .maybeSingle();

        if (!settings || !settings.is_enabled) {
          setLoading(false);
          return;
        }

        // Enforce min order value: skip stamp credit if order total is below threshold.
        const minOrderValue = Number((settings as any).min_order_value || 0);
        if (minOrderValue > 0 && (orderTotal ?? 0) < minOrderValue) {
          setLoading(false);
          return;
        }

        const stampsRequired = settings.stamps_required ?? 10;
        const rewardLabel =
          settings.reward_label ||
          (settings.reward_type === "percentage"
            ? `${settings.reward_value}% OFF`
            : settings.reward_type === "flat"
            ? `Flat ${settings.reward_value} OFF`
            : "Free Reward");

        // Check whether THIS order has already been credited. If so,
        // just display the current state without incrementing.
        let alreadyCredited = false;
        if (creditKey) {
          try {
            alreadyCredited = localStorage.getItem(creditKey) === "1";
          } catch {
            // localStorage unavailable — fall back to in-flight guard only.
          }
          if (!alreadyCredited && inFlightCredits.has(creditKey)) {
            alreadyCredited = true;
          }
          if (!alreadyCredited) inFlightCredits.add(creditKey);
        }

        const { data: existing } = await supabase
          .from("customer_stamps")
          .select("id, stamps, total_earned")
          .eq("store_id", storeId)
          .eq("customer_phone", customerPhone)
          .maybeSingle();

        const currentStamps = existing?.stamps ?? 0;

        if (alreadyCredited) {
          // Already credited for this order — just show what's stored.
          // We don't know the previous value, so animate from (current-1)
          // up to current (or 0 if reward already redeemed).
          const previous = Math.max(currentStamps - 1, 0);
          const wasReward = currentStamps === 0 && previous === 0;
          setState({
            stampsRequired,
            previousStamps: previous,
            newStamps: wasReward ? stampsRequired : currentStamps,
            rewardLabel,
            rewardEarned: wasReward,
          });
          setLoading(false);
          return;
        }

        const previous = currentStamps;
        const next = previous + 1;
        const rewardEarned = next >= stampsRequired;

        if (existing?.id) {
          await supabase
            .from("customer_stamps")
            .update({
              stamps: rewardEarned ? 0 : next,
              customer_name: customerName || null,
              total_earned: (existing.total_earned ?? 0) + 1,
              last_stamp_at: new Date().toISOString(),
            })
            .eq("id", existing.id);
        } else {
          await supabase.from("customer_stamps").insert({
            store_id: storeId,
            customer_phone: customerPhone,
            customer_name: customerName || null,
            stamps: rewardEarned ? 0 : next,
            total_earned: 1,
            last_stamp_at: new Date().toISOString(),
          });
        }

        // Mark this order as credited so a remount can never double-stamp.
        if (creditKey) {
          try {
            localStorage.setItem(creditKey, "1");
          } catch {
            // ignore — in-flight guard still protects this session
          }
        }

        setState({
          stampsRequired,
          previousStamps: previous,
          newStamps: next,
          rewardLabel,
          rewardEarned,
        });
      } catch (e) {
        console.error("Stamp card error:", e);
        // On failure, release the in-flight guard so a retry can re-credit.
        if (creditKey) inFlightCredits.delete(creditKey);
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
          .from("stamp_settings")
          .select("is_enabled, stamps_required, reward_label, reward_type, reward_value")
          .eq("store_id", storeId)
          .maybeSingle(),
        supabase
          .from("customer_stamps")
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
      }, 5000);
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
          table: "customer_stamps",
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
    <div
      className="w-full rounded-2xl p-4 animate-fade-in"
      style={{
        backgroundColor: palette.cardBg,
        border: `2px solid ${palette.border}`,
        boxShadow: palette.shadow,
        color: palette.text,
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <p
            className="text-[10px] uppercase tracking-widest opacity-70"
            style={{ fontFamily: palette.bodyFont }}
          >
            Loyalty Card
          </p>
          <h4
            className="text-base font-bold leading-tight"
            style={{ fontFamily: palette.font, color: palette.text }}
          >
            {storeName || "Stamp Card"}
          </h4>
        </div>
        <div
          className="p-2 rounded-full"
          style={{ backgroundColor: `${palette.accent}20` }}
        >
          <Stamp className="h-4 w-4" style={{ color: palette.accent }} />
        </div>
      </div>

      {/* Customer info */}
      <div
        className="flex items-center justify-between mb-3 pb-2 border-b"
        style={{ borderColor: palette.border }}
      >
        <p
          className="text-xs font-medium truncate"
          style={{ fontFamily: palette.bodyFont, color: palette.text }}
        >
          {customerName || "Guest"}
        </p>
        <p
          className="text-xs opacity-70"
          style={{ fontFamily: palette.bodyFont }}
        >
          {customerPhone}
        </p>
      </div>

      {/* Stamps grid */}
      <div className={`grid ${gridCols} gap-2 mb-3`}>
        {slots.map((_, i) => {
          const isRewardSlot = i === totalSlots - 1;
          const filled = i < animatedCount;
          const isLanding = landingSet.has(i);
          const rewardUnlocked = isRewardSlot && (filled || state.rewardEarned);

          return (
            <div
              key={i}
              className="relative aspect-square rounded-full flex items-center justify-center overflow-visible"
              style={{
                backgroundColor: isRewardSlot
                  ? `${palette.accent}15`
                  : palette.slotBg,
                border: `1.5px ${isRewardSlot ? "solid" : "dashed"} ${
                  isRewardSlot ? palette.accent : palette.slotBorder
                }`,
              }}
            >
              {/* Filled stamp (non-reward slots, or reward slot once earned) */}
              {filled && !isLanding && !isRewardSlot && (
                <div
                  className="w-full h-full rounded-full flex items-center justify-center animate-scale-in"
                  style={{
                    backgroundColor: `${palette.accent}25`,
                    border: `1.5px solid ${palette.accent}`,
                  }}
                >
                  <Stamp
                    className="h-3.5 w-3.5"
                    style={{ color: palette.accent }}
                  />
                </div>
              )}
              {/* Stamp drop animation */}
              {isLanding && (
                <div
                  className="absolute inset-0 rounded-full flex items-center justify-center"
                  style={{
                    backgroundColor: `${palette.accent}25`,
                    border: `1.5px solid ${palette.accent}`,
                    animation: "stamp-drop 0.7s cubic-bezier(0.5, 1.6, 0.4, 1) forwards",
                  }}
                >
                  {isRewardSlot ? (
                    <Gift className="h-4 w-4" style={{ color: palette.accent }} />
                  ) : (
                    <Stamp className="h-3.5 w-3.5" style={{ color: palette.accent }} />
                  )}
                  <Sparkles
                    className="absolute -top-1 -right-1 h-3 w-3 animate-ping"
                    style={{ color: palette.accent }}
                  />
                </div>
              )}
              {/* Reward slot: gift icon (locked if not yet, unlocked when filled) */}
              {isRewardSlot && !isLanding && (
                <div
                  className={`absolute inset-0 rounded-full flex items-center justify-center ${
                    rewardUnlocked ? "animate-scale-in" : ""
                  }`}
                  style={{
                    backgroundColor: rewardUnlocked
                      ? `${palette.accent}30`
                      : "transparent",
                  }}
                >
                  <Gift
                    className={`h-4 w-4 ${rewardUnlocked ? "" : "opacity-60"}`}
                    style={{ color: palette.accent }}
                  />
                  {rewardUnlocked && (
                    <Sparkles
                      className="absolute -top-1 -right-1 h-3 w-3 animate-ping"
                      style={{ color: palette.accent }}
                    />
                  )}
                </div>
              )}
              <span
                className="absolute -bottom-3 text-[8px] opacity-40"
                style={{ fontFamily: palette.bodyFont }}
              >
                {isRewardSlot ? "🎁" : i + 1}
              </span>
            </div>
          );
        })}
      </div>

      {/* Footer status */}
      <div className="text-center mt-4">
        {state.rewardEarned ? (
          <p
            className="text-sm font-bold"
            style={{ fontFamily: palette.font, color: palette.accent }}
          >
            🎉 Reward Unlocked: {state.rewardLabel}
          </p>
        ) : isEmpty ? (
          <div className="space-y-1">
            <p
              className="text-sm font-semibold"
              style={{ fontFamily: palette.font, color: palette.text }}
            >
              No stamps yet
            </p>
            <p
              className="text-xs opacity-70"
              style={{ fontFamily: palette.bodyFont, color: palette.text }}
            >
              Start collecting — earn{" "}
              <span style={{ color: palette.accent, fontWeight: 600 }}>
                {state.rewardLabel}
              </span>{" "}
              after {state.stampsRequired} stamps
            </p>
          </div>
        ) : (
          <p
            className="text-xs"
            style={{ fontFamily: palette.bodyFont, color: palette.text }}
          >
            <span className="font-bold">
              {state.stampsRequired - state.newStamps}
            </span>{" "}
            more to unlock{" "}
            <span style={{ color: palette.accent, fontWeight: 600 }}>
              {state.rewardLabel}
            </span>
          </p>
        )}
      </div>

      <style>{`
        @keyframes stamp-drop {
          0% {
            transform: scale(3) translateY(-40px) rotate(-15deg);
            opacity: 0;
          }
          60% {
            transform: scale(1.3) translateY(0) rotate(5deg);
            opacity: 1;
          }
          100% {
            transform: scale(1) translateY(0) rotate(0deg);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
};

export default StampCardAnimation;
