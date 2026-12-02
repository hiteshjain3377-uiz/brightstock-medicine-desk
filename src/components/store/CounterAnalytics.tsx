import { useState, useEffect, useRef } from "react";
import { orderPaymentAllocation, duesPaymentAllocation } from "@/lib/split-payment";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/lib/supabase";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { Trophy, Clock, TrendingUp, ShoppingBag, Loader2, FileSpreadsheet } from "lucide-react";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { Button } from "@/components/ui/button";
import * as XLSX from "xlsx";
import { useToast } from "@/hooks/use-toast";
import { CounterExpense, fetchCounterExpenses, groupExpensesBy, sumExpenses } from "@/lib/counter-expenses";
import { Receipt } from "lucide-react";
import { getIstDateString } from "@/lib/business-day";

interface CounterAnalyticsProps {
  storeId: string;
  /** When provided, analytics is scoped to this single business day (IST). */
  selectedDate?: string;
  /** When provided, overrides selectedDate/period with an explicit ISO range. */
  dateRange?: { start: string; end: string };
}

interface CounterPerformance {
  counter_name: string;
  totalSales: number;
  totalOrders: number;
  avgOrderValue: number;
  cash: number;
  upi: number;
  card: number;
  wallet: number;
  cashCount: number;
  upiCount: number;
  cardCount: number;
  walletCount: number;
  duesTotal: number;
  duesCount: number;
}

interface HourlyData {
  hour: string;
  orders: number;
  sales: number;
}

interface TopItem {
  item_name: string;
  quantity: number;
  revenue: number;
}

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2, 160 60% 45%))",
  "hsl(var(--chart-3, 30 80% 55%))",
  "hsl(var(--chart-4, 280 65% 60%))",
  "hsl(var(--chart-5, 340 75% 55%))",
];

export const CounterAnalytics = ({ storeId, selectedDate, dateRange }: CounterAnalyticsProps) => {
  const { isPro } = useSubscriptionTier(storeId);
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);
  const { toast } = useToast();

  const [period, setPeriod] = useState("1");
  const [isLoading, setIsLoading] = useState(true);
  const [counterPerf, setCounterPerf] = useState<CounterPerformance[]>([]);
  const [hourlyData, setHourlyData] = useState<HourlyData[]>([]);
  const [topItems, setTopItems] = useState<Record<string, TopItem[]>>({});
  const [counters, setCounters] = useState<string[]>([]);
  const [expenses, setExpenses] = useState<CounterExpense[]>([]);
  // Each fetch gets a sequence number; slower, older responses (common on mobile
  // networks) are ignored so they can't overwrite the KPIs for the newest filter.
  const requestSeq = useRef(0);

  useEffect(() => {
    if (isPro) fetchAnalytics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, period, selectedDate, dateRange?.start, dateRange?.end, isPro]);

  const fetchAnalytics = async () => {
    if (!isPro) return;
    const seq = ++requestSeq.current;
    setIsLoading(true);

    let startIso: string;
    let endIso: string;
    if (dateRange) {
      startIso = dateRange.start;
      endIso = dateRange.end;
    } else if (selectedDate) {
      const { fetchStoreOperatingHours, getBusinessDayRange } = await import("@/lib/business-day");
      const hours = await fetchStoreOperatingHours(supabase, storeId);
      const range = getBusinessDayRange(selectedDate, hours.catalogOpenTime, hours.catalogCloseTime, hours.resetTime);
      startIso = range.start;
      endIso = range.end;
    } else {
      startIso = subDays(new Date(), parseInt(period)).toISOString();
      endIso = new Date().toISOString();
    }

    // Counter cash expenses for the same window
    // Use store (IST) calendar days, matching how the bills above are windowed.
    const expenseRows = await fetchCounterExpenses({
      storeId,
      fromDate: getIstDateString(new Date(startIso)),
      toDate: getIstDateString(new Date(new Date(endIso).getTime() - 1)),
    });
    if (seq !== requestSeq.current) return;
    setExpenses(expenseRows);

    // Include every order tagged with a counter_name. Legacy rows may not have
    // the is_counter_origin flag set, but any order with a counter assigned
    // belongs in counter analytics.
    const { data: rawOrders } = await (supabase as any)
      .from("medico_orders")
      .select("*").neq("status", "deleted")
      .eq("store_id", storeId)
      .gte("created_at", startIso)
      .lt("created_at", endIso)
      .in("status", ["accepted", "completed", "preparing", "ready", "served"])
      .not("counter_name", "is", null);

    if (seq !== requestSeq.current) return;
    const orders = (rawOrders || []).filter((o: any) => o.counter_name && String(o.counter_name).trim() !== "");

    if (orders.length === 0) {
      setCounterPerf([]);
      setHourlyData([]);
      setTopItems({});
      setCounters([]);
      setIsLoading(false);
      return;
    }

    // Get unique counters
    const uniqueCounters = [...new Set(orders.map((o: any) => o.counter_name).filter(Boolean))] as string[];
    setCounters(uniqueCounters);

    // Counter performance + payment method breakdown + dues
    const perfMap: Record<string, CounterPerformance> = {};
    const ensure = (cn: string): CounterPerformance => {
      if (!perfMap[cn]) perfMap[cn] = {
        counter_name: cn, totalSales: 0, totalOrders: 0, avgOrderValue: 0,
        cash: 0, upi: 0, card: 0, wallet: 0,
        cashCount: 0, upiCount: 0, cardCount: 0, walletCount: 0,
        duesTotal: 0, duesCount: 0,
      };
      return perfMap[cn];
    };

    orders.forEach((o: any) => {
      const cn = o.counter_name || "Unknown";
      const row = ensure(cn);
      const status = (o.payment_status || "").toLowerCase();
      const dueAmt = Number(o.due_amount || 0);
      const total = Number(o.total_amount || 0);

      // Total Sales = full bill amount for paid/partial/due orders.
      // Orders count includes due orders.
      if (status === "paid" || status === "partial" || status === "due") {
        row.totalSales += total;
        row.totalOrders += 1;
      }

      // Payment method breakdown uses amount actually collected at counter.
      // Split bills appear once under every method they used.
      const parts = orderPaymentAllocation(o);
      if (parts.wallet > 0) { row.wallet += parts.wallet; row.walletCount++; }
      if (parts.cash > 0) { row.cash += parts.cash; row.cashCount++; }
      if (parts.upi > 0) { row.upi += parts.upi; row.upiCount++; }
      if (parts.card > 0) { row.card += parts.card; row.cardCount++; }

      if (dueAmt > 0) {
        row.duesTotal += dueAmt;
        row.duesCount += 1;
      }
    });
    const { data: splitDues } = await (supabase as any).from("medico_dues_audit_log").select("*").eq("store_id", storeId).gte("created_at", startIso).lt("created_at", endIso).gt("previous_dues_cleared", 0);
    if (seq !== requestSeq.current) return;
    for (const repayment of (splitDues || []) as any[]) {
      if (!repayment.actor_counter || !repayment.payment_breakdown) continue;
      const row = ensure(repayment.actor_counter);
      const parts = duesPaymentAllocation(repayment);
      row.cash += parts.cash; row.upi += parts.upi; row.card += parts.card;
    }
    const perfArr = Object.values(perfMap).map(p => ({
      ...p,
      avgOrderValue: p.totalOrders > 0 ? p.totalSales / p.totalOrders : 0,
    })).sort((a, b) => b.totalSales - a.totalSales);
    setCounterPerf(perfArr);

    // Hourly distribution — include paid/partial/due at full bill amount
    const hourMap: Record<number, { orders: number; sales: number }> = {};
    for (let i = 0; i < 24; i++) hourMap[i] = { orders: 0, sales: 0 };
    orders.forEach((o: any) => {
      const status = (o.payment_status || "").toLowerCase();
      if (status !== "paid" && status !== "partial" && status !== "due") return;
      const amt = Number(o.total_amount || 0);
      const h = new Date(o.created_at).getHours();
      hourMap[h].orders += 1;
      hourMap[h].sales += amt;
    });
    const hourlyArr: HourlyData[] = Object.entries(hourMap)
      .map(([h, d]) => ({
        hour: `${parseInt(h) % 12 || 12}${parseInt(h) < 12 ? 'AM' : 'PM'}`,
        orders: d.orders,
        sales: d.sales,
      }))
      .filter(h => h.orders > 0);
    setHourlyData(hourlyArr);

    // Top items per counter
    const orderIds = orders.map((o: any) => o.id);
    const orderCounterMap: Record<string, string> = {};
    orders.forEach((o: any) => { if (o.counter_name) orderCounterMap[o.id] = o.counter_name; });

    // Fetch in batches if needed (max 1000)
    const { data: orderItems } = await supabase
      .from("medico_order_items")
      .select("order_id, item_name, quantity, total_price")
      .in("order_id", orderIds.slice(0, 500));

    if (seq !== requestSeq.current) return;
    const itemMap: Record<string, Record<string, TopItem>> = {};
    orderItems?.forEach(oi => {
      const cn = orderCounterMap[oi.order_id] || "Unknown";
      if (!itemMap[cn]) itemMap[cn] = {};
      if (!itemMap[cn][oi.item_name]) itemMap[cn][oi.item_name] = { item_name: oi.item_name, quantity: 0, revenue: 0 };
      itemMap[cn][oi.item_name].quantity += oi.quantity;
      itemMap[cn][oi.item_name].revenue += oi.total_price;
    });

    const topItemsResult: Record<string, TopItem[]> = {};
    Object.entries(itemMap).forEach(([cn, items]) => {
      topItemsResult[cn] = Object.values(items).sort((a, b) => b.quantity - a.quantity).slice(0, 5);
    });
    setTopItems(topItemsResult);

    setIsLoading(false);
  };

  useEffect(() => {
    const handler = () => exportToExcel();
    window.addEventListener("counter-analytics-export", handler);
    return () => window.removeEventListener("counter-analytics-export", handler);
  });

  const exportToExcel = () => {
    if (!isPro) return;
    if (counterPerf.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const wb = XLSX.utils.book_new();

    // Sheet 1: Counter Performance
    const perfRows = counterPerf.map((c, i) => ({
      "Rank": i + 1,
      "Counter": c.counter_name,
      [`Total Sales (${cs})`]: c.totalSales.toFixed(2),
      "Total Bills": c.totalOrders,
      [`Avg Bill Value (${cs})`]: c.avgOrderValue,
      [`Cash (${cs})`]: c.cash.toFixed(2),
      "Cash Bills": c.cashCount,
      [`UPI (${cs})`]: c.upi.toFixed(2),
      "UPI Bills": c.upiCount,
      [`Card (${cs})`]: c.card.toFixed(2),
      "Card Bills": c.cardCount,
      [`Wallet (${cs})`]: c.wallet.toFixed(2),
      "Wallet Bills": c.walletCount,
      [`Dues (${cs})`]: c.duesTotal.toFixed(2),
      "Dues Bills": c.duesCount,
    }));
    const totalSales = counterPerf.reduce((s, c) => s + c.totalSales, 0);
    const totalOrders = counterPerf.reduce((s, c) => s + c.totalOrders, 0);
    perfRows.push({
      "Rank": "" as any,
      "Counter": "TOTAL",
      [`Total Sales (${cs})`]: totalSales.toFixed(2),
      "Total Bills": totalOrders,
      [`Avg Bill Value (${cs})`]: totalOrders > 0 ? Math.round(totalSales / totalOrders) : 0,
      [`Cash (${cs})`]: counterPerf.reduce((s, c) => s + c.cash, 0).toFixed(2),
      "Cash Bills": counterPerf.reduce((s, c) => s + c.cashCount, 0),
      [`UPI (${cs})`]: counterPerf.reduce((s, c) => s + c.upi, 0).toFixed(2),
      "UPI Bills": counterPerf.reduce((s, c) => s + c.upiCount, 0),
      [`Card (${cs})`]: counterPerf.reduce((s, c) => s + c.card, 0).toFixed(2),
      "Card Bills": counterPerf.reduce((s, c) => s + c.cardCount, 0),
      [`Wallet (${cs})`]: counterPerf.reduce((s, c) => s + c.wallet, 0).toFixed(2),
      "Wallet Bills": counterPerf.reduce((s, c) => s + c.walletCount, 0),
      [`Dues (${cs})`]: counterPerf.reduce((s, c) => s + c.duesTotal, 0).toFixed(2),
      "Dues Bills": counterPerf.reduce((s, c) => s + c.duesCount, 0),
    });
    const ws1 = XLSX.utils.json_to_sheet(perfRows);
    ws1["!cols"] = [{ wch: 6 }, { wch: 20 }, { wch: 18 }, { wch: 14 }, { wch: 20 }];
    XLSX.utils.book_append_sheet(wb, ws1, "Counter Performance");

    // Sheet 2: Hourly Distribution
    if (hourlyData.length > 0) {
      const hourRows = hourlyData.map(h => ({
        "Hour": h.hour,
        "Orders": h.orders,
        [`Sales (${cs})`]: h.sales.toFixed(2),
      }));
      const ws2 = XLSX.utils.json_to_sheet(hourRows);
      ws2["!cols"] = [{ wch: 10 }, { wch: 10 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws2, "Busiest Hours");
    }

    // Sheet 3: Top Items by Counter
    const itemRows: any[] = [];
    counters.forEach(cn => {
      (topItems[cn] || []).forEach((it, idx) => {
        itemRows.push({
          "Counter": cn,
          "Rank": idx + 1,
          "Item": it.item_name,
          "Quantity": it.quantity,
          [`Revenue (${cs})`]: it.revenue.toFixed(2),
        });
      });
    });
    if (itemRows.length > 0) {
      const ws3 = XLSX.utils.json_to_sheet(itemRows);
      ws3["!cols"] = [{ wch: 20 }, { wch: 6 }, { wch: 30 }, { wch: 10 }, { wch: 14 }];
      XLSX.utils.book_append_sheet(wb, ws3, "Top Items");
    }

    const periodLabel = period === "1" ? "Today" : `Last_${period}_days`;
    const fileName = `Counter_Analytics_${periodLabel}_${format(new Date(), 'ddMMyyyy')}.xlsx`;
    XLSX.writeFile(wb, fileName);
    toast({ title: "Export Successful", description: `Downloaded ${fileName}` });
  };

  const topCounter = counterPerf[0];

  if (!isPro) return <p className="text-muted-foreground">Counter analytics requires a Pro subscription.</p>;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (counterPerf.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <TrendingUp className="w-10 h-10 mx-auto mb-2 opacity-50" />
        <p>No counter data available for this period.</p>
        <p className="text-sm mt-1">Bills need a counter assigned to appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Period Selector */}
      {!selectedDate && !dateRange && (
        <div className="flex items-center justify-end gap-2">
          <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="w-[140px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Today</SelectItem>
              <SelectItem value="7">Last 7 days</SelectItem>
              <SelectItem value="30">Last 30 days</SelectItem>
              <SelectItem value="90">Last 90 days</SelectItem>
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Top Counter Highlight */}
      {topCounter && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/10">
                <Trophy className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Top Performing Counter</p>
                <p className="font-bold text-lg">{topCounter.counter_name}</p>
              </div>
              <div className="ml-auto text-right">
                <p className="text-xl font-bold text-primary">{cs}{topCounter.totalSales.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{topCounter.totalOrders} orders</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Cash Expenses */}
      <Card className="border-orange-500/30">
        <CardContent className="pt-4 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-orange-500/10"><Receipt className="w-5 h-5 text-orange-600" /></div>
            <div>
              <p className="text-sm font-medium">Cash Expenses</p>
              <p className="text-xs text-muted-foreground">{expenses.length} entries · paid from counter tills</p>
            </div>
          </div>
          <p className="text-xl font-bold text-orange-600">{cs}{sumExpenses(expenses).toLocaleString()}</p>
        </CardContent>
      </Card>

      {expenses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Expenses by Category</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {groupExpensesBy(expenses, "category").map((g) => (
                <div key={g.label} className="flex items-center justify-between p-2.5 rounded-lg bg-orange-500/10">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{g.label}</span>
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">Cash</Badge>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-orange-700">{cs}{g.total.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{g.count} entries</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-base">Expenses by Counter</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {groupExpensesBy(expenses, "counter_name").map((g) => (
                <div key={g.label} className="flex items-center justify-between p-2.5 rounded-lg bg-muted">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{g.label}</span>
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">Cash</Badge>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-orange-700">{cs}{g.total.toLocaleString()}</p>
                    <p className="text-xs text-muted-foreground">{g.count} entries</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Sales by Counter Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <CurrencyIcon className="w-4 h-4" /> Sales by Counter
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={counterPerf}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="counter_name" className="text-xs" tick={{ fontSize: 12 }} />
              <YAxis className="text-xs" tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}
                formatter={(value: number) => [`${cs}${value.toLocaleString()}`, "Sales"]}
              />
              <Bar dataKey="totalSales" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Counter Stats Grid with Payment Breakdown + Dues */}
      <div className="grid grid-cols-1 gap-3">
        {counterPerf.map((cp, i) => (
          <Card key={cp.counter_name}>
            <CardContent className="pt-4 pb-3 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{cp.counter_name}</span>
                {i === 0 && <Badge className="bg-amber-500/20 text-amber-600 border-amber-500/30 text-xs">🏆 Top</Badge>}
              </div>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div>
                  <p className="text-lg font-bold">{cs}{cp.totalSales.toLocaleString()}</p>
                  <p className="text-xs text-muted-foreground">Sales</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{cp.totalOrders}</p>
                  <p className="text-xs text-muted-foreground">Bills</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{cs}{cp.avgOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
                  <p className="text-xs text-muted-foreground">Avg Bill</p>
                </div>
              </div>
              <div className="pt-2 border-t space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Payment Method Breakdown</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-green-500/10 border border-green-500/20">
                    <span className="text-green-700 dark:text-green-400">Cash <span className="opacity-60">({cp.cashCount})</span></span>
                    <span className="font-semibold">{cs}{cp.cash.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-blue-500/10 border border-blue-500/20">
                    <span className="text-blue-700 dark:text-blue-400">UPI <span className="opacity-60">({cp.upiCount})</span></span>
                    <span className="font-semibold">{cs}{cp.upi.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-purple-500/10 border border-purple-500/20">
                    <span className="text-purple-700 dark:text-purple-400">Card <span className="opacity-60">({cp.cardCount})</span></span>
                    <span className="font-semibold">{cs}{cp.card.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-amber-500/10 border border-amber-500/20">
                    <span className="text-amber-700 dark:text-amber-400">Wallet <span className="opacity-60">({cp.walletCount})</span></span>
                    <span className="font-semibold">{cs}{cp.wallet.toLocaleString()}</span>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs px-2 py-1.5 rounded bg-red-500/10 border border-red-500/20">
                  <span className="text-red-700 dark:text-red-400">Dues (Khata) <span className="opacity-60">({cp.duesCount})</span></span>
                  <span className="font-semibold">{cs}{cp.duesTotal.toLocaleString()}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Busiest Hours Chart */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="w-4 h-4" /> Busiest Hours
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={hourlyData}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
              <XAxis dataKey="hour" className="text-xs" tick={{ fontSize: 11 }} />
              <YAxis className="text-xs" tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: "1px solid hsl(var(--border))", background: "hsl(var(--background))" }}
                formatter={(value: number, name: string) => [
                  name === "orders" ? `${value} bills` : `${cs}${value.toLocaleString()}`,
                  name === "orders" ? "Orders" : "Sales"
                ]}
              />
              <Bar dataKey="orders" fill="hsl(var(--chart-2, 160 60% 45%))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Top Items per Counter */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <ShoppingBag className="w-4 h-4" /> Top Items by Counter
          </CardTitle>
        </CardHeader>
        <CardContent>
          {counters.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No data available</p>
          ) : (
            <div className="space-y-4">
              {counters.map(cn => (
                <div key={cn}>
                  <p className="font-medium text-sm mb-2">{cn}</p>
                  {topItems[cn] && topItems[cn].length > 0 ? (
                    <div className="space-y-1">
                      {topItems[cn].map((item, idx) => (
                        <div key={item.item_name} className="flex items-center justify-between text-sm py-1 px-2 rounded hover:bg-muted/50">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-muted-foreground w-4">#{idx + 1}</span>
                            <span>{item.item_name}</span>
                          </div>
                          <div className="flex items-center gap-3 text-muted-foreground">
                            <span>{item.quantity} sold</span>
                            <span className="font-medium text-foreground">{cs}{item.revenue.toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground pl-6">No item data</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
