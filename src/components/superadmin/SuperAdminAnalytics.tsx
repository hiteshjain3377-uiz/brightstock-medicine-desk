import { useState, useEffect, useMemo } from "react";
import StoreGrowthChart from "@/components/superadmin/StoreGrowthChart";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  Store,
  IndianRupee,
  BarChart3,
  PieChart,
  Loader2,
  UserPlus,
  Download,
  Users,
  Calendar,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  CirclePause,
  Clock,
  MessageSquare,
  Percent,
  Target,
  Workflow,
  Plug,
  Ticket,
  CreditCard,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import QuickDateFilter from "./QuickDateFilter";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, subDays, startOfDay } from "date-fns";
import { exportSheetsToExcel } from "@/lib/excel";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";

interface DailyStoreData {
  date: string;
  count: number;
}

interface AnalyticsData {
  totalRevenue: number;
  totalStores: number;
  starterPlanStores: number;
  growthPlanStores: number;
  proPlanStores: number;
  monthlyRevenue: number;
  recentRevenue: Array<{
    month: string;
    amount: number;
  }>;
  planDistribution: Array<{
    planType: string;
    count: number;
    revenue: number;
  }>;
  dailyNewStores: DailyStoreData[];
}

interface SuperAdminAnalyticsProps {
  dataSource?: "local" | "synced";
}

const SuperAdminAnalytics = ({ dataSource = "synced" }: SuperAdminAnalyticsProps) => {
  const isLocal = dataSource === "local";
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsData>({
    totalRevenue: 0,
    totalStores: 0,
    starterPlanStores: 0,
    growthPlanStores: 0,
    proPlanStores: 0,
    monthlyRevenue: 0,
    recentRevenue: [],
    planDistribution: [],
    dailyNewStores: []
  });
  const [dateFilter, setDateFilter] = useState("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [tickets, setTickets] = useState<Array<{ id: string; status: string; created_at: string }>>([]);
  const [queries, setQueries] = useState<Array<{ id: string; lifecycle_state: string; lead_stage: string; created_at: string; first_contacted_at: string | null }>>([]);
  const [syncedProducts, setSyncedProducts] = useState<Array<{ product_name: string; product_slug: string; is_active: boolean; total_stores_synced: number; total_tickets_synced: number; total_subscriptions_synced: number; total_leads_synced: number; total_transactions_synced: number; total_analytics_synced: number }>>([]);
  const [syncedStoresCount, setSyncedStoresCount] = useState(0);
  const [syncedTicketsCount, setSyncedTicketsCount] = useState(0);
  const [syncedLeadsCount, setSyncedLeadsCount] = useState(0);
  const [syncedSubscriptionsCount, setSyncedSubscriptionsCount] = useState(0);

  useEffect(() => {
    fetchAnalyticsData();
    fetchTicketLeadData();
    if (!isLocal) fetchSyncedOverview();
  }, [dateFilter, dateRange, dataSource]);

  // Realtime subscriptions for auto-refresh
  useEffect(() => {
    const realtimeTables = isLocal
      ? ["store_subscriptions", "stores", "support_tickets", "contact_queries"]
      : ["synced_subscriptions", "synced_stores", "synced_tickets", "synced_leads", "synced_transactions", "store_subscriptions", "stores"];

    const channel = supabase.channel(`analytics-realtime-${dataSource}`);
    realtimeTables.forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        fetchAnalyticsData();
        if (!isLocal) fetchSyncedOverview();
        fetchTicketLeadData();
      });
    });
    channel.subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [dataSource]);

  const fetchTicketLeadData = async () => {
    const ticketTable = isLocal ? "support_tickets" : ("synced_tickets" as any);
    const leadTable = isLocal ? "contact_queries" : ("synced_leads" as any);

    const [{ data: ticketsData }, { data: queriesData }] = await Promise.all([
      supabase.from(ticketTable).select("id, status, created_at"),
      isLocal
        ? supabase.from(leadTable).select("id, lifecycle_state, lead_stage, created_at, first_contacted_at")
        : supabase.from(leadTable).select("id, lifecycle_state, lead_stage, created_at, first_contacted_at"),
    ]);
    const mappedTickets = (ticketsData as any[] ?? []).map((t: any) => ({
      id: t.id,
      status: t.status ?? "open",
      created_at: t.created_at,
    }));
    const mappedQueries = (queriesData as any[] ?? []).map((q: any) => ({
      id: q.id,
      lifecycle_state: q.lifecycle_state ?? "active",
      lead_stage: q.lead_stage ?? "fresh",
      created_at: q.created_at,
      first_contacted_at: q.first_contacted_at ?? null,
    }));
    setTickets(mappedTickets);
    setQueries(mappedQueries);
  };

  const ticketStats = useMemo(() => getTicketKpis(tickets), [tickets]);
  const queryStats = useMemo(() => getQueryKpis(queries), [queries]);

  const fetchSyncedOverview = async () => {
    const [productsRes, storesRes, ticketsRes, leadsRes, subsRes] = await Promise.all([
      supabase.from("connected_products" as any).select("product_name, product_slug, is_active, total_stores_synced, total_tickets_synced, total_subscriptions_synced, total_leads_synced, total_transactions_synced, total_analytics_synced"),
      supabase.from("synced_stores" as any).select("id", { count: "exact", head: true }),
      supabase.from("synced_tickets" as any).select("id", { count: "exact", head: true }),
      supabase.from("synced_leads" as any).select("id", { count: "exact", head: true }),
      supabase.from("synced_subscriptions" as any).select("id", { count: "exact", head: true }),
    ]);
    setSyncedProducts((productsRes.data as any) ?? []);
    setSyncedStoresCount(storesRes.count ?? 0);
    setSyncedTicketsCount(ticketsRes.count ?? 0);
    setSyncedLeadsCount(leadsRes.count ?? 0);
    setSyncedSubscriptionsCount(subsRes.count ?? 0);
  };

  const fetchAnalyticsData = async () => {
    try {
      // Use local tables for HeadAdmin, synced tables for SuperAdmin
      const subsTable = isLocal ? "store_subscriptions" : ("synced_subscriptions" as any);
      const storesTable = isLocal ? "stores" : ("synced_stores" as any);

      let subsQuery = supabase
        .from(subsTable)
        .select("plan_type, amount, created_at, payment_status");

      if (dateRange.from) {
        subsQuery = subsQuery.gte("created_at", dateRange.from.toISOString());
      }
      if (dateRange.to) {
        subsQuery = subsQuery.lte("created_at", dateRange.to.toISOString());
      }

      const { data: rawSubscriptions, error: subsError } = await subsQuery;

      if (subsError) throw subsError;

      const subscriptions = (rawSubscriptions as any[] ?? []).map((s: any) => ({
        plan_type: s.plan_type ?? "",
        amount: Number(s.amount) || 0,
        created_at: s.created_at,
        payment_status: s.payment_status ?? "completed",
      }));

      // Fetch stores data
      const { data: rawStores, error: storesError } = await supabase
        .from(storesTable)
        .select("id, created_at, status");

      if (storesError) throw storesError;

      const stores = (rawStores as any[] ?? []).map((s: any) => ({
        id: s.id,
        created_at: s.created_at,
        status: s.status ?? "active",
      }));

      // Calculate analytics
      const isApprovedStatus = (s: string) => ["approved", "completed", "paid"].includes(s);
      const totalRevenue = subscriptions.filter(sub => isApprovedStatus(sub.payment_status)).reduce((sum, sub) => sum + (sub.amount || 0), 0) || 0;
      const totalStores = stores.length || 0;

      // Plan distribution
      const planCounts = subscriptions?.reduce((acc: any, sub) => {
        const tier = sub.plan_type?.startsWith('pro_') ? 'pro' : sub.plan_type?.startsWith('growth_') ? 'growth' : 'starter';
        acc[tier] = (acc[tier] || 0) + 1;
        return acc;
      }, {}) || {};

      const starterPlanStores = planCounts.starter || 0;
      const growthPlanStores = planCounts.growth || 0;
      const proPlanStores = planCounts.pro || 0;

      // Monthly revenue calculation (last 6 months)
      const currentDate = new Date();
      const sixMonthsAgo = new Date(currentDate);
      sixMonthsAgo.setMonth(currentDate.getMonth() - 6);

      const monthlyData = subscriptions
        ?.filter(sub => new Date(sub.created_at) >= sixMonthsAgo)
        .reduce((acc: any, sub) => {
          const month = new Date(sub.created_at).toLocaleDateString('en-US', { 
            month: 'short', 
            year: 'numeric' 
          });
          acc[month] = (acc[month] || 0) + (sub.amount || 0);
          return acc;
        }, {}) || {};

      const recentRevenue = Object.entries(monthlyData).map(([month, amount]) => ({
        month,
        amount: amount as number
      }));

      // Current month revenue
      const currentMonth = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
      const monthlyRevenue = monthlyData[currentMonth] || 0;

      // Plan distribution with revenue
      const planDistribution = [
        {
          planType: 'Starter',
          count: starterPlanStores,
          revenue: subscriptions?.filter(sub => sub.plan_type?.startsWith('starter_'))
            .reduce((sum, sub) => sum + (sub.amount || 0), 0) || 0
        },
        {
          planType: 'Growth',
          count: growthPlanStores,
          revenue: subscriptions?.filter(sub => sub.plan_type?.startsWith('growth_'))
            .reduce((sum, sub) => sum + (sub.amount || 0), 0) || 0
        },
        {
          planType: 'Pro',
          count: proPlanStores,
          revenue: subscriptions?.filter(sub => sub.plan_type?.startsWith('pro_'))
            .reduce((sum, sub) => sum + (sub.amount || 0), 0) || 0
        }
      ];

      // Daily new stores (last 30 days)
      const last30Days: DailyStoreData[] = [];
      for (let i = 29; i >= 0; i--) {
        const day = startOfDay(subDays(new Date(), i));
        const dayStr = format(day, 'yyyy-MM-dd');
        const count = (stores || []).filter(s => {
          const created = format(startOfDay(new Date(s.created_at)), 'yyyy-MM-dd');
          return created === dayStr;
        }).length;
        last30Days.push({ date: format(day, 'dd MMM'), count });
      }

      setData({
        totalRevenue,
        totalStores,
        starterPlanStores,
        growthPlanStores,
        proPlanStores,
        monthlyRevenue,
        recentRevenue,
        planDistribution,
        dailyNewStores: last30Days
      });

    } catch (error: any) {
      toast({
        title: "Error loading analytics",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: "Overview",
          data: [
            {
              "Total Revenue": data.totalRevenue,
              "Total Stores": data.totalStores,
              "Starter Plans": data.starterPlanStores,
              "Growth Plans": data.growthPlanStores,
              "Pro Plans": data.proPlanStores,
              "Monthly Revenue": data.monthlyRevenue,
            },
          ],
          cols: [{ wch: 18 }, { wch: 14 }, { wch: 16 }, { wch: 16 }, { wch: 12 }, { wch: 16 }],
        },
        {
          name: "Daily New Stores",
          data: data.dailyNewStores.map((item) => ({ Date: item.date, "New Stores": item.count })),
          cols: [{ wch: 14 }, { wch: 14 }],
        },
        {
          name: "Plan Distribution",
          data: data.planDistribution.map((plan) => ({ Plan: plan.planType, Subscriptions: plan.count, Revenue: plan.revenue })),
          cols: [{ wch: 14 }, { wch: 16 }, { wch: 14 }],
        },
        {
          name: "Revenue Trend",
          data: data.recentRevenue.map((item) => ({ Month: item.month, Revenue: item.amount })),
          cols: [{ wch: 16 }, { wch: 14 }],
        },
      ],
      `superadmin_analytics_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );

    toast({ title: "Exported", description: "Analytics Excel downloaded." });
  };

  const KpiCard = ({ label, value, sub, icon: Icon, accent }: { label: string; value: string | number; sub?: string; icon: any; accent?: string }) => (
    <div className="rounded-2xl border border-border/70 bg-card px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
          <p className={`mt-1 text-xl font-bold ${accent ?? "text-foreground"}`}>{value}</p>
          {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Analytics Dashboard</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">
            Platform-wide revenue and store insights
          </p>
        </div>
        <Button onClick={handleExportExcel} className="gap-2 w-full sm:w-auto">
          <Download className="h-4 w-4" />
          Export Excel
        </Button>
      </div>

      {/* Quick Date Filter */}
      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      {/* Ticket stats overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={ticketStats.total} icon={Users} />
        <KpiCard label="Resolved" value={ticketStats.resolved} icon={CheckCircle2} />
        <KpiCard label="Delayed" value={ticketStats.overdue} icon={AlertTriangle} accent={ticketStats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Delayed %" value={`${ticketStats.delayedPct}%`} icon={Percent} accent={ticketStats.delayedPct > 20 ? "text-destructive" : undefined} />
        <KpiCard label="Open" value={ticketStats.open} icon={AlertCircle} />
        <KpiCard label="In Progress" value={ticketStats.inProgress} icon={Clock} />
      </div>

      {/* Lead stats overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={queryStats.total} icon={MessageSquare} />
        <KpiCard label="Converted" value={queryStats.converted} sub={`${queryStats.conversionPct}% conversion`} icon={Target} accent={queryStats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
        <KpiCard label="Conversion %" value={`${queryStats.conversionPct}%`} icon={Percent} />
        <KpiCard label="Delayed" value={queryStats.overdue} icon={AlertTriangle} accent={queryStats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Active" value={queryStats.active} icon={Workflow} />
        <KpiCard label="Hold" value={queryStats.hold} icon={CirclePause} />
      </div>

      {/* Connected Products Overview */}
      {!isLocal && syncedProducts.length > 0 && (
        <>
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Connected Products — Synced Data</Badge>
          </div>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-4">
            <KpiCard label="Synced Stores" value={syncedStoresCount} icon={Store} />
            <KpiCard label="Synced Tickets" value={syncedTicketsCount} icon={Ticket} />
            <KpiCard label="Synced Leads" value={syncedLeadsCount} icon={Users} />
            <KpiCard label="Synced Subs" value={syncedSubscriptionsCount} icon={CreditCard} />
          </div>
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
            {syncedProducts.map((p: any) => (
              <Card key={p.product_slug} className="border-border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Plug className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-foreground">{p.product_name}</span>
                    </div>
                    <Badge variant={p.is_active ? "default" : "secondary"} className="text-[10px]">
                      {p.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div className="bg-muted/50 rounded p-1.5">
                      <div className="text-sm font-bold text-foreground">{p.total_stores_synced}</div>
                      <div className="text-[9px] text-muted-foreground">Stores</div>
                    </div>
                    <div className="bg-muted/50 rounded p-1.5">
                      <div className="text-sm font-bold text-foreground">{p.total_tickets_synced}</div>
                      <div className="text-[9px] text-muted-foreground">Tickets</div>
                    </div>
                    <div className="bg-muted/50 rounded p-1.5">
                      <div className="text-sm font-bold text-foreground">{p.total_leads_synced}</div>
                      <div className="text-[9px] text-muted-foreground">Leads</div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}


      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <Card className="bg-gradient-to-r from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900 border-emerald-200 dark:border-emerald-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-emerald-800 dark:text-emerald-200">
              Total Revenue
            </CardTitle>
            <IndianRupee className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-900 dark:text-emerald-100">
              ₹{data.totalRevenue.toLocaleString()}
            </div>
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
              From all subscriptions
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900 border-blue-200 dark:border-blue-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-blue-800 dark:text-blue-200">
              Total Stores
            </CardTitle>
            <Store className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-900 dark:text-blue-100">
              {data.totalStores}
            </div>
            <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
              Stores created on platform
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 border-orange-200 dark:border-orange-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-orange-800 dark:text-orange-200">
              Starter Plans
            </CardTitle>
            <Users className="h-4 w-4 text-orange-600 dark:text-orange-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-900 dark:text-orange-100">
              {data.starterPlanStores}
            </div>
            <p className="text-xs text-orange-600 dark:text-orange-400 mt-1">
              Stores on Starter plan
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-teal-50 to-teal-100 dark:from-teal-950 dark:to-teal-900 border-teal-200 dark:border-teal-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-teal-800 dark:text-teal-200">
              Growth Plans
            </CardTitle>
            <BarChart3 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-teal-900 dark:text-teal-100">
              {data.growthPlanStores}
            </div>
            <p className="text-xs text-teal-600 dark:text-teal-400 mt-1">
              Stores on Growth plan
            </p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 border-purple-200 dark:border-purple-800">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-purple-800 dark:text-purple-200">
              Pro Plans
            </CardTitle>
            <TrendingUp className="h-4 w-4 text-purple-600 dark:text-purple-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-purple-900 dark:text-purple-100">
              {data.proPlanStores}
            </div>
            <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
              Stores on Pro plan
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily New Stores Line Chart */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5" />
            Daily New Stores
          </CardTitle>
          <CardDescription>
            Store registrations over the last 30 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.dailyNewStores.length > 0 ? (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.dailyNewStores} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                    interval={4}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12 }}
                    className="text-muted-foreground"
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--foreground))',
                    }}
                    labelStyle={{ fontWeight: 600 }}
                    formatter={(value: number) => [`${value} store${value !== 1 ? 's' : ''}`, 'New Stores']}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2.5}
                    dot={{ fill: 'hsl(var(--primary))', r: 3 }}
                    activeDot={{ r: 6, fill: 'hsl(var(--primary))' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              No store data available
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Store className="w-5 h-5" />
            Store Plan Distribution
          </CardTitle>
          <CardDescription>
            Total stores and plan breakdown
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center mb-6">
            <div className="text-4xl font-bold text-foreground">{data.totalStores}</div>
            <div className="text-sm text-muted-foreground">Total Stores</div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-4 rounded-lg bg-gradient-to-r from-orange-50 to-orange-100 dark:from-orange-950 dark:to-orange-900 text-center">
              <div className="text-2xl font-bold text-orange-900 dark:text-orange-100">
                {data.starterPlanStores + data.proPlanStores > 0 
                  ? Math.round((data.starterPlanStores / (data.starterPlanStores + data.proPlanStores)) * 100) 
                  : 0}%
              </div>
              <div className="text-sm text-orange-700 dark:text-orange-300">Starter Plan</div>
              <div className="text-xs text-orange-600 dark:text-orange-400 mt-1">{data.starterPlanStores} stores</div>
            </div>
            <div className="p-4 rounded-lg bg-gradient-to-r from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900 text-center">
              <div className="text-2xl font-bold text-purple-900 dark:text-purple-100">
                {data.starterPlanStores + data.proPlanStores > 0 
                  ? Math.round((data.proPlanStores / (data.starterPlanStores + data.proPlanStores)) * 100) 
                  : 0}%
              </div>
              <div className="text-sm text-purple-700 dark:text-purple-300">Pro Plan</div>
              <div className="text-xs text-purple-600 dark:text-purple-400 mt-1">{data.proPlanStores} stores</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Plan Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <PieChart className="w-5 h-5" />
              Revenue by Plan
            </CardTitle>
            <CardDescription>
              Revenue breakdown by plan type
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {data.planDistribution.map((plan) => (
              <div key={plan.planType} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                <div className="flex items-center gap-3">
                  <Badge variant={plan.planType === 'Pro' ? 'default' : 'secondary'}>
                    {plan.planType}
                  </Badge>
                  <span className="text-sm font-medium">{plan.count} subscriptions</span>
                </div>
                <div className="text-right">
                  <div className="font-semibold">₹{plan.revenue.toLocaleString()}</div>
                  <div className="text-xs text-muted-foreground">Revenue</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5" />
              Revenue Insights
            </CardTitle>
            <CardDescription>
              Key performance indicators
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-emerald-50 to-emerald-100 dark:from-emerald-950 dark:to-emerald-900">
              <div>
                <div className="font-medium text-emerald-900 dark:text-emerald-100">This Month</div>
                <div className="text-sm text-emerald-600 dark:text-emerald-400">Current month revenue</div>
              </div>
              <div className="text-xl font-bold text-emerald-900 dark:text-emerald-100">
                ₹{data.monthlyRevenue.toLocaleString()}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900">
              <div>
                <div className="font-medium text-blue-900 dark:text-blue-100">Avg. Revenue per Store</div>
                <div className="text-sm text-blue-600 dark:text-blue-400">Based on active subscriptions</div>
              </div>
              <div className="text-xl font-bold text-blue-900 dark:text-blue-100">
                ₹{data.totalStores > 0 ? Math.round(data.totalRevenue / data.totalStores).toLocaleString() : '0'}
              </div>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-gradient-to-r from-amber-50 to-amber-100 dark:from-amber-950 dark:to-amber-900">
              <div>
                <div className="font-medium text-amber-900 dark:text-amber-100">Plan Conversion</div>
                <div className="text-sm text-amber-600 dark:text-amber-400">Pro vs Starter ratio</div>
              </div>
              <div className="text-xl font-bold text-amber-900 dark:text-amber-100">
                {data.totalStores > 0 ? Math.round((data.proPlanStores / (data.starterPlanStores + data.proPlanStores)) * 100) : 0}%
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5" />
            Recent Revenue Trend
          </CardTitle>
          <CardDescription>
            Monthly subscription revenue over the last 6 months
          </CardDescription>
        </CardHeader>
        <CardContent>
          {data.recentRevenue.length > 0 ? (
            <div className="space-y-3">
              {data.recentRevenue.map((item, index) => (
                <div key={index} className="flex items-center justify-between p-3 rounded-lg border">
                  <div className="font-medium">{item.month}</div>
                  <div className="font-semibold">₹{item.amount.toLocaleString()}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center text-muted-foreground py-8">
              No subscription data available
            </div>
          )}
        </CardContent>
      </Card>

      {/* Store Growth Chart */}
      <StoreGrowthChart
        title="Store Growth — All Softwares"
        subtitle="Stores created across all connected softwares"
      />
    </div>
  );
};

export default SuperAdminAnalytics;