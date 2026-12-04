import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { expenseSpendType, expenseAmounts, expensePaymentStatus, rawMaterialBreakdown } from "@/lib/expense-spend";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { exportSheetsToExcel } from "@/lib/excel";
import {
  Download, RefreshCw, Receipt, Package, Building2, TrendingDown,
  Hash, CalendarClock, Search,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line, Legend,
} from "recharts";
import {
  format, subDays, startOfDay, endOfDay, startOfWeek, endOfWeek,
  startOfMonth, endOfMonth, subMonths, startOfYear, endOfYear,
  eachDayOfInterval, eachMonthOfInterval, differenceInCalendarDays,
} from "date-fns";

/* ---------- Types (columns match the unified table + Expense Software tables) ---------- */
type ExpenseEntry = {
  id: string;
  store_id: string;
  expense_date: string;         // YYYY-MM-DD
  amount: number;
  category: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  description: string | null;
  payment_method: string | null;
  created_at: string;
  expense_type?: string | null;
  tax_amount?: number | null;
  gst_rate?: number | null;
  tax_mode?: string | null;
  notes?: string | null;
  line_items?: unknown;
  invoice_number?: string | null;
  invoice_date?: string | null;
};

type VendorRow = { id: string; store_id: string; name: string; code?: string | null };

type InventoryPurchase = {
  id: string;
  store_id: string;
  purchased_at: string;         // ISO
  item_name: string;
  category: string | null;
  vendor_id: string | null;
  vendor_name: string | null;
  quantity: number;
  unit_cost: number;
  total_cost: number;
};

type Range = { from: Date; to: Date; label: string };

const PALETTE = [1, 5, 3, 4, 2].map((n) => `hsl(var(--chart-${n}))`);

/* ---------- Component ---------- */
export function ExpensesAggregation({ storeId, storeName }: { storeId: string; storeName?: string }) {
  const { toast } = useToast();
  const cs = useCurrency(storeId);

  const [rangeKey, setRangeKey] = useState<string>("today");
  const [customFrom, setCustomFrom] = useState<string>(format(startOfMonth(new Date()), "yyyy-MM-dd"));
  const [customTo, setCustomTo] = useState<string>(format(endOfMonth(new Date()), "yyyy-MM-dd"));

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [rawMaterials, setRawMaterials] = useState<ExpenseEntry[]>([]);
  const [operational, setOperational] = useState<ExpenseEntry[]>([]);
  const [inventory, setInventory] = useState<InventoryPurchase[]>([]);
  const [vendors, setVendors] = useState<VendorRow[]>([]);

  const range: Range = useMemo(() => {
    const now = new Date();
    switch (rangeKey) {
      case "all": return { from: startOfDay(new Date("2000-01-01")), to: endOfDay(now), label: "All Time" };
      case "today": return { from: startOfDay(now), to: endOfDay(now), label: "Today" };
      case "week": return { from: startOfWeek(now), to: endOfWeek(now), label: "This Week" };
      case "month": return { from: startOfMonth(now), to: endOfMonth(now), label: "This Month" };
      case "lastmonth": {
        const m = subMonths(now, 1);
        return { from: startOfMonth(m), to: endOfMonth(m), label: "Last Month" };
      }
      case "year": return { from: startOfYear(now), to: endOfYear(now), label: "This Year" };
      case "custom":
        return { from: startOfDay(new Date(customFrom)), to: endOfDay(new Date(customTo)), label: "Custom" };
      default: return { from: startOfDay(new Date("2000-01-01")), to: endOfDay(now), label: "All Time" };
    }
  }, [rangeKey, customFrom, customTo]);

  const fmt = (n: number) => `${cs}${(Number(n) || 0).toFixed(2)}`;

  /* ---------- Data loading (unified medico_expenses + connected Expense Software tables) ---------- */
  const safeFrom = useCallback(async <T,>(table: string, build: (q: any) => any, client: any = supabase): Promise<T[]> => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const { data, error } = await build((client as any).from(table).select("*").eq("store_id", storeId));
      if (error) {
        if (/relation .* does not exist|schema cache|not exist/i.test(error.message)) return [];
        console.warn(`[Expenses] ${table}:`, error.message);
        return [];
      }
      return (data ?? []) as T[];
    } catch (e) {
      console.warn(`[Expenses] ${table} fetch failed`, e);
      return [];
    }
  }, [storeId]);

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    const fromDate = format(range.from, "yyyy-MM-dd");
    const toDate = format(range.to, "yyyy-MM-dd");

    // Single source of truth: the shared-backend `medico_expenses` table.
    // Inventory, operational and raw material spend stay separate; payments are excluded.
    const rows = await safeFrom<any>("medico_expenses", (q) =>
      q.gte("expense_date", fromDate).lte("expense_date", toDate)
       .order("expense_date", { ascending: false }).limit(10000));

    const ops: ExpenseEntry[] = [];
    const inv: InventoryPurchase[] = [];
    const raw: ExpenseEntry[] = [];
    const vendMap = new Map<string, VendorRow>();

    for (const r of rows) {
      const spendType = expenseSpendType(r);
      if (spendType === "payment") continue;
      if (r.vendor_name) {
        const key = (r.vendor_id as string) || `name:${r.vendor_name}`;
        if (!vendMap.has(key)) {
          vendMap.set(key, { id: key, store_id: r.store_id, name: r.vendor_name, code: r.vendor_code ?? null });
        }
      }
      if (spendType === "inventory") {
        inv.push({
          id: r.id,
          store_id: r.store_id,
          purchased_at: r.occurred_at || `${r.expense_date}T00:00:00Z`,
          item_name: r.item_name || r.description || "Item",
          category: r.category ?? null,
          vendor_id: r.vendor_id ?? null,
          vendor_name: r.vendor_name ?? null,
          quantity: Number(r.quantity) || 0,
          unit_cost: Number(r.unit_cost) || 0,
          total_cost: Number(r.total_cost) || Number(r.amount) || 0,
        });
      } else {
        (spendType === "raw_material" ? raw : ops).push({
          id: r.id,
          store_id: r.store_id,
          expense_date: r.expense_date,
          amount: Number(r.amount) || 0,
          category: r.category ?? null,
          vendor_id: r.vendor_id ?? null,
          vendor_name: r.vendor_name ?? null,
          description: r.description ?? r.notes ?? null,
          payment_method: r.payment_method ?? null,
          created_at: r.created_at,
          expense_type: r.expense_type,
          tax_amount: Number(r.tax_amount) || 0,
          gst_rate: r.gst_rate ?? null,
          tax_mode: r.tax_mode ?? null,
          notes: r.notes ?? null,
          line_items: r.line_items,
          invoice_number: r.invoice_number ?? null,
          invoice_date: r.invoice_date ?? null,
        });
      }
    }

    setRawMaterials(raw);
    setOperational(ops);
    setInventory(inv);
    setVendors(Array.from(vendMap.values()).sort((a, b) => a.name.localeCompare(b.name)));
    setLoading(false);
  }, [storeId, range, safeFrom]);

  useEffect(() => { load(); }, [load]);

  /* ---------- Realtime ---------- */
  useEffect(() => {
    if (!storeId) return;
    const ch = supabase
      .channel(`expenses-agg-${storeId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_expenses", filter: `store_id=eq.${storeId}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [storeId, load]);




  /* ---------- Derived ---------- */
  const inventoryTotal = useMemo(() => inventory.reduce((s, r) => s + (Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity) || 0), 0), [inventory]);
  const operationalTotal = useMemo(() => operational.reduce((s, r) => s + (Number(r.amount) || 0), 0), [operational]);
  const rawMaterialTotal = useMemo(() => rawMaterials.reduce((s, r) => s + expenseAmounts(r).total, 0), [rawMaterials]);
  const vendorSpend = useMemo(() => {
    const map = new Map<string, { name: string; total: number; entries: number; last: string }>();
    const push = (name: string | null, amt: number, when: string) => {
      const clean = (name || "").trim() || "Unassigned";
      const cur = map.get(clean) || { name: clean, total: 0, entries: 0, last: when };
      cur.total += amt; cur.entries += 1;
      if (when > cur.last) cur.last = when;
      map.set(clean, cur);
    };
    // Vendor payouts = all inventory purchase spend (money paid to suppliers).
    // Operational spend (rent, salaries, utilities) is tracked separately and
    // must NOT inflate the Vendor Payouts KPI. Rows without a vendor tag are
    // grouped under "Unassigned" so the KPI still reflects total vendor spend.
    inventory.forEach((r) => push(r.vendor_name, Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity) || 0, (r.purchased_at || "").slice(0, 10)));
    rawMaterials.filter((r) => r.vendor_name?.trim()).forEach((r) => push(r.vendor_name, r.amount, r.expense_date));
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [inventory, rawMaterials]);

  const vendorTotal = useMemo(() => vendorSpend.reduce((s, v) => s + v.total, 0), [vendorSpend]);


  const totalSpend = inventoryTotal + operationalTotal + rawMaterialTotal;
  const entriesCount = operational.length + inventory.length + rawMaterials.length;
  const days = Math.max(1, differenceInCalendarDays(range.to, range.from) + 1);
  const avgPerDay = totalSpend / days;

  const trendData = useMemo(() => {
    const useMonthly = days > 62;
    const buckets = useMonthly
      ? eachMonthOfInterval({ start: range.from, end: range.to }).map((d) => format(d, "MMM yyyy"))
      : eachDayOfInterval({ start: range.from, end: range.to }).map((d) => format(d, "MMM dd"));
    const key = (d: string) => useMonthly ? format(new Date(d), "MMM yyyy") : format(new Date(d), "MMM dd");
    const map = new Map(buckets.map((b) => [b, { name: b, Inventory: 0, Operational: 0, "Raw Materials": 0 }]));
    operational.forEach((r) => {
      const k = key(r.expense_date);
      const cur = map.get(k); if (cur) cur.Operational += Number(r.amount) || 0;
    });
    inventory.forEach((r) => {
      const k = key(r.purchased_at);
      const cur = map.get(k); if (cur) cur.Inventory += Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity) || 0;
    });
    rawMaterials.forEach((r) => {
      const cur = map.get(key(r.expense_date));
      if (cur) cur["Raw Materials"] += r.amount;
    });
    return Array.from(map.values());
  }, [operational, inventory, rawMaterials, range, days]);

  const splitData = useMemo(() => [
    { name: "Inventory", value: inventoryTotal, color: PALETTE[0] },
    { name: "Operational", value: operationalTotal, color: PALETTE[1] },
    { name: "Raw Materials", value: rawMaterialTotal, color: PALETTE[2] },
  ].filter((x) => x.value > 0), [inventoryTotal, operationalTotal, rawMaterialTotal]);

  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    [...operational, ...rawMaterials].forEach((r) => {
      const k = r.category || "Uncategorised";
      map.set(k, (map.get(k) || 0) + (Number(r.amount) || 0));
    });
    inventory.forEach((r) => {
      const k = r.category || "Inventory";
      map.set(k, (map.get(k) || 0) + (Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity) || 0));
    });
    return Array.from(map.entries()).map(([name, total]) => ({ name, total })).sort((a, b) => b.total - a.total).slice(0, 10);
  }, [operational, inventory, rawMaterials]);

  const topVendors = useMemo(() => vendorSpend.slice(0, 10).map((v) => ({ name: v.name, total: v.total })), [vendorSpend]);

  /* ---------- Excel export ---------- */
  const onExport = () => {
    const sheets = [
      {
        name: "Overview",
        data: [
          { Metric: "Range", Value: `${format(range.from, "yyyy-MM-dd")} → ${format(range.to, "yyyy-MM-dd")}` },
          { Metric: "Total Spend", Value: totalSpend.toFixed(2) },
          { Metric: "Inventory Spend", Value: inventoryTotal.toFixed(2) },
          { Metric: "Operational Spend", Value: operationalTotal.toFixed(2) },
          { Metric: "Raw Material Spend", Value: rawMaterialTotal.toFixed(2) },
          { Metric: "Vendor Payouts", Value: vendorTotal.toFixed(2) },
          { Metric: "Entries", Value: entriesCount },
          { Metric: "Avg / Day", Value: avgPerDay.toFixed(2) },
        ],
      },
      {
        name: "Inventory",
        data: inventory.map((r) => ({
          Date: (r.purchased_at || "").slice(0, 10),
          "Expense Type": "inventory",
          Item: r.item_name,
          Category: r.category ?? "",
          Vendor: r.vendor_name ?? "",
          Qty: r.quantity,
          "Unit Cost": Number(r.unit_cost).toFixed(2),
          Total: (Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity)).toFixed(2),
        })),
      },
      {
        name: "Operational",
        data: operational.map((r) => ({
          Date: r.expense_date,
          Category: r.category ?? "",
          Vendor: r.vendor_name ?? "",
          "Expense Type": r.expense_type || "operational",
          Amount: Number(r.amount).toFixed(2),
          Method: r.payment_method ?? "",
          Description: r.description ?? "",
        })),
      },
      {
        name: "Raw Materials",
        data: rawMaterials.map((r) => ({ Date: r.expense_date, "Expense Type": "raw_material", Category: r.category || "", Description: r.description || "", Vendor: r.vendor_name || "", "Payment Method": r.payment_method || "", GST: r.gst_rate ?? "", "Base Amount": expenseAmounts(r).base, "GST Amount": expenseAmounts(r).gst, "Total Amount": r.amount, "Payment Status": expensePaymentStatus(r.notes) })),
      },
      {
        name: "Vendors",
        data: vendorSpend.map((v) => ({
          Vendor: v.name, Entries: v.entries, Total: v.total.toFixed(2), "Last Transaction": v.last,
        })),
      },
    ];
    exportSheetsToExcel(activeTab === "raw_material" ? sheets.filter((s) => s.name === "Raw Materials") : sheets, `expenses-${storeName || "store"}-${format(range.from, "yyyyMMdd")}-${format(range.to, "yyyyMMdd")}.xlsx`);
    toast({ title: "Export ready" });
  };

  /* ---------- Render ---------- */
  return (
    <div className="space-y-4">
      {/* Header */}
      <div data-admin-page-header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Expenses</h2>
          <p className="text-sm text-muted-foreground">
            All spend logged for {storeName || "this store"} — {range.label}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={rangeKey} onValueChange={setRangeKey}>
            <SelectTrigger className="h-9 w-[150px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="week">This Week</SelectItem>
              <SelectItem value="month">This Month</SelectItem>
              <SelectItem value="lastmonth">Last Month</SelectItem>
              <SelectItem value="year">This Year</SelectItem>
              <SelectItem value="custom">Custom</SelectItem>
            </SelectContent>
          </Select>
          {rangeKey === "custom" && (
            <>
              <Input type="date" className="h-9 w-[150px]" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} />
              <Input type="date" className="h-9 w-[150px]" value={customTo} onChange={(e) => setCustomTo(e.target.value)} />
            </>
          )}
          <Button variant="outline" size="sm" onClick={load}><RefreshCw className="h-4 w-4 mr-1" /> Refresh</Button>
          <Button size="sm" onClick={onExport}><Download className="h-4 w-4 mr-1" /> Export</Button>
        </div>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-7 gap-3">
        <KpiCard title="Total Spend" value={fmt(totalSpend)} icon={<TrendingDown className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Inventory Spend" value={fmt(inventoryTotal)} icon={<Package className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Operational Spend" value={fmt(operationalTotal)} icon={<Receipt className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Raw Material Spend" value={fmt(rawMaterialTotal)} icon={<Package className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Vendor Payouts" value={fmt(vendorTotal)} icon={<Building2 className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Entries" value={String(entriesCount)} icon={<Hash className="h-4 w-4" />} loading={loading} />
        <KpiCard title="Avg / Day" value={fmt(avgPerDay)} icon={<CalendarClock className="h-4 w-4" />} loading={loading} />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="overflow-x-auto">
            <TabsList className={PILL_TABS_LIST + " grid grid-cols-5 min-w-[560px] max-w-3xl"}>
              <TabsTrigger value="overview" className={PILL_TAB_TRIGGER}>Overview</TabsTrigger>
              <TabsTrigger value="inventory" className={PILL_TAB_TRIGGER}>Inventory</TabsTrigger>
              <TabsTrigger value="operational" className={PILL_TAB_TRIGGER}>Operational</TabsTrigger>
              <TabsTrigger value="raw_material" className={PILL_TAB_TRIGGER}>Raw Materials</TabsTrigger>
              <TabsTrigger value="vendors" className={PILL_TAB_TRIGGER}>Vendor-wise</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="overview" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <Card className="lg:col-span-2">
                <CardHeader className="pb-2"><CardTitle className="text-sm">Spend Trend</CardTitle></CardHeader>
                <CardContent className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" fontSize={11} />
                      <YAxis fontSize={11} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Legend />
                      <Line type="monotone" dataKey="Inventory" stroke={PALETTE[0]} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="Operational" stroke={PALETTE[1]} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="Raw Materials" stroke={PALETTE[2]} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Split by Source</CardTitle></CardHeader>
                <CardContent className="h-[280px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={splitData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={(e) => e.name}>
                        {splitData.map((source) => <Cell key={source.name} fill={source.color} />)}
                      </Pie>
                      <Tooltip formatter={(v: number) => fmt(v)} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Top Categories</CardTitle></CardHeader>
                <CardContent className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topCategories}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="name" fontSize={11} interval={0} angle={-15} textAnchor="end" height={60} />
                      <YAxis fontSize={11} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="total" fill={PALETTE[3]} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-sm">Top Vendors</CardTitle></CardHeader>
                <CardContent className="h-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={topVendors} layout="vertical">
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis type="number" fontSize={11} />
                      <YAxis type="category" dataKey="name" fontSize={11} width={110} />
                      <Tooltip formatter={(v: number) => fmt(v)} />
                      <Bar dataKey="total" fill={PALETTE[2]} radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          <TabsContent value="inventory">
            <InventoryTable rows={inventory} vendors={vendors} fmt={fmt} loading={loading} />
          </TabsContent>

          <TabsContent value="operational">
            <OperationalTable rows={operational} vendors={vendors} fmt={fmt} loading={loading} />
          </TabsContent>

          <TabsContent value="raw_material">
            <RawMaterialsTable rows={rawMaterials} fmt={fmt} loading={loading} />
          </TabsContent>

          <TabsContent value="vendors">
            <VendorTable rows={vendorSpend} fmt={fmt} loading={loading} />
          </TabsContent>
        </Tabs>
    </div>
  );
}

function RawMaterialsTable({ rows, fmt, loading }: { rows: ExpenseEntry[]; fmt: (n: number) => string; loading: boolean }) {
  const f = useFilters(rows);
  const [detail, setDetail] = useState<ExpenseEntry | null>(null);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Raw Material Expenses</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <FilterBar f={f} />
          {loading ? <Skeleton className="h-40 w-full" /> : <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead className="cursor-pointer" onClick={() => f.toggleSort("expense_date")}>Date</TableHead>
                <TableHead>Category</TableHead><TableHead>Description</TableHead><TableHead>Vendor</TableHead>
                <TableHead>Payment Method</TableHead><TableHead>GST</TableHead><TableHead className="text-right">Base Amount</TableHead>
                <TableHead className="text-right">GST Amount</TableHead><TableHead className="text-right cursor-pointer" onClick={() => f.toggleSort("amount")}>Total Amount</TableHead><TableHead>Payment Status</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {f.pageRows.length === 0 ? <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">No raw material expenses in this range.</TableCell></TableRow> : f.pageRows.map((r) => {
                  const amounts = expenseAmounts(r);
                  return <TableRow key={r.id} className="cursor-pointer" onClick={() => setDetail(r)}>
                    <TableCell className="whitespace-nowrap">{r.expense_date}</TableCell><TableCell><Badge variant="secondary">{r.category || "—"}</Badge></TableCell>
                    <TableCell className="min-w-[180px]">{r.description || "—"}</TableCell><TableCell>{r.vendor_name || "—"}</TableCell><TableCell>{r.payment_method || "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.gst_rate == null ? "—" : `${r.gst_rate}%`}</TableCell>
                    <TableCell className="text-right whitespace-nowrap">{fmt(amounts.base)}</TableCell><TableCell className="text-right whitespace-nowrap">{fmt(amounts.gst)}</TableCell>
                    <TableCell className="text-right whitespace-nowrap font-medium">{fmt(amounts.total)}</TableCell><TableCell className="whitespace-nowrap"><Badge variant="outline">{expensePaymentStatus(r.notes)}</Badge></TableCell>
                  </TableRow>;
                })}
              </TableBody>
            </Table>
          </div>}
          <Pager page={f.page} setPage={f.setPage} pageCount={f.pageCount} total={f.filtered.length} />
        </CardContent>
      </Card>
      <div className="grid gap-3 md:grid-cols-3">
        {(["item", "vendor", "month"] as const).map((by) => <Card key={by}>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Spend by {by}</CardTitle></CardHeader>
          <CardContent className="max-h-64 overflow-y-auto space-y-2">
            {rawMaterialBreakdown(f.filtered, by).map((entry) => <Row key={entry.name} k={entry.name} v={fmt(entry.total)} />)}
            {!f.filtered.length && <p className="text-sm text-muted-foreground">No expenses in this range.</p>}
          </CardContent>
        </Card>)}
      </div>
      <Sheet open={!!detail} onOpenChange={(open) => !open && setDetail(null)}>
        <SheetContent className="overflow-y-auto"><SheetHeader><SheetTitle>Raw Material Expense</SheetTitle></SheetHeader>
          {detail && <div className="mt-4 space-y-2 text-sm">
            <Row k="Date" v={detail.expense_date} /><Row k="Description" v={detail.description || "—"} /><Row k="Vendor" v={detail.vendor_name || "—"} />
            <Row k="Invoice Number" v={detail.invoice_number || "—"} /><Row k="Invoice Date" v={detail.invoice_date || "—"} /><Row k="Tax Mode" v={detail.tax_mode || "—"} />
            <Row k="Base Amount" v={fmt(expenseAmounts(detail).base)} /><Row k="GST Amount" v={fmt(expenseAmounts(detail).gst)} /><Row k="Total Amount" v={fmt(detail.amount)} />
            <Row k="Payment Method" v={detail.payment_method || "—"} /><Row k="Payment Status" v={expensePaymentStatus(detail.notes)} />
            <Row k="Notes" v={detail.notes || "—"} />
          </div>}
        </SheetContent>
      </Sheet>
    </div>
  );
}

/* ---------- KPI Card ---------- */
function KpiCard({ title, value, icon, loading }: { title: string; value: string; icon: React.ReactNode; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-1 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-xs font-medium text-muted-foreground">{title}</CardTitle>
        <span className="text-muted-foreground">{icon}</span>
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-7 w-24" /> : <div className="text-lg font-bold truncate">{value}</div>}
      </CardContent>
    </Card>
  );
}

/* ---------- Table helpers ---------- */
const PAGE = 25;
function useFilters<T extends { category?: string | null; vendor_name?: string | null }>(rows: T[]) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [ven, setVen] = useState("all");
  const [sortKey, setSortKey] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const categories = useMemo(() => Array.from(new Set(rows.map((r) => r.category || "").filter(Boolean))).sort(), [rows]);
  const vendorNames = useMemo(() => Array.from(new Set(rows.map((r) => r.vendor_name || "").filter(Boolean))).sort(), [rows]);

  const filtered = useMemo(() => {
    const term = q.toLowerCase().trim();
    let out = rows.filter((r) => {
      if (cat !== "all" && (r.category || "") !== cat) return false;
      if (ven !== "all" && (r.vendor_name || "") !== ven) return false;
      if (!term) return true;
      return JSON.stringify(r).toLowerCase().includes(term);
    });
    if (sortKey) {
      out = [...out].sort((a: any, b: any) => {
        const av = a[sortKey]; const bv = b[sortKey];
        if (av == null) return 1; if (bv == null) return -1;
        if (typeof av === "number") return sortDir === "asc" ? av - bv : bv - av;
        return sortDir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    return out;
  }, [rows, q, cat, ven, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const pageRows = filtered.slice((page - 1) * PAGE, page * PAGE);
  const toggleSort = (k: string) => {
    if (sortKey === k) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(k); setSortDir("desc"); }
  };
  useEffect(() => { setPage(1); }, [q, cat, ven, sortKey, sortDir]);
  return { q, setQ, cat, setCat, ven, setVen, categories, vendorNames, filtered, pageRows, page, setPage, pageCount, toggleSort, sortKey, sortDir };
}

function FilterBar({ f }: { f: ReturnType<typeof useFilters> }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 min-w-[200px]">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-8 h-9" placeholder="Search…" value={f.q} onChange={(e) => f.setQ(e.target.value)} />
      </div>
      <Select value={f.cat} onValueChange={f.setCat}>
        <SelectTrigger className="h-9 w-[180px]"><SelectValue placeholder="Category" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Categories</SelectItem>
          {f.categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={f.ven} onValueChange={f.setVen}>
        <SelectTrigger className="h-9 w-[180px]"><SelectValue placeholder="Vendor" /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Vendors</SelectItem>
          {f.vendorNames.map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function Pager({ page, setPage, pageCount, total }: { page: number; setPage: (n: number) => void; pageCount: number; total: number }) {
  return (
    <div className="flex items-center justify-between pt-2">
      <div className="text-xs text-muted-foreground">{total} entries · page {page} of {pageCount}</div>
      <div className="flex gap-1">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</Button>
        <Button variant="outline" size="sm" disabled={page >= pageCount} onClick={() => setPage(page + 1)}>Next</Button>
      </div>
    </div>
  );
}

/* ---------- Inventory Table ---------- */
function InventoryTable({ rows, fmt, loading }: { rows: InventoryPurchase[]; vendors: VendorRow[]; fmt: (n: number) => string; loading: boolean }) {
  const f = useFilters(rows);
  const [detail, setDetail] = useState<InventoryPurchase | null>(null);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Inventory Expenses</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <FilterBar f={f} />
        {loading ? <Skeleton className="h-40 w-full" /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer" onClick={() => f.toggleSort("purchased_at")}>Date</TableHead>
                  <TableHead>Item</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit Cost</TableHead>
                  <TableHead className="text-right cursor-pointer" onClick={() => f.toggleSort("total_cost")}>Total</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {f.pageRows.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground text-sm">No inventory purchases in this range.</TableCell></TableRow>
                ) : (f.pageRows as InventoryPurchase[]).map((r) => {
                  const total = Number(r.total_cost) || Number(r.unit_cost) * Number(r.quantity);
                  return (
                    <TableRow key={r.id} className="cursor-pointer" onClick={() => setDetail(r)}>
                      <TableCell className="whitespace-nowrap">{(r.purchased_at || "").slice(0, 10)}</TableCell>
                      <TableCell className="font-medium">{r.item_name}</TableCell>
                      <TableCell><Badge variant="secondary">{r.category || "—"}</Badge></TableCell>
                      <TableCell>{r.vendor_name || "—"}</TableCell>
                      <TableCell className="text-right">{r.quantity}</TableCell>
                      <TableCell className="text-right">{fmt(Number(r.unit_cost))}</TableCell>
                      <TableCell className="text-right font-medium">{fmt(total)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={f.page} setPage={f.setPage} pageCount={f.pageCount} total={f.filtered.length} />
      </CardContent>
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent>
          <SheetHeader><SheetTitle>Inventory Purchase</SheetTitle></SheetHeader>
          {detail && (
            <div className="mt-4 space-y-2 text-sm">
              <Row k="Date" v={(detail.purchased_at || "").slice(0, 10)} />
              <Row k="Item" v={detail.item_name} />
              <Row k="Category" v={detail.category || "—"} />
              <Row k="Vendor" v={detail.vendor_name || "—"} />
              <Row k="Quantity" v={String(detail.quantity)} />
              <Row k="Unit Cost" v={fmt(Number(detail.unit_cost))} />
              <Row k="Total" v={fmt(Number(detail.total_cost) || Number(detail.unit_cost) * Number(detail.quantity))} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
}

/* ---------- Operational Table ---------- */
function OperationalTable({ rows, fmt, loading }: { rows: ExpenseEntry[]; vendors: VendorRow[]; fmt: (n: number) => string; loading: boolean }) {
  const f = useFilters(rows);
  const [detail, setDetail] = useState<ExpenseEntry | null>(null);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Operational Expenses</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <FilterBar f={f} />
        {loading ? <Skeleton className="h-40 w-full" /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="cursor-pointer" onClick={() => f.toggleSort("expense_date")}>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right cursor-pointer" onClick={() => f.toggleSort("amount")}>Amount</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Note</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {f.pageRows.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">No operational expenses in this range.</TableCell></TableRow>
                ) : (f.pageRows as ExpenseEntry[]).map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => setDetail(r)}>
                    <TableCell className="whitespace-nowrap">{r.expense_date}</TableCell>
                    <TableCell><Badge variant="secondary">{r.category || "—"}</Badge></TableCell>
                    <TableCell>{r.vendor_name || "—"}</TableCell>
                    <TableCell className="text-right font-medium">{fmt(Number(r.amount))}</TableCell>
                    <TableCell>{r.payment_method || "—"}</TableCell>
                    <TableCell className="max-w-[280px] truncate" title={r.description || ""}>{r.description || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={f.page} setPage={f.setPage} pageCount={f.pageCount} total={f.filtered.length} />
      </CardContent>
      <Sheet open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <SheetContent>
          <SheetHeader><SheetTitle>Operational Expense</SheetTitle></SheetHeader>
          {detail && (
            <div className="mt-4 space-y-2 text-sm">
              <Row k="Date" v={detail.expense_date} />
              <Row k="Category" v={detail.category || "—"} />
              <Row k="Vendor" v={detail.vendor_name || "—"} />
              <Row k="Amount" v={fmt(Number(detail.amount))} />
              <Row k="Payment Method" v={detail.payment_method || "—"} />
              <Row k="Description" v={detail.description || "—"} />
            </div>
          )}
        </SheetContent>
      </Sheet>
    </Card>
  );
}

/* ---------- Vendor Table ---------- */
function VendorTable({ rows, fmt, loading }: { rows: { name: string; total: number; entries: number; last: string }[]; fmt: (n: number) => string; loading: boolean }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase())), [rows, q]);
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE));
  const pageRows = filtered.slice((page - 1) * PAGE, page * PAGE);
  useEffect(() => { setPage(1); }, [q]);
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">Vendor-wise Spend</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="relative max-w-sm">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8 h-9" placeholder="Search vendor…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {loading ? <Skeleton className="h-40 w-full" /> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Entries</TableHead>
                  <TableHead className="text-right">Total Spent</TableHead>
                  <TableHead>Last Transaction</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageRows.length === 0 ? (
                  <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">No vendor spend in this range.</TableCell></TableRow>
                ) : pageRows.map((r) => (
                  <TableRow key={r.name}>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-right">{r.entries}</TableCell>
                    <TableCell className="text-right font-medium">{fmt(r.total)}</TableCell>
                    <TableCell>{r.last || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <Pager page={page} setPage={setPage} pageCount={pageCount} total={filtered.length} />
      </CardContent>
    </Card>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b py-1.5">
      <span className="text-muted-foreground">{k}</span>
      <span className="font-medium text-right">{v}</span>
    </div>
  );
}

export default ExpensesAggregation;
