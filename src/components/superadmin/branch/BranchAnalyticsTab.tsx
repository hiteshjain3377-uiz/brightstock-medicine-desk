import { useMemo, useState } from "react";
import StoreGrowthChart from "@/components/superadmin/StoreGrowthChart";
import { endOfDay, format, eachDayOfInterval, isWithinInterval, startOfDay, subDays } from "date-fns";
import {
  Activity, AlertCircle, AlertTriangle, Building2, CheckCircle2, CirclePause, Clock,
  Download, IndianRupee, MessageSquare, Percent, Store, Target, TrendingUp, Users, Workflow,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from "recharts";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { exportSheetsToExcel } from "@/lib/excel";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import type { Branch, OrderRecord, StoreRecord } from "./types";

interface TicketRecord {
  id: string;
  branch_id: string | null;
  status: string;
  created_at: string;
}

interface QueryRecord {
  id: string;
  branch_id: string | null;
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  first_contacted_at: string | null;
}

interface SubscriptionRecord {
  store_id: string;
  plan_type: string;
  amount: number | null;
  created_at: string;
  payment_status: string;
}

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface BranchAnalyticsTabProps {
  branches: Branch[];
  stores: StoreRecord[];
  orders: OrderRecord[];
  tickets: TicketRecord[];
  queries: QueryRecord[];
  subscriptions: SubscriptionRecord[];
  defaultTab?: "overview" | "comparison-table";
}

const defaultRange = {
  from: startOfDay(subDays(new Date(), 29)),
  to: endOfDay(new Date()),
};

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const comparisonChartConfig = {
  revenue: { label: "Revenue", color: "hsl(var(--chart-1))" },
  leads: { label: "Leads", color: "hsl(var(--chart-4))" },
  stores: { label: "Stores", color: "hsl(var(--chart-3))" },
  tickets: { label: "Tickets", color: "hsl(var(--chart-4))" },
  subscriptions: { label: "Subscriptions", color: "hsl(var(--chart-5))" },
  count: { label: "Count", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

const storeSourceChartConfig = {
  assigned: { label: "Total Stores Assigned To Branch", color: "hsl(var(--chart-4))" },
  created: { label: "Total Stores Created By Branch", color: "hsl(var(--chart-5))" },
} satisfies ChartConfig;

const preferredPlanChartConfig = {
  starter: { label: "Starter", color: "hsl(var(--chart-3))" },
  growth: { label: "Growth", color: "hsl(var(--chart-5))" },
  pro: { label: "Pro", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig;

const normalizePlanLabel = (planType: string | null | undefined) => {
  if (!planType) return "No Plan";
  if (planType.startsWith("pro_")) return "Pro";
  if (planType.startsWith("growth_")) return "Growth";
  if (planType.startsWith("starter_")) return "Starter";
  return planType
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const getPlanLabel = (planType: string) => {
  if (planType.startsWith("pro_")) return "Pro";
  if (planType.startsWith("growth_")) return "Growth";
  return "Starter";
};

export const BranchAnalyticsTab = ({ branches, stores, orders, tickets, queries, subscriptions, defaultTab = "overview" }: BranchAnalyticsTabProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);

  const analytics = useMemo(() => {
    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const hasRange = Boolean(from && to);
    const inRange = (value?: string | null) => {
      if (!value) return false;
      if (!hasRange || !from || !to) return true;
      return isWithinInterval(new Date(value), { start: from, end: to });
    };

    // Aggregate ticket/lead KPIs across all branches
    const filteredTickets = tickets.filter((t) => inRange(t.created_at));
    const filteredQueries = queries.filter((q) => inRange(q.created_at));
    const ticketStats = getTicketKpis(filteredTickets);
    const queryStats = getQueryKpis(filteredQueries);

    // Overall metrics
    const totalStores = stores.length;
    const activeStores = stores.filter((s) => !("status" in s) || (s as any).status === "active").length;
    const assignedStores = stores.filter((s) => s.branch_id).length;
    const newStores = stores.filter((s) => inRange(s.created_at)).length;

    const paidSubscriptions = subscriptions.filter((s) => s.payment_status === "completed" && inRange(s.created_at));
    const totalSubscriptions = paidSubscriptions.length;
    const totalRevenue = orders.filter((o) => inRange(o.created_at)).reduce((sum, order) => sum + Number(order.total_amount ?? 0), 0);
    const avgRevenuePerStore = totalStores > 0 ? totalRevenue / totalStores : 0;

    const planCounts = paidSubscriptions.reduce<Record<string, number>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    }, {});

    // Trend data (30 days)
    const days = eachDayOfInterval({
      start: startOfDay(subDays(new Date(), 29)),
      end: endOfDay(new Date()),
    });

    const trendData = days.map((day) => {
      const key = format(day, "yyyy-MM-dd");
      const revenue = orders.reduce((sum, order) => (format(new Date(order.created_at), "yyyy-MM-dd") === key ? sum + Number(order.total_amount ?? 0) : sum), 0);
      const dayStores = stores.filter((s) => format(new Date(s.created_at), "yyyy-MM-dd") === key).length;
      const dayTickets = tickets.filter((t) => format(new Date(t.created_at), "yyyy-MM-dd") === key).length;
      const daySubs = paidSubscriptions.filter((s) => format(new Date(s.created_at), "yyyy-MM-dd") === key).length;
      return { label: format(day, "dd MMM"), revenue, stores: dayStores, tickets: dayTickets, subscriptions: daySubs };
    });

    // Subscription plan data
    const planDistribution = paidSubscriptions.reduce<Record<string, { label: string; revenue: number; count: number }>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      if (!acc[label]) acc[label] = { label, revenue: 0, count: 0 };
      acc[label].revenue += Number(s.amount || 0);
      acc[label].count += 1;
      return acc;
    }, {});
    const planData = Object.values(planDistribution);

    // Top stores
    const filteredOrders = orders.filter((o) => inRange(o.created_at));
    const topStores = stores
      .map((store) => ({
        id: store.id,
        name: (store as any).name ?? store.id,
        revenue: filteredOrders.reduce((sum, order) => (order.store_id === store.id ? sum + Number(order.total_amount ?? 0) : sum), 0),
        createdAt: store.created_at,
        status: (store as any).status ?? "active",
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Branch-level rows for comparison-table view
    const branchRows = branches.map((branch) => {
      const branchStores = stores.filter((store) => store.branch_id === branch.id);
      const branchStoreIds = new Set(branchStores.map((store) => store.id));
      const branchOrders = orders.filter((order) => branchStoreIds.has(order.store_id) && inRange(order.created_at));
      const branchQueries = queries.filter((query) => query.branch_id === branch.id && inRange(query.created_at));
      const branchSubscriptions = subscriptions.filter(
        (subscription) =>
          subscription.payment_status === "completed" &&
          branchStoreIds.has(subscription.store_id) &&
          inRange(subscription.created_at),
      );

      const totalLeads = branchQueries.length;
      const convertedLeads = branchQueries.filter((query) => query.lead_stage === "closed_won").length;
      const conversionRate = totalLeads ? (convertedLeads / totalLeads) * 100 : 0;
      const branchRevenue = branchOrders.reduce((sum, order) => sum + Number(order.total_amount ?? 0), 0);
      const branchNewStores = branchStores.filter((store) => inRange(store.created_at)).length;
      const totalStoresAssignedToBranch = branchStores.length;
      const totalStoresCreatedByBranch = branchStores.filter((store) => inRange(store.created_at)).length;

      const planCountMap = branchSubscriptions.reduce<Record<string, number>>((acc, subscription) => {
        const label = normalizePlanLabel(subscription.plan_type);
        acc[label] = (acc[label] ?? 0) + 1;
        return acc;
      }, {});

      const preferredPlanEntry = Object.entries(planCountMap).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

      return {
        branchId: branch.id,
        branchName: branch.name,
        totalLeads,
        convertedLeads,
        conversionRate,
        totalRevenue: branchRevenue,
        newStores: branchNewStores,
        preferredPlan: preferredPlanEntry?.[0] ?? "No Plan",
        preferredPlanCount: preferredPlanEntry?.[1] ?? 0,
        totalStoresAssignedToBranch,
        totalStoresCreatedByBranch,
        starterPlansSold: planCountMap.Starter ?? 0,
        growthPlansSold: planCountMap.Growth ?? 0,
        proPlansSold: planCountMap.Pro ?? 0,
      };
    });

    const branchPerformanceGraphData = branchRows.map((row) => ({
      name: row.branchName,
      revenue: row.totalRevenue,
      leads: row.totalLeads,
      conversionRate: Number(row.conversionRate.toFixed(1)),
      newStores: row.newStores,
    }));

    const storeSourceData = branchRows.map((row) => ({
      name: row.branchName,
      assigned: row.totalStoresAssignedToBranch,
      created: row.totalStoresCreatedByBranch,
    }));

    const preferredPlanDistribution = branchRows.map((row) => ({
      name: row.branchName,
      starter: row.starterPlansSold,
      growth: row.growthPlansSold,
      pro: row.proPlansSold,
    }));

    return {
      ticketStats,
      queryStats,
      totalRevenue,
      totalStores,
      activeStores,
      assignedStores,
      newStores,
      totalSubscriptions,
      avgRevenuePerStore,
      planCounts,
      trendData,
      planData,
      topStores,
      branchRows,
      branchPerformanceGraphData,
      storeSourceData,
      preferredPlanDistribution,
    };
  }, [branches, stores, orders, tickets, queries, subscriptions, dateRange]);

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: "Overview",
          data: [
            {
              "Total Revenue": analytics.totalRevenue,
              "Total Stores": analytics.totalStores,
              "Assigned Stores": analytics.assignedStores,
              "New Stores": analytics.newStores,
              "Subscriptions": analytics.totalSubscriptions,
              "Starter Sold": analytics.planCounts["Starter"] ?? 0,
              "Growth Sold": analytics.planCounts["Growth"] ?? 0,
              "Pro Sold": analytics.planCounts["Pro"] ?? 0,
              "Tickets Assigned": analytics.ticketStats.total,
              "Tickets Solved": analytics.ticketStats.resolved,
              "Tickets Delayed": analytics.ticketStats.overdue,
              "Delayed %": `${analytics.ticketStats.delayedPct}%`,
              "Leads Assigned": analytics.queryStats.total,
              "Leads Converted": analytics.queryStats.converted,
              "Conversion %": `${analytics.queryStats.conversionPct}%`,
            },
          ],
          cols: Array(15).fill({ wch: 18 }),
        },
        {
          name: "Trend (30 Days)",
          data: analytics.trendData.map((d) => ({
            Date: d.label,
            Revenue: d.revenue,
            "New Stores": d.stores,
            Tickets: d.tickets,
            Subscriptions: d.subscriptions,
          })),
          cols: Array(5).fill({ wch: 14 }),
        },
        {
          name: "Top Stores",
          data: analytics.topStores.map((s, i) => ({
            Rank: i + 1,
            Store: s.name,
            Revenue: s.revenue,
            Status: s.status,
            "Created At": format(new Date(s.createdAt), "dd MMM yyyy"),
          })),
          cols: Array(5).fill({ wch: 16 }),
        },
        {
          name: "Plan Distribution",
          data: analytics.planData.map((p) => ({
            Plan: p.label,
            Subscriptions: p.count,
            Revenue: p.revenue,
          })),
          cols: [{ wch: 14 }, { wch: 16 }, { wch: 14 }],
        },
      ],
      `director_analytics_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            {defaultTab === "overview" ? "Director Analytics" : "Branch Comparison"}
          </h2>
          <p className="text-xs text-muted-foreground">
            {defaultTab === "overview"
              ? "Aggregated ticket, lead, store, and revenue analytics across all branches."
              : "All branch comparison data shown visually."}
          </p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <Button onClick={handleExportExcel} variant="outline" size="sm" className="gap-2">
            <Download className="h-4 w-4" /> Export Excel
          </Button>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      {defaultTab === "overview" ? (
        <div className="grid gap-6">
          {/* Ticket Stats */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
          </div>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Assigned" value={analytics.ticketStats.total} icon={Users} />
            <KpiCard label="Resolved" value={analytics.ticketStats.resolved} icon={CheckCircle2} />
            <KpiCard label="Delayed" value={analytics.ticketStats.overdue} icon={AlertTriangle} accent={analytics.ticketStats.overdue > 0 ? "text-destructive" : undefined} />
            <KpiCard label="Delayed %" value={`${analytics.ticketStats.delayedPct}%`} icon={Percent} accent={analytics.ticketStats.delayedPct > 20 ? "text-destructive" : undefined} />
            <KpiCard label="Open" value={analytics.ticketStats.open} icon={AlertCircle} />
            <KpiCard label="In Progress" value={analytics.ticketStats.inProgress} icon={Clock} />
          </div>

          {/* Lead Stats */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
          </div>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Assigned" value={analytics.queryStats.total} icon={MessageSquare} />
            <KpiCard label="Converted" value={analytics.queryStats.converted} sub={`${analytics.queryStats.conversionPct}% conversion`} icon={Target} accent={analytics.queryStats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
            <KpiCard label="Conversion %" value={`${analytics.queryStats.conversionPct}%`} icon={Percent} />
            <KpiCard label="Delayed" value={analytics.queryStats.overdue} icon={AlertTriangle} accent={analytics.queryStats.overdue > 0 ? "text-destructive" : undefined} />
            <KpiCard label="Active" value={analytics.queryStats.active} icon={Workflow} />
            <KpiCard label="Hold" value={analytics.queryStats.hold} icon={CirclePause} />
          </div>

          {/* Performance Overview */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Performance overview</Badge>
          </div>
          <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
            <KpiCard label="Total Stores" value={analytics.totalStores} sub={`${analytics.activeStores} active`} icon={Store} />
            <KpiCard label="Assigned Stores" value={analytics.assignedStores} icon={Building2} />
            <KpiCard label="Total Revenue" value={currencyFormatter.format(analytics.totalRevenue)} icon={IndianRupee} />
            <KpiCard label="Subscriptions" value={analytics.totalSubscriptions} icon={CheckCircle2} />
            <KpiCard label="Starter Sold" value={analytics.planCounts["Starter"] ?? 0} icon={Store} />
            <KpiCard label="Growth Sold" value={analytics.planCounts["Growth"] ?? 0} icon={Store} />
            <KpiCard label="Pro Sold" value={analytics.planCounts["Pro"] ?? 0} icon={Store} />
          </div>

          {/* Trend Chart */}
          <Card className="overflow-hidden border-border/70 bg-card">
            <CardHeader className="border-b border-border/60 py-3 px-5">
              <CardTitle className="text-base flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" /> Revenue, stores & tickets trend
              </CardTitle>
              <CardDescription className="text-xs">30-day aggregated analytics trend across all branches.</CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              <ChartContainer config={comparisonChartConfig} className="h-[320px] w-full">
                <LineChart data={analytics.trendData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis yAxisId="left" tickLine={false} axisLine={false} width={72} tickFormatter={(v) => currencyFormatter.format(v).replace("₹", "")} />
                  <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={3} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="stores" stroke="var(--color-stores)" strokeWidth={2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="tickets" stroke="var(--color-tickets)" strokeWidth={2} dot={false} />
                </LineChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Subscription Mix */}
          <Card className="overflow-hidden border-border/70 bg-card">
            <CardHeader className="border-b border-border/60 py-3 px-5">
              <CardTitle className="text-base">Subscription mix</CardTitle>
              <CardDescription className="text-xs">Paid subscription count and revenue by plan.</CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              <ChartContainer config={comparisonChartConfig} className="h-[300px] w-full">
                <BarChart data={analytics.planData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} width={56} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="count" fill="var(--color-count)" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Top Stores */}
          <Card className="overflow-hidden border-border/70 bg-card">
            <CardHeader className="border-b border-border/60 py-3 px-5">
              <CardTitle className="text-base flex items-center gap-2">
                <Activity className="h-4 w-4 text-primary" /> Top performing stores
              </CardTitle>
              <CardDescription className="text-xs">Store-level revenue contribution across all branches.</CardDescription>
            </CardHeader>
            <CardContent className="p-5">
              {analytics.topStores.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 px-6 py-14 text-center text-sm text-muted-foreground">
                  No store data available for this range.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        {["#", "Store", "Revenue", "Share", "Status"].map((h) => (
                          <th key={h} className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {analytics.topStores.map((store, idx) => (
                        <tr key={store.id} className="border-b border-border/50 last:border-0">
                          <td className="px-4 py-2.5 font-semibold text-primary">{String(idx + 1).padStart(2, "0")}</td>
                          <td className="px-4 py-2.5">
                            <p className="font-semibold text-foreground">{store.name}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(store.createdAt), "dd MMM yyyy")}</p>
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-foreground">{currencyFormatter.format(store.revenue)}</td>
                          <td className="px-4 py-2.5 text-foreground">{analytics.totalRevenue > 0 ? `${Math.round((store.revenue / analytics.totalRevenue) * 100)}%` : "0%"}</td>
                          <td className="px-4 py-2.5">
                            <Badge variant={store.status === "active" ? "secondary" : "outline"} className="text-[10px]">{store.status}</Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Store Growth Chart — Director Overview */}
          <StoreGrowthChart
            title="Stores Added by Software"
            subtitle="Breakdown of stores created, grouped by software across all branches"
          />
        </div>
      ) : (
        <div className="grid gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center rounded-full border border-border/70 bg-secondary/30 px-3 py-1 text-xs font-medium text-foreground">
              Branch comparison graphs
            </div>
            <p className="text-xs text-muted-foreground">
              All branch comparison data is now shown visually for leads, revenue, conversion, store assignment coverage, creation source, and preferred plans.
            </p>
          </div>

          <Card className="overflow-hidden border-border/70 bg-card">
            <CardHeader className="border-b border-border/60">
              <CardTitle className="text-xl">Branch performance comparison</CardTitle>
              <CardDescription>Revenue, leads, conversion rate, and new stores for each branch.</CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <ChartContainer config={comparisonChartConfig} className="h-[360px] w-full">
                <BarChart data={analytics.branchPerformanceGraphData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={72} />
                  <YAxis yAxisId="left" tickLine={false} axisLine={false} width={72} tickFormatter={(value) => currencyFormatter.format(value).replace("₹", "")} />
                  <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} allowDecimals={false} width={40} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar yAxisId="left" dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 0, 0]} />
                  <Bar yAxisId="right" dataKey="leads" fill="var(--color-leads)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <div className="grid gap-6 xl:grid-cols-2">
            <Card className="overflow-hidden border-border/70 bg-card">
              <CardHeader className="border-b border-border/60">
                <CardTitle className="text-xl">Conversion rate by branch</CardTitle>
                <CardDescription>Visual comparison of lead conversion percentage branch by branch.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <ChartContainer config={{ conversionRate: { label: "Conversion %", color: "hsl(var(--primary))" } }} className="h-[340px] w-full">
                  <BarChart data={analytics.branchPerformanceGraphData}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={72} />
                    <YAxis tickLine={false} axisLine={false} width={48} allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Bar dataKey="conversionRate" fill="var(--color-conversionRate)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/70 bg-card">
              <CardHeader className="border-b border-border/60">
                <CardTitle className="text-xl">Subscription plan sales by branch</CardTitle>
                <CardDescription>See which branch sold more Starter, Growth, or Pro subscriptions.</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <ChartContainer config={preferredPlanChartConfig} className="h-[340px] w-full">
                  <BarChart data={analytics.preferredPlanDistribution}>
                    <CartesianGrid vertical={false} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={72} />
                    <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <ChartLegend content={<ChartLegendContent />} />
                    <Bar dataKey="starter" fill="var(--color-starter)" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="growth" fill="var(--color-growth)" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="pro" fill="var(--color-pro)" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ChartContainer>
              </CardContent>
            </Card>
          </div>

          <Card className="overflow-hidden border-border/70 bg-card">
            <CardHeader className="border-b border-border/60">
              <CardTitle className="text-xl">Branch store totals comparison</CardTitle>
              <CardDescription>Total stores assigned to each branch and total stores created by each branch.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 p-6">
              <p className="text-xs text-muted-foreground">
                Assigned shows the current total store count under each branch. Created shows the stores created for that branch within the selected date range.
              </p>
              <ChartContainer config={storeSourceChartConfig} className="h-[380px] w-full">
                <BarChart data={analytics.storeSourceData}>
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={72} />
                  <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Bar dataKey="assigned" fill="var(--color-assigned)" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="created" fill="var(--color-created)" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        {/* Store Growth Chart — Director Level (all branches) */}
        <StoreGrowthChart
          title="Store Growth — All Branches"
          subtitle="Stores created across all branches, grouped by software"
        />
        </div>
      )}
    </div>
  );
};
