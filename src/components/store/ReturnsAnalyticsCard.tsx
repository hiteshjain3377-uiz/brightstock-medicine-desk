import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Undo2 } from "lucide-react";

interface Props {
  storeId: string;
  revenue: { today: number; week: number; month: number; year: number };
  todayStart: string;
  weekStart: string;
  formatCurrency: (n: number) => string;
}

/** Refunds from customer returns, shown alongside gross revenue → net sales. */
export function ReturnsAnalyticsCard({ storeId, revenue, todayStart, weekStart, formatCurrency }: Props) {
  const [r, setR] = useState({ today: 0, week: 0, month: 0, year: 0, count: 0, restocked: 0, discarded: 0 });

  useEffect(() => {
    if (!storeId) return;
    const now = new Date();
    const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    (supabase as any).from("medico_customer_returns")
      .select("refund_amount, quantity, restocked, created_at, return_group_id")
      .eq("store_id", storeId).gte("created_at", yearStart)
      .then(({ data }: any) => {
        const out = { today: 0, week: 0, month: 0, year: 0, count: 0, restocked: 0, discarded: 0 };
        const groups = new Set<string>();
        (data || []).forEach((x: any) => {
          const t = new Date(x.created_at).getTime();
          const a = Number(x.refund_amount) || 0;
          out.year += a;
          if (t >= monthStart) out.month += a;
          if (todayStart && t >= new Date(todayStart).getTime()) out.today += a;
          if (weekStart && t >= new Date(weekStart).getTime()) out.week += a;
          if (x.restocked) out.restocked += Number(x.quantity) || 0; else out.discarded += Number(x.quantity) || 0;
          groups.add(x.return_group_id || x.created_at);
        });
        out.count = groups.size;
        setR(out);
      }, () => {});
  }, [storeId, todayStart, weekStart]);

  if (r.count === 0) return null;
  const rows: [string, number, number][] = [
    ["Today", revenue.today, r.today],
    ["This Week", revenue.week, r.week],
    ["This Month", revenue.month, r.month],
    ["This Year", revenue.year, r.year],
  ];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
          <Undo2 className="w-4 h-4" /> Customer Returns & Net Sales
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {rows.map(([label, gross, refund]) => (
            <div key={label} className="rounded-md border border-border p-3">
              <div className="text-xs text-muted-foreground">{label}</div>
              <div className="text-lg font-bold">{formatCurrency(gross - refund)}</div>
              <div className="text-[11px] text-muted-foreground">Gross {formatCurrency(gross)} · Refunds {formatCurrency(refund)}</div>
            </div>
          ))}
        </div>
        <div className="text-xs text-muted-foreground mt-3">
          {r.count} return{r.count === 1 ? "" : "s"} this year · {r.restocked} unit(s) back in stock · {r.discarded} unit(s) discarded
        </div>
      </CardContent>
    </Card>
  );
}
