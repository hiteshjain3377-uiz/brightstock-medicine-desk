import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { decodeCustomerId } from "@/lib/customer-id";
import { Crown, Gift, Percent, Cake, Sparkles, Loader2, AlertCircle } from "lucide-react";

interface Data {
  storeName: string;
  storeLogo: string | null;
  customerName: string;
  customerPhone: string;
  tier: "bronze" | "silver" | "gold";
  endDate: string | null;
  plan: {
    special_discount_percentage: number;
    members_only_offer: string | null;
    birthday_reward: string | null;
    duration_months: number;
    price: number;
  } | null;
}

const TIER_GRADIENT: Record<string, string> = {
  bronze: "from-amber-700 via-amber-500 to-amber-300",
  silver: "from-slate-500 via-slate-300 to-slate-100",
  gold: "from-yellow-600 via-yellow-400 to-yellow-200",
};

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

  const expiry = data.endDate ? new Date(data.endDate).toLocaleDateString() : "—";

  return (
    <div className="min-h-screen p-4 sm:p-6 flex items-center justify-center bg-muted/30">
      <main className="w-full max-w-md mx-auto space-y-4">
        <header className="text-center space-y-2">
          {data.storeLogo && (
            <div className="mx-auto w-20 h-20 rounded-full bg-white shadow-md flex items-center justify-center overflow-hidden border">
              <img src={data.storeLogo} alt={data.storeName} className="max-w-[85%] max-h-[85%] object-contain" />
            </div>
          )}
          <h1 className="text-2xl font-bold">{data.storeName}</h1>
          <p className="text-sm text-muted-foreground">Your E-Membership Card</p>
        </header>

        <div className="rounded-2xl overflow-hidden shadow-xl">
          <div className={`bg-gradient-to-br ${TIER_GRADIENT[data.tier]} p-6 text-white`}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Crown className="w-6 h-6" />
                <span className="text-xs uppercase tracking-widest opacity-90">Member</span>
              </div>
              <span className="text-xs uppercase tracking-widest font-bold opacity-95 capitalize">
                {data.tier} Tier
              </span>
            </div>
            <div className="mt-8">
              <p className="text-xs uppercase tracking-wider opacity-80">Cardholder</p>
              <p className="text-2xl font-bold">{data.customerName}</p>
              <p className="text-sm opacity-90">+91 {data.customerPhone}</p>
            </div>
            <div className="mt-6 flex items-end justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-wider opacity-80">Valid Until</p>
                <p className="text-sm font-semibold">{expiry}</p>
              </div>
              <Sparkles className="w-8 h-8 opacity-90" />
            </div>
          </div>

          <div className="bg-card p-5 space-y-4 border-t">
            <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Your Benefits</h2>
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
        </div>
      </main>
    </div>
  );
};

export default MembershipCard;
