import { useMemo, useState } from "react";
import { endOfDay, format, formatDistanceToNow, isWithinInterval, startOfDay, subDays } from "date-fns";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from "recharts";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Download,
  LayoutDashboard,
  LineChart,
  MessageSquareReply,
  Store,
  TicketCheck,
  TicketIcon,
} from "lucide-react";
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
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { exportSheetsToExcel } from "@/lib/excel";
import { formatLeadStageLabel, isQueryOverdue } from "@/components/superadmin/query-kpi";
import { getTicketKpis, isTicketOverdue } from "@/components/superadmin/ticket-kpi";

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface ManagerReportStoreRecord {
  id: string;
  name: string;
  branch_id: string | null;
  assigned_manager_access_id?: string | null;
  created_at: string;
  created_by_manager_access_id?: string | null;
}

interface ManagerReportTicketRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  subject?: string;
  store_name?: string;
  status: string;
  created_at?: string;
  updated_at?: string;
  last_replied_by_manager_access_id: string | null;
  resolved_by_manager_access_id: string | null;
}

interface ManagerReportQueryRecord {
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

interface ManagerReportDialogProps {
  branchName: string;
  manager: {
    id: string;
    name: string;
  } | null;
  stores: ManagerReportStoreRecord[];
  tickets: ManagerReportTicketRecord[];
  queries: ManagerReportQueryRecord[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const defaultRange = {
  from: startOfDay(subDays(new Date(), 6)),
  to: endOfDay(new Date()),
};

const leadChartConfig = {
  assigned: { label: "Assigned Leads", color: "hsl(var(--chart-1))" },
  converted: { label: "Converted", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed", color: "hsl(var(--chart-5))" },
  stores: { label: "Stores Created", color: "hsl(var(--chart-2))" },
} satisfies ChartConfig;

const ticketChartConfig = {
  assigned: { label: "Assigned Tickets", color: "hsl(var(--chart-4))" },
  solved: { label: "Solved", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed", color: "hsl(var(--chart-1))" },
  open: { label: "Open", color: "hsl(var(--chart-5))" },
} satisfies ChartConfig;

const formatDateTime = (value?: string | null) => {
  if (!value) return "—";
  return format(new Date(value), "dd MMM yyyy, hh:mm a");
};

const formatStatus = (value: string) =>
  value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

const formatPercentage = (value: number) => `${Math.round(value)}%`;

export const ManagerReportDialog = ({ branchName, manager, stores, tickets, queries, open, onOpenChange }: ManagerReportDialogProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);
  const [activeTab, setActiveTab] = useState("dashboard");

  const managerReport = useMemo(() => {
    if (!manager) return null;

    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const hasRange = Boolean(from && to);
    const inRange = (value?: string | null) => {
      if (!value) return false;
      if (!hasRange || !from || !to) return true;
      return isWithinInterval(new Date(value), { start: from, end: to });
    };

    const managerStores = stores.filter(
      (store) => store.assigned_manager_access_id === manager.id && inRange(store.created_at),
    );

    const assignedTickets = tickets.filter(
      (ticket) => ticket.assigned_manager_access_id === manager.id && inRange(ticket.created_at ?? ticket.updated_at),
    );

    const repliedTickets = tickets.filter(
      (ticket) => ticket.last_replied_by_manager_access_id === manager.id && inRange(ticket.updated_at ?? ticket.created_at),
    );

    const resolvedTickets = assignedTickets.filter(
      (ticket) => ticket.status === "resolved" || ticket.status === "closed" || ticket.resolved_by_manager_access_id === manager.id,
    );

    const delayedTickets = assignedTickets.filter((ticket) => isTicketOverdue({ status: ticket.status, created_at: ticket.created_at ?? new Date().toISOString() }));
    const ticketKpis = getTicketKpis(assignedTickets.map((ticket) => ({ status: ticket.status, created_at: ticket.created_at ?? new Date().toISOString() })));

    const assignedLeads = queries.filter(
      (query) => query.assigned_manager_access_id === manager.id && inRange(query.created_at),
    );

    const convertedLeads = assignedLeads.filter((query) => query.lead_stage === "closed_won");
    const delayedLeads = assignedLeads.filter(isQueryOverdue);
    const successRate = assignedLeads.length ? (convertedLeads.length / assignedLeads.length) * 100 : 0;

    const leadChartData = [
      { label: "Assigned", value: assignedLeads.length, fill: "var(--color-assigned)" },
      { label: "Converted", value: convertedLeads.length, fill: "var(--color-converted)" },
      { label: "Delayed", value: delayedLeads.length, fill: "var(--color-delayed)" },
      { label: "Stores", value: managerStores.length, fill: "var(--color-stores)" },
    ];

    const ticketChartData = [
      { name: "Assigned", value: assignedTickets.length, fill: "var(--color-assigned)" },
      { name: "Solved", value: resolvedTickets.length, fill: "var(--color-solved)" },
      { name: "Delayed", value: delayedTickets.length, fill: "var(--color-delayed)" },
      { name: "Open", value: ticketKpis.open + ticketKpis.inProgress, fill: "var(--color-open)" },
    ];

    return {
      managerStores,
      assignedTickets,
      repliedTickets,
      resolvedTickets,
      delayedTickets,
      assignedLeads,
      convertedLeads,
      delayedLeads,
      successRate,
      leadChartData,
      ticketChartData,
    };
  }, [dateRange, manager, stores, tickets, queries]);

  const handleExportExcel = () => {
    if (!manager || !managerReport) return;

    exportSheetsToExcel(
      [
        {
          name: "Overview",
          data: [
            {
              Manager: manager.name,
              Branch: branchName,
              "Assigned Stores": managerReport.managerStores.length,
              "Assigned Leads": managerReport.assignedLeads.length,
              "Converted Leads": managerReport.convertedLeads.length,
              "Stores Created By Manager": stores.filter((store) => store.created_by_manager_access_id === manager.id).length,
              "Delayed Leads": managerReport.delayedLeads.length,
              "Lead Success Rate": formatPercentage(managerReport.successRate),
              "Assigned Tickets": managerReport.assignedTickets.length,
              "Solved Tickets": managerReport.resolvedTickets.length,
              "Delayed Tickets": managerReport.delayedTickets.length,
              "Tickets Replied": managerReport.repliedTickets.length,
            },
          ],
        },
        {
          name: "Analytics",
          data: [
            ...managerReport.leadChartData.map((item) => ({ Type: "Lead", Metric: item.label, Value: item.value })),
            ...managerReport.ticketChartData.map((item) => ({ Type: "Ticket", Metric: item.name, Value: item.value })),
          ],
        },
        {
          name: "Tickets",
          data: managerReport.assignedTickets.map((ticket) => ({
            ID: ticket.id,
            Subject: ticket.subject?.trim() || "Untitled ticket",
            Store: ticket.store_name?.trim() || "Unknown store",
            Status: formatStatus(ticket.status),
            Created: formatDateTime(ticket.created_at),
            "Last Update": formatDateTime(ticket.updated_at),
            "Replied By Manager": ticket.last_replied_by_manager_access_id === manager.id ? "Yes" : "No",
            "Resolved By Manager": ticket.resolved_by_manager_access_id === manager.id ? "Yes" : "No",
          })),
        },
        {
          name: "Leads",
          data: managerReport.assignedLeads.map((query) => ({
            ID: query.id,
            Name: query.name,
            Business: query.business_name,
            Stage: formatLeadStageLabel(query.lead_stage),
            Lifecycle: formatStatus(query.lifecycle_state),
            Created: formatDateTime(query.created_at),
            "Last Update": formatDateTime(query.updated_at),
            "First Contact": formatDateTime(query.first_contacted_at),
            "Last Comment": query.last_comment_preview?.trim() || "No update yet",
          })),
        },
      ],
      `${manager.name.toLowerCase().replace(/\s+/g, "-")}_manager_report_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`,
    );
  };

  if (!manager || !managerReport) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[96vh] w-[98vw] max-w-[98vw] overflow-hidden p-0">
        <div className="flex h-full flex-col">
          <DialogHeader className="shrink-0 border-b border-border/60 px-6 py-5">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="space-y-2">
                <DialogTitle className="text-2xl">{manager.name} Report</DialogTitle>
                <DialogDescription>
                  Full performance report for {manager.name} in {branchName}.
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
                  <TabsTrigger value="tickets" className="gap-2 rounded-xl"><TicketIcon className="h-4 w-4" />Tickets</TabsTrigger>
                  <TabsTrigger value="leads" className="gap-2 rounded-xl"><MessageSquareReply className="h-4 w-4" />Leads</TabsTrigger>
                </TabsList>

                <TabsContent value="dashboard" className="min-h-0 flex-1 overflow-auto">
                  <div className="space-y-5 pb-2">
                    <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                      {[
                        { icon: MessageSquareReply, label: "Assigned Leads", value: managerReport.assignedLeads.length },
                        { icon: CheckCircle2, label: "Converted Leads", value: managerReport.convertedLeads.length },
                        { icon: Store, label: "Assigned Stores", value: managerReport.managerStores.length },
                        { icon: Clock3, label: "Delayed Leads", value: managerReport.delayedLeads.length },
                        { icon: TicketIcon, label: "Assigned Tickets", value: managerReport.assignedTickets.length },
                        { icon: TicketCheck, label: "Solved Tickets", value: managerReport.resolvedTickets.length },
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
                        <CardHeader className="px-5 py-4"><CardTitle className="text-base">Manager Summary</CardTitle></CardHeader>
                        <CardContent className="space-y-3 px-5 pb-5 pt-0">
                          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                            <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Lead Success Rate</p><p className="mt-1 text-lg font-semibold text-foreground">{formatPercentage(managerReport.successRate)}</p></div>
                            <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Tickets Replied</p><p className="mt-1 text-lg font-semibold text-foreground">{managerReport.repliedTickets.length}</p></div>
                            <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Delayed Tickets</p><p className="mt-1 text-lg font-semibold text-foreground">{managerReport.delayedTickets.length}</p></div>
                            <div className="rounded-xl border border-border px-4 py-3"><p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">Branch</p><p className="mt-1 text-lg font-semibold text-foreground">{branchName}</p></div>
                          </div>
                        </CardContent>
                      </Card>

                      <Card>
                        <CardHeader className="px-5 py-4"><CardTitle className="text-base">Stores Opened by Manager</CardTitle></CardHeader>
                        <CardContent className="px-5 pb-5 pt-0">
                          {managerReport.managerStores.length === 0 ? (
                            <p className="text-sm text-muted-foreground">No stores were added by this manager in the selected date range.</p>
                          ) : (
                            <ScrollArea className="h-[300px] pr-4">
                              <div className="space-y-2">
                                {managerReport.managerStores.map((store) => (
                                  <div key={store.id} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-2.5">
                                    <div className="min-w-0">
                                      <p className="truncate text-sm font-semibold text-foreground">{store.name}</p>
                                      <p className="text-xs text-muted-foreground">Added {formatDistanceToNow(new Date(store.created_at), { addSuffix: true })}</p>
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
                      <CardHeader className="px-5 py-4 space-y-1"><CardTitle className="text-base">Lead Performance Graph</CardTitle></CardHeader>
                      <CardContent className="space-y-3 px-5 pb-5 pt-0">
                        <div className="grid gap-2 grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Assigned</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.assignedLeads.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Converted</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.convertedLeads.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Delayed</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.delayedLeads.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Success Rate</p><p className="mt-0.5 text-lg font-semibold text-foreground">{formatPercentage(managerReport.successRate)}</p></div>
                        </div>
                        <ChartContainer config={leadChartConfig} className="h-[300px] w-full"><BarChart data={managerReport.leadChartData} margin={{ left: 8, right: 8, top: 8 }}><CartesianGrid vertical={false} /><XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} height={44} tick={{ fontSize: 11 }} /><YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} tick={{ fontSize: 11 }} /><ChartTooltip content={<ChartTooltipContent />} /><Bar dataKey="value" radius={[8, 8, 0, 0]}>{managerReport.leadChartData.map((item) => (<Cell key={item.label} fill={item.fill} />))}</Bar></BarChart></ChartContainer>
                        <div className="rounded-xl border border-border/70 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground"><strong className="text-foreground">Note:</strong> Success rate = converted ÷ total assigned. Delayed = not contacted/closed within 24h.</div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="px-5 py-4"><CardTitle className="text-base">Ticket Performance Graph</CardTitle></CardHeader>
                      <CardContent className="space-y-3 px-5 pb-5 pt-0">
                        <div className="grid gap-2 grid-cols-2 xl:grid-cols-4">
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Assigned</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.assignedTickets.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Solved</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.resolvedTickets.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Delayed</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.delayedTickets.length}</p></div>
                          <div className="rounded-xl border border-border px-3 py-2"><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">Replied</p><p className="mt-0.5 text-lg font-semibold text-foreground">{managerReport.repliedTickets.length}</p></div>
                        </div>
                        <ChartContainer config={ticketChartConfig} className="h-[300px] w-full"><PieChart><ChartTooltip content={<ChartTooltipContent nameKey="name" hideLabel />} /><Pie data={managerReport.ticketChartData} dataKey="value" nameKey="name" innerRadius={68} outerRadius={105} strokeWidth={3}>{managerReport.ticketChartData.map((item) => (<Cell key={item.name} fill={item.fill} />))}</Pie><ChartLegend content={<ChartLegendContent nameKey="name" />} /></PieChart></ChartContainer>
                        <div className="rounded-xl border border-border/70 bg-secondary/20 px-3 py-2 text-[11px] text-muted-foreground"><strong className="text-foreground">Note:</strong> Delayed = not solved within 24h. Solved includes resolved and closed.</div>
                      </CardContent>
                    </Card>
                  </div>
                </TabsContent>

                <TabsContent value="tickets" className="min-h-0 flex-1 overflow-auto">
                  <Card>
                    <CardHeader><CardTitle className="text-lg">Assigned Tickets Report</CardTitle></CardHeader>
                    <CardContent>
                      {managerReport.assignedTickets.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No tickets assigned to this manager in the selected date range.</p>
                      ) : (
                        <ScrollArea className="h-[calc(96vh-320px)] pr-4">
                          <div className="space-y-3">
                            {managerReport.assignedTickets.map((ticket) => (
                              <div key={ticket.id} className="rounded-2xl border border-border p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-foreground">{ticket.subject?.trim() || "Untitled ticket"}</p>
                                    <p className="text-xs text-muted-foreground">{ticket.store_name?.trim() || "Unknown store"} • ID: {ticket.id.slice(0, 8)}</p>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <Badge variant="outline">{formatStatus(ticket.status)}</Badge>
                                    {ticket.status === "resolved" || ticket.status === "closed" ? <Badge variant="secondary">Solved</Badge> : null}
                                    {isTicketOverdue({ status: ticket.status, created_at: ticket.created_at ?? new Date().toISOString() }) ? <Badge variant="outline">Delayed</Badge> : null}
                                  </div>
                                </div>
                                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                  <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Created</p><p className="mt-1 text-sm text-foreground">{formatDateTime(ticket.created_at)}</p></div>
                                  <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Update</p><p className="mt-1 text-sm text-foreground">{formatDateTime(ticket.updated_at)}</p></div>
                                  <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Last Reply By Manager</p><p className="mt-1 text-sm text-foreground">{ticket.last_replied_by_manager_access_id === manager.id ? "Yes" : "No"}</p></div>
                                  <div><p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Resolved By Manager</p><p className="mt-1 text-sm text-foreground">{ticket.resolved_by_manager_access_id === manager.id ? "Yes" : "No"}</p></div>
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
                      {managerReport.assignedLeads.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No leads assigned to this manager in the selected date range.</p>
                      ) : (
                        <ScrollArea className="h-[calc(96vh-320px)] pr-4">
                          <div className="space-y-3">
                            {managerReport.assignedLeads.map((query) => (
                              <div key={query.id} className="rounded-2xl border border-border p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <p className="font-semibold text-foreground">{query.name}</p>
                                    <p className="text-xs text-muted-foreground">{query.business_name} • ID: {query.id.slice(0, 8)}</p>
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    <Badge variant="outline">{formatLeadStageLabel(query.lead_stage)}</Badge>
                                    <Badge variant="secondary">{formatStatus(query.lifecycle_state)}</Badge>
                                    {query.lead_stage === "closed_won" ? <Badge variant="outline">Converted</Badge> : null}
                                    {isQueryOverdue(query) ? <Badge variant="outline">Delayed</Badge> : null}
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
              </Tabs>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};