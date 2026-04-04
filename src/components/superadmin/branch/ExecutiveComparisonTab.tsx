import { useEffect, useMemo, useState } from "react";
import { endOfDay, format, isWithinInterval, startOfDay, subDays } from "date-fns";
import { ArrowDown, ArrowUp, AlertTriangle, Download, TrendingUp } from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import QuickDateFilter from "@/components/superadmin/QuickDateFilter";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { exportSheetsToExcel } from "@/lib/excel";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";

interface DateRange { from: Date | undefined; to: Date | undefined; }
type SortKey = "rank" | "name" | "tickets" | "solved" | "delayed" | "delayedPct" | "leads" | "converted" | "conversionPct" | "storesCreated" | "revenue";

interface ExecutiveComparisonTabProps {
  branchId: string;
  managerAccessId?: string | null;
}

const currencyFmt = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const chartConfig = {
  tickets: { label: "Tickets", color: "hsl(var(--chart-1))" },
  leads: { label: "Leads", color: "hsl(var(--chart-4))" },
  solved: { label: "Solved", color: "hsl(var(--chart-3))" },
  delayed: { label: "Delayed", color: "hsl(var(--chart-5))" },
  revenue: { label: "Revenue", color: "hsl(var(--chart-1))" },
} satisfies ChartConfig;

const defaultRange: DateRange = { from: startOfDay(subDays(new Date(), 29)), to: endOfDay(new Date()) };

interface ExecRow {
  id: string; name: string; managerName: string;
  tickets: number; solved: number; delayed: number; delayedPct: number;
  leads: number; converted: number; conversionPct: number;
  storesCreated: number; revenue: number;
}

const ExecutiveComparisonTab = ({ branchId, managerAccessId }: ExecutiveComparisonTabProps) => {
  const [dateRange, setDateRange] = useState<DateRange>(defaultRange);
  const [sortKey, setSortKey] = useState<SortKey>("rank");
  const [sortAsc, setSortAsc] = useState(false);
  const [managerFilter, setManagerFilter] = useState<string>("all");
  const [executives, setExecutives] = useState<Array<{ id: string; name: string; parent_manager_access_id: string | null }>>([]);
  const [managers, setManagers] = useState<Array<{ id: string; name: string }>>([]);
  const [tickets, setTickets] = useState<Array<{ id: string; assigned_executive_id: string | null; status: string; created_at: string }>>([]);
  const [queries, setQueries] = useState<Array<{ id: string; assigned_executive_id: string | null; lifecycle_state: string; lead_stage: string; created_at: string; first_contacted_at: string | null }>>([]);
  const [stores, setStores] = useState<Array<{ id: string; created_by_manager_access_id: string | null; assigned_manager_access_id: string | null; created_at: string }>>([]);
  const [orders, setOrders] = useState<Array<{ store_id: string; total_amount: number | null; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      let execQuery = supabase.from("branch_executives" as any).select("id, name, parent_manager_access_id").eq("branch_id", branchId).eq("is_enabled", true);
      if (managerAccessId) execQuery = execQuery.eq("parent_manager_access_id", managerAccessId);

      const [{ data: e }, { data: m }, { data: t }, { data: q }, { data: s }, { data: o }] = await Promise.all([
        execQuery,
        supabase.from("manager_external_accesses" as any).select("id, name").eq("branch_id", branchId).eq("is_enabled", true),
        supabase.from("support_tickets").select("id, assigned_executive_id, status, created_at").eq("branch_id", branchId),
        supabase.from("contact_queries").select("id, assigned_executive_id, lifecycle_state, lead_stage, created_at, first_contacted_at").eq("branch_id", branchId),
        supabase.from("stores").select("id, created_by_manager_access_id, assigned_manager_access_id, created_at").eq("branch_id", branchId),
        supabase.from("orders").select("store_id, total_amount, created_at"),
      ]);
      setExecutives((e as any) ?? []);
      setManagers((m as any) ?? []);
      setTickets((t as any) ?? []);
      setQueries((q as any) ?? []);
      setStores((s as any) ?? []);
      setOrders((o as any) ?? []);
      setLoading(false);
    };
    void load();
  }, [branchId, managerAccessId]);

  const branchStoreIds = useMemo(() => new Set(stores.map(s => s.id)), [stores]);
  const managerMap = useMemo(() => Object.fromEntries(managers.map(m => [m.id, m.name])), [managers]);

  const filteredExecs = useMemo(() => {
    if (managerFilter === "all") return executives;
    return executives.filter(e => e.parent_manager_access_id === managerFilter);
  }, [executives, managerFilter]);

  const rows: ExecRow[] = useMemo(() => {
    const from = dateRange.from ? startOfDay(dateRange.from) : undefined;
    const to = dateRange.to ? endOfDay(dateRange.to) : undefined;
    const inRange = (v: string) => { if (!from || !to) return true; return isWithinInterval(new Date(v), { start: from, end: to }); };

    const filteredOrders = orders.filter(o => branchStoreIds.has(o.store_id) && inRange(o.created_at));

    return filteredExecs.map(exec => {
      const eTickets = tickets.filter(t => t.assigned_executive_id === exec.id && inRange(t.created_at));
      const eQueries = queries.filter(q => q.assigned_executive_id === exec.id && inRange(q.created_at));
      // Executives don't directly own stores, but we can track stores created by their parent manager
      const tk = getTicketKpis(eTickets);
      const qk = getQueryKpis(eQueries);

      return {
        id: exec.id, name: exec.name,
        managerName: exec.parent_manager_access_id ? (managerMap[exec.parent_manager_access_id] ?? "—") : "—",
        tickets: tk.total, solved: tk.resolved, delayed: tk.overdue, delayedPct: tk.delayedPct,
        leads: qk.total, converted: qk.converted, conversionPct: qk.conversionPct,
        storesCreated: 0, revenue: 0,
      };
    }).sort((a, b) => b.tickets - a.tickets || b.leads - a.leads);
  }, [filteredExecs, tickets, queries, orders, stores, dateRange, branchStoreIds, managerMap]);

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

  const toggleSort = (key: SortKey) => { if (sortKey === key) setSortAsc(!sortAsc); else { setSortKey(key); setSortAsc(false); } };
  const SortIcon = ({ k }: { k: SortKey }) => sortKey === k ? (sortAsc ? <ArrowUp className="inline h-3 w-3 ml-0.5" /> : <ArrowDown className="inline h-3 w-3 ml-0.5" />) : null;

  const topPerformer = rows[0];
  const bottomPerformer = rows[rows.length - 1];

  const handleExport = () => {
    exportSheetsToExcel([{
      name: "Executive Comparison",
      data: sorted.map((r, i) => ({
        Rank: i + 1, Executive: r.name, Manager: r.managerName,
        "Assigned Tickets": r.tickets, "Solved Tickets": r.solved, "Delayed Tickets": r.delayed, "Delayed %": `${r.delayedPct}%`,
        "Assigned Leads": r.leads, "Converted Leads": r.converted, "Conversion %": `${r.conversionPct}%`,
      })),
      cols: Array(10).fill({ wch: 16 }),
    }], `executive_comparison_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
  };

  if (loading) return <div className="flex items-center justify-center py-20 text-muted-foreground">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Card className="flex-1 border-border/70 bg-card"><CardContent className="p-4 sm:p-6"><QuickDateFilter onDateChange={setDateRange} /></CardContent></Card>
        <div className="flex gap-2">
          {!managerAccessId && managers.length > 1 && (
            <Select value={managerFilter} onValueChange={setManagerFilter}>
              <SelectTrigger className="w-[180px] h-9 text-xs"><SelectValue placeholder="All Managers" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Managers</SelectItem>
                {managers.map(m => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button onClick={handleExport} className="gap-2"><Download className="h-4 w-4" />Export</Button>
        </div>
      </div>

      {rows.length >= 2 && (
        <div className="flex flex-wrap gap-3">
          <Badge variant="secondary" className="gap-1.5 py-1 px-3"><TrendingUp className="h-3 w-3" />Top: {topPerformer?.name} ({topPerformer?.tickets} tickets, {topPerformer?.leads} leads)</Badge>
          <Badge variant="outline" className="gap-1.5 py-1 px-3 text-muted-foreground"><AlertTriangle className="h-3 w-3" />Bottom: {bottomPerformer?.name} ({bottomPerformer?.tickets} tickets, {bottomPerformer?.leads} leads)</Badge>
        </div>
      )}

      <Card className="border-border/70 bg-card overflow-hidden">
        <CardHeader className="border-b border-border/60 py-4">
          <CardTitle className="text-lg">Executive Performance Comparison</CardTitle>
          <CardDescription>Click column headers to sort. Metrics scoped to this branch.</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="text-[11px] uppercase tracking-wider">
                  <TableHead className="w-10 cursor-pointer" onClick={() => toggleSort("rank")}>#<SortIcon k="rank" /></TableHead>
                  <TableHead className="cursor-pointer min-w-[140px]" onClick={() => toggleSort("name")}>Executive<SortIcon k="name" /></TableHead>
                  {!managerAccessId && <TableHead className="min-w-[120px]">Manager</TableHead>}
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("tickets")}>Tickets<SortIcon k="tickets" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("solved")}>Solved<SortIcon k="solved" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("delayed")}>Delayed<SortIcon k="delayed" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("delayedPct")}>Delayed%<SortIcon k="delayedPct" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("leads")}>Leads<SortIcon k="leads" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("converted")}>Converted<SortIcon k="converted" /></TableHead>
                  <TableHead className="cursor-pointer text-right" onClick={() => toggleSort("conversionPct")}>Conv%<SortIcon k="conversionPct" /></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sorted.map((r, i) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="font-semibold">{r.name}</TableCell>
                    {!managerAccessId && <TableCell className="text-muted-foreground text-sm">{r.managerName}</TableCell>}
                    <TableCell className="text-right">{r.tickets}</TableCell>
                    <TableCell className="text-right">{r.solved}</TableCell>
                    <TableCell className={`text-right ${r.delayed > 0 ? "text-destructive font-medium" : ""}`}>{r.delayed}</TableCell>
                    <TableCell className={`text-right ${r.delayedPct > 20 ? "text-destructive font-medium" : ""}`}>{r.delayedPct}%</TableCell>
                    <TableCell className="text-right">{r.leads}</TableCell>
                    <TableCell className="text-right">{r.converted}</TableCell>
                    <TableCell className="text-right">{r.conversionPct}%</TableCell>
                  </TableRow>
                ))}
                {sorted.length === 0 && <TableRow><TableCell colSpan={managerAccessId ? 9 : 10} className="text-center py-8 text-muted-foreground">No executives found</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="overflow-hidden border-border/70 bg-card">
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Tickets & Leads by Executive</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 12).map(r => ({ name: r.name, tickets: r.tickets, leads: r.leads }))}>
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
          <CardHeader className="border-b border-border/60"><CardTitle className="text-lg">Solved vs Delayed</CardTitle></CardHeader>
          <CardContent className="p-6">
            <ChartContainer config={chartConfig} className="h-[320px] w-full">
              <BarChart data={rows.slice(0, 12).map(r => ({ name: r.name, solved: r.solved, delayed: r.delayed }))}>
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
      </div>
    </div>
  );
};

export default ExecutiveComparisonTab;
