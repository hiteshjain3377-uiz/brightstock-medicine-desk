import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { Wallet, Smartphone, CreditCard, ShoppingBag, TrendingUp, Calendar, BookMarked, Receipt } from "lucide-react";
import { getBusinessDayRange, fetchStoreOperatingHours, getCurrentBusinessDate } from "@/lib/business-day";
import { CounterExpense, fetchCounterExpenses, groupExpensesBy, sumExpenses } from "@/lib/counter-expenses";

interface Props {
  storeId: string;
  counterName: string;
}

type Order = {
  id: string;
  total_amount: number;
  payment_method: string | null;
  created_at: string;
  status: string;
};

const RANGES = [
  { label: "Today", days: 0 },
  { label: "7 days", days: 6 },
  { label: "30 days", days: 29 },
];

export const CounterAnalytics = ({ storeId, counterName }: Props) => {
  const { isPro } = useSubscriptionTier(storeId);
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);
  const [rangeIdx, setRangeIdx] = useState(1);
  const [orders, setOrders] = useState<Order[]>([]);
  const [dues, setDues] = useState<{ due_amount: number }[]>([]);
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [storeHours, setStoreHours] = useState<{ catalogOpenTime: string | null; catalogCloseTime: string | null; resetTime: string | null }>({ catalogOpenTime: null, catalogCloseTime: null, resetTime: null });
  const [bdTick, setBdTick] = useState(0);
  const [expenses, setExpenses] = useState<CounterExpense[]>([]);

  useEffect(() => {
    if (!storeId) return;
    fetchStoreOperatingHours(supabase, storeId).then(setStoreHours);
  }, [storeId]);

  // Auto-refresh at the configured Refresh Time rollover.
  useEffect(() => {
    let lastBd = getCurrentBusinessDate(storeHours.resetTime);
    const id = setInterval(() => {
      const bd = getCurrentBusinessDate(storeHours.resetTime);
      if (bd !== lastBd) {
        lastBd = bd;
        setBdTick((t) => t + 1);
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [storeHours.resetTime]);

  const { from, to, fromDate, toDate } = useMemo(() => {
    const days = RANGES[rangeIdx].days;
    // Anchor window end to the current business day (per store Refresh Time),
    // and span `days` business days back so all per-day data resets together.
    const bdToday = getCurrentBusinessDate(storeHours.resetTime);
    const todayRange = getBusinessDayRange(bdToday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const startDate = new Date(`${bdToday}T00:00:00`);
    startDate.setDate(startDate.getDate() - days);
    const startBd = startDate.toISOString().slice(0, 10);
    const startRange = getBusinessDayRange(startBd, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    return { from: startRange.start, to: todayRange.end, fromDate: startBd, toDate: bdToday };
  }, [rangeIdx, storeHours.resetTime, storeHours.catalogOpenTime, storeHours.catalogCloseTime, bdTick]);

  useEffect(() => {
    if (!storeId || !counterName || !isPro) return;
    let cancelled = false;
    fetchCounterExpenses({ storeId, counterName, fromDate, toDate }).then((rows) => {
      if (!cancelled) setExpenses(rows);
    });
    return () => { cancelled = true; };
  }, [storeId, counterName, fromDate, toDate, isPro]);

  useEffect(() => {
    if (!isPro) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const [{ data: ord }, { data: due }, { data: rep }] = await Promise.all([
        (supabase as any)
          .from("salezy_orders")
          .select("id,total_amount,amount_paid,due_amount,payment_method,payment_status,created_at,status").neq("status", "deleted")
          .eq("store_id", storeId)
          .eq("counter_name", counterName)
          .in("payment_status", ["paid", "partial", "due"])
          .in("status", ["accepted", "completed", "preparing", "ready", "served"])
          .gte("created_at", from)
          .lt("created_at", to)
          .order("created_at", { ascending: false }),
        (supabase as any)
          .from("salezy_orders")
          .select("due_amount").neq("status", "deleted")
          .eq("store_id", storeId)
          .eq("counter_name", counterName)
          .gte("created_at", from)
          .lt("created_at", to)
          .gt("due_amount", 0),
        supabase
          .from("salezy_cash_register")
          .select("*")
          .eq("store_id", storeId)
          .eq("counter_name", counterName)
          .gte("date", from.slice(0, 10))
          .lte("date", to.slice(0, 10))
          .order("date", { ascending: false }),
      ]);
      if (cancelled) return;
      setOrders((ord || []) as Order[]);
      setDues((due || []) as any[]);
      setReports(rep || []);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [storeId, counterName, from, to, isPro]);

  const kpis = useMemo(() => {
    const k = { totalRevenue: 0, totalOrders: orders.length, cash: 0, upi: 0, card: 0, wallet: 0, avgTicket: 0 };
    orders.forEach((o: any) => {
      const status = (o.payment_status || "").toLowerCase();
      const total = Number(o.total_amount || 0);
      const paid = Number(o.amount_paid || 0);
      // Sales = full bill for paid/partial/due
      k.totalRevenue += total;
      // Payment-method split = amount actually collected
      const collected = status === "paid" ? total : status === "partial" ? paid : 0;
      switch (o.payment_method?.toLowerCase()) {
        case "cash": k.cash += collected; break;
        case "upi": k.upi += collected; break;
        case "card": k.card += collected; break;
        case "wallet": k.wallet += collected; break;
      }
    });
    k.avgTicket = k.totalOrders > 0 ? k.totalRevenue / k.totalOrders : 0;
    return k;
  }, [orders]);

  const dailyBreakdown = useMemo(() => {
    const map = new Map<string, { date: string; orders: number; revenue: number }>();
    orders.forEach((o) => {
      const d = o.created_at.slice(0, 10);
      const row = map.get(d) || { date: d, orders: 0, revenue: 0 };
      row.orders += 1;
      row.revenue += o.total_amount || 0;
      map.set(d, row);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [orders]);

  const money = (n: number) => `${cs}${n.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

  if (!isPro) return <p className="text-muted-foreground">Counter analytics requires a Pro subscription.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {RANGES.map((r, i) => (
          <Button key={r.label} size="sm" variant={i === rangeIdx ? "default" : "outline"} onClick={() => setRangeIdx(i)}>
            {r.label}
          </Button>
        ))}
        <Badge variant="outline" className="ml-auto">
          <Calendar className="w-3 h-3 mr-1" /> {counterName}
        </Badge>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card><CardContent className="pt-4 pb-3">
          <div className="flex items-center justify-between"><CurrencyIcon className="w-4 h-4 text-muted-foreground" /><TrendingUp className="w-4 h-4 text-green-600" /></div>
          <p className="text-2xl font-bold mt-2">{money(kpis.totalRevenue)}</p>
          <p className="text-xs text-muted-foreground">Total Revenue</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <ShoppingBag className="w-4 h-4 text-muted-foreground" />
          <p className="text-2xl font-bold mt-2">{kpis.totalOrders}</p>
          <p className="text-xs text-muted-foreground">Orders</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <CurrencyIcon className="w-4 h-4 text-muted-foreground" />
          <p className="text-2xl font-bold mt-2">{money(kpis.avgTicket)}</p>
          <p className="text-xs text-muted-foreground">Avg Ticket</p>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-3">
          <Wallet className="w-4 h-4 text-green-600" />
          <p className="text-2xl font-bold mt-2 text-green-600">{money(kpis.cash)}</p>
          <p className="text-xs text-muted-foreground">Cash Collected</p>
        </CardContent></Card>
        <Card className="border-orange-500/30"><CardContent className="pt-4 pb-3">
          <Receipt className="w-4 h-4 text-orange-600" />
          <p className="text-2xl font-bold mt-2 text-orange-600">{money(sumExpenses(expenses))}</p>
          <p className="text-xs text-muted-foreground">Cash Expenses · {expenses.length} entries</p>
        </CardContent></Card>
      </div>

      {expenses.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-base">Cash Expenses by Category</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {groupExpensesBy(expenses, "category").map((g) => (
              <div key={g.label} className="flex items-center justify-between p-3 rounded-lg bg-orange-500/10">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{g.label}</span>
                  <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">Cash</Badge>
                </div>
                <div className="text-right">
                  <p className="font-bold text-orange-700">{money(g.total)}</p>
                  <p className="text-xs text-muted-foreground">{g.count} entries</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {(() => {
        const totalDues = dues.reduce((s, d) => s + Number(d.due_amount || 0), 0);
        const duesCount = dues.length;
        return (
          <Card className="border-red-500/30 bg-red-500/5">
            <CardContent className="pt-4 pb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BookMarked className="w-4 h-4 text-red-600" />
                <div>
                  <p className="text-sm font-medium text-red-700">Dues (Khata)</p>
                  <p className="text-xs text-muted-foreground">{duesCount} orders marked as due in this period</p>
                </div>
              </div>
              <p className="text-2xl font-bold text-red-700">{money(totalDues)}</p>
            </CardContent>
          </Card>
        );
      })()}

      <Card>
        <CardHeader><CardTitle className="text-base">Payment Breakdown</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {[
            { label: "Cash", value: kpis.cash, icon: Wallet, color: "text-green-600", bg: "bg-green-500/10" },
            { label: "UPI", value: kpis.upi, icon: Smartphone, color: "text-blue-600", bg: "bg-blue-500/10" },
            { label: "Card", value: kpis.card, icon: CreditCard, color: "text-purple-600", bg: "bg-purple-500/10" },
          ].map((row) => {
            const Icon = row.icon;
            const pct = kpis.totalRevenue > 0 ? (row.value / kpis.totalRevenue) * 100 : 0;
            return (
              <div key={row.label} className={`flex items-center justify-between p-3 rounded-lg ${row.bg}`}>
                <div className="flex items-center gap-2"><Icon className={`w-4 h-4 ${row.color}`} /><span className="text-sm font-medium">{row.label}</span></div>
                <div className="text-right">
                  <p className="font-bold">{money(row.value)}</p>
                  <p className="text-xs text-muted-foreground">{pct.toFixed(1)}%</p>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Daily Performance</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : dailyBreakdown.length === 0 ? (
            <p className="text-sm text-muted-foreground">No orders in this period.</p>
          ) : (
            <div className="space-y-2">
              {dailyBreakdown.map((d) => (
                <div key={d.date} className="flex items-center justify-between p-2 rounded border">
                  <div>
                    <p className="text-sm font-medium">{format(new Date(d.date), "dd MMM yyyy")}</p>
                    <p className="text-xs text-muted-foreground">{d.orders} orders</p>
                  </div>
                  <p className="font-bold">{money(d.revenue)}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Saved Cash Register Reports</CardTitle></CardHeader>
        <CardContent>
          {reports.length === 0 ? (
            <p className="text-sm text-muted-foreground">No saved reports in this period.</p>
          ) : (
            <div className="space-y-2">
              {reports.map((r) => {
                const diff = r.difference || 0;
                return (
                  <div key={r.id || r.date} className="flex items-center justify-between p-3 rounded border">
                    <div>
                      <p className="text-sm font-medium">{format(new Date(r.date), "dd MMM yyyy")}</p>
                      <p className="text-xs text-muted-foreground">
                        Opening {money(r.opening_balance || 0)} · Cash sales {money(r.cash_sales || 0)} · Actual {money(r.actual_cash || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`font-bold ${diff === 0 ? "" : diff > 0 ? "text-green-600" : "text-red-600"}`}>
                        {diff > 0 ? "+" : ""}{money(diff)}
                      </p>
                      <p className="text-xs text-muted-foreground">{r.closed_at ? "Closed" : "Open"}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
