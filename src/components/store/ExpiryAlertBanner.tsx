import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, Clock } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { differenceInDays, format } from "date-fns";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";

interface Props {
  storeId: string;
  thresholdDays?: number;
  demo?: boolean;
}

interface ExpiringItem {
  label: string;
  daysLeft: number;
  endDate: string;
  kind: "subscription" | "addon";
}

const nameFor = (key: string) =>
  ADDON_CATALOG.find((a) => a.key === (key as AddonKey))?.name || key;

export const ExpiryAlertBanner = ({ storeId, thresholdDays = 30, demo = false }: Props) => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ExpiringItem[]>([]);

  useEffect(() => {
    if (demo) {
      const today = new Date();
      const plus = (d: number) => new Date(today.getTime() + d * 86400000).toISOString();
      setItems([
        { label: "Subscription Plan", daysLeft: 22, endDate: plus(22), kind: "subscription" },
        { label: "WhatsApp Billing", daysLeft: 9, endDate: plus(9), kind: "addon" },
        { label: "Loyalty Card", daysLeft: 0, endDate: plus(0), kind: "addon" },
      ]);
      return;
    }
    let cancelled = false;
    const load = async () => {
      const now = new Date();
      const results: ExpiringItem[] = [];

      // Subscription
      const { data: subs } = await supabase
        .from("salezy_store_subscriptions")
        .select("plan_type, end_date, payment_status")
        .eq("store_id", storeId)
        .order("created_at", { ascending: false });
      const activeSub = (subs || []).find(
        (s: any) => !s.end_date || new Date(s.end_date) > now,
      );
      if (activeSub?.end_date) {
        const daysLeft = differenceInDays(new Date(activeSub.end_date), now);
        if (daysLeft <= thresholdDays) {
          results.push({
            label: "Subscription Plan",
            daysLeft: Math.max(0, daysLeft),
            endDate: activeSub.end_date,
            kind: "subscription",
          });
        }
      }

      // Add-ons (latest end_date per key)
      const { data: addons } = await supabase
        .from("salezy_store_addon_subscriptions")
        .select("addon_key, end_date, payment_status")
        .eq("store_id", storeId)
        .in("payment_status", ["completed", "paid"]);

      const byKey = new Map<string, string>();
      (addons || []).forEach((a: any) => {
        if (!a.end_date) return;
        const prev = byKey.get(a.addon_key);
        if (!prev || new Date(a.end_date) > new Date(prev)) {
          byKey.set(a.addon_key, a.end_date);
        }
      });
      byKey.forEach((endDate, key) => {
        const daysLeft = differenceInDays(new Date(endDate), now);
        if (daysLeft <= thresholdDays) {
          results.push({
            label: nameFor(key),
            daysLeft: Math.max(0, daysLeft),
            endDate,
            kind: "addon",
          });
        }
      });

      if (!cancelled) {
        setItems(results.sort((a, b) => a.daysLeft - b.daysLeft));
      }
    };
    load();

    const channel = supabase
      .channel(`expiry-banner-${storeId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "salezy_store_subscriptions", filter: `store_id=eq.${storeId}` },
        () => load(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "salezy_store_addon_subscriptions", filter: `store_id=eq.${storeId}` },
        () => load(),
      )
      .subscribe();

    const tick = setInterval(load, 60000);
    const onVisible = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [storeId, thresholdDays, demo]);

  if (items.length === 0) return null;

  const hasExpired = items.some((i) => i.daysLeft <= 0);

  return (
    <Alert variant="default" className="border-destructive/50 bg-destructive/5 lg:border-primary/50 lg:bg-primary/5">
      <AlertTriangle className="h-5 w-5" />
      <AlertTitle className="min-w-0 leading-snug lg:leading-none">
        {hasExpired
          ? "Action needed — some plans have expired"
          : `${items.length} plan${items.length > 1 ? "s" : ""} expiring soon`}
      </AlertTitle>
      <AlertDescription>
        <div className="mt-2 space-y-1.5">
          {items.map((i) => (
            <div
              key={`${i.kind}-${i.label}`}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 text-sm lg:flex lg:items-center lg:justify-between"
            >
              <span className="flex min-w-0 items-start gap-2 lg:items-center">
                <Clock className="mt-0.5 w-3.5 h-3.5 shrink-0 lg:mt-0" />
                <span className="min-w-0 lg:flex lg:items-center lg:gap-2">
                  <span className="block break-words font-medium">{i.label}</span>
                  <span className="block text-xs text-muted-foreground lg:text-sm">
                    <span className="hidden lg:inline">· </span>ends <span className="whitespace-nowrap">{format(new Date(i.endDate), "dd MMM yyyy")}</span>
                  </span>
                </span>
              </span>
              <span
                className={`font-semibold whitespace-nowrap ${
                  i.daysLeft <= 0
                    ? "text-destructive lg:text-primary"
                    : i.daysLeft <= 7
                      ? "text-destructive lg:text-primary"
                      : "text-subscription-warning-text"
                }`}
              >
                {i.daysLeft <= 0 ? "Expired" : `${i.daysLeft} days left`}
              </span>
            </div>
          ))}
        </div>
        <Button
          size="sm"
          variant="default"
          className="mt-3 max-lg:bg-destructive max-lg:text-destructive-foreground max-lg:hover:bg-destructive/90"
          onClick={() => {
            const onlyAddons = items.length > 0 && items.every((i) => i.kind === "addon");
            if (onlyAddons) {
              navigate(`/checkout/addons?storeId=${storeId}`);
            } else {
              navigate("/subscription");
            }
          }}
        >
          Renew Now
        </Button>
      </AlertDescription>
    </Alert>
  );
};

export default ExpiryAlertBanner;
