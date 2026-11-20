import { useState, useEffect } from "react";
import { orderPaymentAllocation } from "@/lib/split-payment";
import { 
  ShoppingBag, TrendingUp, Clock, 
  AlertTriangle, Utensils, Truck, Coffee, Receipt,
  CreditCard, Wallet, ArrowUpRight, ArrowDownRight,
  Activity, BarChart3, PieChart as PieChartIcon
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { format } from "date-fns";
import { getBusinessDayRange, fetchStoreOperatingHours, getCurrentBusinessDate } from "@/lib/business-day";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from "recharts";
import DashboardBannerCarousel from "@/components/store/DashboardBannerCarousel";

interface DashboardStats {
  todaySales: number;
  yesterdaySales: number;
  orderCount: number;
  dineInOrders: number;
  takeawayOrders: number;
  deliveryOrders: number;
  avgOrderValue: number;
  cashSales: number;
  onlineSales: number;
  pendingOrders: number;
  preparingOrders: number;
}

interface RecentOrder {
  id: string;
  order_number: string;
  total_amount: number;
  order_type: string;
  status: string;
  created_at: string;
  customer_name: string | null;
}

import { ExpiryAlertBanner } from "@/components/store/ExpiryAlertBanner";

interface StoreDashboardProps {
  storeId: string;
  storeName?: string;
}

const CHART_COLORS = [
  "hsl(var(--primary))",
  "hsl(215, 28%, 35%)",
  "hsl(107, 40%, 40%)",
  "hsl(31, 85%, 55%)",
  "hsl(209, 75%, 50%)",
];

export const StoreDashboard = ({ storeId, storeName }: StoreDashboardProps) => {
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);
  const [stats, setStats] = useState<DashboardStats>({
    todaySales: 0, yesterdaySales: 0, orderCount: 0,
    dineInOrders: 0, takeawayOrders: 0, deliveryOrders: 0,
    avgOrderValue: 0, cashSales: 0, onlineSales: 0,
    pendingOrders: 0, preparingOrders: 0,
  });
  const [recentOrders, setRecentOrders] = useState<RecentOrder[]>([]);
  const [hourlyData, setHourlyData] = useState<{ hour: string; orders: number; revenue: number }[]>([]);
  const [last7DaysData, setLast7DaysData] = useState<{ day: string; revenue: number; orders: number }[]>([]);
  const [storeHours, setStoreHours] = useState<{ catalogOpenTime: string | null; catalogCloseTime: string | null; resetTime: string | null } | null>(null);

  useEffect(() => {
    // Reset on store change so we don't flash previous store's numbers.
    setStoreHours(null);
    setStats({
      todaySales: 0, yesterdaySales: 0, orderCount: 0,
      dineInOrders: 0, takeawayOrders: 0, deliveryOrders: 0,
      avgOrderValue: 0, cashSales: 0, onlineSales: 0,
      pendingOrders: 0, preparingOrders: 0,
    });
    fetchStoreOperatingHours(supabase, storeId).then(h => {
      setStoreHours(h);
    });
  }, [storeId]);

  useEffect(() => {
    if (!storeHours) return;
    fetchDashboardData();
    const channel = supabase
      .channel('orders-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medico_orders', filter: `store_id=eq.${storeId}` }, () => {
        fetchDashboardData();
      })
      .subscribe();

    // Auto-rollover at the configured Daily Refresh Time (IST).
    let lastBd = getCurrentBusinessDate(storeHours.resetTime);
    const tick = setInterval(() => {
      const bd = getCurrentBusinessDate(storeHours.resetTime);
      if (bd !== lastBd) {
        lastBd = bd;
        fetchDashboardData();
      }
    }, 30_000);

    return () => { supabase.removeChannel(channel); clearInterval(tick); };
  }, [storeId, storeHours]);

  const fetchDashboardData = async () => {
    if (!storeHours) return;
    // Anchor to the current business day (per store Refresh Time), not raw UTC,
    // so the "today" window doesn't jump into the future before the reset time.
    const today = getCurrentBusinessDate(storeHours.resetTime);
    const todayDate = new Date(`${today}T00:00:00`);
    const yesterday = new Date(todayDate.getTime() - 86400000).toISOString().slice(0, 10);
    const sevenDaysAgo = new Date(todayDate.getTime() - 7 * 86400000).toISOString().slice(0, 10);

    const { start: todayStart, end: todayEnd } = getBusinessDayRange(today, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const { start: yesterdayStart, end: yesterdayEnd } = getBusinessDayRange(yesterday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);

    const [todayRes, yesterdayRes, recentRes, pendingRes, weekRes] = await Promise.all([
      supabase.from("medico_orders").select("*").neq("status", "deleted").eq("store_id", storeId).gte("created_at", todayStart).lt("created_at", todayEnd),
      supabase.from("medico_orders").select("total_amount, status").neq("status", "deleted").eq("store_id", storeId).gte("created_at", yesterdayStart).lt("created_at", yesterdayEnd),
      supabase.from("medico_orders").select("id, order_number, total_amount, order_type, status, created_at, customer_name").neq("status", "deleted").eq("store_id", storeId).order("created_at", { ascending: false }).limit(10),
      supabase.from("medico_orders").select("status").neq("status", "deleted").eq("store_id", storeId).in("status", ["pending", "preparing"]),
      supabase.from("medico_orders").select("total_amount, created_at, order_type, status").neq("status", "deleted").eq("store_id", storeId).gte("created_at", `${sevenDaysAgo}T00:00:00`),
    ]);

    // Only count orders that the store has acted on (accepted onward). Pending
    // and rejected orders must NOT inflate revenue / order counts / charts.
    const countedStatuses = ["accepted", "preparing", "ready", "completed", "delivered"];
    const todayOrders = (todayRes.data || []).filter((o: any) => countedStatuses.includes(o.status));
    const yesterdayOrders = (yesterdayRes.data as any[] | null)?.filter((o: any) => !o.status || countedStatuses.includes(o.status)) || [];
    const weekOrders = (weekRes.data as any[] | null)?.filter((o: any) => !o.status || countedStatuses.includes(o.status)) || [];

    // Hourly distribution
    const hourMap: Record<number, { orders: number; revenue: number }> = {};
    for (let h = 0; h < 24; h++) hourMap[h] = { orders: 0, revenue: 0 };
    todayOrders.forEach(o => {
      const h = new Date(o.created_at).getHours();
      hourMap[h].orders++;
      hourMap[h].revenue += o.total_amount || 0;
    });
    const hourly = Object.entries(hourMap)
      .filter(([h]) => parseInt(h) >= 6 && parseInt(h) <= 23)
      .map(([h, v]) => ({
        hour: parseInt(h) > 12 ? `${parseInt(h) - 12}PM` : parseInt(h) === 12 ? '12PM' : parseInt(h) === 0 ? '12AM' : `${h}AM`,
        orders: v.orders,
        revenue: v.revenue,
      }));
    setHourlyData(hourly);

    // Last 7 days
    const dayMap: Record<string, { revenue: number; orders: number }> = {};
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const key = format(d, 'EEE');
      dayMap[key] = { revenue: 0, orders: 0 };
    }
    weekOrders.forEach(o => {
      const key = format(new Date(o.created_at), 'EEE');
      if (dayMap[key]) {
        dayMap[key].revenue += o.total_amount || 0;
        dayMap[key].orders++;
      }
    });
    setLast7DaysData(Object.entries(dayMap).map(([day, v]) => ({ day, ...v })));

    const todaySales = todayOrders.reduce((s, o) => s + (o.total_amount || 0), 0);
    const yestSales = yesterdayOrders.reduce((s, o) => s + (o.total_amount || 0), 0);
    const cash = todayOrders.reduce((s, o: any) => s + orderPaymentAllocation(o).cash, 0);

    // No sample data — show real zeros when store has no orders

    setStats({
      todaySales: todaySales,
      yesterdaySales: yestSales,
      orderCount: todayOrders.length,
      dineInOrders: todayOrders.filter(o => o.order_type === "dine_in").length,
      takeawayOrders: todayOrders.filter(o => o.order_type === "takeaway").length,
      deliveryOrders: todayOrders.filter(o => o.order_type === "delivery").length,
      avgOrderValue: todayOrders.length > 0 ? todaySales / todayOrders.length : 0,
      cashSales: cash,
      onlineSales: todaySales - cash,
      pendingOrders: pendingRes.data?.filter(o => o.status === "pending").length || 0,
      preparingOrders: pendingRes.data?.filter(o => o.status === "preparing").length || 0,
    });
    setRecentOrders((recentRes.data as RecentOrder[]) || []);
  };


  const salesChange = stats.yesterdaySales > 0
    ? ((stats.todaySales - stats.yesterdaySales) / stats.yesterdaySales * 100).toFixed(1)
    : stats.todaySales > 0 ? "100" : "0";
  const isPositiveChange = parseFloat(salesChange) >= 0;

  const orderTypeData = [
    { name: "Without Packaging", value: stats.dineInOrders, color: CHART_COLORS[0] },
    { name: "With Packaging", value: stats.takeawayOrders, color: CHART_COLORS[1] },
    { name: "Delivery", value: stats.deliveryOrders, color: CHART_COLORS[2] },
  ].filter(d => d.value > 0);

  const paymentData = [
    { name: "Cash", value: stats.cashSales, color: CHART_COLORS[0] },
    { name: "Online", value: stats.onlineSales, color: CHART_COLORS[1] },
  ].filter(d => d.value > 0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle";
      case "preparing": return "bg-blue-subtle text-blue-subtle-foreground border-blue-subtle";
      case "ready": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "served": return "bg-primary/15 text-primary border-primary/30";
      case "completed": return "bg-muted text-muted-foreground border-border";
      default: return "bg-muted text-muted-foreground border-border";
    }
  };

  const getOrderTypeIcon = (type: string) => {
    switch (type) {
      case "dine_in": return <Utensils className="w-3.5 h-3.5" />;
      case "takeaway": return <Coffee className="w-3.5 h-3.5" />;
      case "delivery": return <Truck className="w-3.5 h-3.5" />;
      default: return <Receipt className="w-3.5 h-3.5 text-primary" />;
    }
  };

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="rounded-lg border bg-card p-3 shadow-lg">
        <p className="text-sm font-medium text-foreground mb-1">{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-xs text-muted-foreground">
            {p.name}: {p.name === "revenue" ? `${cs}${p.value.toLocaleString()}` : p.value}
          </p>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <ExpiryAlertBanner
        storeId={storeId}
        demo={typeof window !== "undefined" && new URLSearchParams(window.location.search).get("demoExpiry") === "1"}
      />
      {/* Header */}
      <div data-admin-page-header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
           <p className="text-3xl font-semibold text-muted-foreground mt-64">HII!!</p>
           <h2 className="text-5xl font-semibold text-muted-foreground tracking-tight uppercase">{storeName || "Store"}</h2>
            <p className="text-xl font-bold tracking-tight text-foreground mt-1">Dashboard Overview</p>
           <p className="text-sm text-muted-foreground">{format(new Date(), "EEEE, MMMM d, yyyy")} — Live business snapshot</p>
        </div>
      </div>


      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {/* Today's Sales */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-primary/5 rounded-bl-[100%]" />
          <CardContent className="p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Revenue</span>
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <CurrencyIcon className="w-4 h-4 text-primary" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-bold tracking-tight">{cs}{stats.todaySales.toLocaleString()}</div>
            <div className={`flex items-center gap-1 text-xs mt-2 font-medium ${isPositiveChange ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
              {isPositiveChange ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
              {salesChange}% vs yesterday
            </div>
          </CardContent>
        </Card>

        {/* Orders */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-chart-2/5 rounded-bl-[100%]" />
          <CardContent className="p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Bills</span>
              <div className="w-8 h-8 rounded-lg bg-chart-2/10 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4 text-chart-2" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-bold tracking-tight">{stats.orderCount}</div>
            <div className="flex items-center gap-1.5 mt-2 flex-wrap">
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted/60 rounded-md px-1.5 py-0.5">
                <Utensils className="w-3 h-3" />{stats.dineInOrders}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted/60 rounded-md px-1.5 py-0.5">
                <Coffee className="w-3 h-3" />{stats.takeawayOrders}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground bg-muted/60 rounded-md px-1.5 py-0.5">
                <Truck className="w-3 h-3" />{stats.deliveryOrders}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* AOV */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-chart-3/5 rounded-bl-[100%]" />
          <CardContent className="p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Avg Bill Value</span>
              <div className="w-8 h-8 rounded-lg bg-chart-3/10 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-chart-3" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-bold tracking-tight">{cs}{stats.avgOrderValue.toFixed(0)}</div>
            <p className="text-xs text-muted-foreground mt-2">Per bill average</p>
          </CardContent>
        </Card>

        {/* Payment Split */}
        <Card className="relative overflow-hidden">
          <div className="absolute top-0 right-0 w-20 h-20 bg-chart-4/5 rounded-bl-[100%]" />
          <CardContent className="p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Cash</span>
              <div className="w-8 h-8 rounded-lg bg-chart-4/10 flex items-center justify-center">
                <Wallet className="w-4 h-4 text-chart-4" />
              </div>
            </div>
            <div className="text-2xl md:text-3xl font-bold tracking-tight">{cs}{stats.cashSales.toLocaleString()}</div>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-2">
              <CreditCard className="w-3.5 h-3.5" />
              Online: {cs}{stats.onlineSales.toLocaleString()}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Revenue Trend - 7 Days */}
        <Card className="lg:col-span-2 flex flex-col h-full">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  Revenue Trend
                </CardTitle>
                <CardDescription className="text-xs">Last 7 days performance</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-0 flex-1 min-h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={last7DaysData} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" tickFormatter={(v) => `${cs}${v}`} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="revenue" name="revenue" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.18)" strokeWidth={2.5} dot={{ r: 3, fill: "hsl(var(--primary))" }} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Dashboard Banner Slider (3:4) */}
        <div className="lg:col-span-1">
          <DashboardBannerCarousel />
        </div>
      </div>

      {/* Second Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Hourly Orders Chart */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" />
              Hourly Distribution
            </CardTitle>
            <CardDescription className="text-xs">Today's bill flow by hour</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hourlyData} margin={{ top: 5, right: 5, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                  <XAxis dataKey="hour" tick={{ fontSize: 10 }} className="fill-muted-foreground" interval={1} />
                  <YAxis tick={{ fontSize: 11 }} className="fill-muted-foreground" allowDecimals={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="orders" name="bills" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Order Type Breakdown (moved here from row 1) */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <PieChartIcon className="w-4 h-4 text-primary" />
              Bill Types
            </CardTitle>
            <CardDescription className="text-xs">Today's distribution</CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            {orderTypeData.length > 0 ? (
              <div className="h-[220px] flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={orderTypeData} cx="50%" cy="50%" innerRadius={50} outerRadius={75} paddingAngle={4} dataKey="value" strokeWidth={0}>
                      {orderTypeData.map((entry, i) => (
                        <Cell key={i} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number, name: string) => [`${value} bills`, name]} contentStyle={{ borderRadius: '0.5rem', border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))' }} />
                    <Legend iconType="circle" iconSize={8} formatter={(value: string) => <span className="text-xs text-muted-foreground">{value}</span>} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[220px] flex items-center justify-center">
                <p className="text-sm text-muted-foreground">No bills yet today</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders - full width */}
      <div className="grid grid-cols-1 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">Recent Bills</CardTitle>
              <Badge variant="outline" className="text-xs">{recentOrders.length} latest</Badge>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-1.5 max-h-[280px] overflow-y-auto pr-1">
              {recentOrders.length > 0 ? (
                recentOrders.slice(0, 10).map(order => (
                  <div key={order.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors group">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                        {getOrderTypeIcon(order.order_type)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium font-mono truncate">{order.order_number}</p>
                        <p className="text-[11px] text-muted-foreground">{format(new Date(order.created_at), 'h:mm a')}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-sm font-semibold">{cs}{order.total_amount}</span>
                      <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getStatusColor(order.status)}`}>
                        {order.status}
                      </Badge>
                    </div>
                  </div>
                ))
              ) : (
                <div className="h-[180px] flex items-center justify-center">
                  <p className="text-sm text-muted-foreground">No bills yet</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>


      {/* Payment Split Bar */}
      {stats.todaySales > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary" />
              Payment Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className="flex-1">
                <div className="flex h-3 rounded-full overflow-hidden bg-muted">
                  {stats.cashSales > 0 && (
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${(stats.cashSales / stats.todaySales) * 100}%` }}
                    />
                  )}
                  {stats.onlineSales > 0 && (
                    <div
                      className="h-full bg-chart-2 transition-all"
                      style={{ width: `${(stats.onlineSales / stats.todaySales) * 100}%` }}
                    />
                  )}
                </div>
              </div>
              <div className="flex gap-4 shrink-0">
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-primary" />
                  <span className="text-xs text-muted-foreground">Cash {cs}{stats.cashSales.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-chart-2" />
                  <span className="text-xs text-muted-foreground">Online {cs}{stats.onlineSales.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
