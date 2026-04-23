import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { decodeCustomerId } from "@/lib/customer-id";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stamp, Sparkles, Gift, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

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
}

const LoyaltyCard = () => {
  const { customerId } = useParams<{ customerId: string }>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<LoyaltyData | null>(null);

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
            .select("name, logo_url, slug, menu_logo_url")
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

        setData({
          storeName: storeRes.data.name,
          storeLogo: storeRes.data.menu_logo_url || storeRes.data.logo_url,
          storeSlug: storeRes.data.slug,
          customerName,
          customerPhone: phone,
          stamps: Number(stampsRes.data?.stamps) || 0,
          stampsRequired: Number(s.stamps_required) || 10,
          rewardLabel: label,
          rewardType: s.reward_type || "flat",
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
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-8 pb-6 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-destructive mx-auto" />
            <h1 className="text-xl font-bold">Card Unavailable</h1>
            <p className="text-sm text-muted-foreground">{error || "Unknown error"}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const remaining = Math.max(data.stampsRequired - data.stamps, 0);
  const progress = Math.min((data.stamps / data.stampsRequired) * 100, 100);
  const ready = remaining === 0 && data.stamps > 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 p-4 sm:p-6 flex items-center justify-center">
      <main className="w-full max-w-md mx-auto space-y-4">
        <header className="text-center space-y-2">
          {data.storeLogo ? (
            <img
              src={data.storeLogo}
              alt={`${data.storeName} logo`}
              className="w-16 h-16 rounded-full mx-auto object-cover border-2 border-primary/30 shadow-md"
            />
          ) : (
            <div className="w-16 h-16 rounded-full mx-auto bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-8 h-8 text-primary" />
            </div>
          )}
          <h1 className="text-2xl font-bold">{data.storeName}</h1>
          <p className="text-sm text-muted-foreground">Your Personal Loyalty Card</p>
        </header>

        <Card className="overflow-hidden border-primary/20 shadow-xl">
          <div className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider opacity-80">Cardholder</p>
                <p className="text-lg font-semibold">{data.customerName}</p>
                <p className="text-xs opacity-80">+91 {data.customerPhone}</p>
              </div>
              <div className="text-right">
                <p className="text-xs uppercase tracking-wider opacity-80">Stamps</p>
                <p className="text-3xl font-bold">
                  {data.stamps}
                  <span className="text-base opacity-80">/{data.stampsRequired}</span>
                </p>
              </div>
            </div>
          </div>

          <CardContent className="p-5 space-y-5">
            {/* Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Progress</span>
                <span>{Math.round(progress)}%</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-primary to-accent transition-all"
                  style={{ width: `${progress}%` }}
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
                return (
                  <div
                    key={i}
                    className={`aspect-square rounded-full flex items-center justify-center border-2 transition-all ${
                      filled
                        ? isReward
                          ? "bg-gradient-to-br from-amber-400 to-orange-500 border-amber-500 text-white shadow-md"
                          : "bg-primary/15 border-primary text-primary"
                        : isReward
                          ? "border-dashed border-amber-400 text-amber-500/60"
                          : "border-dashed border-muted-foreground/30 text-muted-foreground/40"
                    }`}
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
              className={`rounded-xl p-4 text-center space-y-1 ${
                ready
                  ? "bg-amber-500/15 border border-amber-500/40"
                  : "bg-primary/10 border border-primary/20"
              }`}
            >
              {ready ? (
                <>
                  <Gift className="w-6 h-6 mx-auto text-amber-600" />
                  <p className="font-bold text-amber-700">Reward Ready! 🎉</p>
                  <p className="text-sm text-foreground">
                    Visit us to claim <span className="font-semibold">{data.rewardLabel}</span>
                  </p>
                </>
              ) : data.stamps === 0 ? (
                <>
                  <Sparkles className="w-6 h-6 mx-auto text-primary" />
                  <p className="font-semibold">Start Earning Stamps</p>
                  <p className="text-sm text-muted-foreground">
                    Collect {data.stampsRequired} stamps to unlock {data.rewardLabel}
                  </p>
                </>
              ) : (
                <>
                  <Stamp className="w-6 h-6 mx-auto text-primary" />
                  <p className="font-semibold">
                    {remaining} more {remaining === 1 ? "stamp" : "stamps"} to go!
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Reward: <span className="font-medium">{data.rewardLabel}</span>
                  </p>
                </>
              )}
            </div>

            {data.storeSlug && (
              <Button
                asChild
                className="w-full"
                variant={ready ? "default" : "outline"}
              >
                <a href={`/menu/${data.storeSlug}`}>
                  {ready ? "Claim Your Reward" : "Order & Earn Stamps"}
                </a>
              </Button>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-muted-foreground">
          Powered by <span className="font-semibold">MENUfy</span> · Loyalty made simple
        </p>
      </main>
    </div>
  );
};

export default LoyaltyCard;
