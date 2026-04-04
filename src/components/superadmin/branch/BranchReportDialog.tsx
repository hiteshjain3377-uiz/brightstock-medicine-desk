import { useMemo, useState } from "react";
import {
  Building2,
  CalendarDays,
  Download,
  Eye,
  IndianRupee,
  LayoutDashboard,
  LineChart,
  MessageSquare,
  Store,
  Ticket,
  Users,
} from "lucide-react";
import { endOfDay, format, formatDistanceToNow, isWithinInterval, startOfDay, subDays } from "date-fns";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { exportSheetsToExcel } from "@/lib/excel";
import type { Branch, OrderRecord, StoreRecord } from "./types";
import { ManagerReportDialog } from "./ManagerReportDialog";

interface ManagerPerformanceRecord {
  id: string;
  name: string;
  newStoresAdded: number;
  assignedStores: number;
  assignedTickets: number;
  assignedLeads: number;
  repliedTickets: number;
  resolvedTickets: number;
}

interface TicketRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  subject: string;
  store_name: string;
  status: string;
  created_at?: string;
  updated_at?: string;
  last_replied_by_manager_access_id: string | null;
  resolved_by_manager_access_id: string | null;
}

interface QueryRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  name: string;
  business_name: string;
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  updated_at: string;
  first_contacted_at: string | null;
  last_comment_preview: string | null;
}

interface StoreWithManagerAccess extends StoreRecord {}

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface BranchReportDialogProps {
  branch: Branch | null;
  stores: StoreWithManagerAccess[];
  orders: OrderRecord[];
  tickets: TicketRecord[];
  queries: QueryRecord[];
  managerPerformance: ManagerPerformanceRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const defaultRange = {
  from: startOfDay(subDays(new Date(), 6)),
  to: endOfDay(new Date()),
};

const leadChartConfig = {
  assigned: { label: "Assigned Leads", color: "hsl(var(--chart-1))" },
  converted: { label: "Converted", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed", color: "hsl(var(--chart-5))" },
  storesCreated: { label: "Stores Created", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

const ticketChartConfig = {
  solved: { label: "Solved Tickets", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed Tickets", color: "hsl(var(--chart-1))" },
  open: { label: "Open Tickets", color: "hsl(var(--chart-4))" },
} satisfies ChartConfig;

const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy, hh:mm a");
};

const formatLeadStage = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const formatStatus = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const formatPercentage = (value: number) => `${Math.round(value)}%`;

export const BranchReportDialog = ({
  branch,
  stores,
  orders,
  tickets,
  queries,
  managerPerformance,
  open,
  onOpenChange,
}: BranchReportDialogProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);
  const [selectedManagerId, setSelectedManagerId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("dashboard");

  const branchReport = useMemo(() => {
    if (!branch) return null;

    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const hasRange = Boolean(from && to);
    const inRange = (value?: string | null) => {
      if (!value) return false;
      if (!hasRange || !from || !to) return true;
      return isWithinInterval(new Date(value), { start: from, end: to });
    };

    const branchStores = stores.filter((store) => store.branch_id === branch.id);
    const filteredStores = branchStores.filter((store) => inRange(store.created_at));
    const branchStoreIds = new Set(branchStores.map((store) => store.id));
    const branchOrders = orders.filter((order) => branchStoreIds.has(order.store_id) && inRange(order.created_at));
    const branchTickets = tickets.filter((ticket) => ticket.branch_id === branch.id && inRange(ticket.created_at ?? ticket.updated_at));
    const branchQueries = queries.filter((query) => query.branch_id === branch.id && inRange(query.created_at));
    const totalRevenue = branchOrders.reduce((sum, order) => sum + Number(order.total_amount ?? 0), 0);
    const openTickets = branchTickets.filter((ticket) => ticket.status === "open").length;
    const activeQueries = branchQueries.filter((query) => query.lifecycle_state === "active").length;
    const convertedLeads = branchQueries.filter((query) => query.lead_stage === "closed_won").length;
    const delayedLeads = branchQueries.filter(
      (query) =>
        query.lead_stage !== "closed_won" &&
        query.lead_stage !== "closed_lost" &&
        query.lifecycle_state !== "inactive" &&
        !query.first_contacted_at &&
        new Date().getTime() - new Date(query.created_at).getTime() > 24 * 60 * 60 * 1000,
    ).length;
    const storesCreated = filteredStores.length;
    const solvedTickets = branchTickets.filter((ticket) => ticket.status === "resolved" || ticket.status === "closed").length;
    const delayedTickets = branchTickets.filter(
      (ticket) =>
        ticket.status !== "resolved" &&
        ticket.status !== "closed" &&
        Boolean(ticket.created_at) &&
        new Date().getTime() - new Date(ticket.created_at as string).getTime() > 24 * 60 * 60 * 1000,
    ).length;
    const leadSuccessRate = branchQueries.length ? (convertedLeads / branchQueries.length) * 100 : 0;

    const leadChartData = [
      { label: "Assigned", value: branchQueries.length, fill: "var(--color-assigned)" },
      { label: "Converted", value: convertedLeads, fill: "var(--color-converted)" },
      { label: "Delayed", value: delayedLeads, fill: "var(--color-delayed)" },
      { label: "Stores Created", value: storesCreated, fill: "var(--color-storesCreated)" },
    ];

    const ticketChartData = [
      { name: "Solved", value: solvedTickets, fill: "var(--color-solved)" },
      { name: "Delayed", value: delayedTickets, fill: "var(--color-delayed)" },
      { name: "Open", value: openTickets, fill: "var(--color-open)" },
    ];

    return {
      branchStores,
      filteredStores,
      branchOrders,
      branchTickets,
      branchQueries,
      totalRevenue,
      totalManagers: managerPerformance.length,
      totalReplies: managerPerformance.reduce((sum, manager) => sum + manager.repliedTickets, 0),
      totalResolved: managerPerformance.reduce((sum, manager) => sum + manager.resolvedTickets, 0),
      openTickets,
      activeQueries,
      convertedLeads,
      delayedLeads,
      storesCreated,
      solvedTickets,
      delayedTickets,
      leadSuccessRate,
      leadChartData,
      ticketChartData,
    };
  }, [branch, stores, orders, tickets, queries, managerPerformance, dateRange]);

  const selectedManager = useMemo(
    () => managerPerformance.find((manager) => manager.id === selectedManagerId) ?? null,
    [managerPerformance, selectedManagerId],
  );

  const branchTickets = useMemo(
    () => (branch ? tickets.filter((ticket) => ticket.branch_id === branch.id) : []),
    [branch, tickets],
  );

  const handleExportExcel = () => {
    if (!branch || !branchReport) return;

    exportSheetsToExcel(
      [
        {
          name: "Overview",
          data: [
              {
                Branch: branch.name,
                Revenue: branchReport.totalRevenue,
                "Connected Stores": branchReport.branchStores.length,
                "Assigned Stores": branchReport.branchStores.filter((store) => store.assigned_manager_access_id).length,
                Managers: branchReport.totalManagers,
                "Assigned Tickets": branchReport.branchTickets.length,
                "Assigned Leads": branchReport.branchQueries.length,
                "Solved Tickets": branchReport.solvedTickets,
                "Delayed Tickets": branchReport.delayedTickets,
                "Converted Leads": branchReport.convertedLeads,
                "Delayed Leads": branchReport.delayedLeads,
                "Lead Success Rate": formatPercentage(branchReport.leadSuccessRate),
              },
          ],
        },
        {
          name: "Analytics",
          data: [
            ...branchReport.leadChartData.map((item) => ({ Type: "Lead", Metric: item.label, Value: item.value })),
            ...branchReport.ticketChartData.map((item) => ({ Type: "Ticket", Metric: item.name, Value: item.value })),
          ],
        },
        {
          name: "Tickets",
          data: branchReport.branchTickets.map((ticket) => ({
            ID: ticket.id,
            Subject: ticket.subject,
            Store: ticket.store_name,
            Status: formatStatus(ticket.status),
            Created: formatDateTime(ticket.created_at),
            "Last Update": formatDateTime(ticket.updated_at),
          })),
        },
        {
          name: "Leads",
          data: branchReport.branchQueries.map((query) => ({
            ID: query.id,
            Name: query.name,
            Business: query.business_name,
            Stage: formatLeadStage(query.lead_stage),
            Lifecycle: formatStatus(query.lifecycle_state),
            Created: formatDateTime(query.created_at),
            "Last Update": formatDateTime(query.updated_at),
            "First Contact": formatDateTime(query.first_contacted_at),
            "Last Comment": query.last_comment_preview?.trim() || "No update yet",
          })),
        },
        {
          name: "Managers",
            data: managerPerformance.map((manager) => ({
              Manager: manager.name,
              "Assigned Stores": manager.assignedStores,
              "Assigned Leads": manager.assignedLeads,
              "Assigned Tickets": manager.assignedTickets,
              "Stores Added": manager.newStoresAdded,
              Replies: manager.repliedTickets,
              Resolved: manager.resolvedTickets,
            })),
        },
      ],
      `${branch.slug ?? branch.name.toLowerCase().replace(/\s+/g, "-")}_branch_report_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );
  };

  if (!branch || !branchReport) return null;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="h-[96vh] w-[98vw] max-w-[98vw] overflow-hidden p-0">
          <div className="flex h-full flex-col">
            <DialogHeader className="shrink-0 border-b border-border/60 px-6 py-5">
              <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <DialogTitle className="text-2xl">{branch.name} Report</DialogTitle>
                    <Badge variant={branch.external_access_enabled ? "secondary" : "outline"}>
                      {branch.external_access_enabled ? "Live" : "Private"}
                    </Badge>
                  </div>
                  <DialogDescription>
                    Full branch report for /{branch.slug} with performance, stores, tickets, and lead activity.
                  </DialogDescription>
                </div>
                <Button onClick={handleExportExcel} className="gap-2 self-start">
                  <Download className="h-4 w-4" />
                  Export Excel
                </Button>
              </div>
            </DialogHeader>

            <div className="flex-1 overflow-hidden px-6 py-5">
              <div className="flex h-full flex-col gap-5">
                <Card className="shrink-0 border-border/70 bg-card">
                  <CardContent className="p-4 sm:p-5">
                    <QuickDateFilter onDateChange={setDateRange} />
                  </CardContent>
                </Card>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="flex min-h-0 flex-1 flex-col">
                  <TabsList className="h-auto w-full shrink-0 justify-start gap-2 overflow-x-auto rounded-2xl bg-secondary/40 p-2">
                    <TabsTrigger value="dashboard" className="gap-2 rounded-xl"><LayoutDashboard className="h-4 w-4" />Dashboard</TabsTrigger>
                    <TabsTrigger value="analytics" className="gap-2 rounded-xl"><LineChart className="h-4 w-4" />Analytics</TabsTrigger>
                    <TabsTrigger value="tickets" className="gap-2 rounded-xl"><Ticket className="h-4 w-4" />Tickets</TabsTrigger>
                    <TabsTrigger value="leads" className="gap-2 rounded-xl"><MessageSquare className="h-4 w-4" />Leads</TabsTrigger>
                    <TabsTrigger value="managers" className="gap-2 rounded-xl"><Users className="h-4 w-4" />Managers</TabsTrigger>
                  </TabsList>

                  <TabsContent value="dashboard" className="min-h-0 flex-1 overflow-auto">
                    <div className="space-y-5 pb-2">
                      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                        {[
                          { icon: IndianRupee, label: "Total Revenue", value: currencyFormatter.format(branchReport.totalRevenue) },
                          { icon: Store, label: "Connected Stores", value: branchReport.branchStores.length },
                          { icon: Users, label: "Managers", value: branchReport.totalManagers },
                          { icon: Building2, label: "Total Orders", value: branchReport.branchOrders.length },
                          { icon: Ticket, label: "Assigned Tickets", value: branchReport.branchTickets.length },
                          { icon: MessageSquare, label: "Assigned Leads", value: branchReport.branchQueries.length },
                        ].map((card) => {
                          const Icon = card.icon;
                          return (
                            <Card key={card.label}>
                              <CardContent className="flex items-center gap-3 px-4 py-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-4 w-4" /></div>
                                <div className="min-w-0"><p className="truncate text-xs text-muted-foreground">{card.label}</p><p className="text-xl font-bold text-foreground leading-tight">{card.value}</p></div>
                              </CardContent>
                            </Card>
                          );
                        })}
                      </div>

                      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
                        <Card>
                          <CardHeader className="px-5 py-4"><CardTitle className="text-base">Branch Overview</CardTitle></CardHeader>
                          <CardContent className="space-y-3 px-5 pb-5 pt-0">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Manager Name</p><p className="mt-1 text-sm font-semibold text-foreground">{branch.manager_name?.trim() || "Not set"}</p></div>
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Created</p><p className="mt-1 text-sm font-semibold text-foreground">{formatDistanceToNow(new Date(branch.created_at), { addSuffix: true })}</p></div>
                            </div>
                            <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Description</p><p className="mt-1 text-sm text-foreground">{branch.description?.trim() || "No branch description added yet."}</p></div>
                            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Ticket Replies</p><p className="mt-1 text-lg font-semibold text-foreground">{branchReport.totalReplies}</p></div>
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Tickets Resolved</p><p className="mt-1 text-lg font-semibold text-foreground">{branchReport.totalResolved}</p></div>
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Active Leads</p><p className="mt-1 text-lg font-semibold text-foreground">{branchReport.activeQueries}</p></div>
                              <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Success Rate</p><p className="mt-1 text-lg font-semibold text-foreground">{formatPercentage(branchReport.leadSuccessRate)}</p></div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardHeader className="px-5 py-4"><CardTitle className="text-base">Connected Stores</CardTitle></CardHeader>
                          <CardContent className="px-5 pb-5 pt-0">
                            {branchReport.filteredStores.length === 0 ? (
                              <p className="text-sm text-muted-foreground">No stores found in the selected date range.</p>
                            ) : (
                              <ScrollArea className="h-[340px] pr-4">
                                <div className="space-y-2">
                                  {branchReport.filteredStores.map((store) => (
                                    <div key={store.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-2.5">
                                      <div className="min-w-0">
                                        <p className="truncate text-sm font-semibold text-foreground">{store.name}</p>
                                        <p className="text-xs text-muted-foreground">Added {formatDistanceToNow(new Date(store.created_at), { addSuffix: true })} • {managerPerformance.find((m) => m.id === store.assigned_manager_access_id)?.name ?? "Unassigned"}</p>
                                      </div>
                                      <CalendarDays className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                                    </div>
                                  ))}
                                </div>
                              </ScrollArea>
                            )}
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  </TabsContent>

                  <TabsContent value="analytics" className="min-h-0 flex-1 overflow-auto">
                    <div className="grid gap-5 xl:grid-cols-2 pb-2">
                      <Card>
                        <CardHeader className="px-5 py-4 space-y-1"><CardTitle className="text-base">Lead Performance Graph</CardTitle><p className="text-xs text-muted-foreground">Assigned leads, converted, delayed, and stores created.</p></CardHeader>
                        <CardContent className="space-y-3 px-5 pb-5 pt-0">
                          <div className="grid gap-2 grid-cols-2 xl:grid-cols-4">
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Assigned</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.branchQueries.length}</p></div>
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Converted</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.convertedLeads}</p></div>
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Delayed</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.delayedLeads}</p></div>
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Success Rate</p><p className="mt-0.5 text-lg font-semibold text-foreground">{formatPercentage(branchReport.leadSuccessRate)}</p></div>
                          </div>
                          <ChartContainer config={leadChartConfig} className="h-[300px] w-full"><BarChart data={branchReport.leadChartData} margin={{ left: 8, right: 8, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} height={44} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 11 }} /><ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="value" radius={[8, 8, 0, 0]}>{branchReport.leadChartData.map((item) => (<Cell key={item.label} fill={item.fill} />))}</Bar></BarChart></ChartContainer>
                          <div className="rounded-xl border border-border/70 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground"><strong className="text-foreground">Note:</strong> Success rate = converted ÷ total assigned. Delayed = not contacted/closed within 24h.</div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="px-5 py-4 space-y-1"><CardTitle className="text-base">Ticket Performance Graph</CardTitle><p className="text-xs text-muted-foreground">Solved, delayed, and open tickets for this branch.</p></CardHeader>
                        <CardContent className="space-y-3 px-5 pb-5 pt-0">
                          <div className="grid gap-2 grid-cols-3">
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Solved</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.solvedTickets}</p></div>
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Delayed</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.delayedTickets}</p></div>
                            <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Open</p><p className="mt-0.5 text-lg font-semibold text-foreground">{branchReport.openTickets}</p></div>
                          </div>
                          <ChartContainer config={ticketChartConfig} className="h-[300px] w-full"><PieChart><ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} /><Pie data={branchReport.ticketChartData} dataKey="value" nameKey="name" innerRadius={68} outerRadius={105} strokeWidth={3}>{branchReport.ticketChartData.map((item) => (<Cell key={item.name} fill={item.fill} />))}</Pie><ChartLegend content={<ChartLegendContent nameKey="name" />} /></PieChart></ChartContainer>
                          <div className="rounded-xl border border-border/70 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground"><strong className="text-foreground">Note:</strong> Delayed = not solved within 24h. Solved includes resolved and closed.</div>
                        </CardContent>
                      </Card>
                    </div>
                  </TabsContent>

                  <TabsContent value="tickets" className="min-h-0 flex-1 overflow-auto">
                    <Card>
                      <CardHeader><CardTitle className="text-lg">Assigned Tickets Report</CardTitle></CardHeader>
                      <CardContent>
                        {branchReport.branchTickets.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No tickets assigned to this branch in the selected date range.</p>
                        ) : (
                          <ScrollArea className="h-[calc(96vh-320px)] pr-4">
                            <div className="space-y-3">
                              {branchReport.branchTickets.map((ticket) => (
                                <div key={ticket.id} className="rounded-2xl border border-border p-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="font-semibold text-foreground">{ticket.subject}</p>
                                      <p className="text-xs text-muted-foreground">{ticket.store_name} • ID: {ticket.id.slice(0, 8)}</p>
                                    </div>
                                    <Badge variant="outline">{formatStatus(ticket.status)}</Badge>
                                  </div>
                                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p><p className="mt-1 text-sm text-foreground">{formatDateTime(ticket.created_at)}</p></div>
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Update</p><p className="mt-1 text-sm text-foreground">{formatDateTime(ticket.updated_at)}</p></div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </ScrollArea>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="leads" className="min-h-0 flex-1 overflow-auto">
                    <Card>
                      <CardHeader><CardTitle className="text-lg">Assigned Leads Report</CardTitle></CardHeader>
                      <CardContent>
                        {branchReport.branchQueries.length === 0 ? (
                          <p className="text-sm text-muted-foreground">No leads assigned to this branch in the selected date range.</p>
                        ) : (
                          <ScrollArea className="h-[calc(96vh-320px)] pr-4">
                            <div className="space-y-3">
                              {branchReport.branchQueries.map((query) => (
                                <div key={query.id} className="rounded-2xl border border-border p-4">
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                      <p className="font-semibold text-foreground">{query.name}</p>
                                      <p className="text-xs text-muted-foreground">{query.business_name} • ID: {query.id.slice(0, 8)}</p>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      <Badge variant="outline">{formatLeadStage(query.lead_stage)}</Badge>
                                      <Badge variant="secondary">{formatStatus(query.lifecycle_state)}</Badge>
                                    </div>
                                  </div>
                                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p><p className="mt-1 text-sm text-foreground">{formatDateTime(query.created_at)}</p></div>
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Update</p><p className="mt-1 text-sm text-foreground">{formatDateTime(query.updated_at)}</p></div>
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">First Contact</p><p className="mt-1 text-sm text-foreground">{formatDateTime(query.first_contacted_at)}</p></div>
                                    <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Comment</p><p className="mt-1 text-sm text-foreground">{query.last_comment_preview?.trim() || "No update yet"}</p></div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </ScrollArea>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>

                  <TabsContent value="managers" className="min-h-0 flex-1 overflow-auto">
                    <Card>
                      <CardHeader><CardTitle className="text-lg">Manager Performance</CardTitle></CardHeader>
                      <CardContent className="p-0">
                        {managerPerformance.length === 0 ? (
                          <p className="px-6 pb-6 text-sm text-muted-foreground">No managers available for this branch.</p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                              <thead>
                                <tr className="border-b border-border">
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Manager</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Assigned Stores</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Assigned Leads</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Assigned Tickets</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Stores Added</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Replies</th>
                                  <th className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">Resolved</th>
                                  <th className="px-5 py-3"><span className="sr-only">Actions</span></th>
                                </tr>
                              </thead>
                              <tbody>
                                {managerPerformance.map((manager) => (
                                  <tr key={manager.id} className="border-b border-border/50 last:border-0 transition-colors hover:bg-muted/30">
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.name}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.assignedStores}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.assignedLeads}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.assignedTickets}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.newStoresAdded}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.repliedTickets}</td>
                                    <td className="px-5 py-3 font-semibold text-foreground">{manager.resolvedTickets}</td>
                                    <td className="px-5 py-3">
                                      <Button type="button" variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={() => setSelectedManagerId(manager.id)} aria-label={`View ${manager.name} report`}>
                                        <Eye className="h-4 w-4" />
                                      </Button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </TabsContent>
                </Tabs>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ManagerReportDialog
        branchName={branch.name}
        manager={selectedManager}
        stores={stores.filter((store) => store.branch_id === branch.id)}
        tickets={branchTickets}
        queries={queries.filter((query) => query.branch_id === branch.id)}
        open={Boolean(selectedManager)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedManagerId(null);
        }}
      />
    </>
  );
};