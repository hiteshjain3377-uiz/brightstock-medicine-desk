import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { CalendarIcon, Download, Percent, Search, X } from "lucide-react";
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

type SourceKey = "stamp" | "membership" | "milestone" | "promo";

type DiscountOrder = {
  id: string;
  order_number: string | number | null;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  stamp_reward_discount: number;
  membership_discount: number;
  milestone_discount: number;
  promo_discount: number;
};

const RANGE_PRESETS: { id: string; label: string; days: number | null }[] = [
  { id: "today", label: "Today", days: 0 },
  { id: "7d", label: "7 days", days: 6 },
  { id: "30d", label: "30 days", days: 29 },
  { id: "custom", label: "Custom", days: null },
];

const SOURCES: { key: SourceKey; label: string; field: keyof DiscountOrder }[] = [
  { key: "stamp", label: "Stamp Rewards", field: "stamp_reward_discount" },
  { key: "membership", label: "Membership", field: "membership_discount" },
  { key: "milestone", label: "Milestone", field: "milestone_discount" },
  { key: "promo", label: "Promo Code", field: "promo_discount" },
];

const ALLOWED_STATUSES = ["accepted", "completed", "paid", "partial", "due"];

const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const endOfDay = (d: Date) => { const x = new Date(d); x.setHours(23, 59, 59, 999); return x; };

export const DiscountsReport = ({ storeId }: Props) => {
  const symbol = useCurrency(storeId);
  const fmt = (n: number) => fmtMoney(n, symbol);

  const [rangeId, setRangeId] = useState<string>("today");
  const [customFrom, setCustomFrom] = useState<Date | undefined>(undefined);
  const [customTo, setCustomTo] = useState<Date | undefined>(undefined);
  const [sourceFilter, setSourceFilter] = useState<Set<SourceKey>>(new Set(SOURCES.map((s) => s.key)));
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<DiscountOrder[]>([]);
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
      const { data, error } = await supabase
        .from("medico_orders")
        .select("id, order_number, created_at, customer_name, customer_phone, subtotal, tax_amount, total_amount, stamp_reward_discount, membership_discount, milestone_discount, promo_discount, status")
        .eq("store_id", storeId)
        .in("status", ALLOWED_STATUSES)
        .gte("created_at", from.toISOString())
        .lte("created_at", to.toISOString())
        .order("created_at", { ascending: false })
        .limit(5000);
      if (cancelled) return;
      if (error) {
        console.error("DiscountsReport load error:", error);
        setRows([]);
      } else {
        const filtered = (data ?? [])
          .map((r): DiscountOrder => ({
            id: r.id,
            order_number: r.order_number ?? null,
            created_at: r.created_at,
            customer_name: r.customer_name,
            customer_phone: r.customer_phone,
            subtotal: Number(r.subtotal) || 0,
            tax_amount: Number(r.tax_amount) || 0,
            total_amount: Number(r.total_amount) || 0,
            stamp_reward_discount: Number(r.stamp_reward_discount) || 0,
            membership_discount: Number(r.membership_discount) || 0,
            milestone_discount: Number(r.milestone_discount) || 0,
            promo_discount: Number(r.promo_discount) || 0,
          }))
          .filter((r) => (r.stamp_reward_discount + r.membership_discount + r.milestone_discount + r.promo_discount) > 0);
        setRows(filtered);
      }
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [storeId, from, to]);

  const visibleRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSource = SOURCES.some((s) =>
        sourceFilter.has(s.key) && Number(r[s.field]) > 0
      );
      if (!matchesSource) return false;
      if (!q) return true;
      const hay = `${r.customer_name ?? ""} ${r.customer_phone ?? ""} ${r.order_number ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, sourceFilter, search]);

  const kpis = useMemo(() => {
    let original = 0, totalDiscount = 0, collected = 0;
    const bySource: Record<SourceKey, { amount: number; orders: number }> = {
      stamp: { amount: 0, orders: 0 },
      membership: { amount: 0, orders: 0 },
      milestone: { amount: 0, orders: 0 },
      promo: { amount: 0, orders: 0 },
    };
    for (const r of visibleRows) {
      const orig = r.subtotal + r.tax_amount;
      const d = r.stamp_reward_discount + r.membership_discount + r.milestone_discount + r.promo_discount;
      original += orig;
      totalDiscount += d;
      collected += r.total_amount;
      for (const s of SOURCES) {
        const v = Number(r[s.field]) || 0;
        if (v > 0) { bySource[s.key].amount += v; bySource[s.key].orders += 1; }
      }
    }
    return {
      count: visibleRows.length,
      original: round2(original),
      totalDiscount: round2(totalDiscount),
      collected: round2(collected),
      bySource,
    };
  }, [visibleRows]);

  const perCustomer = useMemo(() => {
    const map = new Map<string, {
      phone: string; name: string; orders: number;
      stamp: number; membership: number; milestone: number; promo: number; total: number;
    }>();
    for (const r of visibleRows) {
      const key = r.customer_phone || `__no_phone__${r.id}`;
      const prev = map.get(key) ?? {
        phone: r.customer_phone ?? "—", name: r.customer_name ?? "Walk-in",
        orders: 0, stamp: 0, membership: 0, milestone: 0, promo: 0, total: 0,
      };
      prev.orders += 1;
      prev.stamp += r.stamp_reward_discount;
      prev.membership += r.membership_discount;
      prev.milestone += r.milestone_discount;
      prev.promo += r.promo_discount;
      prev.total += r.stamp_reward_discount + r.membership_discount + r.milestone_discount + r.promo_discount;
      if (!prev.name && r.customer_name) prev.name = r.customer_name;
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [visibleRows]);

  const toggleSource = (key: SourceKey) => {
    setSourceFilter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      if (next.size === 0) return new Set(SOURCES.map((s) => s.key));
      return next;
    });
  };

  const handleExport = () => {
    const rangeLabel = `${format(from, "yyyy-MM-dd")}_to_${format(to, "yyyy-MM-dd")}`;
    const orderRows = visibleRows.map((r) => {
      const orig = r.subtotal + r.tax_amount;
      const disc = r.stamp_reward_discount + r.membership_discount + r.milestone_discount + r.promo_discount;
      return {
        Date: format(new Date(r.created_at), "yyyy-MM-dd HH:mm"),
        "Order #": r.order_number ?? "",
        Customer: r.customer_name ?? "Walk-in",
        Phone: r.customer_phone ?? "",
        "Original Price": round2(orig),
        "Stamp Discount": round2(r.stamp_reward_discount),
        "Membership Discount": round2(r.membership_discount),
        "Milestone Discount": round2(r.milestone_discount),
        "Promo Discount": round2(r.promo_discount),
        "Total Discount": round2(disc),
        "Final Price": round2(r.total_amount),
        "Saved %": orig > 0 ? Number(((disc / orig) * 100).toFixed(1)) : 0,
      };
    });
    const customerRows = perCustomer.map((c) => ({
      Customer: c.name,
      Phone: c.phone,
      Orders: c.orders,
      "Saved via Stamps": round2(c.stamp),
      "Saved via Membership": round2(c.membership),
      "Saved via Milestone": round2(c.milestone),
      "Saved via Promo": round2(c.promo),
      "Total Saved": round2(c.total),
    }));
    const summaryRows = [
      { Metric: "Orders with Discount", Value: kpis.count },
      { Metric: "Total Original Value", Value: kpis.original },
      { Metric: "Total Discount Given", Value: kpis.totalDiscount },
      { Metric: "Total Collected", Value: kpis.collected },
      ...SOURCES.map((s) => ({
        Metric: `${s.label} — Amount`, Value: round2(kpis.bySource[s.key].amount),
      })),
      ...SOURCES.map((s) => ({
        Metric: `${s.label} — Orders`, Value: kpis.bySource[s.key].orders,
      })),
    ];
    exportSheetsToExcel(
      [
        { name: "Summary", data: summaryRows, cols: [{ wch: 28 }, { wch: 16 }] },
        { name: "Orders", data: orderRows },
        { name: "By Customer", data: customerRows },
      ],
      `discounts-${rangeLabel}.xlsx`,
    );
  };

  return (
    <div className="space-y-6">
      <div data-admin-page-header className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Percent className="h-5 w-5 text-primary" /> Discounts
          </h2>
          <p className="text-sm text-muted-foreground">
            Compare original vs discounted price for every order, see how much each customer saved, and how much the store gave away — split by Stamp, Membership, Milestone and Promo.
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
          <div className="ml-auto relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, phone, order #"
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
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">Discount source:</span>
          {SOURCES.map((s) => {
            const active = sourceFilter.has(s.key);
            return (
              <Badge
                key={s.key}
                variant={active ? "default" : "outline"}
                className="cursor-pointer select-none"
                onClick={() => toggleSource(s.key)}
              >
                {s.label}
              </Badge>
            );
          })}
        </div>
      </Card>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <KpiCard label="Orders with Discount" value={String(kpis.count)} />
        <KpiCard label="Total Original Value" value={fmt(kpis.original)} />
        <KpiCard label="Total Discount Given" value={fmt(kpis.totalDiscount)} accent="destructive" />
        <KpiCard label="Total Collected" value={fmt(kpis.collected)} accent="primary" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {SOURCES.map((s) => (
          <Card key={s.key} className="p-4">
            <div className="text-xs text-muted-foreground">{s.label}</div>
            <div className="text-lg font-bold mt-1">{fmt(kpis.bySource[s.key].amount)}</div>
            <div className="text-xs text-muted-foreground mt-1">
              {kpis.bySource[s.key].orders} order{kpis.bySource[s.key].orders === 1 ? "" : "s"}
            </div>
          </Card>
        ))}
      </div>

      {/* Orders table */}
      <Card className="p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold">Discounted Orders</div>
            <div className="text-xs text-muted-foreground">
              Original price vs final (discounted) price, side by side
            </div>
          </div>
          <div className="text-xs text-muted-foreground">{visibleRows.length} orders</div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Order #</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="text-right">Original</TableHead>
                <TableHead className="text-right">Stamp −</TableHead>
                <TableHead className="text-right">Membership −</TableHead>
                <TableHead className="text-right">Milestone −</TableHead>
                <TableHead className="text-right">Promo −</TableHead>
                <TableHead className="text-right">Total Discount</TableHead>
                <TableHead className="text-right">Final Price</TableHead>
                <TableHead className="text-right">Saved %</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && (
                <TableRow><TableCell colSpan={11} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
              )}
              {!loading && visibleRows.length === 0 && (
                <TableRow><TableCell colSpan={11} className="text-center py-10 text-muted-foreground">No discounted orders in this range.</TableCell></TableRow>
              )}
              {visibleRows.map((r) => {
                const orig = r.subtotal + r.tax_amount;
                const disc = r.stamp_reward_discount + r.membership_discount + r.milestone_discount + r.promo_discount;
                const pct = orig > 0 ? (disc / orig) * 100 : 0;
                return (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {format(new Date(r.created_at), "dd MMM, HH:mm")}
                    </TableCell>
                    <TableCell className="font-medium">#{r.order_number ?? "—"}</TableCell>
                    <TableCell>
                      <div className="text-sm">{r.customer_name || "Walk-in"}</div>
                      {r.customer_phone && <div className="text-xs text-muted-foreground">{r.customer_phone}</div>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{fmt(orig)}</TableCell>
                    <AmountCell value={r.stamp_reward_discount} fmt={fmt} />
                    <AmountCell value={r.membership_discount} fmt={fmt} />
                    <AmountCell value={r.milestone_discount} fmt={fmt} />
                    <AmountCell value={r.promo_discount} fmt={fmt} />
                    <TableCell className="text-right tabular-nums text-primary font-medium">{fmt(disc)}</TableCell>
                    <TableCell className="text-right tabular-nums text-primary font-semibold">{fmt(r.total_amount)}</TableCell>
                    <TableCell className="text-right tabular-nums">{pct.toFixed(1)}%</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </Card>

      {/* Per-customer rollup */}
      <Card className="p-0 overflow-hidden">
        <div className="px-4 py-3 border-b border-border">
          <div className="text-sm font-semibold">Savings by Customer</div>
          <div className="text-xs text-muted-foreground">
            Total amount each customer saved across the filtered range
          </div>
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Customer</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead className="text-right">Orders</TableHead>
                <TableHead className="text-right">Stamps</TableHead>
                <TableHead className="text-right">Membership</TableHead>
                <TableHead className="text-right">Milestone</TableHead>
                <TableHead className="text-right">Promo</TableHead>
                <TableHead className="text-right">Total Saved</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {perCustomer.length === 0 && (
                <TableRow><TableCell colSpan={8} className="text-center py-10 text-muted-foreground">No data.</TableCell></TableRow>
              )}
              {perCustomer.map((c) => (
                <TableRow key={c.phone + c.name}>
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{c.phone}</TableCell>
                  <TableCell className="text-right tabular-nums">{c.orders}</TableCell>
                  <AmountCell value={c.stamp} fmt={fmt} />
                  <AmountCell value={c.membership} fmt={fmt} />
                  <AmountCell value={c.milestone} fmt={fmt} />
                  <AmountCell value={c.promo} fmt={fmt} />
                  <TableCell className="text-right tabular-nums font-semibold text-primary">{fmt(c.total)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
};

const AmountCell = ({ value, fmt }: { value: number; fmt: (n: number) => string }) => (
  <TableCell className={cn("text-right tabular-nums", value > 0 ? "text-primary" : "text-muted-foreground")}>
    {value > 0 ? fmt(value) : "—"}
  </TableCell>
);

const KpiCard = ({ label, value, accent }: { label: string; value: string; accent?: "primary" | "destructive" }) => (
  <Card className="p-4">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className={cn(
      "text-xl font-bold mt-1",
      accent === "primary" && "text-primary",
      accent === "destructive" && "text-primary",
    )}>{value}</div>
  </Card>
);

export default DiscountsReport;
