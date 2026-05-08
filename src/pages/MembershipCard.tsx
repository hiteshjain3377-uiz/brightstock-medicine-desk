import { useEffect, useRef, useState, MouseEvent } from "react";
import { useParams } from "react-router-dom";
import { motion, useMotionValue, useTransform, useSpring } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { decodeCustomerId } from "@/lib/customer-id";
import { Crown, Gift, Percent, Cake, Sparkles, Loader2, AlertCircle, ShieldCheck, Trophy } from "lucide-react";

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

  const filled = TIER_RANK[tier] ?? 3;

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
        className="relative w-full aspect-[1.6/1] rounded-2xl overflow-hidden shadow-2xl"
      >
        {/* Background */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0f2c] via-[#1a1f4a] to-[#0a0f2c]" />
        {/* Noise */}
        <div
          className="absolute inset-0 opacity-[0.08] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
          }}
        />
        {/* Dynamic shine */}
        <motion.div className="absolute inset-0 pointer-events-none" style={{ background: shineBg as any }} />

        {/* Content */}
        <div className="relative z-10 h-full p-5 sm:p-6 flex flex-col justify-between text-white">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              {storeLogo ? (
                <div className="w-10 h-10 rounded-lg bg-white/95 flex items-center justify-center overflow-hidden">
                  <img src={storeLogo} alt={storeName} className="max-w-[85%] max-h-[85%] object-contain" />
                </div>
              ) : (
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
                  <Crown className="w-5 h-5" />
                </div>
              )}
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] opacity-70">{storeName}</p>
                <p className="text-sm font-semibold">Membership Card</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.2em] opacity-70">Validated</p>
              <p className="text-xs font-mono opacity-90">{cardNumber}</p>
            </div>
          </div>

          {/* Tier dots */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2 my-2">
            {[...Array(10)].map((_, i) => (
              <div key={i} className="flex flex-col items-center gap-1 flex-1">
                <div
                  className={`w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center border ${
                    i === 9
                      ? "bg-amber-400/20 border-amber-300/60"
                      : i < filled
                      ? "bg-amber-400 border-amber-300"
                      : "bg-white/5 border-white/20"
                  }`}
                >
                  {i === 9 ? (
                    <Gift className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-300" />
                  ) : i < filled ? (
                    <Check className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0a0f2c]" />
                  ) : null}
                </div>
                <span className="text-[8px] opacity-50">{String(i + 1).padStart(2, "0")}</span>
              </div>
            ))}
          </div>

          {/* Footer */}
          <div className="flex items-end justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] opacity-70">Card Holder</p>
              <p className="text-base sm:text-lg font-bold">{name}</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.2em] opacity-70 flex items-center gap-1 justify-end">
                <Sparkles className="w-3 h-3" /> {tier}
              </p>
              <p className="text-xs font-semibold opacity-90">EST. {memberSince}</p>
            </div>
          </div>
        </div>

        {/* Decorative corner */}
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-amber-400/10 blur-2xl pointer-events-none" />
      </motion.div>
    </div>
  );
}

const MembershipCard = () => {
  const { customerId } = useParams<{ customerId: string }>();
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
      try {
        const [storeRes, memRes] = await Promise.all([
          supabase.from("stores").select("name, logo_url").eq("id", storeId).maybeSingle(),
          (supabase as any)
            .from("customer_memberships")
            .select("*")
            .eq("store_id", storeId)
            .eq("customer_phone", phone)
            .maybeSingle(),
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
          .from("membership_plans")
          .select("*")
          .eq("store_id", storeId)
          .eq("tier", memRes.data.tier)
          .maybeSingle();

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
          <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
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
          cardNumber={`#${data.customerPhone.slice(-6)}`}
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
                    {data.plan.special_discount_percentage}% off on every order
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
                  <p className="text-sm text-muted-foreground">{data.plan.birthday_reward}</p>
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
      </main>
    </div>
  );
};

export default MembershipCard;
