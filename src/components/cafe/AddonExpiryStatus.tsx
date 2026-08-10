import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Package, AlertTriangle, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { format, differenceInDays } from "date-fns";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from "recharts";

interface AddonExpiryStatusProps {
  storeId: string;
}

interface AddonSub {
  addon_key: AddonKey;
  start_date: string | null;
  end_date: string | null;
  payment_status: string;
}

interface ChartRow {
  key: AddonKey;
  name: string;
  daysLeft: number;
  totalDays: number;
  endDate: string | null;
  status: "active" | "expiring" | "expired";
}

const nameFor = (key: AddonKey) =>
  ADDON_CATALOG.find((a) => a.key === key)?.name || key;

const statusColor = (s: ChartRow["status"]) => {
  if (s === "expired") return "hsl(var(--destructive))";
  if (s === "expiring") return "hsl(45 93% 47%)"; // yellow
  return "hsl(var(--primary))";
};

export const AddonExpiryStatus = ({ storeId }: AddonExpiryStatusProps) => {
  const navigate = useNavigate();
  const [rows, setRows] = useState<ChartRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      const { data } = await supabase
        .from("SALEzy_store_addon_subscriptions")
        .select("addon_key, start_date, end_date, payment_status")
        .eq("store_id", storeId)
        .in("payment_status", ["completed", "paid"]);

      if (cancelled) return;

      const now = new Date();
      // Keep latest end_date per addon_key
      const byKey = new Map<AddonKey, AddonSub>();
      (data || []).forEach((s: any) => {
        const existing = byKey.get(s.addon_key);
        if (!existing) byKey.set(s.addon_key, s);
        else {
          const a = existing.end_date ? new Date(existing.end_date).getTime() : Infinity;
          const b = s.end_date ? new Date(s.end_date).getTime() : Infinity;
          if (b > a) byKey.set(s.addon_key, s);
        }
      });

      const built: ChartRow[] = Array.from(byKey.values())
        .filter((s) => !!s.end_date)
        .map((s) => {
          const end = new Date(s.end_date!);
          const start = s.start_date ? new Date(s.start_date) : end;
          const totalDays = Math.max(1, differenceInDays(end, start));
          const daysLeft = differenceInDays(end, now);
          let status: ChartRow["status"] = "active";
          if (daysLeft <= 0) status = "expired";
          else if (daysLeft <= 30) status = "expiring";
          return {
            key: s.addon_key,
            name: nameFor(s.addon_key),
            daysLeft: Math.max(0, daysLeft),
            totalDays,
            endDate: s.end_date,
            status,
          };
        })
        .sort((a, b) => a.daysLeft - b.daysLeft);

      setRows(built);
      setIsLoading(false);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [storeId]);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="animate-pulse space-y-3">
            <div className="h-4 bg-muted rounded w-1/3" />
            <div className="h-24 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  const anyExpiring = rows.some((r) => r.status !== "active");
  const hasAny = rows.length > 0;

  return (
    <Card className={anyExpiring ? "border-destructive/40" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Package className="w-5 h-5" /> Add-on Expiry Overview
          </CardTitle>
          {hasAny && (
            <Badge variant={anyExpiring ? "destructive" : "default"}>
              {rows.length} active
            </Badge>
          )}
        </div>
        <CardDescription>
          Days remaining for each add-on subscription on this store.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {hasAny ? (
          <>
            <div style={{ width: "100%", height: Math.max(140, rows.length * 56) }}>
              <ResponsiveContainer>
                <BarChart
                  data={rows}
                  layout="vertical"
                  margin={{ top: 8, right: 48, left: 8, bottom: 8 }}
                  barCategoryGap={14}
                >
                  <XAxis
                    type="number"
                    domain={[0, (dataMax: number) => Math.max(30, dataMax)]}
                    tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                    tickFormatter={(v) => `${v}d`}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={140}
                    tick={{ fontSize: 12, fill: "hsl(var(--foreground))" }}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                    contentStyle={{
                      backgroundColor: "hsl(var(--card))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    formatter={(value: any, _name: any, item: any) => {
                      const r: ChartRow = item.payload;
                      return [
                        `${value} days left${r.endDate ? ` • ends ${format(new Date(r.endDate), "dd MMM yyyy")}` : ""}`,
                        r.name,
                      ];
                    }}
                  />
                  <Bar dataKey="daysLeft" radius={[6, 6, 6, 6]}>
                    {rows.map((r) => (
                      <Cell key={r.key} fill={statusColor(r.status)} />
                    ))}
                    <LabelList
                      dataKey="daysLeft"
                      position="right"
                      formatter={(v: number) => (v <= 0 ? "Expired" : `${v}d`)}
                      style={{ fontSize: 11, fill: "hsl(var(--foreground))", fontWeight: 600 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {rows.map((r) => (
                <div
                  key={r.key}
                  className="flex items-center justify-between px-3 py-2 rounded-md bg-muted/40 border border-border/50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: statusColor(r.status) }}
                    />
                    <span className="text-sm font-medium truncate">{r.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {r.endDate ? format(new Date(r.endDate), "dd MMM yyyy") : "—"}
                  </span>
                </div>
              ))}
            </div>

            {anyExpiring && (
              <div className="flex items-start gap-3 p-3 bg-destructive/10 border border-destructive/30 rounded-lg">
                <AlertTriangle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-medium text-destructive">
                    Some add-ons are expiring or expired
                  </p>
                  <p className="text-muted-foreground">
                    Renew now to keep these modules unlocked for your store.
                  </p>
                </div>
              </div>
            )}

            <Button
              onClick={() => navigate(`/checkout/addons?storeId=${storeId}`)}
              className="w-full"
              variant={anyExpiring ? "destructive" : "default"}
            >
              Manage Add-ons
            </Button>
          </>
        ) : (
          <div className="text-center py-6 space-y-3">
            <Sparkles className="w-8 h-8 text-muted-foreground mx-auto" />
            <p className="text-muted-foreground text-sm">
              No active add-ons. Unlock WhatsApp Billing, Loyalty, Membership and more.
            </p>
            <Button onClick={() => navigate("/addons")} variant="outline">
              Browse Add-ons
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AddonExpiryStatus;
