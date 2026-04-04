import { useMemo, useState } from "react";
import StoreGrowthChart from "@/components/superadmin/StoreGrowthChart";
import { format, subDays, eachDayOfInterval, startOfDay, endOfDay } from "date-fns";
import { Activity, AlertCircle, AlertTriangle, Building2, CheckCircle2, CirclePause, Clock, Download, IndianRupee, MessageSquare, Percent, Plus, Store, Target, TrendingUp, Users, Workflow } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CreateStoreDialog } from "@/components/admin/CreateStoreDialog";
import type { Branch } from "@/components/superadmin/branch/types";
import { exportSheetsToExcel } from "@/lib/excel";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";

export interface BranchExternalDashboardProps {
  branch: Branch;
  view?: "dashboard" | "analytics";
  stores: Array<{
    id: string;
    name: string;
    created_at: string;
    status: string;
    created_by_manager_access_id?: string | null;
    assigned_manager_access_id?: string | null;
  }>;
  tickets: Array<{
    id: string;
    status: string;
    priority: string;
    created_at: string;
    last_replied_by_manager_access_id?: string | null;
    resolved_by_manager_access_id?: string | null;
  }>;
  queries: Array<{
    id: string;
    lifecycle_state: string;
    lead_stage: string;
    created_at: string;
    first_contacted_at: string | null;
  }>;
  orders: Array<{
    id: string;
    store_id: string;
    total_amount: number | null;
    created_at: string;
    status: string | null;
  }>;
  subscriptions: Array<{
    id: string;
    store_id: string;
    amount: number;
    payment_status: string;
    created_at: string;
    plan_type: string;
  }>;
  onStoreCreated?: () => void;
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const analyticsChartConfig = {
  revenue: { label: "Revenue", color: "hsl(var(--chart-1))" },
  stores: { label: "Stores", color: "hsl(var(--chart-3))" },
  tickets: { label: "Tickets", color: "hsl(var(--chart-4))" },
  subscriptions: { label: "Subscriptions", color: "hsl(var(--chart-5))" },
  count: { label: "Count", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

const getPlanLabel = (planType: string) => {
  if (planType.startsWith("pro_")) return "Pro";
  if (planType.startsWith("growth_")) return "Growth";
  return "Starter";
};

const BranchExternalDashboard = (props: BranchExternalDashboardProps) => {
  const { branch, view = "dashboard", stores, tickets, queries, orders, subscriptions, onStoreCreated } = props;
  const [isCreateStoreOpen, setIsCreateStoreOpen] = useState(false);
  const isAnalyticsView = view === "analytics";

  const data = useMemo(() => {
    const totalRevenue = orders.reduce((sum, order) => sum + Number(order.total_amount ?? 0), 0);
    const totalStores = stores.length;
    const activeStores = stores.filter((s) => s.status === "active").length;
    const assignedStores = stores.filter((s) => s.assigned_manager_access_id).length;
    const paidSubscriptions = subscriptions.filter((s) => s.payment_status === "completed" || s.payment_status === "paid");
    const totalSubscriptions = paidSubscriptions.length;
    const avgRevenuePerStore = totalStores > 0 ? totalRevenue / totalStores : 0;
    const ticketStats = getTicketKpis(tickets);
    const queryStats = getQueryKpis(queries);

    const planCounts = paidSubscriptions.reduce<Record<string, number>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    }, {});

    const days = eachDayOfInterval({
      start: startOfDay(subDays(new Date(), 29)),
      end: endOfDay(new Date()),
    });

    const trendData = days.map((day) => {
      const key = format(day, "yyyy-MM-dd");
      const revenue = orders.reduce((sum, order) => (format(new Date(order.created_at), "yyyy-MM-dd") === key ? sum + Number(order.total_amount ?? 0) : sum), 0);
      const newStores = stores.filter((s) => format(new Date(s.created_at), "yyyy-MM-dd") === key).length;
      const newTickets = tickets.filter((t) => format(new Date(t.created_at), "yyyy-MM-dd") === key).length;
      const newSubscriptions = paidSubscriptions.filter((s) => format(new Date(s.created_at), "yyyy-MM-dd") === key).length;
      return { label: format(day, "dd MMM"), revenue, stores: newStores, tickets: newTickets, subscriptions: newSubscriptions };
    });

    const planDistribution = paidSubscriptions.reduce<Record<string, { label: string; revenue: number; count: number }>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      if (!acc[label]) acc[label] = { label, revenue: 0, count: 0 };
      acc[label].revenue += Number(s.amount || 0);
      acc[label].count += 1;
      return acc;
    }, {});
    const planData = Object.values(planDistribution);

    const topStores = stores
      .map((store) => ({
        id: store.id,
        name: store.name,
        revenue: orders.reduce((sum, order) => (order.store_id === store.id ? sum + Number(order.total_amount ?? 0) : sum), 0),
        createdAt: store.created_at,
        status: store.status,
      }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    return {
      totalRevenue,
      totalStores,
      activeStores,
      assignedStores,
      totalSubscriptions,
      avgRevenuePerStore,
      ticketStats,
      queryStats,
      planCounts,
      trendData,
      planData,
      topStores,
    };
  }, [orders, stores, subscriptions, tickets, queries]);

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

  const handleExportDashboard = () => {
    const viewLabel = isAnalyticsView ? "Analytics" : "Dashboard";
    exportSheetsToExcel([
      {
        name: "Summary",
        data: [{
          "Total Revenue": data.totalRevenue, "Total Stores": data.totalStores, "Active Stores": data.activeStores,
          "Assigned Stores": data.assignedStores, "Subscriptions": data.totalSubscriptions,
          "Avg Revenue/Store": Math.round(data.avgRevenuePerStore),
          "Tickets Assigned": data.ticketStats.total, "Tickets Solved": data.ticketStats.resolved,
          "Tickets Delayed": data.ticketStats.overdue, "Delayed %": `${data.ticketStats.delayedPct}%`,
          "Leads Assigned": data.queryStats.total, "Leads Converted": data.queryStats.converted,
          "Conversion %": `${data.queryStats.conversionPct}%`,
        }],
        cols: Array(13).fill({ wch: 18 }),
      },
      {
        name: "Trend (30 Days)",
        data: data.trendData.map(d => ({ Date: d.label, Revenue: d.revenue, "New Stores": d.stores, Tickets: d.tickets, Subscriptions: d.subscriptions })),
        cols: Array(5).fill({ wch: 14 }),
      },
      {
        name: "Top Stores",
        data: data.topStores.map((s, i) => ({ Rank: i + 1, Store: s.name, Revenue: s.revenue, Status: s.status, "Created At": format(new Date(s.createdAt), "dd MMM yyyy") })),
        cols: Array(5).fill({ wch: 16 }),
      },
    ], `branch_${viewLabel.toLowerCase()}_${branch.name.replace(/\s+/g, "_")}_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">
              {isAnalyticsView ? "Branch Analytics" : "Branch Dashboard"}
            </h2>
            <p className="text-xs text-muted-foreground">
              {isAnalyticsView
                ? "Revenue, growth, and subscription trends for this branch."
                : "Branch performance, tickets, leads, stores, and subscriptions."}
            </p>
          </div>
          <div className="flex gap-2 self-start sm:self-auto">
            <Button onClick={handleExportDashboard} variant="outline" size="sm" className="gap-2">
              <Download className="h-4 w-4" /> Export Excel
            </Button>
            {!isAnalyticsView && (
              <Button onClick={() => setIsCreateStoreOpen(true)} size="sm" className="gap-2">
                <Plus className="h-4 w-4" /> Add Store
              </Button>
            )}
          </div>
        </div>

        {isAnalyticsView ? (
          <div className="grid gap-6">
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard label="Total Revenue" value={currencyFormatter.format(data.totalRevenue)} icon={IndianRupee} />
              <KpiCard label="Avg / Store" value={currencyFormatter.format(data.avgRevenuePerStore)} icon={TrendingUp} />
              <KpiCard label="Subscriptions" value={data.totalSubscriptions} icon={CheckCircle2} />
              <KpiCard label="Starter Sold" value={data.planCounts["Starter"] ?? 0} icon={Store} />
              <KpiCard label="Growth Sold" value={data.planCounts["Growth"] ?? 0} icon={Store} />
              <KpiCard label="Pro Sold" value={data.planCounts["Pro"] ?? 0} icon={Store} />
            </div>

            <Card className="overflow-hidden border-border/70 bg-card">
              <CardHeader className="border-b border-border/60 py-3 px-5">
                <CardTitle className="text-base flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-primary" /> Revenue, stores & tickets trend
                </CardTitle>
                <CardDescription className="text-xs">30-day branch analytics trend.</CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                <ChartContainer config={analyticsChartConfig} className="h-[320px] w-full">
                  <LineChart data={data.trendData}>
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

            <Card className="overflow-hidden border-border/70 bg-card">
              <CardHeader className="border-b border-border/60 py-3 px-5">
                <CardTitle className="text-base">Subscription mix</CardTitle>
                <CardDescription className="text-xs">Paid subscription count and revenue by plan.</CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                <ChartContainer config={analyticsChartConfig} className="h-[300px] w-full">
                  <BarChart data={data.planData}>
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
            {/* Store Growth Chart */}
            <StoreGrowthChart scopeFilter={{ branchId: branch.id }} />
          </div>
        ) : (
          <>
            {/* Ticket KPIs */}
            <div className="space-y-1.5">
              <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
            </div>
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard label="Assigned" value={data.ticketStats.total} icon={Users} />
              <KpiCard label="Resolved" value={data.ticketStats.resolved} icon={CheckCircle2} />
              <KpiCard label="Delayed" value={data.ticketStats.overdue} icon={AlertTriangle} accent={data.ticketStats.overdue > 0 ? "text-destructive" : undefined} />
              <KpiCard label="Delayed %" value={`${data.ticketStats.delayedPct}%`} icon={Percent} accent={data.ticketStats.delayedPct > 20 ? "text-destructive" : undefined} />
              <KpiCard label="Open" value={data.ticketStats.open} icon={AlertCircle} />
              <KpiCard label="In Progress" value={data.ticketStats.inProgress} icon={Clock} />
            </div>

            {/* Lead KPIs */}
            <div className="space-y-1.5">
              <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
            </div>
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
              <KpiCard label="Assigned" value={data.queryStats.total} icon={MessageSquare} />
              <KpiCard label="Converted" value={data.queryStats.converted} sub={`${data.queryStats.conversionPct}% conversion`} icon={Target} accent={data.queryStats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
              <KpiCard label="Conversion %" value={`${data.queryStats.conversionPct}%`} icon={Percent} />
              <KpiCard label="Delayed" value={data.queryStats.overdue} icon={AlertTriangle} accent={data.queryStats.overdue > 0 ? "text-destructive" : undefined} />
              <KpiCard label="Active" value={data.queryStats.active} icon={Workflow} />
              <KpiCard label="Hold" value={data.queryStats.hold} icon={CirclePause} />
            </div>

            {/* Performance overview */}
            <div className="space-y-1.5">
              <Badge variant="outline" className="text-[10px]">Performance overview</Badge>
            </div>
            <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
              <KpiCard label="My Scope Stores" value={data.totalStores} sub={`${data.activeStores} active · ${data.assignedStores} assigned`} icon={Store} />
              <KpiCard label="Assigned to Mgrs" value={data.assignedStores} icon={Building2} />
              <KpiCard label="Total Revenue" value={currencyFormatter.format(data.totalRevenue)} icon={IndianRupee} />
              <KpiCard label="Subscriptions" value={data.totalSubscriptions} icon={CheckCircle2} />
              <KpiCard label="Starter Sold" value={data.planCounts["Starter"] ?? 0} icon={Store} />
              <KpiCard label="Growth Sold" value={data.planCounts["Growth"] ?? 0} icon={Store} />
              <KpiCard label="Pro Sold" value={data.planCounts["Pro"] ?? 0} icon={Store} />
            </div>

            {/* Top stores */}
            <Card className="overflow-hidden border-border/70 bg-card">
              <CardHeader className="border-b border-border/60 py-3 px-5">
                <CardTitle className="text-base flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" /> Top branch stores
                </CardTitle>
                <CardDescription className="text-xs">Store-level contribution based on branch revenue.</CardDescription>
              </CardHeader>
              <CardContent className="p-5">
                {data.topStores.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-border/70 px-6 py-14 text-center text-sm text-muted-foreground">
                    No stores assigned to this branch yet.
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
                        {data.topStores.map((store, idx) => (
                          <tr key={store.id} className="border-b border-border/50 last:border-0">
                            <td className="px-4 py-2.5 font-semibold text-primary">{String(idx + 1).padStart(2, "0")}</td>
                            <td className="px-4 py-2.5">
                              <p className="font-semibold text-foreground">{store.name}</p>
                              <p className="text-xs text-muted-foreground">{format(new Date(store.createdAt), "dd MMM yyyy")}</p>
                            </td>
                            <td className="px-4 py-2.5 font-semibold text-foreground">{currencyFormatter.format(store.revenue)}</td>
                            <td className="px-4 py-2.5 text-foreground">{data.totalRevenue > 0 ? `${Math.round((store.revenue / data.totalRevenue) * 100)}%` : "0%"}</td>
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
          </>
        )}
      </div>

      {!isAnalyticsView && (
        <CreateStoreDialog
          open={isCreateStoreOpen}
          onOpenChange={setIsCreateStoreOpen}
          branchId={branch.id}
          title="Add Store to Branch"
          description="Create a new store for this branch. It will automatically appear in branch management and superadmin."
          successDescription="Save these credentials below. This new store is already connected to the branch and visible in superadmin."
          onStoreCreated={onStoreCreated}
          showSoftwareDropdown
          createdByLevel="branch"
        />
      )}
    </>
  );
};

export default BranchExternalDashboard;
