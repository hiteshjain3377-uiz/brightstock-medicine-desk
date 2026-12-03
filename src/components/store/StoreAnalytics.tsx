import { ReturnsAnalyticsCard } from "./ReturnsAnalyticsCard";
import { ManufacturerSales } from "./ManufacturerSales";
import { lineBillRevenue, formatReportCurrency } from "@/lib/report-calculations";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/lib/supabase";
import { TrendingUp, TrendingDown, ShoppingBag, Clock, Utensils, CalendarIcon, Download, FileSpreadsheet, Store, Globe } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line, Legend, AreaChart, Area, ComposedChart } from "recharts";
import { format, subDays, startOfWeek, endOfWeek, startOfMonth, endOfMonth, endOfDay, eachDayOfInterval, eachWeekOfInterval, eachMonthOfInterval, startOfYear, subMonths } from "date-fns";
import * as XLSX from "xlsx";
import { downloadCsv } from "@/lib/excel";
import { DatePresetDropdown } from "./DatePresetDropdown";
import { toast } from "@/hooks/use-toast";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";
import { getBusinessDayRange, fetchStoreOperatingHours, getCurrentBusinessDate } from "@/lib/business-day";

interface StoreAnalyticsProps {
  storeId: string;
}

interface RevenueData {
  today: number;
  week: number;
  month: number;
  year: number;
  yesterdayRevenue: number;
}

interface TopItem {
  name: string;
  quantity: number;
  revenue: number;
}

interface CategorySales {
  name: string;
  revenue: number;
  count: number;
}

interface SalesChannel {
  name: string;
  value: number;
}

interface PeakHour {
  hour: string;
  orders: number;
  revenue: number;
}

interface PeakDay {
  day: string;
  orders: number;
  revenue: number;
}

interface PlatformSales {
  name: string;
  revenue: number;
  orders: number;
}


interface TrendData {
  period: string;
  revenue: number;
  orders: number;
  avgOrderValue: number;
}

interface DateRange {
  from: Date;
  to: Date;
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

const shiftIsoDate = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const getIsoDateSpan = (from: string, to: string) => {
  const [start, end] = from <= to ? [from, to] : [to, from];
  const dates: string[] = [];
  for (let cursor = start, guard = 0; cursor <= end && guard < 3700; cursor = shiftIsoDate(cursor, 1), guard += 1) {
    dates.push(cursor);
  }
  return dates.length ? dates : [start];
};

const formatBusinessDate = (date: string, withYear = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    ...(withYear ? { year: 'numeric' as const } : {}),
    timeZone: 'UTC',
  })
    .format(new Date(`${date}T00:00:00Z`))
    .replace(/,/g, '');

const HOUR_MS = 60 * 60 * 1000;

const formatBusinessHour = (date: Date) =>
  new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(date);

const getHourlyBuckets = (from: Date, to: Date) => {
  const startMs = from.getTime();
  const endExclusiveMs = to.getTime() + 1;
  const buckets: { key: string; label: string; startMs: number; endMs: number }[] = [];

  for (let cursor = startMs, index = 0; cursor < endExclusiveMs && index < 48; cursor += HOUR_MS, index += 1) {
    buckets.push({
      key: `hour-${index}`,
      label: formatBusinessHour(new Date(cursor)),
      startMs: cursor,
      endMs: Math.min(cursor + HOUR_MS, endExclusiveMs),
    });
  }

  return buckets.length ? buckets : [{ key: 'hour-0', label: formatBusinessHour(from), startMs, endMs: endExclusiveMs }];
};

const getHourlyBucketKey = (buckets: ReturnType<typeof getHourlyBuckets>, date: Date) => {
  const ts = date.getTime();
  const bucket = buckets.find((b) => ts >= b.startMs && ts < b.endMs);
  return bucket?.key || null;
};

// Custom tooltip component for enhanced details
const CustomTooltip = ({ 
  active, 
  payload, 
  label, 
  totalRevenue = 0,
  totalOrders = 0,
  previousData,
  type = 'default',
  cs = '₹'
}: any) => {
  if (!active || !payload || payload.length === 0) return null;

  const data = payload[0]?.payload;
  const revenueValue = data?.revenue || 0;
  const ordersValue = data?.orders || 0;
  const avgOrderValue = ordersValue > 0 ? revenueValue / ordersValue : 0;
  
  // Calculate percentages
  const revenuePercent = totalRevenue > 0 ? ((revenueValue / totalRevenue) * 100).toFixed(1) : '0';
  const ordersPercent = totalOrders > 0 ? ((ordersValue / totalOrders) * 100).toFixed(1) : '0';
  
  // Calculate change from previous period if available
  let revenueChange = null;
  let ordersChange = null;
  if (previousData && previousData.revenue !== undefined) {
    revenueChange = previousData.revenue > 0 
      ? (((revenueValue - previousData.revenue) / previousData.revenue) * 100).toFixed(1)
      : revenueValue > 0 ? '+100' : '0';
    ordersChange = previousData.orders > 0
      ? (((ordersValue - previousData.orders) / previousData.orders) * 100).toFixed(1)
      : ordersValue > 0 ? '+100' : '0';
  }

  return (
    <div className="bg-popover border border-border rounded-lg p-3 shadow-lg min-w-[180px]">
      <p className="font-semibold text-sm border-b border-border pb-2 mb-2">{label}</p>
      
      <div className="space-y-2 text-sm">
        {/* Revenue */}
        <div className="flex justify-between items-center">
          <span className="text-muted-foreground">Revenue:</span>
          <span className="font-bold">{cs}{revenueValue.toLocaleString()}</span>
        </div>
        {totalRevenue > 0 && (
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">% of Total:</span>
            <span className="text-primary font-medium">{revenuePercent}%</span>
          </div>
        )}
        {revenueChange !== null && (
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">vs Previous:</span>
            <span className={Number(revenueChange) >= 0 ? 'text-green-500' : 'text-red-500'}>
              {Number(revenueChange) >= 0 ? '↑' : '↓'} {Math.abs(Number(revenueChange))}%
            </span>
          </div>
        )}
        
        {/* Orders */}
        <div className="flex justify-between items-center pt-1 border-t border-border/50">
          <span className="text-muted-foreground">Bills:</span>
          <span className="font-bold">{ordersValue}</span>
        </div>
        {totalOrders > 0 && (
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">% of Total:</span>
            <span className="text-chart-2 font-medium">{ordersPercent}%</span>
          </div>
        )}
        {ordersChange !== null && (
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">vs Previous:</span>
            <span className={Number(ordersChange) >= 0 ? 'text-green-500' : 'text-red-500'}>
              {Number(ordersChange) >= 0 ? '↑' : '↓'} {Math.abs(Number(ordersChange))}%
            </span>
          </div>
        )}
        
        {/* Avg Order Value */}
        {type !== 'category' && ordersValue > 0 && (
          <div className="flex justify-between items-center pt-1 border-t border-border/50">
            <span className="text-muted-foreground">Avg Bill:</span>
            <span className="font-medium">{cs}{avgOrderValue.toFixed(0)}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export function StoreAnalytics({ storeId }: StoreAnalyticsProps) {
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);

  const [revenue, setRevenue] = useState<RevenueData>({ today: 0, week: 0, month: 0, year: 0, yesterdayRevenue: 0 });
  const [topItems, setTopItems] = useState<TopItem[]>([]);
  const [categorySales, setCategorySales] = useState<CategorySales[]>([]);
  const [salesChannels, setSalesChannels] = useState<SalesChannel[]>([]);
  const [peakHours, setPeakHours] = useState<PeakHour[]>([]);
  const [peakDays, setPeakDays] = useState<PeakDay[]>([]);
  const [platformSales, setPlatformSales] = useState<PlatformSales[]>([]);
  const [onlineVsOffline, setOnlineVsOffline] = useState<{ name: string; revenue: number; orders: number }[]>([]);
  
  const [weeklyTrend, setWeeklyTrend] = useState<TrendData[]>([]);
  const [monthlyTrend, setMonthlyTrend] = useState<TrendData[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePreset, setActivePreset] = useState<string | null>("today");
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(new Date().setHours(0, 0, 0, 0)),
    to: new Date()
  });
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [duesTrend, setDuesTrend] = useState<{ date: string; outstanding: number; cleared: number; added: number }[]>([]);
  const [duesStats, setDuesStats] = useState<{ outstanding: number; recovered: number; recoveredAll: number }>({ outstanding: 0, recovered: 0, recoveredAll: 0 });
  const [walletTrend, setWalletTrend] = useState<{ date: string; recharged: number; spent: number; net: number }[]>([]);
  const [walletEnabled, setWalletEnabled] = useState<boolean>(false);
  const [storeHours, setStoreHours] = useState<{ catalogOpenTime: string | null; catalogCloseTime: string | null; resetTime: string | null }>({ catalogOpenTime: null, catalogCloseTime: null, resetTime: null });

  useEffect(() => {
    if (!storeId) return;
    fetchStoreOperatingHours(supabase, storeId).then(setStoreHours);
  }, [storeId]);

  // Re-fetch on business-day rollover so "Today" auto-refreshes at the reset time.
  useEffect(() => {
    let lastBd = getCurrentBusinessDate(storeHours.resetTime);
    const id = setInterval(() => {
      const bd = getCurrentBusinessDate(storeHours.resetTime);
      if (bd !== lastBd) {
        lastBd = bd;
        fetchAnalytics();
        fetchDuesAnalytics();
        fetchWalletAnalytics();
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [storeHours.resetTime]);

  useEffect(() => {
    fetchAnalytics();
    fetchDuesAnalytics();
    fetchWalletAnalytics();
    (async () => {
      try {
        const { data } = await (supabase as any).from("medico_stores").select("wallet_enabled").eq("id", storeId).maybeSingle();
        setWalletEnabled(!!(data as any)?.wallet_enabled);
      } catch { setWalletEnabled(false); }
    })();
  }, [storeId, dateRange, storeHours.resetTime]);

  // If the user picked a preset before storeHours (resetTime) loaded, the
  // range was anchored to calendar midnight. Re-apply whenever resetTime
  // changes so business-day boundaries are honored.
  useEffect(() => {
    if (activePreset && activePreset !== 'custom') {
      setPresetRange(activePreset as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeHours.resetTime]);

  const fetchDuesAnalytics = async () => {
    try {
      // Validation: ensure both ends exist and span at least one full day.
      const today = new Date();
      const safeFromRaw = dateRange.from instanceof Date && !isNaN(dateRange.from.getTime()) ? dateRange.from : today;
      const safeToRaw = dateRange.to instanceof Date && !isNaN(dateRange.to.getTime()) ? dateRange.to : safeFromRaw;
      // If user inverted the range, swap so from <= to.
      const [fromRaw, toRaw] = safeFromRaw.getTime() <= safeToRaw.getTime()
        ? [safeFromRaw, safeToRaw]
        : [safeToRaw, safeFromRaw];

      const rangeStartIso = fromRaw.toISOString();
      const rangeEndExclusive = new Date(toRaw.getTime() + 1);
      const rangeEndExclusiveIso = rangeEndExclusive.toISOString();
      const rangeStartDate = getCurrentBusinessDate(storeHours.resetTime, fromRaw);
      const rangeEndDate = getCurrentBusinessDate(storeHours.resetTime, toRaw);
      const businessDates = getIsoDateSpan(rangeStartDate, rangeEndDate);
      const isSingleDay = rangeStartDate === rangeEndDate;
      const hourlyBuckets = isSingleDay ? getHourlyBuckets(fromRaw, toRaw) : [];

      const [duesRes, auditAllRes, auditRangeRes, auditAfterRes] = await Promise.all([
        (supabase as any).from("medico_customer_dues").select("balance").eq("store_id", storeId),
        (supabase as any).from("medico_dues_audit_log").select("previous_dues_cleared").eq("store_id", storeId),
        (supabase as any)
          .from("medico_dues_audit_log")
          .select("previous_dues_cleared, new_due_amount, created_at")
          .eq("store_id", storeId)
          .gte("created_at", rangeStartIso)
          .lt("created_at", rangeEndExclusiveIso),
        // Audit entries AFTER the selected range — used to walk back the current outstanding to range-end
        (supabase as any)
          .from("medico_dues_audit_log")
          .select("previous_dues_cleared, new_due_amount, created_at")
          .eq("store_id", storeId)
          .gte("created_at", rangeEndExclusiveIso),
      ]);

      const outstandingNow = ((duesRes.data as any[]) || []).reduce((s, r) => s + Number(r.balance || 0), 0);
      const recoveredAll = ((auditAllRes.data as any[]) || []).reduce((s, r) => s + Number(r.previous_dues_cleared || 0), 0);
      let outstandingAtRangeEnd = outstandingNow;
      ((auditAfterRes.data as any[]) || []).forEach((r) => {
        outstandingAtRangeEnd = outstandingAtRangeEnd - Number(r.new_due_amount || 0) + Number(r.previous_dues_cleared || 0);
      });

      const auditRangeRows = ((auditRangeRes.data as any[]) || []);
      let recovered = 0;
      const byDay = new Map<string, { added: number; cleared: number }>();
      const byHour = new Map<string, { added: number; cleared: number }>();
      businessDates.forEach((date) => byDay.set(date, { added: 0, cleared: 0 }));
      hourlyBuckets.forEach((bucket) => byHour.set(bucket.key, { added: 0, cleared: 0 }));

      auditRangeRows.forEach((r) => {
        const createdAt = new Date(r.created_at);
        const key = isSingleDay ? getHourlyBucketKey(hourlyBuckets, createdAt) : getCurrentBusinessDate(storeHours.resetTime, createdAt);
        if (!key) return;
        const slot = isSingleDay ? byHour.get(key) : byDay.get(key);
        if (!slot) return;
        const cleared = Number(r.previous_dues_cleared || 0);
        const added = Number(r.new_due_amount || 0);
        slot.cleared += cleared;
        slot.added += added;
        recovered += cleared;
      });

      if (isSingleDay) {
        const rows: { date: string; outstanding: number; cleared: number; added: number }[] = [];
        let runningByHour = outstandingAtRangeEnd;
        for (let i = hourlyBuckets.length - 1; i >= 0; i--) {
          const bucket = hourlyBuckets[i];
          const slot = byHour.get(bucket.key) || { added: 0, cleared: 0 };
          rows.push({ date: bucket.label, outstanding: Math.max(0, runningByHour), cleared: slot.cleared, added: slot.added });
          runningByHour = runningByHour - slot.added + slot.cleared;
        }
        rows.reverse();
        setDuesTrend(rows);
        setDuesStats({ outstanding: outstandingNow, recovered, recoveredAll });
        return;
      }

      // Walk backward across the range — always emits dayCount rows, even when no audit data exists.
      const days: { date: string; outstanding: number; cleared: number; added: number }[] = [];
      let running = outstandingAtRangeEnd;
      for (let i = businessDates.length - 1; i >= 0; i--) {
        const key = businessDates[i];
        const slot = byDay.get(key) || { added: 0, cleared: 0 };
        days.push({ date: formatBusinessDate(key), outstanding: Math.max(0, running), cleared: slot.cleared, added: slot.added });
        running = running - slot.added + slot.cleared;
      }
      days.reverse();

      setDuesTrend(days);
      setDuesStats({ outstanding: outstandingNow, recovered, recoveredAll });
    } catch (e) {
      console.warn("fetchDuesAnalytics failed:", e);
      // Fail-safe: keep UI usable with an empty single-day point so charts/exports don't crash.
      const today = format(new Date(), "dd MMM");
      setDuesTrend([{ date: today, outstanding: 0, cleared: 0, added: 0 }]);
      setDuesStats({ outstanding: 0, recovered: 0, recoveredAll: 0 });
    }
  };

  const fetchWalletAnalytics = async () => {
    try {
      const today = new Date();
      const fromRaw = dateRange.from instanceof Date && !isNaN(dateRange.from.getTime()) ? dateRange.from : today;
      const toRaw = dateRange.to instanceof Date && !isNaN(dateRange.to.getTime()) ? dateRange.to : fromRaw;
      const [a, b] = fromRaw.getTime() <= toRaw.getTime() ? [fromRaw, toRaw] : [toRaw, fromRaw];
      const businessDates = getIsoDateSpan(
        getCurrentBusinessDate(storeHours.resetTime, a),
        getCurrentBusinessDate(storeHours.resetTime, b),
      );
      const isSingleDay = businessDates.length === 1;
      const hourlyBuckets = isSingleDay ? getHourlyBuckets(a, b) : [];

      const { data } = await (supabase as any)
        .from("medico_customer_wallet_transactions")
        .select("type, amount, created_at")
        .eq("store_id", storeId)
        .gte("created_at", a.toISOString())
        .lt("created_at", new Date(b.getTime() + 1).toISOString());

      const byDay = new Map<string, { recharged: number; spent: number }>();
      const byHour = new Map<string, { recharged: number; spent: number }>();
      businessDates.forEach((date) => byDay.set(date, { recharged: 0, spent: 0 }));
      hourlyBuckets.forEach((bucket) => byHour.set(bucket.key, { recharged: 0, spent: 0 }));
      ((data as any[]) || []).forEach((r) => {
        const createdAt = new Date(r.created_at);
        const key = isSingleDay ? getHourlyBucketKey(hourlyBuckets, createdAt) : getCurrentBusinessDate(storeHours.resetTime, createdAt);
        if (!key) return;
        const slot = isSingleDay ? byHour.get(key) : byDay.get(key);
        if (!slot) return;
        const amt = Number(r.amount || 0);
        if (r.type === "deduct") slot.spent += amt;
        else slot.recharged += amt; // recharge or refund
      });

      const rows: { date: string; recharged: number; spent: number; net: number }[] = [];
      if (isSingleDay) {
        for (const bucket of hourlyBuckets) {
          const slot = byHour.get(bucket.key) || { recharged: 0, spent: 0 };
          rows.push({ date: bucket.label, recharged: slot.recharged, spent: slot.spent, net: slot.recharged - slot.spent });
        }
        setWalletTrend(rows);
        return;
      }

      for (const key of businessDates) {
        const slot = byDay.get(key) || { recharged: 0, spent: 0 };
        rows.push({ date: formatBusinessDate(key), recharged: slot.recharged, spent: slot.spent, net: slot.recharged - slot.spent });
      }
      setWalletTrend(rows);
    } catch (e) {
      console.warn("fetchWalletAnalytics failed:", e);
      setWalletTrend([]);
    }
  };

  const fetchAnalytics = async () => {
    setLoading(true);
    
    const now = new Date();
    // Use the store's daily Refresh Time to define what "today" means.
    // If resetTime is 16:37, "today" runs from 16:37 → next-day 16:37.
    const bdToday = getCurrentBusinessDate(storeHours.resetTime);
    const bdYesterday = shiftIsoDate(bdToday, -1);
    const todayRange = getBusinessDayRange(bdToday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const yestRange = getBusinessDayRange(bdYesterday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const todayStart = todayRange.start;
    const todayEnd = todayRange.end;
    const yesterdayStart = yestRange.start;
    const yesterdayEnd = yestRange.end;
    // Rolling 7-day window aligned to the business-day start.
    const weekStart = new Date(new Date(todayStart).getTime() - 6 * 86_400_000).toISOString();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();

    // Fetch all accepted/completed orders for the year (including accepted, preparing, ready, completed, delivered)
    const { data: ordersRaw, error: ordersErr } = await supabase
      .from("medico_orders")
      .select("*").neq("status", "deleted")
      .eq("store_id", storeId)
      .in("status", ["accepted", "preparing", "ready", "completed", "delivered"])
      .gte("created_at", yearStart);

    if (ordersErr) {
      console.error("analytics orders error", ordersErr);
    }

    let orders: any[] | null = null;
    if (ordersRaw) {
      // Fetch order items separately (no PostgREST FK relationship is defined)
      const orderIds = ordersRaw.map((o: any) => o.id);
      let itemsByOrder: Record<string, any[]> = {};
      if (orderIds.length > 0) {
        const { data: items } = await supabase
          .from("medico_order_items")
          .select("*")
          .in("order_id", orderIds);
        (items || []).forEach((it: any) => {
          (itemsByOrder[it.order_id] ||= []).push(it);
        });
      }
      orders = ordersRaw.map((o: any) => ({
        ...o,
        medico_order_items: itemsByOrder[o.id] || [],
      }));
      setAllOrders(orders);
    }

    if (orders) {

      // Calculate revenue for different periods
      const todayRevenue = orders
        .filter(o => new Date(o.created_at) >= new Date(todayStart) && new Date(o.created_at) < new Date(todayEnd))
        .reduce((sum, o) => sum + Number(o.total_amount), 0);
      
      const yesterdayRevenue = orders
        .filter(o => new Date(o.created_at) >= new Date(yesterdayStart) && new Date(o.created_at) < new Date(yesterdayEnd))
        .reduce((sum, o) => sum + Number(o.total_amount), 0);

      const weekRevenue = orders
        .filter(o => new Date(o.created_at) >= new Date(weekStart) && new Date(o.created_at) < new Date(todayEnd))
        .reduce((sum, o) => sum + Number(o.total_amount), 0);

      const monthRevenue = orders
        .filter(o => new Date(o.created_at) >= new Date(monthStart))
        .reduce((sum, o) => sum + Number(o.total_amount), 0);

      const yearRevenue = orders.reduce((sum, o) => sum + Number(o.total_amount), 0);

      setRevenue({
        today: todayRevenue,
        week: weekRevenue,
        month: monthRevenue,
        year: yearRevenue,
        yesterdayRevenue
      });

      // Filter orders by date range for other analytics
      const filteredOrders = orders.filter(o => {
        const orderDate = new Date(o.created_at);
        return orderDate >= dateRange.from && orderDate <= dateRange.to;
      });

      // Calculate top 20 items
      const itemMap = new Map<string, { quantity: number; revenue: number }>();
      filteredOrders.forEach(order => {
        ((order.medico_order_items ?? order.order_items) as any[])?.forEach(item => {
          const existing = itemMap.get(item.item_name) || { quantity: 0, revenue: 0 };
          itemMap.set(item.item_name, {
            quantity: existing.quantity + item.quantity,
            revenue: existing.revenue + lineBillRevenue(order, item)
          });
        });
      });

      const topItemsArray = Array.from(itemMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 20);
      setTopItems(topItemsArray);

      // Calculate online vs offline sales with order counts
      const onlineOrders = filteredOrders.filter(o => o.is_online_order);
      const offlineOrders = filteredOrders.filter(o => !o.is_online_order);
      
      const onlineSales = onlineOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
      const offlineSales = offlineOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);

      setSalesChannels([
        { name: "Offline (POS)", value: offlineSales },
        { name: "Online Bills", value: onlineSales }
      ]);

      // Set online vs offline comparison data
      setOnlineVsOffline([
        { name: "Offline (In-Store)", revenue: offlineSales, orders: offlineOrders.length },
        { name: "Online Platforms", revenue: onlineSales, orders: onlineOrders.length }
      ]);

      // Calculate platform-wise sales breakdown for online orders
      const platformMap = new Map<string, { revenue: number; orders: number }>();
      
      onlineOrders.forEach(order => {
        const platform = order.online_platform || "Other";
        const existing = platformMap.get(platform) || { revenue: 0, orders: 0 };
        platformMap.set(platform, {
          revenue: existing.revenue + Number(order.total_amount),
          orders: existing.orders + 1
        });
      });

      const platformSalesArray = Array.from(platformMap.entries())
        .map(([name, data]) => ({ name, ...data }))
        .sort((a, b) => b.revenue - a.revenue);
      setPlatformSales(platformSalesArray);

      // Calculate peak hours
      const hourMap = new Map<number, { orders: number; revenue: number }>();
      for (let i = 0; i < 24; i++) {
        hourMap.set(i, { orders: 0, revenue: 0 });
      }

      filteredOrders.forEach(order => {
        const hour = new Date(order.created_at).getHours();
        const existing = hourMap.get(hour) || { orders: 0, revenue: 0 };
        hourMap.set(hour, {
          orders: existing.orders + 1,
          revenue: existing.revenue + Number(order.total_amount)
        });
      });

      const peakHoursArray = Array.from(hourMap.entries())
        .map(([hour, data]) => ({
          hour: `${hour.toString().padStart(2, '0')}:00`,
          ...data
        }))
        .filter(h => parseInt(h.hour) >= 6 && parseInt(h.hour) <= 23);
      setPeakHours(peakHoursArray);

      // Calculate peak days (by day of week)
      const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayMap = new Map<number, { orders: number; revenue: number }>();
      for (let i = 0; i < 7; i++) {
        dayMap.set(i, { orders: 0, revenue: 0 });
      }

      filteredOrders.forEach(order => {
        const dayOfWeek = new Date(order.created_at).getDay();
        const existing = dayMap.get(dayOfWeek) || { orders: 0, revenue: 0 };
        dayMap.set(dayOfWeek, {
          orders: existing.orders + 1,
          revenue: existing.revenue + Number(order.total_amount)
        });
      });

      const peakDaysArray = Array.from(dayMap.entries())
        .map(([day, data]) => ({
          day: dayNames[day],
          ...data
        }));
      setPeakDays(peakDaysArray);


      // Calculate weekly trend (last 12 weeks)
      const twelveWeeksAgo = subDays(now, 84);
      const weeks = eachWeekOfInterval({ start: twelveWeeksAgo, end: now });
      const weeklyData = weeks.map(weekStart => {
        const weekEnd = endOfWeek(weekStart);
        const weekOrders = orders.filter(o => {
          const orderDate = new Date(o.created_at);
          return orderDate >= weekStart && orderDate <= weekEnd;
        });
        const weekRevenue = weekOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
        return {
          period: format(weekStart, 'MMM dd'),
          revenue: weekRevenue,
          orders: weekOrders.length,
          avgOrderValue: weekOrders.length > 0 ? weekRevenue / weekOrders.length : 0
        };
      });
      setWeeklyTrend(weeklyData);

      // Calculate monthly trend (last 12 months)
      const twelveMonthsAgo = subMonths(now, 11);
      const months = eachMonthOfInterval({ start: startOfMonth(twelveMonthsAgo), end: now });
      const monthlyData = months.map(monthStart => {
        const monthEnd = endOfMonth(monthStart);
        const monthOrders = orders.filter(o => {
          const orderDate = new Date(o.created_at);
          return orderDate >= monthStart && orderDate <= monthEnd;
        });
        const monthRevenue = monthOrders.reduce((sum, o) => sum + Number(o.total_amount), 0);
        return {
          period: format(monthStart, 'MMM yy'),
          revenue: monthRevenue,
          orders: monthOrders.length,
          avgOrderValue: monthOrders.length > 0 ? monthRevenue / monthOrders.length : 0
        };
      });
      setMonthlyTrend(monthlyData);
    }

    // Fetch category sales
    const { data: categories } = await supabase
      .from("medico_catalog_categories")
      .select("id, name")
      .eq("store_id", storeId);

    const { data: catalogItems } = await supabase
      .from("medico_catalog_items")
      .select("id, name, category_id")
      .eq("store_id", storeId);

    if (categories && catalogItems && orders) {
      const filteredOrders = orders.filter(o => {
        const orderDate = new Date(o.created_at);
        return orderDate >= dateRange.from && orderDate <= dateRange.to;
      });

      const categoryMap = new Map<string, { name: string; revenue: number; count: number }>();
      
      categories.forEach(cat => {
        categoryMap.set(cat.id, { name: cat.name, revenue: 0, count: 0 });
      });

      filteredOrders.forEach(order => {
        ((order.medico_order_items ?? order.order_items) as any[])?.forEach(item => {
          const catalogItem = catalogItems.find(m => m.id === item.catalog_item_id);
          if (catalogItem && catalogItem.category_id) {
            const catData = categoryMap.get(catalogItem.category_id);
            if (catData) {
              categoryMap.set(catalogItem.category_id, {
                ...catData,
                revenue: catData.revenue + lineBillRevenue(order, item),
                count: catData.count + item.quantity
              });
            }
          }
        });
      });

      const categoryArray = Array.from(categoryMap.values())
        .filter(c => c.revenue > 0)
        .sort((a, b) => b.revenue - a.revenue);
      setCategorySales(categoryArray);
    }

    // No sample/fallback data — show real data only

    setLoading(false);
  };


  const formatCurrency = (value: number) => formatReportCurrency(value, cs);

  const todayChange = revenue.yesterdayRevenue > 0 
    ? ((revenue.today - revenue.yesterdayRevenue) / revenue.yesterdayRevenue * 100).toFixed(1)
    : 0;

  const selectedBusinessFrom = getCurrentBusinessDate(storeHours.resetTime, dateRange.from);
  const selectedBusinessTo = getCurrentBusinessDate(storeHours.resetTime, dateRange.to);
  const selectedRangeLabel = `${formatBusinessDate(selectedBusinessFrom)} - ${formatBusinessDate(selectedBusinessTo, true)}`;
  const selectedRangeFileLabel = `${selectedBusinessFrom}_to_${selectedBusinessTo}`;
  const isSingleBusinessDayRange = selectedBusinessFrom === selectedBusinessTo;

  const exportToExcel = () => {
    const wb = XLSX.utils.book_new();

    // Same orders and same inclusive range the on-screen charts use
    const rangeFrom = new Date(dateRange.from);
    const rangeTo = new Date(dateRange.to);
    const rangeOrders = allOrders.filter((o) => {
      const d = new Date(o.created_at);
      return d >= rangeFrom && d <= rangeTo;
    });
    const rangeRevenue = rangeOrders.reduce((s, o) => s + Number(o.total_amount), 0);
    // Buckets (weeks/months) clipped to the selected range
    const bucketRows = (periods: Date[], endOf: (d: Date) => Date, label: (d: Date) => string) =>
      periods.map((p) => {
        const start = p < rangeFrom ? rangeFrom : p;
        const endCandidate = endOf(p);
        const end = endCandidate > rangeTo ? rangeTo : endCandidate;
        const bucket = rangeOrders.filter((o) => {
          const d = new Date(o.created_at);
          return d >= start && d <= end;
        });
        const bucketRevenue = bucket.reduce((s, o) => s + Number(o.total_amount), 0);
        return [label(p), bucketRevenue, bucket.length, bucket.length > 0 ? Math.round(bucketRevenue / bucket.length) : 0];
      });
    const hasValidRange = rangeFrom <= rangeTo;

    // Revenue Summary Sheet
    const revenueSummary = [
      ["Revenue Summary", ""],
      ["Period", "Amount"],
      ["Today", revenue.today],
      ["This Week", revenue.week],
      ["This Month", revenue.month],
      ["This Year", revenue.year],
      ["Selected Range Revenue", rangeRevenue],
      ["Selected Range Bills", rangeOrders.length],
      ["", ""],
      ["Date Range", selectedRangeLabel]
    ];
    const wsRevenue = XLSX.utils.aoa_to_sheet(revenueSummary);
    XLSX.utils.book_append_sheet(wb, wsRevenue, "Revenue Summary");

    // Top Items Sheet
    const topItemsData = [
      ["Top 20 Items"],
      ["Rank", "Item Name", "Quantity Sold", "Revenue"],
      ...topItems.map((item, index) => [index + 1, item.name, item.quantity, item.revenue])
    ];
    const wsTopItems = XLSX.utils.aoa_to_sheet(topItemsData);
    XLSX.utils.book_append_sheet(wb, wsTopItems, "Top Items");

    // Category Sales Sheet
    const categorySalesData = [
      ["Sales by Category"],
      ["Category", "Items Sold", "Revenue"],
      ...categorySales.map(cat => [cat.name, cat.count, cat.revenue])
    ];
    const wsCategories = XLSX.utils.aoa_to_sheet(categorySalesData);
    XLSX.utils.book_append_sheet(wb, wsCategories, "Category Sales");

    // Sales Channels Sheet
    const channelsData = [
      ["Sales Channel Split"],
      ["Channel", "Revenue"],
      ...salesChannels.map(channel => [channel.name, channel.value])
    ];
    const wsChannels = XLSX.utils.aoa_to_sheet(channelsData);
    XLSX.utils.book_append_sheet(wb, wsChannels, "Sales Channels");

    // Peak Hours Sheet
    const peakHoursData = [
      ["Peak Hours Analysis"],
      ["Hour", "Orders", "Revenue"],
      ...peakHours.map(hour => [hour.hour, hour.orders, hour.revenue])
    ];
    const wsPeakHours = XLSX.utils.aoa_to_sheet(peakHoursData);
    XLSX.utils.book_append_sheet(wb, wsPeakHours, "Peak Hours");

    // Peak Days Sheet
    const peakDaysData = [
      ["Peak Days Analysis"],
      ["Day", "Orders", "Revenue"],
      ...peakDays.map(day => [day.day, day.orders, day.revenue])
    ];
    const wsPeakDays = XLSX.utils.aoa_to_sheet(peakDaysData);
    XLSX.utils.book_append_sheet(wb, wsPeakDays, "Peak Days");

    // Weekly Trend Sheet
    const weekPeriods = hasValidRange ? eachWeekOfInterval({ start: rangeFrom, end: rangeTo }) : [];
    const weeklyTrendData = [
      ["Weekly Trend (Selected Range)"],
      ["Week", "Revenue", "Bills", "Avg Bill Value"],
      ...bucketRows(weekPeriods, (d) => endOfWeek(d), (d) => format(d, 'MMM dd')),
    ];
    const wsWeekly = XLSX.utils.aoa_to_sheet(weeklyTrendData);
    XLSX.utils.book_append_sheet(wb, wsWeekly, "Weekly Trend");

    // Monthly Trend Sheet
    const monthPeriods = hasValidRange ? eachMonthOfInterval({ start: startOfMonth(rangeFrom), end: rangeTo }) : [];
    const monthlyTrendData = [
      ["Monthly Trend (Selected Range)"],
      ["Month", "Revenue", "Bills", "Avg Bill Value"],
      ...bucketRows(monthPeriods, (d) => endOfMonth(d), (d) => format(d, 'MMM yy')),
    ];
    const wsMonthly = XLSX.utils.aoa_to_sheet(monthlyTrendData);
    XLSX.utils.book_append_sheet(wb, wsMonthly, "Monthly Trend");

    // Dues Summary Sheet — uses the exact selected business-day range.
    const rangeLabel = selectedRangeLabel;
    const duesSummary = [
      ["Dues Summary"],
      ["Date Range", rangeLabel],
      ["Metric", "Amount"],
      ["Outstanding Dues (current)", duesStats.outstanding],
      [`Recovered (${rangeLabel})`, duesStats.recovered],
      ["Total Recovered (All-Time)", duesStats.recoveredAll],
    ];
    const wsDuesSummary = XLSX.utils.aoa_to_sheet(duesSummary);
    XLSX.utils.book_append_sheet(wb, wsDuesSummary, "Dues Summary");

    // Dues Trend Sheet (selected date range) — always include header + at least one row.
    const trendRows = duesTrend.length > 0
      ? duesTrend.map((d) => [d.date, d.outstanding, d.added, d.cleared])
      : [[formatBusinessDate(selectedBusinessFrom), 0, 0, 0]];
    const duesTrendData = [
      [`Dues Trend (${rangeLabel})`],
      ["Date", "Outstanding", "Added", "Cleared"],
      ...trendRows,
    ];
    const wsDuesTrend = XLSX.utils.aoa_to_sheet(duesTrendData);
    XLSX.utils.book_append_sheet(wb, wsDuesTrend, "Dues Trend");

    // Download file
    XLSX.writeFile(wb, `Analytics_Report_${selectedRangeFileLabel}.xlsx`);
  };

  const exportDuesCsv = () => {
    if (duesTrend.length === 0) {
      toast({ title: "Nothing to export", description: "No dues data in this period." });
      return;
    }
    const totals = duesTrend.reduce(
      (acc, d) => ({ added: acc.added + d.added, cleared: acc.cleared + d.cleared }),
      { added: 0, cleared: 0 },
    );
    downloadCsv(`outstanding_dues_${selectedRangeFileLabel}`, ['Date', 'Outstanding', 'Added', 'Cleared'], [
      ...duesTrend.map((d) => [d.date, d.outstanding, d.added, d.cleared]),
      [],
      ['Totals', '', totals.added, totals.cleared],
      ['Outstanding (current)', duesStats.outstanding, '', ''],
      ['Recovered (range)', duesStats.recovered, '', ''],
    ]);
  };

  const exportDuesPdf = async () => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    const rangeLabel = selectedRangeLabel.replace(' - ', ' to ');
    doc.setFontSize(16);
    doc.text('Outstanding Dues Report', 14, 18);
    doc.setFontSize(10);
    doc.text(rangeLabel, 14, 26);
    doc.text(`Outstanding (current): ${cs}${duesStats.outstanding.toLocaleString()}`, 14, 34);
    doc.text(`Recovered in range: ${cs}${duesStats.recovered.toLocaleString()}`, 14, 40);

    let y = 52;
    doc.setFontSize(11);
    doc.text('Date', 14, y);
    doc.text('Outstanding', 60, y);
    doc.text('Added', 110, y);
    doc.text('Cleared', 150, y);
    doc.line(14, y + 2, 196, y + 2);
    y += 8;
    doc.setFontSize(10);
    let totalAdded = 0;
    let totalCleared = 0;
    duesTrend.forEach((d) => {
      if (y > 280) {
        doc.addPage();
        y = 20;
      }
      doc.text(d.date, 14, y);
      doc.text(`${cs}${d.outstanding.toLocaleString()}`, 60, y);
      doc.text(`${cs}${d.added.toLocaleString()}`, 110, y);
      doc.text(`${cs}${d.cleared.toLocaleString()}`, 150, y);
      totalAdded += d.added;
      totalCleared += d.cleared;
      y += 6;
    });
    y += 4;
    doc.line(14, y, 196, y);
    y += 6;
    doc.setFontSize(11);
    doc.text('Totals', 14, y);
    doc.text(`${cs}${totalAdded.toLocaleString()}`, 110, y);
    doc.text(`${cs}${totalCleared.toLocaleString()}`, 150, y);

    doc.save(`outstanding_dues_${selectedRangeFileLabel}.pdf`);
  };

  const setPresetRange = (preset: 'today' | 'yesterday' | 'week' | 'month' | 'year') => {
    const now = new Date();
    setActivePreset(preset);
    // Anchor every preset to the configured Refresh Time (business day) so
    // all per-day widgets stay in lockstep with the rest of the dashboard.
    const bdToday = getCurrentBusinessDate(storeHours.resetTime);
    const todayRange = getBusinessDayRange(bdToday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const bdYesterday = shiftIsoDate(bdToday, -1);
    const yestRange = getBusinessDayRange(bdYesterday, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const bdStartFor = (date: Date) => {
      const key = format(date, 'yyyy-MM-dd');
      return new Date(getBusinessDayRange(key, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime).start);
    };
    const todayEndExclusive = new Date(new Date(todayRange.end).getTime() - 1);
    switch (preset) {
      case 'today':
        setDateRange({ from: new Date(todayRange.start), to: todayEndExclusive });
        break;
      case 'yesterday':
        setDateRange({ from: new Date(yestRange.start), to: new Date(new Date(yestRange.end).getTime() - 1) });
        break;
      case 'week':
        setDateRange({ from: bdStartFor(subDays(now, 6)), to: todayEndExclusive });
        break;
      case 'month':
        setDateRange({ from: bdStartFor(startOfMonth(now)), to: todayEndExclusive });
        break;
      case 'year':
        setDateRange({ from: bdStartFor(startOfYear(now)), to: todayEndExclusive });
        break;
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Date Range Filter & Export */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
          <DatePresetDropdown
            options={[
              { key: "today", label: "Today" },
              { key: "yesterday", label: "Yesterday" },
              { key: "week", label: "Last 7 Days" },
              { key: "month", label: "This Month" },
              { key: "year", label: "This Year" },
            ]}
            activeKey={activePreset ?? ""}
            triggerLabel={({ today: "Today", yesterday: "Yesterday", week: "Last 7 Days", month: "This Month", year: "This Year" } as Record<string, string>)[activePreset ?? ""] ?? selectedRangeLabel}
            onSelect={(key) => setPresetRange(key as 'today' | 'yesterday' | 'week' | 'month' | 'year')}
            custom={{
              from: dateRange.from,
              to: dateRange.to,
              onApply: (from, to) => { setActivePreset('custom'); setDateRange({ from, to: endOfDay(to) }); },
            }}
          />
          <div className="hidden">
          <span className="text-sm text-muted-foreground">Quick:</span>
          <Button variant={activePreset === 'today' ? "default" : "outline"} size="sm" onClick={() => setPresetRange('today')}>Today</Button>
          <Button variant={activePreset === 'yesterday' ? "default" : "outline"} size="sm" onClick={() => setPresetRange('yesterday')}>Yesterday</Button>
          <Button variant={activePreset === 'week' ? "default" : "outline"} size="sm" onClick={() => setPresetRange('week')}>Last 7 Days</Button>
          <Button variant={activePreset === 'month' ? "default" : "outline"} size="sm" onClick={() => setPresetRange('month')}>This Month</Button>
          <Button variant={activePreset === 'year' ? "default" : "outline"} size="sm" onClick={() => setPresetRange('year')}>This Year</Button>
          
          <Popover>
            <PopoverTrigger asChild>
              <Button variant={activePreset === 'custom' ? "default" : "outline"} size="sm" className="ml-2">
                <CalendarIcon className="w-4 h-4 mr-2" />
                {selectedRangeLabel}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <div className="flex">
                <div className="p-3 border-r">
                  <p className="text-sm font-medium mb-2">From</p>
                  <Calendar
                    mode="single"
                    selected={dateRange.from}
                    onSelect={(date) => { if (date) { setActivePreset('custom'); setDateRange(prev => ({ ...prev, from: date })); } }}
                    disabled={(date) => date > new Date() || date > dateRange.to}
                  />
                </div>
                <div className="p-3">
                  <p className="text-sm font-medium mb-2">To</p>
                  <Calendar
                    mode="single"
                    selected={dateRange.to}
                    onSelect={(date) => { if (date) { setActivePreset('custom'); setDateRange(prev => ({ ...prev, to: endOfDay(date) })); } }}
                    disabled={(date) => date > new Date() || date < dateRange.from}
                  />
                </div>
              </div>
            </PopoverContent>
          </Popover>
          </div>
        </div>

        <Button size="sm" onClick={exportToExcel} className="h-9 gap-2 w-full lg:w-auto">
          <FileSpreadsheet className="w-4 h-4" />
          Export to Excel
        </Button>
      </div>

      {/* Revenue Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {/* Mobile only: KPI for the date picked in the filter, full row */}
        <Card className="col-span-full w-full md:hidden min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium leading-5 text-muted-foreground flex items-center gap-2 min-w-0">
              <CurrencyIcon className="w-4 h-4 shrink-0" />
              <span className="break-words min-w-0">Revenue ({selectedRangeLabel})</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg font-bold break-words min-w-0 leading-tight">
              {formatCurrency(allOrders.reduce((sum, o) => {
                const d = new Date(o.created_at);
                return d >= dateRange.from && d <= dateRange.to ? sum + Number(o.total_amount || 0) : sum;
              }, 0))}
            </div>
            <div className="text-xs text-muted-foreground">Selected date range</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CurrencyIcon className="w-4 h-4" />
              Today's Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(revenue.today)}</div>
            <div className={`text-xs flex items-center gap-1 ${Number(todayChange) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
              {Number(todayChange) >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
              {todayChange}% vs yesterday
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <CurrencyIcon className="w-4 h-4" />
              Yesterday's Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(revenue.yesterdayRevenue)}</div>
            <div className="text-xs text-muted-foreground">Previous business day</div>
          </CardContent>
        </Card>


        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">This Week</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(revenue.week)}</div>
            <div className="text-xs text-muted-foreground">Last 7 days</div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">This Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(revenue.month)}</div>
            <div className="text-xs text-muted-foreground">{new Date().toLocaleString('default', { month: 'long' })}</div>
          </CardContent>
        </Card>

        <Card className="col-span-full md:col-span-1 w-full min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">This Year</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(revenue.year)}</div>
            <div className="text-xs text-muted-foreground">{new Date().getFullYear()}</div>
          </CardContent>
        </Card>
      </div>

      {(() => {
        const tr = getBusinessDayRange(getCurrentBusinessDate(storeHours.resetTime), storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
        const ws = new Date(new Date(tr.start).getTime() - 6 * 86_400_000).toISOString();
        return <ReturnsAnalyticsCard storeId={storeId} revenue={revenue} todayStart={tr.start} weekStart={ws} formatCurrency={formatCurrency} />;
      })()}

      {/* Dues KPIs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border-red-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Outstanding Dues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight text-red-600">{formatCurrency(duesStats.outstanding)}</div>
            <div className="text-xs text-muted-foreground">Across all customers</div>
          </CardContent>
        </Card>
        <Card className="border-green-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Recovered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight text-green-600">{formatCurrency(duesStats.recovered)}</div>
            <div className="text-xs text-muted-foreground">
              {selectedRangeLabel}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Recovered</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-lg sm:text-xl lg:text-2xl font-bold break-words leading-tight">{formatCurrency(duesStats.recoveredAll)}</div>
            <div className="text-xs text-muted-foreground">All-time</div>
          </CardContent>
        </Card>
      </div>

      {/* Trend Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weekly Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <TrendingUp className="w-5 h-5" />
              Weekly Trend (Last 12 Weeks)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={weeklyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="period" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${cs}${(v/1000).toFixed(0)}k`} />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      const currentIndex = weeklyTrend.findIndex(w => w.period === label);
                      const previousData = currentIndex > 0 ? weeklyTrend[currentIndex - 1] : undefined;
                      const totalRevenue = weeklyTrend.reduce((sum, w) => sum + w.revenue, 0);
                      const totalOrders = weeklyTrend.reduce((sum, w) => sum + w.orders, 0);
                      return <CustomTooltip 
                        active={active} 
                        payload={payload} 
                        label={label}
                        totalRevenue={totalRevenue}
                        totalOrders={totalOrders}
                        previousData={previousData}
                      />;
                    }}
                  />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fillOpacity={1} fill="hsl(var(--primary) / 0.18)" strokeWidth={2} />
                  <Line type="monotone" dataKey="orders" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Monthly Trend */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <TrendingUp className="w-5 h-5" />
              Monthly Trend (Last 12 Months)
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="period" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${cs}${(v/1000).toFixed(0)}k`} />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      const currentIndex = monthlyTrend.findIndex(m => m.period === label);
                      const previousData = currentIndex > 0 ? monthlyTrend[currentIndex - 1] : undefined;
                      const totalRevenue = monthlyTrend.reduce((sum, m) => sum + m.revenue, 0);
                      const totalOrders = monthlyTrend.reduce((sum, m) => sum + m.orders, 0);
                      return <CustomTooltip 
                        active={active} 
                        payload={payload} 
                        label={label}
                        totalRevenue={totalRevenue}
                        totalOrders={totalOrders}
                        previousData={previousData}
                      />;
                    }}
                  />
                  <Legend />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="orders" stroke="hsl(var(--chart-2))" strokeWidth={2} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Peak Hours */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <Clock className="w-5 h-5" />
              Peak Hours
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={peakHours}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="hour" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      const totalRevenue = peakHours.reduce((sum, h) => sum + h.revenue, 0);
                      const totalOrders = peakHours.reduce((sum, h) => sum + h.orders, 0);
                      return <CustomTooltip 
                        active={active} 
                        payload={payload} 
                        label={`${label}`}
                        totalRevenue={totalRevenue}
                        totalOrders={totalOrders}
                      />;
                    }}
                  />
                  <Legend />
                  <Line type="monotone" dataKey="orders" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="revenue" stroke="hsl(var(--chart-2))" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Peak Days */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <CalendarIcon className="w-5 h-5" />
              Peak Days
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={peakDays}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="day" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      const totalRevenue = peakDays.reduce((sum, d) => sum + d.revenue, 0);
                      const totalOrders = peakDays.reduce((sum, d) => sum + d.orders, 0);
                      return <CustomTooltip 
                        active={active} 
                        payload={payload} 
                        label={`${label}`}
                        totalRevenue={totalRevenue}
                        totalOrders={totalOrders}
                      />;
                    }}
                  />
                  <Legend />
                  <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="revenue" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Online vs Offline & Platform Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Online vs Offline Sales */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <Store className="w-5 h-5" />
              Online vs Offline Sales
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {onlineVsOffline.some(d => d.revenue > 0) ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={onlineVsOffline}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `${cs}${(v/1000).toFixed(0)}k`} />
                    <Tooltip 
                      content={({ active, payload, label }) => {
                        const totalRevenue = onlineVsOffline.reduce((sum, d) => sum + d.revenue, 0);
                        const totalOrders = onlineVsOffline.reduce((sum, d) => sum + d.orders, 0);
                        return <CustomTooltip 
                          active={active} 
                          payload={payload} 
                          label={label}
                          totalRevenue={totalRevenue}
                          totalOrders={totalOrders}
                        />;
                      }}
                    />
                    <Legend />
                    <Bar dataKey="revenue" name="Revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="orders" name="Orders" fill="hsl(var(--chart-3))" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No sales data for selected period
                </div>
              )}
            </div>
            {/* Summary Cards */}
            <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t">
              {onlineVsOffline.map((item, index) => (
                <div key={item.name} className="text-center">
                  <div className="text-lg font-bold" style={{ color: index === 0 ? 'hsl(var(--primary))' : 'hsl(var(--chart-3))' }}>
                    {formatCurrency(item.revenue)}
                  </div>
                  <div className="text-xs text-muted-foreground">{item.name}</div>
                  <div className="text-sm font-medium">{item.orders} orders</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Platform-wise Sales */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <Globe className="w-5 h-5" />
              Sales by Platform
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              {platformSales.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={platformSales}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      outerRadius={80}
                      fill="hsl(var(--primary))"
                      dataKey="revenue"
                    >
                      {platformSales.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      content={({ active, payload }) => {
                        if (!active || !payload || payload.length === 0) return null;
                        const data = payload[0]?.payload;
                        const totalRevenue = platformSales.reduce((sum, p) => sum + p.revenue, 0);
                        const totalOrders = platformSales.reduce((sum, p) => sum + p.orders, 0);
                        const percent = totalRevenue > 0 ? ((data.revenue / totalRevenue) * 100).toFixed(1) : '0';
                        const orderPercent = totalOrders > 0 ? ((data.orders / totalOrders) * 100).toFixed(1) : '0';
                        
                        return (
                          <div className="bg-popover border border-border rounded-lg p-3 shadow-lg min-w-[180px]">
                            <p className="font-semibold text-sm border-b border-border pb-2 mb-2">{data.name}</p>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between items-center">
                                <span className="text-muted-foreground">Revenue:</span>
                                <span className="font-bold">{formatCurrency(data.revenue)}</span>
                              </div>
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-muted-foreground">% of Online Sales:</span>
                                <span className="text-primary font-medium">{percent}%</span>
                              </div>
                              <div className="flex justify-between items-center pt-1 border-t border-border/50">
                                <span className="text-muted-foreground">Bills:</span>
                                <span className="font-bold">{data.orders}</span>
                              </div>
                              <div className="flex justify-between items-center text-xs">
                                <span className="text-muted-foreground">% of Online Bills:</span>
                                <span className="font-medium">{orderPercent}%</span>
                              </div>
                              <div className="flex justify-between items-center pt-1 border-t border-border/50">
                                <span className="text-muted-foreground">Avg Bill:</span>
                                <span className="font-medium">{cs}{data.orders > 0 ? (data.revenue / data.orders).toFixed(0) : 0}</span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground">
                  <Globe className="w-12 h-12 mb-2 opacity-20" />
                  <p>No online platform bills</p>
                  <p className="text-xs">Integrate Amazon/Flipkart to see platform breakdown</p>
                </div>
              )}
            </div>
            {/* Platform List */}
            {platformSales.length > 0 && (
              <div className="mt-4 pt-4 border-t space-y-2">
                {platformSales.map((platform, index) => (
                  <div key={platform.name} className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      />
                      <span className="font-medium">{platform.name}</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-muted-foreground">{platform.orders} orders</span>
                      <span className="font-bold">{formatCurrency(platform.revenue)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <ManufacturerSales storeId={storeId} from={dateRange.from} to={dateRange.to} currency={cs} />

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Category Sales */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <Utensils className="w-5 h-5" />
              Sales by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categorySales} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={12} tickFormatter={(v) => `${cs}${v}`} />
                  <YAxis type="category" dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} width={100} />
                  <Tooltip 
                    content={({ active, payload, label }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const data = payload[0]?.payload;
                      const totalRevenue = categorySales.reduce((sum, c) => sum + c.revenue, 0);
                      const totalCount = categorySales.reduce((sum, c) => sum + c.count, 0);
                      const percent = totalRevenue > 0 ? ((data.revenue / totalRevenue) * 100).toFixed(1) : '0';
                      const countPercent = totalCount > 0 ? ((data.count / totalCount) * 100).toFixed(1) : '0';
                      
                      return (
                        <div className="bg-popover border border-border rounded-lg p-3 shadow-lg min-w-[180px]">
                          <p className="font-semibold text-sm border-b border-border pb-2 mb-2">{data.name}</p>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between items-center">
                              <span className="text-muted-foreground">Revenue:</span>
                              <span className="font-bold">{formatCurrency(data.revenue)}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-muted-foreground">% of Total:</span>
                              <span className="text-primary font-medium">{percent}%</span>
                            </div>
                            <div className="flex justify-between items-center pt-1 border-t border-border/50">
                              <span className="text-muted-foreground">Items Sold:</span>
                              <span className="font-bold">{data.count}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs">
                              <span className="text-muted-foreground">% of Items:</span>
                              <span className="font-medium">{countPercent}%</span>
                            </div>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Top 20 Items */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <TrendingUp className="w-5 h-5" />
              Top 20 Items
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 overflow-auto">
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background">
                  <tr className="border-b">
                    <th className="text-left py-2 font-medium">#</th>
                    <th className="text-left py-2 font-medium">Item</th>
                    <th className="text-right py-2 font-medium">Qty</th>
                    <th className="text-right py-2 font-medium">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {topItems.map((item, index) => (
                    <tr key={item.name} className="border-b border-border/50">
                      <td className="py-2 text-muted-foreground">{index + 1}</td>
                      <td className="py-2 truncate max-w-[150px]">{item.name}</td>
                      <td className="py-2 text-right">{item.quantity}</td>
                      <td className="py-2 text-right font-medium">{formatCurrency(item.revenue)}</td>
                    </tr>
                  ))}
                  {topItems.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-muted-foreground">
                        No sales data yet
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Dues Trend Chart */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
              <TrendingDown className="w-5 h-5 text-red-600" />
              Outstanding Dues — {selectedRangeLabel.replace(' - ', ' to ')}
            </CardTitle>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={exportDuesCsv} className="gap-1.5">
                <Download className="w-3.5 h-3.5" />
                CSV
              </Button>
              <Button variant="outline" size="sm" onClick={exportDuesPdf} className="gap-1.5">
                <Download className="w-3.5 h-3.5" />
                PDF
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            {duesTrend.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No dues activity in the selected date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={duesTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${cs}${(v/1000).toFixed(1)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  {isSingleBusinessDayRange ? (
                    <>
                      <Bar dataKey="outstanding" name="Outstanding" fill="hsl(0 75% 50% / 0.22)" barSize={28} />
                      <Bar dataKey="cleared" name="Cleared" fill="hsl(140 60% 40% / 0.35)" barSize={28} />
                      <Bar dataKey="added" name="Added" fill="hsl(30 90% 50% / 0.35)" barSize={28} />
                    </>
                  ) : (
                    <>
                      <Area type="monotone" dataKey="outstanding" name="Outstanding" stroke="hsl(0 75% 50%)" fill="hsl(0 75% 50% / 0.18)" strokeWidth={2} />
                      <Line type="monotone" dataKey="cleared" name="Cleared" stroke="hsl(140 60% 40%)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="added" name="Added" stroke="hsl(30 90% 50%)" strokeWidth={2} dot={{ r: 3 }} />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Wallet Transaction Trend */}
      {walletEnabled && (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-start gap-2 text-base sm:text-lg leading-snug [&>svg]:shrink-0 [&>svg]:mt-1">
            <TrendingUp className="w-5 h-5 text-amber-600" />
            Virtual Wallet Transactions — {selectedRangeLabel.replace(' - ', ' to ')}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-64">
            {walletTrend.length === 0 || walletTrend.every(d => d.recharged === 0 && d.spent === 0) ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                No wallet activity in the selected date range.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={walletTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="date" stroke="hsl(var(--muted-foreground))" fontSize={11} interval="preserveStartEnd" minTickGap={28} />
                  <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `${cs}${(v/1000).toFixed(1)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  {isSingleBusinessDayRange ? (
                    <>
                      <Bar dataKey="recharged" name="Recharged" fill="hsl(140 60% 40% / 0.35)" barSize={32} />
                      <Bar dataKey="spent" name="Spent" fill="hsl(0 75% 50% / 0.35)" barSize={32} />
                    </>
                  ) : (
                    <>
                      <Line type="monotone" dataKey="recharged" name="Recharged" stroke="hsl(140 60% 40%)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="spent" name="Spent" stroke="hsl(0 75% 50%)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="net" name="Net Flow" stroke="hsl(40 90% 50%)" strokeWidth={2} strokeDasharray="4 4" dot={false} />
                    </>
                  )}
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </CardContent>
      </Card>
      )}
    </div>
  );
}
