import { useMemo, useState } from "react";
import { Activity, AlertCircle, AlertTriangle, Building2, CheckCircle2, CirclePause, Clock, Download, IndianRupee, MessageSquare, Percent, Store, Target, TrendingUp, Users, Workflow } from "lucide-react";
import { endOfDay, format, isWithinInterval, startOfDay, subDays, eachDayOfInterval } from "date-fns";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { exportSheetsToExcel } from "@/lib/excel";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import type { Branch, BranchPerformance, OrderRecord, StoreRecord } from "./types";

interface TicketRecord {
  status: string;
  created_at: string;
}

interface QueryRecord {
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  first_contacted_at: string | null;
}

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface SubscriptionRecord {
  store_id: string;
  plan_type: string;
  amount: number | null;
  created_at: string;
  payment_status: string;
}

interface BranchDashboardTabProps {
  branches: Branch[];
  stores: StoreRecord[];
  orders: OrderRecord[];
  tickets: TicketRecord[];
  queries: QueryRecord[];
  performance: BranchPerformance[];
  subscriptions?: SubscriptionRecord[];
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const chartConfig = {
  revenue: {
    label: "Revenue",
    color: "hsl(var(--primary))",
  },
  openings: {
    label: "Store Openings",
    color: "hsl(var(--accent))",
  },
} satisfies ChartConfig;

const defaultRange = {
  from: startOfDay(subDays(new Date(), 6)),
  to: endOfDay(new Date()),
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

export const BranchDashboardTab = ({ branches, stores, orders, tickets, queries, performance, subscriptions = [] }: BranchDashboardTabProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);

  const filteredData = useMemo(() => {
    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const hasRange = Boolean(from && to);
    const inRange = (value: string) => {
      if (!hasRange || !from || !to) return true;
      return isWithinInterval(new Date(value), { start: from, end: to });
    };

    const filteredOrders = orders.filter((order) => inRange(order.created_at));
    const filteredStores = stores.filter((store) => inRange(store.created_at));
    const filteredTickets = tickets.filter((ticket) => inRange(ticket.created_at));
    const filteredQueries = queries.filter((query) => inRange(query.created_at));
    const activeBranches = branches.filter((branch) => branch.external_access_enabled).length;
    const assignedStores = stores.filter((store) => Boolean(store.branch_id)).length;
    const unassignedStores = stores.length - assignedStores;

    const branchMetrics = branches
      .map((branch) => {
        const branchStores = stores.filter((store) => store.branch_id === branch.id);
        const storeIds = new Set(branchStores.map((store) => store.id));
        const totalRevenue = filteredOrders.reduce((sum, order) => {
          if (!storeIds.has(order.store_id)) return sum;
          return sum + Number(order.total_amount ?? 0);
        }, 0);
        const recentStoreOpenings = filteredStores.filter((store) => store.branch_id === branch.id).length;

        return {
          ...branch,
          ...(performance.find((metric) => metric.branchId === branch.id) ?? {
            branchId: branch.id,
            totalRevenue: 0,
            totalStores: branchStores.length,
            recentStoreOpenings: 0,
          }),
          totalRevenue,
          totalStores: branchStores.length,
          recentStoreOpenings,
        };
      })
      .sort((a, b) => b.totalRevenue - a.totalRevenue || b.totalStores - a.totalStores);

    const totalRevenue = branchMetrics.reduce((sum, branch) => sum + branch.totalRevenue, 0);
    const recentStoreOpenings = branchMetrics.reduce((sum, branch) => sum + branch.recentStoreOpenings, 0);
    const ticketStats = getTicketKpis(filteredTickets);
    const queryStats = getQueryKpis(filteredQueries);

    const timeline = from && to ? eachDayOfInterval({ start: from, end: to }) : [];
    const lineChartData = timeline.map((day) => {
      const label = format(day, "dd MMM");
      const revenue = filteredOrders.reduce((sum, order) => {
        const orderDate = new Date(order.created_at);
        return format(orderDate, "yyyy-MM-dd") === format(day, "yyyy-MM-dd")
          ? sum + Number(order.total_amount ?? 0)
          : sum;
      }, 0);
      const openings = filteredStores.filter((store) => format(new Date(store.created_at), "yyyy-MM-dd") === format(day, "yyyy-MM-dd")).length;

      return { label, revenue, openings };
    });

    const barChartData = branchMetrics.slice(0, 8).map((branch) => ({
      name: branch.name,
      revenue: branch.totalRevenue,
      openings: branch.recentStoreOpenings,
    }));

    const filteredSubscriptions = subscriptions.filter((sub) => inRange(sub.created_at) && sub.payment_status === "paid");
    const totalSubRevenue = filteredSubscriptions.reduce((sum, sub) => sum + Number(sub.amount ?? 0), 0);
    const planCounts: Record<string, number> = {};
    filteredSubscriptions.forEach((sub) => {
      const tier = sub.plan_type?.includes("starter") ? "Starter" : sub.plan_type?.includes("growth") ? "Growth" : sub.plan_type?.includes("pro") ? "Pro" : "Other";
      planCounts[tier] = (planCounts[tier] ?? 0) + 1;
    });

    return {
      activeBranches,
      assignedStores,
      unassignedStores,
      totalRevenue,
      recentStoreOpenings,
      ticketStats,
      queryStats,
      topBranches: branchMetrics.slice(0, 5),
      lineChartData,
      barChartData,
      totalSubscriptions: filteredSubscriptions.length,
      totalSubRevenue,
      planCounts,
    };
  }, [branches, stores, orders, tickets, queries, performance, subscriptions, dateRange]);

  const handleExportExcel = () => {
    exportSheetsToExcel(
      [
        {
          name: "Overview",
          data: [
            {
              "Total Branches": branches.length,
              "Total Revenue": filteredData.totalRevenue,
              "Store Openings": filteredData.recentStoreOpenings,
              "Live Branches": filteredData.activeBranches,
            },
          ],
          cols: [{ wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 14 }],
        },
        {
          name: "Branch Snapshot",
          data: filteredData.topBranches.map((branch) => ({
            Branch: branch.name,
            Slug: branch.slug,
            Revenue: branch.totalRevenue,
            "Store Openings": branch.recentStoreOpenings,
            "Total Stores": branch.totalStores,
            Status: branch.external_access_enabled ? "Live" : "Private",
          })),
          cols: [{ wch: 24 }, { wch: 20 }, { wch: 14 }, { wch: 16 }, { wch: 14 }, { wch: 12 }],
        },
        {
          name: "Revenue Trend",
          data: filteredData.lineChartData.map((item) => ({ Date: item.label, Revenue: item.revenue, "Store Openings": item.openings })),
          cols: [{ wch: 14 }, { wch: 14 }, { wch: 16 }],
        },
        {
          name: "Branch Comparison",
          data: filteredData.barChartData.map((item) => ({ Branch: item.name, Revenue: item.revenue, "Store Openings": item.openings })),
          cols: [{ wch: 24 }, { wch: 14 }, { wch: 16 }],
        },
      ],
      `branch_dashboard_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex-1">
          <Card className="border-border/70 bg-card">
            <CardContent className="p-4 sm:p-6">
              <QuickDateFilter onDateChange={setDateRange} />
            </CardContent>
          </Card>
        </div>
        <Button onClick={handleExportExcel} className="gap-2 w-full sm:w-auto">
          <Download className="h-4 w-4" />
          Export Excel
        </Button>
      </div>

      {/* Ticket stats overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
      </div>
      <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={filteredData.ticketStats.total} icon={Users} />
        <KpiCard label="Resolved" value={filteredData.ticketStats.resolved} icon={CheckCircle2} />
        <KpiCard label="Delayed" value={filteredData.ticketStats.overdue} icon={AlertTriangle} accent={filteredData.ticketStats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Delayed %" value={`${filteredData.ticketStats.delayedPct}%`} icon={Percent} accent={filteredData.ticketStats.delayedPct > 20 ? "text-destructive" : undefined} />
        <KpiCard label="Open" value={filteredData.ticketStats.open} icon={AlertCircle} />
        <KpiCard label="In Progress" value={filteredData.ticketStats.inProgress} icon={Clock} />
      </div>

      {/* Lead stats overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
      </div>
      <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={filteredData.queryStats.total} icon={MessageSquare} />
        <KpiCard label="Converted" value={filteredData.queryStats.converted} sub={`${filteredData.queryStats.conversionPct}% conversion`} icon={Target} accent={filteredData.queryStats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
        <KpiCard label="Conversion %" value={`${filteredData.queryStats.conversionPct}%`} icon={Percent} />
        <KpiCard label="Delayed" value={filteredData.queryStats.overdue} icon={AlertTriangle} accent={filteredData.queryStats.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Active" value={filteredData.queryStats.active} icon={Workflow} />
        <KpiCard label="Hold" value={filteredData.queryStats.hold} icon={CirclePause} />
      </div>

      {/* Performance overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Performance overview</Badge>
      </div>
      <div className="mb-5 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
        <KpiCard label="Total Stores" value={stores.length} sub={`${filteredData.assignedStores} assigned · ${filteredData.unassignedStores} unassigned`} icon={Store} />
        <KpiCard label="Total Revenue" value={currencyFormatter.format(filteredData.totalRevenue)} icon={IndianRupee} />
        <KpiCard label="Subscriptions" value={filteredData.totalSubscriptions} icon={CheckCircle2} />
        <KpiCard label="Starter Sold" value={filteredData.planCounts["Starter"] ?? 0} icon={Store} />
        <KpiCard label="Growth Sold" value={filteredData.planCounts["Growth"] ?? 0} icon={Store} />
        <KpiCard label="Pro Sold" value={filteredData.planCounts["Pro"] ?? 0} icon={Store} />
        <KpiCard label="Branches" value={branches.length} sub={`${filteredData.activeBranches} live`} icon={Building2} />
      </div>

      <div className="grid gap-6">
        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60">
            <CardTitle className="text-xl">Revenue & openings trend</CardTitle>
            <CardDescription>Line graph showing daily revenue and store openings for the selected range.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <LineChart data={filteredData.lineChartData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={24} />
                <YAxis yAxisId="left" tickLine={false} axisLine={false} width={72} tickFormatter={(value) => currencyFormatter.format(value).replace("₹", "")} />
                <YAxis yAxisId="right" orientation="right" tickLine={false} axisLine={false} allowDecimals={false} width={36} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Line yAxisId="left" type="monotone" dataKey="revenue" stroke="var(--color-revenue)" strokeWidth={3} dot={false} />
                <Line yAxisId="right" type="monotone" dataKey="openings" stroke="var(--color-openings)" strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60">
            <CardTitle className="text-xl">Branch comparison</CardTitle>
            <CardDescription>Bar graph comparing branch revenue and store openings.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={filteredData.barChartData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={56} />
                <YAxis tickLine={false} axisLine={false} width={72} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[8, 8, 0, 0]} />
                <Bar dataKey="openings" fill="var(--color-openings)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6">
        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60">
            <CardTitle className="flex items-center gap-2 text-xl">
              <Activity className="h-5 w-5 text-primary" />
              Branch performance snapshot
            </CardTitle>
            <CardDescription>Revenue, store count, and store openings across all branch workspaces.</CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <div className="space-y-4">
              {filteredData.topBranches.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border/70 px-6 py-14 text-center">
                  <p className="text-sm text-muted-foreground">No branches created yet.</p>
                </div>
              ) : (
                filteredData.topBranches.map((branch, index) => {
                  const width = filteredData.totalRevenue > 0 ? Math.max((branch.totalRevenue / filteredData.totalRevenue) * 100, branch.totalRevenue > 0 ? 12 : 0) : 0;

                  return (
                    <div key={branch.id} className="rounded-2xl border border-border/70 p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex items-center gap-3">
                          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-sm font-semibold text-primary">
                            {String(index + 1).padStart(2, "0")}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-foreground">{branch.name}</p>
                            <p className="truncate text-sm text-muted-foreground">/{branch.slug}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{branch.totalStores} stores</Badge>
                          <Badge variant={branch.external_access_enabled ? "secondary" : "outline"}>
                            {branch.external_access_enabled ? "Live" : "Private"}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 md:grid-cols-3">
                        <div className="rounded-2xl border border-border/70 p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Revenue</p>
                          <p className="mt-2 text-lg font-semibold text-foreground">{currencyFormatter.format(branch.totalRevenue)}</p>
                        </div>
                        <div className="rounded-2xl border border-border/70 p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Store Openings</p>
                          <p className="mt-2 text-lg font-semibold text-foreground">{branch.recentStoreOpenings}</p>
                          <p className="text-xs text-muted-foreground">Selected range</p>
                        </div>
                        <div className="rounded-2xl border border-border/70 p-4">
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Total Stores</p>
                          <p className="mt-2 text-lg font-semibold text-foreground">{branch.totalStores}</p>
                        </div>
                      </div>

                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-secondary/40">
                        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${width}%` }} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};