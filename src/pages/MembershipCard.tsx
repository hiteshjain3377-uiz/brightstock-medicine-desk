import { readMembershipMinimums } from "@/lib/membership-plan-service";
import { useCurrency } from "@/hooks/useCurrency";
import { useEffect, useRef, useState, MouseEvent } from "react";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { useParams } from "react-router-dom";
import { motion, useMotionValue, useTransform, useSpring } from "framer-motion";
import { supabase } from "@/lib/supabase";
import { decodeCustomerId } from "@/lib/customer-id";
import { Crown, Gift, Percent, Cake, Sparkles, Loader2, AlertCircle, ShieldCheck, Trophy } from "lucide-react";
import bisionnLogoDark from "@/assets/bisionn-logo.png";

// Format birthday reward: if it's a bare number, append "% off" so customers
// see the exact offer (e.g. "20" → "20% off"). Otherwise render as-is.
const formatBirthdayReward = (raw: string | null | undefined): string => {
  if (!raw) return "";
  const trimmed = String(raw).trim();
  if (!trimmed) return "";
  // Already contains a % symbol or non-numeric description — leave alone.
  if (/%/.test(trimmed)) return trimmed;
  const numericMatch = trimmed.match(/^(\d+(?:\.\d+)?)$/);
  if (numericMatch) return `${numericMatch[1]}% off on your birthday`;
  // Starts with a number followed by text (e.g. "20 off") — insert % after number
  const leading = trimmed.match(/^(\d+(?:\.\d+)?)(\s*)(.*)$/);
  if (leading && !/^off|free|rs|inr|₹|\$/i.test(leading[3])) {
    return `${leading[1]}%${leading[2] || " "}${leading[3]}`.trim();
  }
  if (leading) return `${leading[1]}% ${leading[3]}`.trim();
  return trimmed;
};

interface Data {
  storeName: string;
  storeLogo: string | null;
  customerName: string;
  customerPhone: string;
  tier: "bronze" | "silver" | "gold";
  endDate: string | null;
  startDate: string | null;
  plan: {
    special_discount_percentage: number;
    members_only_offer: string | null;
    birthday_reward: string | null;
    duration_months: number;
    price: number;
    min_order_value: number | null;
  } | null;
}

const TIER_CONFIG: Record<"bronze" | "silver" | "gold", { title: string; base: string; gradient: string; border: string; accent: string; icon: typeof ShieldCheck }> = {
  bronze: { title: "Bronze Member", base: "bg-[#8b4513]", gradient: "from-[#8b4513] via-[#cd7f32] to-[#8b4513]", border: "border-[#a0522d]/30", accent: "text-[#ffd700]", icon: ShieldCheck },
  silver: { title: "Silver Member", base: "bg-[#707070]", gradient: "from-[#707070] via-[#c0c0c0] to-[#707070]", border: "border-[#808080]/30", accent: "text-[#e8e8e8]", icon: Sparkles },
  gold:   { title: "Gold Member",   base: "bg-[#b8860b]", gradient: "from-[#b8860b] via-[#ffd700] to-[#b8860b]", border: "border-[#daa520]/30", accent: "text-[#fff8dc]", icon: Trophy },
};

interface CardVisualProps {
  storeName: string;
  storeLogo: string | null;
  name: string;
  cardNumber: string;
  memberSince: string;
  tier: "bronze" | "silver" | "gold";
}

function MembershipCardVisual({ storeName, storeLogo, name, cardNumber, memberSince, tier }: CardVisualProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(useTransform(y, [0.5, -0.5], [-12, 12]), { stiffness: 150, damping: 20 });
  const rotateY = useSpring(useTransform(x, [-0.5, 0.5], [-12, 12]), { stiffness: 150, damping: 20 });
  const shineX = useTransform(x, [-0.5, 0.5], ["0%", "100%"]);
  const shineY = useTransform(y, [-0.5, 0.5], ["0%", "100%"]);
  const shineBg = useTransform([shineX, shineY], ([sx, sy]: any) =>
    `radial-gradient(circle at ${sx} ${sy}, rgba(255,255,255,0.25) 0%, transparent 60%)`
  );

  const config = TIER_CONFIG[tier];
  const Icon = config.icon;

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

  return (
    <div style={{ perspective: 1200 }}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className={`relative w-full aspect-[1.6/1] rounded-2xl overflow-hidden shadow-2xl border ${config.border} ${config.base}`}
      >
        <div className={`absolute inset-0 bg-gradient-to-br ${config.gradient}`} />
        <div className="absolute inset-0 opacity-10 mix-blend-overlay bg-black/30 pointer-events-none" />
        <motion.div className="absolute inset-0 pointer-events-none" style={{ background: shineBg as any }} />

        <div className="relative z-10 h-full p-5 sm:p-7 flex flex-col justify-between text-white">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {storeLogo ? (
                <div className="w-11 h-11 rounded-lg bg-white/95 flex items-center justify-center overflow-hidden shrink-0">
                  <img src={storeLogo} alt={storeName} className="max-w-[85%] max-h-[85%] object-contain" />
                </div>
              ) : (
                <div className="w-11 h-11 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Crown className="w-5 h-5" />
                </div>
              )}
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] opacity-80 font-semibold">{storeName}</p>
                <p className="text-base sm:text-lg font-bold tracking-tight">{config.title}</p>
              </div>
            </div>
            <Icon className={`w-9 h-9 sm:w-11 sm:h-11 ${config.accent} drop-shadow-lg opacity-90`} />
          </div>

          {/* Footer */}
          <div className="flex flex-col gap-3">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] opacity-70 font-bold">Card Holder</p>
                <p className="text-base sm:text-xl font-bold uppercase tracking-wide">{name}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] uppercase tracking-[0.2em] opacity-70 font-bold">Valid Since</p>
                <p className="text-sm sm:text-base font-bold">{memberSince}</p>
              </div>
            </div>
            <div className="pt-3 border-t border-white/20 flex items-center justify-between">
              <div>
                <p className="text-[9px] uppercase tracking-[0.2em] opacity-60 font-bold">Member ID</p>
                <p className="text-xs sm:text-sm font-mono font-bold tracking-widest">{cardNumber}</p>
              </div>
              <div className="flex gap-[2px] items-end bg-white/95 p-1.5 rounded-sm">
                {[2, 4, 1, 3, 2, 5, 2, 1, 4, 2, 3].map((h, i) => (
                  <div key={i} className="w-[1.5px] bg-black" style={{ height: `${h * 3 + 8}px` }} />
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-white/10 blur-2xl pointer-events-none" />
      </motion.div>
    </div>
  );
}

const MembershipCard = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const [currencyStoreId, setCurrencyStoreId] = useState("");
  const cs = useCurrency(currencyStoreId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    document.title = "My Membership Card";
    const load = async () => {
      const decoded = customerId ? decodeCustomerId(customerId) : null;
      if (!decoded) {
        setError("Invalid membership link.");
        setLoading(false);
        return;
      }
      const { storeId, phone } = decoded;
      setCurrencyStoreId(storeId);
      try {
        const [storeRes, memRes] = await Promise.all([
          supabase.from("medico_stores").select("name, logo_url").eq("id", storeId).maybeSingle(),
          getGroupLoyalty(storeId, phone)
            .then((g) => ({ data: g.membership }))
            .catch(() => ({ data: null as any })),
        ]);
        if (!storeRes.data) {
          setError("Store not found.");
          setLoading(false);
          return;
        }
        if (!memRes.data) {
          setError("No active membership found for this number.");
          setLoading(false);
          return;
        }
        const planRes = await (supabase as any)
          .from("medico_membership_plans")
          .select("*")
          .eq("store_id", storeId)
          .eq("tier", memRes.data.tier)
          .maybeSingle();

        const minimums = await readMembershipMinimums(storeId);
        setData({
          storeName: storeRes.data.name,
          storeLogo: storeRes.data.logo_url,
          customerName: memRes.data.customer_name || "Valued Member",
          customerPhone: phone,
          tier: memRes.data.tier,
          endDate: memRes.data.end_date,
          startDate: memRes.data.start_date,
          plan: planRes.data
            ? {
                special_discount_percentage: Number(planRes.data.special_discount_percentage) || 0,
                members_only_offer: planRes.data.members_only_offer,
                birthday_reward: planRes.data.birthday_reward,
                duration_months: planRes.data.duration_months,
                price: Number(planRes.data.price) || 0,
                min_order_value: minimums[memRes.data.tier as "bronze" | "silver" | "gold"] ?? null,
              }
            : null,
        });
      } catch (e) {
        console.error(e);
        setError("Could not load your membership card.");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [customerId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <div className="max-w-md w-full rounded-2xl border border-border bg-card p-8 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-primary mx-auto" />
          <h1 className="text-xl font-bold">Card Unavailable</h1>
          <p className="text-sm text-muted-foreground">{error || "Unknown error"}</p>
        </div>
      </div>
    );
  }

  const memberSince = data.startDate
    ? new Date(data.startDate).getFullYear().toString()
    : new Date().getFullYear().toString();
  const expiry = data.endDate ? new Date(data.endDate).toLocaleDateString() : "—";

  return (
    <div className="min-h-screen p-4 sm:p-6 flex items-center justify-center bg-muted/30">
      <main className="w-full max-w-lg mx-auto space-y-5">
        <MembershipCardVisual
          storeName={data.storeName}
          storeLogo={data.storeLogo}
          name={data.customerName}
          cardNumber={`MEM-${data.customerPhone.slice(-6)}`}
          memberSince={memberSince}
          tier={data.tier}
        />

        <div className="rounded-2xl border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Your Benefits</h2>
            <span className="text-xs text-muted-foreground">Valid until {expiry}</span>
          </div>
          <div className="space-y-3">
            {data.plan && data.plan.special_discount_percentage > 0 && (
              <div className="flex gap-3 p-3 rounded-lg border bg-emerald-50 border-emerald-200">
                <Percent className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Special Discount</p>
                  <p className="text-sm text-muted-foreground">
                    {data.plan.special_discount_percentage}% off{data.plan.min_order_value ? ` on bills of ${cs}${data.plan.min_order_value.toFixed(2)} or more` : " on every bill"}
                  </p>
                </div>
              </div>
            )}
            {data.plan?.members_only_offer && (
              <div className="flex gap-3 p-3 rounded-lg border bg-purple-50 border-purple-200">
                <Gift className="w-5 h-5 text-purple-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Members-only Offer</p>
                  <p className="text-sm text-muted-foreground">{data.plan.members_only_offer}</p>
                </div>
              </div>
            )}
            {data.plan?.birthday_reward && (
              <div className="flex gap-3 p-3 rounded-lg border bg-pink-50 border-pink-200">
                <Cake className="w-5 h-5 text-pink-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-sm">Birthday Reward</p>
                  <p className="text-sm text-muted-foreground">{formatBirthdayReward(data.plan.birthday_reward)}{data.plan.min_order_value ? ` on bills of ${cs}${data.plan.min_order_value.toFixed(2)} or more` : ""}</p>
                </div>
              </div>
            )}
            {!data.plan && (
              <p className="text-sm text-muted-foreground text-center py-4">
                Show this card at the store to enjoy your member benefits.
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-center pt-2">
          <a
            href="http://bleuaiofficial.in/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-col items-center justify-center gap-1.5 opacity-80 hover:opacity-100 transition-opacity text-muted-foreground"
          >
            <img
              src={bisionnLogoDark}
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

export default MembershipCard;
