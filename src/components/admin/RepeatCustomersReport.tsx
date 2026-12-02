import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, ChevronDown, ChevronUp, Download, Repeat, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { fmtMoney, round2 } from "@/lib/money";
import { exportSheetsToExcel } from "@/lib/excel";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type Props = { storeId: string };

type OrderRow = {
  id: string;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number;
};

type CustomerAgg = {
  phone: string;
  name: string;
  orders: number;
  totalSpent: number;
  firstAt: number;
  lastAt: number;
  aov: number;
  daysSince: number;
  stamps: number | null;
  totalEarned: number | null;
  membership: string | null;
};

const RANGE_PRESETS: { id: string; label: string; days: number | null }[] = [
  { id: "today", label: "Today", days: 0 },
  { id: "7d", label: "7 days", days: 6 },
  { id: "30d", label: "30 days", days: 29 },
  { id: "custom", label: "Custom", days: null },
];

const BUCKETS = [
  { id: "2-3", label: "2–3 orders", min: 2, max: 3 },
  { id: "4-6", label: "4–6 orders", min: 4, max: 6 },
  { id: "7-10", label: "7–10 orders", min: 7, max: 10 },
  { id: "10+", label: "10+ orders", min: 11, max: Infinity },
] as const;

type BucketId = typeof BUCKETS[number]["id"];

const ALLOWED_STATUSES = ["accepted", "completed", "paid", "partial", "due"];
const PAGE_SIZE = 25;

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

type SortKey = "totalSpent" | "orders" | "aov" | "lastAt" | "firstAt" | "daysSince";

export const RepeatCustomersReport = ({ storeId }: Props) => {
  const symbol = useCurrency(storeId);
  const fmt = (n: number) => fmtMoney(n, symbol);

  const [rangeId, setRangeId] = useState<string>("today");
  const [customFrom, setCustomFrom] = useState<Date | undefined>();
  const [customTo, setCustomTo] = useState<Date | undefined>();
  const [threshold, setThreshold] = useState<number>(2);
  const [thresholdInput, setThresholdInput] = useState("2");
  const [search, setSearch] = useState("");
  const [bucketFilter, setBucketFilter] = useState<BucketId | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("totalSpent");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [lapsedOpen, setLapsedOpen] = useState(true);
  const [lapsedTab, setLapsedTab] = useState<30 | 60 | 90>(30);

  const [rangeOrders, setRangeOrders] = useState<OrderRow[]>([]);
  const [lifetimeOrders, setLifetimeOrders] = useState<OrderRow[]>([]);
  const [stamps, setStamps] = useState<Map<string, { stamps: number; total_earned: number }>>(new Map());
  const [memberships, setMemberships] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(false);

  const { from, to } = useMemo(() => {
    if (rangeId === "custom" && customFrom) {
      return { from: startOfDay(customFrom), to: endOfDay(customTo ?? customFrom) };
    }
    const preset = RANGE_PRESETS.find((r) => r.id === rangeId) ?? RANGE_PRESETS[2];
    const days = preset.days ?? 29;
    const t = endOfDay(new Date());
    const f = startOfDay(new Date(t.getTime() - days * 86400000));
    return { from: f, to: t };
  }, [rangeId, customFrom, customTo]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);

      const [{ data: rangeData }, { data: lifetimeData }, { data: stampsData }, { data: memData }] = await Promise.all([
        supabase
          .from("medico_orders")
          .select("id, created_at, customer_name, customer_phone, total_amount")
          .eq("store_id", storeId)
          .in("status", ALLOWED_STATUSES)
          .gte("created_at", from.toISOString())
          .lte("created_at", to.toISOString())
          .limit(20000),
        supabase
          .from("medico_orders")
          .select("id, created_at, customer_name, customer_phone, total_amount")
          .eq("store_id", storeId)
          .in("status", ALLOWED_STATUSES)
          .limit(50000),
        supabase
          .from("medico_customer_stamps")
          .select("customer_phone, stamps, total_earned")
          .eq("store_id", storeId),
        supabase
          .from("medico_customer_memberships")
          .select("customer_phone, tier, end_date")
          .eq("store_id", storeId),
      ]);

      if (cancelled) return;

      const map = (arr: any[] | null): OrderRow[] => (arr ?? []).map((r) => ({
        id: r.id,
        created_at: r.created_at,
        customer_name: r.customer_name ?? null,
        customer_phone: r.customer_phone ?? null,
        total_amount: Number(r.total_amount) || 0,
      }));

      setRangeOrders(map(rangeData));
      setLifetimeOrders(map(lifetimeData));

      const sm = new Map<string, { stamps: number; total_earned: number }>();
      (stampsData ?? []).forEach((s: any) => {
        if (s.customer_phone) sm.set(s.customer_phone, { stamps: Number(s.stamps) || 0, total_earned: Number(s.total_earned) || 0 });
      });
      setStamps(sm);

      const mm = new Map<string, string>();
      const now = Date.now();
      (memData ?? []).forEach((m: any) => {
        if (!m.customer_phone) return;
        const active = !m.end_date || new Date(m.end_date).getTime() >= now;
        if (active) mm.set(m.customer_phone, m.tier);
      });
      setMemberships(mm);

      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [storeId, from, to]);

  // Aggregate per-customer within the selected range
  const aggregated = useMemo(() => {
    const map = new Map<string, CustomerAgg>();
    const now = Date.now();
    for (const r of rangeOrders) {
      const key = r.customer_phone?.trim();
      if (!key) continue;
      const prev = map.get(key);
      const ts = new Date(r.created_at).getTime();
      if (prev) {
        prev.orders += 1;
        prev.totalSpent += r.total_amount;
        if (ts < prev.firstAt) prev.firstAt = ts;
        if (ts > prev.lastAt) prev.lastAt = ts;
        if (!prev.name && r.customer_name) prev.name = r.customer_name;
      } else {
        map.set(key, {
          phone: key,
          name: r.customer_name || "Walk-in",
          orders: 1,
          totalSpent: r.total_amount,
          firstAt: ts,
          lastAt: ts,
          aov: 0,
          daysSince: 0,
          stamps: null,
          totalEarned: null,
          membership: null,
        });
      }
    }
    for (const c of map.values()) {
      c.aov = c.orders > 0 ? c.totalSpent / c.orders : 0;
      c.daysSince = Math.floor((now - c.lastAt) / 86400000);
      const s = stamps.get(c.phone);
      if (s) { c.stamps = s.stamps; c.totalEarned = s.total_earned; }
      c.membership = memberships.get(c.phone) ?? null;
    }
    return Array.from(map.values());
  }, [rangeOrders, stamps, memberships]);

  const repeatCustomers = useMemo(
    () => aggregated.filter((c) => c.orders >= threshold),
    [aggregated, threshold],
  );

  const kpis = useMemo(() => {
    const totalUnique = aggregated.length;
    const repeatCount = repeatCustomers.length;
    const revenue = repeatCustomers.reduce((s, c) => s + c.totalSpent, 0);
    const totalOrders = repeatCustomers.reduce((s, c) => s + c.orders, 0);
    const avgOrders = repeatCount > 0 ? totalOrders / repeatCount : 0;
    const avgSpend = repeatCount > 0 ? revenue / repeatCount : 0;
    const repeatRate = totalUnique > 0 ? (repeatCount / totalUnique) * 100 : 0;
    const newCount = totalUnique - repeatCount;
    return {
      totalUnique,
      repeatCount,
      revenue: round2(revenue),
      avgOrders: Number(avgOrders.toFixed(2)),
      avgSpend: round2(avgSpend),
      repeatRate: Number(repeatRate.toFixed(1)),
      newCount,
    };
  }, [aggregated, repeatCustomers]);

  const buckets = useMemo(() => {
    const counts: Record<BucketId, number> = { "2-3": 0, "4-6": 0, "7-10": 0, "10+": 0 };
    for (const c of repeatCustomers) {
      const b = BUCKETS.find((b) => c.orders >= b.min && c.orders <= b.max);
      if (b) counts[b.id] += 1;
    }
    return counts;
  }, [repeatCustomers]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let arr = repeatCustomers;
    if (bucketFilter) {
      const b = BUCKETS.find((x) => x.id === bucketFilter)!;
      arr = arr.filter((c) => c.orders >= b.min && c.orders <= b.max);
    }
    if (q) {
      arr = arr.filter((c) => `${c.name} ${c.phone}`.toLowerCase().includes(q));
    }
    const sorted = [...arr].sort((a, b) => {
      const av = a[sortKey] as number;
      const bv = b[sortKey] as number;
      return sortDir === "desc" ? bv - av : av - bv;
    });
    return sorted;
  }, [repeatCustomers, bucketFilter, search, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(visibleRows.length / PAGE_SIZE));
  const pageRows = visibleRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => { setPage(1); }, [search, bucketFilter, threshold, rangeId, customFrom, customTo, sortKey, sortDir]);

  // Lapsed: based on lifetime orders, ignoring date filter
  const lapsed = useMemo(() => {
    const map = new Map<string, { phone: string; name: string; orders: number; totalSpent: number; lastAt: number }>();
    for (const r of lifetimeOrders) {
      const key = r.customer_phone?.trim();
      if (!key) continue;
      const ts = new Date(r.created_at).getTime();
      const prev = map.get(key);
      if (prev) {
        prev.orders += 1;
        prev.totalSpent += r.total_amount;
        if (ts > prev.lastAt) prev.lastAt = ts;
        if (!prev.name && r.customer_name) prev.name = r.customer_name;
      } else {
        map.set(key, { phone: key, name: r.customer_name || "Walk-in", orders: 1, totalSpent: r.total_amount, lastAt: ts });
      }
    }
    const now = Date.now();
    const filtered = Array.from(map.values())
      .filter((c) => c.orders >= threshold)
      .map((c) => ({ ...c, daysSince: Math.floor((now - c.lastAt) / 86400000) }));
    return {
      30: filtered.filter((c) => c.daysSince >= 30 && c.daysSince < 60).sort((a, b) => b.daysSince - a.daysSince),
      60: filtered.filter((c) => c.daysSince >= 60 && c.daysSince < 90).sort((a, b) => b.daysSince - a.daysSince),
      90: filtered.filter((c) => c.daysSince >= 90).sort((a, b) => b.daysSince - a.daysSince),
    };
  }, [lifetimeOrders, threshold]);

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(k);
      setSortDir("desc");
    }
  };

  const handleExport = () => {
    const rangeLabel = `${format(from, "yyyy-MM-dd")}_to_${format(to, "yyyy-MM-dd")}`;
    const summary = [
      { Metric: "Date Range", Value: `${format(from, "yyyy-MM-dd")} → ${format(to, "yyyy-MM-dd")}` },
      { Metric: "Repeat Threshold (min orders)", Value: threshold },
      { Metric: "Total Unique Customers", Value: kpis.totalUnique },
      { Metric: "Repeat Customers", Value: kpis.repeatCount },
      { Metric: "New Customers", Value: kpis.newCount },
      { Metric: "Repeat Rate %", Value: kpis.repeatRate },
      { Metric: "Revenue from Repeats", Value: kpis.revenue },
      { Metric: "Avg Orders / Repeat", Value: kpis.avgOrders },
      { Metric: "Avg Spend / Repeat", Value: kpis.avgSpend },
    ];
    const customerRows = visibleRows.map((c, i) => ({
      Rank: i + 1,
      Customer: c.name,
      Phone: c.phone,
      Orders: c.orders,
      "Total Spent": round2(c.totalSpent),
      "Avg Order Value": round2(c.aov),
      "First Visit": format(new Date(c.firstAt), "yyyy-MM-dd"),
      "Last Visit": format(new Date(c.lastAt), "yyyy-MM-dd"),
      "Days Since": c.daysSince,
      Stamps: c.stamps ?? "",
      "Stamps Earned (lifetime)": c.totalEarned ?? "",
      Membership: c.membership ?? "",
    }));
    const bucketRows = BUCKETS.map((b) => ({ Bucket: b.label, Customers: buckets[b.id] }));
    const lapsedRows = ([30, 60, 90] as const).flatMap((days) =>
      lapsed[days].map((c) => ({
        "Lapsed Bucket": `${days}+ days`,
        Customer: c.name,
        Phone: c.phone,
        Orders: c.orders,
        "Total Spent": round2(c.totalSpent),
        "Last Visit": format(new Date(c.lastAt), "yyyy-MM-dd"),
        "Days Since": c.daysSince,
      })),
    );
    exportSheetsToExcel(
      [
        { name: "Summary", data: summary, cols: [{ wch: 32 }, { wch: 22 }] },
        { name: "Repeat Customers", data: customerRows },
        { name: "Frequency Buckets", data: bucketRows, cols: [{ wch: 16 }, { wch: 12 }] },
        { name: "Lapsed", data: lapsedRows },
      ],
      `repeat-customers-${rangeLabel}.xlsx`,
    );
  };

  const SortBtn = ({ k, children }: { k: SortKey; children: React.ReactNode }) => (
    <button
      type="button"
      onClick={() => toggleSort(k)}
      className="inline-flex items-center gap-1 hover:text-foreground"
    >
      {children}
      {sortKey === k && (sortDir === "desc" ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />)}
    </button>
  );

  return (
    <div className="space-y-6">
      <div data-admin-page-header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Repeat className="h-5 w-5 text-primary" /> Repeat Customers
          </h2>
          <p className="text-sm text-muted-foreground">
            Track loyal customers — how often they return, how much they spend, and who's about to slip away.
          </p>
        </div>
        <Button variant="outline" onClick={handleExport} disabled={visibleRows.length === 0}>
          <Download className="h-4 w-4 mr-2" /> Export Excel
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {RANGE_PRESETS.map((r) => (
            <Button
              key={r.id}
              size="sm"
              variant={rangeId === r.id ? "default" : "outline"}
              onClick={() => setRangeId(r.id)}
            >
              {r.label}
            </Button>
          ))}
          {rangeId === "custom" && (
            <div className="flex items-center gap-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="font-normal">
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    {customFrom ? format(customFrom, "PP") : "From"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customFrom} onSelect={setCustomFrom} initialFocus className={cn("p-3 pointer-events-auto")} />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="font-normal">
                    <CalendarIcon className="h-4 w-4 mr-2" />
                    {customTo ? format(customTo, "PP") : "To"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar mode="single" selected={customTo} onSelect={setCustomTo} initialFocus className={cn("p-3 pointer-events-auto")} />
                </PopoverContent>
              </Popover>
            </div>
          )}

          <div className="flex items-center gap-2 ml-2">
            <span className="text-xs text-muted-foreground">Min orders:</span>
            <Input
              type="number"
              min={2}
              max={100}
              value={thresholdInput}
              onChange={(e) => {
                const v = e.target.value;
                setThresholdInput(v);
                if (v === "") return;
                const n = Number(v);
                if (!Number.isNaN(n)) setThreshold(Math.min(100, Math.max(2, n)));
              }}
              onBlur={(e) => {
                const n = Number(e.target.value);
                const next = Math.min(100, Math.max(2, Number.isNaN(n) || e.target.value === "" ? 2 : n));
                setThreshold(next);
                setThresholdInput(String(next));
              }}
              className="w-20 h-9"
            />
          </div>

          <div className="ml-auto relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or phone"
              className="pl-8 w-64 h-9"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <KpiCard label="Repeat Customers" value={String(kpis.repeatCount)} />
        <KpiCard label="Repeat Rate" value={`${kpis.repeatRate}%`} accent="primary" />
        <KpiCard label="Revenue from Repeats" value={fmt(kpis.revenue)} accent="primary" />
        <KpiCard label="Avg Orders / Repeat" value={String(kpis.avgOrders)} />
        <KpiCard label="Avg Spend / Repeat" value={fmt(kpis.avgSpend)} />
        <KpiCard label="New vs Returning" value={`${kpis.newCount} / ${kpis.repeatCount}`} />
      </div>

      {/* Frequency buckets */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="text-sm font-semibold">Frequency Buckets</div>
          {bucketFilter && (
            <Button variant="ghost" size="sm" onClick={() => setBucketFilter(null)}>
              <X className="h-3 w-3 mr-1" /> Clear filter
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {BUCKETS.map((b) => {
            const active = bucketFilter === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucketFilter(active ? null : b.id)}
                className={cn(
                  "text-left rounded-lg border p-3 transition-colors",
                  active ? "border-primary bg-primary/5" : "border-border hover:bg-muted/40",
                )}
              >
                <div className="text-xs text-muted-foreground">{b.label}</div>
                <div className="text-lg font-bold mt-1">{buckets[b.id]}</div>
                <div className="text-xs text-muted-foreground mt-1">customers</div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Ranked customer table */}
      <Card className="p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Ranked Repeat Customers</div>
            <div className="text-xs text-muted-foreground">
              {bucketFilter ? `Filtered: ${BUCKETS.find((b) => b.id === bucketFilter)?.label}` : "Sorted by total spent"}
            </div>
          </div>
          <div className="text-xs text-muted-foreground">{visibleRows.length} customers</div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right"><SortBtn k="orders">Orders</SortBtn></TableHead>
                <TableHead className="text-right"><SortBtn k="totalSpent">Total Spent</SortBtn></TableHead>
                <TableHead className="text-right"><SortBtn k="aov">AOV</SortBtn></TableHead>
                <TableHead className="text-right"><SortBtn k="firstAt">First Visit</SortBtn></TableHead>
                <TableHead className="text-right"><SortBtn k="lastAt">Last Visit</SortBtn></TableHead>
                <TableHead className="text-right"><SortBtn k="daysSince">Days Since</SortBtn></TableHead>
                <TableHead className="text-right">Stamps</TableHead>
                <TableHead>Membership</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRow><TableCell colSpan={10} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
              )}
              {!loading && visibleRows.length === 0 && (
                <TableRow><TableCell colSpan={10} className="text-center py-10 text-muted-foreground">No repeat customers match the current filters.</TableCell></TableRow>
              )}
              {pageRows.map((c, idx) => (
                <TableRow key={c.phone}>
                  <TableCell className="text-muted-foreground">{(page - 1) * PAGE_SIZE + idx + 1}</TableCell>
                  <TableCell>
                    <div className="text-sm font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">{c.phone}</div>
                  </TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{c.orders}</TableCell>
                  <TableCell className="text-right tabular-nums font-medium">{fmt(c.totalSpent)}</TableCell>
                  <TableCell className="text-right tabular-nums">{fmt(c.aov)}</TableCell>
                  <TableCell className="text-right text-xs whitespace-nowrap">{format(new Date(c.firstAt), "dd MMM yy")}</TableCell>
                  <TableCell className="text-right text-xs whitespace-nowrap">{format(new Date(c.lastAt), "dd MMM yy")}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    <span className={cn(c.daysSince >= 30 ? "text-primary" : "text-foreground")}>{c.daysSince}d</span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {c.stamps !== null ? `${c.stamps}` : "—"}
                  </TableCell>
                  <TableCell>
                    {c.membership ? (
                      <Badge variant="secondary" className="capitalize">{c.membership}</Badge>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {pageCount > 1 && (
          <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs">
            <span className="text-muted-foreground">Page {page} of {pageCount}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={page >= pageCount} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      {/* Lapsed / at-risk */}
      <Card className="p-0 overflow-hidden">
        <button
          type="button"
          onClick={() => setLapsedOpen((o) => !o)}
          className="w-full px-4 py-3 border-b border-border flex items-center justify-between text-left hover:bg-muted/40"
        >
          <div>
            <div className="text-sm font-semibold">Lapsed / At-Risk Customers</div>
            <div className="text-xs text-muted-foreground">
              Repeat customers (lifetime) who haven't returned recently — reach out before you lose them.
            </div>
          </div>
          {lapsedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {lapsedOpen && (
          <div className="p-4 space-y-3">
            <div className="flex items-center gap-2">
              {([30, 60, 90] as const).map((d) => (
                <Button
                  key={d}
                  size="sm"
                  variant={lapsedTab === d ? "default" : "outline"}
                  onClick={() => setLapsedTab(d)}
                >
                  {d}+ days ({lapsed[d].length})
                </Button>
              ))}
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead className="text-right">Orders</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Last Visit</TableHead>
                    <TableHead className="text-right">Days Since</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lapsed[lapsedTab].length === 0 && (
                    <TableRow><TableCell colSpan={5} className="text-center py-6 text-muted-foreground">No lapsed customers in this window.</TableCell></TableRow>
                  )}
                  {lapsed[lapsedTab].slice(0, 100).map((c) => (
                    <TableRow key={c.phone}>
                      <TableCell>
                        <div className="text-sm font-medium">{c.name}</div>
                        <div className="text-xs text-muted-foreground">{c.phone}</div>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{c.orders}</TableCell>
                      <TableCell className="text-right tabular-nums">{fmt(c.totalSpent)}</TableCell>
                      <TableCell className="text-right text-xs whitespace-nowrap">{format(new Date(c.lastAt), "dd MMM yy")}</TableCell>
                      <TableCell className="text-right tabular-nums text-primary">{c.daysSince}d</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {lapsed[lapsedTab].length > 100 && (
                <div className="px-4 py-2 text-xs text-muted-foreground text-center border-t border-border">
                  Showing first 100 — export to Excel for the full list.
                </div>
              )}
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

const KpiCard = ({
  label, value, accent,
}: {
  label: string; value: string; accent?: "primary" | "destructive";
}) => (
  <Card className="p-4">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className={cn(
      "text-xl font-bold mt-1",
      accent === "primary" && "text-primary",
      accent === "destructive" && "text-primary",
    )}>
      {value}
    </div>
  </Card>
);

export default RepeatCustomersReport;
