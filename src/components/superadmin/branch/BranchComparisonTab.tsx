import { useMemo, useState } from "react";
import { endOfDay, format, isWithinInterval, startOfDay, subDays } from "date-fns";
import {
  AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, Download, IndianRupee,
  MessageSquare, Percent, Store, Target, Ticket, TrendingUp, Users,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportSheetsToExcel } from "@/lib/excel";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import type { Branch, StoreRecord } from "./types";

interface TicketRecord { id: string; branch_id: string | null; status: string; created_at: string; }
interface QueryRecord { id: string; branch_id: string | null; lifecycle_state: string; lead_stage: string; created_at: string; first_contacted_at: string | null; }
interface SubscriptionRecord { store_id: string; plan_type: string; amount: number | null; created_at: string; payment_status: string; }
interface OrderRecord { store_id: string; total_amount: number | string | null; created_at: string; }
interface DateRange { from: Date | undefined; to: Date | undefined; }

interface BranchComparisonTabProps {
  branches: Branch[];
  stores: StoreRecord[];
  orders: OrderRecord[];
  tickets: TicketRecord[];
  queries: QueryRecord[];
  subscriptions: SubscriptionRecord[];
}

type SortKey = "rank" | "name" | "tickets" | "solved" | "delayed" | "delayedPct" | "leads" | "converted" | "conversionPct" | "storesCreated" | "subsSold" | "revenue" | "assignedStores";

const currencyFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const getPlanTier = (t: string) => t?.startsWith("pro_") ? "Pro" : t?.startsWith("growth_") ? "Growth" : "Starter";

const chartConfig = {
  tickets: { label: "Tickets", color: "hsl(var(--chart-1))" },
  leads: { label: "Leads", color: "hsl(var(--chart-4))" },
  revenue: { label: "Revenue", color: "hsl(var(--chart-1))" },
  solved: { label: "Solved", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed", color: "hsl(var(--chart-5))" },
  converted: { label: "Converted", color: "hsl(var(--chart-3))" },
  starter: { label: "Starter", color: "hsl(var(--chart-3))" },
  growth: { label: "Growth", color: "hsl(var(--chart-5))" },
  pro: { label: "Pro", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig;

const defaultRange: DateRange = { from: startOfDay(subDays(new Date(), 29)), to: endOfDay(new Date()) };

export const BranchComparisonTab = ({ branches, stores, orders, tickets, queries, subscriptions }: BranchComparisonTabProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortAsc, setSortAsc] = useState(false);

  const rows = useMemo(() => {
    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const inRange = (v: string) => {
      if (!from || !to) return true;
      return isWithinInterval(new Date(v), { start: from, end: to });
    };

    return branches.map((branch) => {
      const bStores = stores.filter(s => s.branch_id === branch.id);
      const storeIds = new Set(bStores.map(s => s.id));
      const bTickets = tickets.filter(t => t.branch_id === branch.id && inRange(t.created_at));
      const bQueries = queries.filter(q => q.branch_id === branch.id && inRange(q.created_at));
      const bOrders = orders.filter(o => storeIds.has(o.store_id) && inRange(o.created_at));
      const bSubs = subscriptions.filter(s => storeIds.has(s.store_id) && inRange(s.created_at) && (s.payment_status === "paid" || s.payment_status === "completed"));

      const ticketKpi = getTicketKpis(bTickets);
      const queryKpi = getQueryKpis(bQueries);
      const revenue = bOrders.reduce((s, o) => s + Number(o.total_amount ?? 0), 0);
      const storesCreated = bStores.filter(s => inRange(s.created_at)).length;
      const planCounts: Record<string, number> = {};
      bSubs.forEach(s => { const t = getPlanTier(s.plan_type); planCounts[t] = (planCounts[t] ?? 0) + 1; });

      return {
        id: branch.id, name: branch.name,
        tickets: ticketKpi.total, solved: ticketKpi.resolved, delayed: ticketKpi.overdue,
        delayedPct: ticketKpi.delayedPct, open: ticketKpi.open, inProgress: ticketKpi.inProgress,
        leads: queryKpi.total, converted: queryKpi.converted, conversionPct: queryKpi.conversionPct,
        active: queryKpi.active, hold: queryKpi.hold, leadsDelayed: queryKpi.overdue,
        storesCreated, subsSold: bSubs.length, revenue, assignedStores: bStores.length,
        starter: planCounts["Starter"] ?? 0, growth: planCounts["Growth"] ?? 0, pro: planCounts["Pro"] ?? 0,
      };
    }).sort((a, b) => b.revenue - a.revenue);
  }, [branches, stores, orders, tickets, queries, subscriptions, dateRange]);

  const sorted = useMemo(() => {
    if (sortKey === "rank") return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      if (typeof av === "string") return sortAsc ? (av as string).localeCompare(bv as string) : (bv as string).localeCompare(av as string);
      return sortAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
    return copy;
  }, [rows, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k ? (sortAsc ? <ArrowUp className="inline h-3 w-3 ml-0.5" /> : <ArrowDown className="inline h-3 w-3 ml-0.5" />) : null;

  const topPerformer = rows[0];
  const bottomPerformer = rows[rows.length - 1];

  const handleExport = () => {
    exportSheetsToExcel([{
      name: "Branch Comparison",
      data: sorted.map((r, i) => ({
        Rank: i + 1, Branch: r.name,
        "Assigned Tickets": r.tickets, "Solved Tickets": r.solved, "Delayed Tickets": r.delayed, "Delayed %": `${r.delayedPct}%`,
        "Assigned Leads": r.leads, "Converted Leads": r.converted, "Conversion %": `${r.conversionPct}%`,
        "Stores Created": r.storesCreated, "Assigned Stores": r.assignedStores,
        "Subs Sold": r.subsSold, Starter: r.starter, Growth: r.growth, Pro: r.pro,
        Revenue: r.revenue,
      })),
      cols: Array(16).fill({ wch: 16 }),
    }], `branch_comparison_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Card className="flex-1 border-border/70 bg-card"><CardContent className="p-4 sm:p-6"><QuickDateFilter onDateChange={setDateRange} /></CardContent></Card>
        <Button onClick={handleExport} className="gap-2 w-full sm:w-auto"><Download className="h-4 w-4" />Export Excel</Button>
      </div>

      {/* Top / Bottom performer badges */}
      {rows.length >= 2 && (
        <div className="flex flex-wrap gap-3">
          <Badge variant="secondary" className="gap-1.5 py-1 px-3"><TrendingUp className="h-3 w-3" />Top: {topPerformer?.name} ({currencyFmt.format(topPerformer?.revenue ?? 0)})</Badge>
          <Badge variant="outline" className="gap-1.5 py-1 px-3 text-muted-foreground"><AlertTriangle className="h-3 w-3" />Bottom: {bottomPerformer?.name} ({currencyFmt.format(bottomPerformer?.revenue ?? 0)})</Badge>
        </div>
      )}

      {/* Comparison table */}
      <Card className="border-border/70 bg-card overflow-hidden">
        <CardHeader className="border-b border-border/60 py-4">
          <CardTitle className="text-lg">Branch Performance Comparison</CardTitle>
          <CardDescription>Click any column header to sort. All metrics for the selected date range.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-[11px] uppercase tracking-wider">
                  <TableHead className="w-10 cursor-pointer" onClick={() => toggleSort("rank")}>#<SortIcon k="rank" /></TableHead>
                  <TableHead className="cursor-pointer min-w-[140px]" onClick={() => toggleSort("name")}>Branch<SortIcon k="name" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("tickets")}>Tickets<SortIcon k="tickets" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("solved")}>Solved<SortIcon k="solved" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("delayed")}>Delayed<SortIcon k="delayed" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("delayedPct")}>Delayed%<SortIcon k="delayedPct" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("leads")}>Leads<SortIcon k="leads" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("converted")}>Converted<SortIcon k="converted" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("conversionPct")}>Conv%<SortIcon k="conversionPct" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("storesCreated")}>Stores Created<SortIcon k="storesCreated" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("assignedStores")}>Assigned Stores<SortIcon k="assignedStores" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("subsSold")}>Subs Sold<SortIcon k="subsSold" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("revenue")}>Revenue<SortIcon k="revenue" /></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((r, i) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-semibold">{r.name}</TableCell>
                    <TableCell className="text-right">{r.tickets}</TableCell>
                    <TableCell className="text-right">{r.solved}</TableCell>
                    <TableCell className={`text-right ${r.delayed > 0 ? "text-destructive font-medium" : ""}`}>{r.delayed}</TableCell>
                    <TableCell className={`text-right ${r.delayedPct > 20 ? "text-destructive font-medium" : ""}`}>{r.delayedPct}%</TableCell>
                    <TableCell className="text-right">{r.leads}</TableCell>
                    <TableCell className="text-right">{r.converted}</TableCell>
                    <TableCell className="text-right">{r.conversionPct}%</TableCell>
                    <TableCell className="text-right">{r.storesCreated}</TableCell>
                    <TableCell className="text-right">{r.assignedStores}</TableCell>
                    <TableCell className="text-right">{r.subsSold}</TableCell>
                    <TableCell className="text-right font-semibold">{currencyFmt.format(r.revenue)}</TableCell>
                  </TableRow>
                ))}
                {sorted.length === 0 && (
                  <TableRow><TableCell colSpan={13} className="text-center py-8 text-muted-foreground">No branches available</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Charts */}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Tickets & Leads by Branch</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 10).map(r => ({ name: r.name, tickets: r.tickets, leads: r.leads }))}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={64} />
                <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="tickets" fill="var(--color-tickets)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="leads" fill="var(--color-leads)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Solved vs Delayed Tickets</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 10).map(r => ({ name: r.name, solved: r.solved, delayed: r.delayed }))}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={64} />
                <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="solved" fill="var(--color-solved)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="delayed" fill="var(--color-delayed)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Revenue by Branch</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 10).map(r => ({ name: r.name, revenue: r.revenue }))}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={64} />
                <YAxis tickLine={false} axisLine={false} width={72} tickFormatter={v => currencyFmt.format(v).replace("₹", "")} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="revenue" fill="var(--color-revenue)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Subscription Plan Sales</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 10).map(r => ({ name: r.name, starter: r.starter, growth: r.growth, pro: r.pro }))}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} interval={0} angle={-18} textAnchor="end" height={64} />
                <YAxis tickLine={false} axisLine={false} width={40} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey="starter" fill="var(--color-starter)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="growth" fill="var(--color-growth)" radius={[6, 6, 0, 0]} />
                <Bar dataKey="pro" fill="var(--color-pro)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default BranchComparisonTab;
