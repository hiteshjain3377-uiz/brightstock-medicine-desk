import { useMemo, useState } from "react";
import { format, parseISO, startOfMonth, subMonths } from "date-fns";
import { PieChart as PieIcon, TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatINR, round2, todayISO, type InventoryExpenseRow, type OperationalExpense } from "@/lib/local-expenses";

const COLORS = [
  "hsl(var(--primary))",
  "hsl(220 70% 55%)",
  "hsl(160 60% 45%)",
  "hsl(30 80% 55%)",
  "hsl(280 65% 60%)",
  "hsl(340 75% 55%)",
  "hsl(45 90% 55%)",
  "hsl(190 70% 50%)",
  "hsl(0 65% 60%)",
  "hsl(120 40% 50%)",
];

const MONTH_OPTIONS = [6, 12, 24];

const tooltipStyle = { background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8 };

type ExpensesAnalyticsProps =
  | { kind?: "operational"; rows: OperationalExpense[] }
  | { kind: "inventory"; rows: InventoryExpenseRow[] };

interface AnalyticsEntry {
  id: string;
  date: string;
  group: string;
  secondary: string;
  amount: number;
}

/** Analytics for operational or inventory expenses, computed only from the expenses saved on this device. */
export function ExpensesAnalytics(props: ExpensesAnalyticsProps) {
  const isInventory = props.kind === "inventory";
  const entries = useMemo<AnalyticsEntry[]>(() => {
    if (isInventory) {
      return (props.rows as InventoryExpenseRow[]).map((r) => ({
        id: r.key,
        date: r.date,
        group: (r.vendor_name || "").trim() || "No vendor",
        secondary: r.item || "-",
        amount: Number(r.total) || 0,
      }));
    }
    return (props.rows as OperationalExpense[]).map((r) => ({
      id: r.id,
      date: r.expense_date,
      group: (r.category || "Uncategorized").trim() || "Uncategorized",
      secondary: r.payee || "-",
      amount: Number(r.amount) || 0,
    }));
  }, [isInventory, props.rows]);

  const groupLabel = isInventory ? "Vendor" : "Category";
  const topGroupLabel = isInventory ? "Top vendor" : "Top category";
  const emptyWindowText = isInventory ? "No inventory expenses in this window." : "No operational expenses in this window.";
  const emptyGroupsText = isInventory ? "No vendors recorded." : "No categories recorded.";

  const [months, setMonths] = useState(12);
  const today = todayISO();

  const windowStartKey = useMemo(() => format(startOfMonth(subMonths(new Date(), months - 1)), "yyyy-MM"), [months]);

  const inWindow = useMemo(
    () => entries.filter((r) => r.date && r.date.slice(0, 7) >= windowStartKey),
    [entries, windowStartKey],
  );

  const monthly = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (let i = months - 1; i >= 0; i--) {
      map.set(format(startOfMonth(subMonths(new Date(), i)), "yyyy-MM"), { total: 0, count: 0 });
    }
    for (const r of inWindow) {
      const b = map.get(r.date.slice(0, 7));
      if (!b) continue;
      b.total += r.amount;
      b.count += 1;
    }
    return Array.from(map.entries()).map(([key, v]) => ({
      key,
      label: format(parseISO(`${key}-01`), "MMM yy"),
      total: round2(v.total),
      count: v.count,
    }));
  }, [inWindow, months]);

  const todayTotal = useMemo(
    () => round2(entries.filter((r) => r.date === today).reduce((s, r) => s + r.amount, 0)),
    [entries, today],
  );

  const withSpend = monthly.filter((m) => m.total > 0);
  const totalSpend = round2(monthly.reduce((s, m) => s + m.total, 0));
  const avgMonth = withSpend.length ? totalSpend / withSpend.length : 0;
  const highest = withSpend.reduce<(typeof monthly)[number] | null>((b, m) => (!b || m.total > b.total ? m : b), null);
  const lowest = withSpend.reduce<(typeof monthly)[number] | null>((b, m) => (!b || m.total < b.total ? m : b), null);
  const thisMonth = monthly[monthly.length - 1];
  const lastMonth = monthly[monthly.length - 2];

  const categories = useMemo(() => {
    const map = new Map<string, { name: string; total: number; count: number }>();
    for (const r of inWindow) {
      const name = r.group;
      const e = map.get(name.toLowerCase()) ?? { name, total: 0, count: 0 };
      e.total += r.amount;
      e.count += 1;
      map.set(name.toLowerCase(), e);
    }
    return Array.from(map.values())
      .map((c) => ({ ...c, total: round2(c.total) }))
      .sort((a, b) => b.total - a.total);
  }, [inWindow]);

  const topCategory = categories[0] ?? null;
  const leastCategory = categories.length ? categories[categories.length - 1] : null;

  const movement = useMemo(() => {
    const cur = new Map<string, number>();
    const prev = new Map<string, number>();
    for (const r of inWindow) {
      const k = r.date.slice(0, 7);
      const name = r.group;
      if (k === thisMonth?.key) cur.set(name, (cur.get(name) || 0) + r.amount);
      else if (k === lastMonth?.key) prev.set(name, (prev.get(name) || 0) + r.amount);
    }
    const names = new Set([...cur.keys(), ...prev.keys()]);
    return Array.from(names)
      .map((name) => {
        const c = round2(cur.get(name) || 0);
        const p = round2(prev.get(name) || 0);
        return { name, current: c, previous: p, delta: round2(c - p), pct: p ? ((c - p) / p) * 100 : null };
      })
      .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
      .slice(0, 8);
  }, [inWindow, thisMonth, lastMonth]);

  const recent = useMemo(
    () => [...inWindow].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10),
    [inWindow],
  );

  const pctOf = (n: number) => (totalSpend ? (n / totalSpend) * 100 : 0);

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-lg font-semibold">Performance Overview</h4>
        <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}>
          <SelectTrigger className="h-11 w-full text-base sm:w-[190px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MONTH_OPTIONS.map((m) => (
              <SelectItem key={m} value={String(m)}>
                Last {m} months
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="break-words text-2xl font-bold">{formatINR(todayTotal)}</div>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Avg / Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="break-words text-2xl font-bold">{formatINR(avgMonth)}</div>
            <p className="mt-1 text-xs text-muted-foreground">{withSpend.length} active months</p>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Highest Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="break-words text-2xl font-bold">{highest ? formatINR(highest.total) : "-"}</div>
            <p className="mt-1 text-xs text-muted-foreground">{highest?.label ?? "No data"}</p>
          </CardContent>
        </Card>
        <Card className="min-w-0">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Lowest Month</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="break-words text-2xl font-bold">{lowest ? formatINR(lowest.total) : "-"}</div>
            <p className="mt-1 text-xs text-muted-foreground">{lowest?.label ?? "No data"}</p>
          </CardContent>
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <TrendingUp className="h-4 w-4" /> Month-wise Comparison
          </CardTitle>
        </CardHeader>
        <CardContent className="min-w-0">
          {totalSpend === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">{emptyWindowText}</div>
          ) : (
            <div className="min-w-0 space-y-6">
              <div className="max-w-full overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>{groupLabel}</TableHead>
                      <TableHead>{isInventory ? "Item" : "Vendor"}</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recent.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell className="whitespace-nowrap text-muted-foreground">{r.date}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="font-medium">
                            {r.group}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{r.secondary}</TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">
                          {formatINR(r.amount)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={monthly} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} interval="preserveStartEnd" minTickGap={20} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    tickFormatter={(v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v))}
                  />
                  <Tooltip formatter={(v: number) => [formatINR(v), "Spend"]} contentStyle={tooltipStyle} />
                  <Bar dataKey="total" name="Spend" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} maxBarSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <PieIcon className="h-4 w-4" /> {groupLabel} Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            {categories.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">{emptyGroupsText}</div>
            ) : (
              <>
                <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="min-w-0 rounded-lg border-2 border-primary bg-primary/5 p-3">
                    <p className="text-xs font-medium text-primary">{topGroupLabel}</p>
                    <p className="truncate font-semibold">{topCategory?.name}</p>
                    <p className="text-sm">
                      {formatINR(topCategory?.total ?? 0)} · {pctOf(topCategory?.total ?? 0).toFixed(1)}%
                    </p>
                  </div>
                  <div className="min-w-0 rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Least spend</p>
                    <p className="truncate font-semibold">{leastCategory?.name}</p>
                    <p className="text-sm">{formatINR(leastCategory?.total ?? 0)}</p>
                  </div>
                </div>
                <div className="relative">
                  <ResponsiveContainer width="100%" height={250}>
                    <PieChart>
                      <Pie
                        data={categories.slice(0, 10)}
                        dataKey="total"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={95}
                        innerRadius={62}
                        paddingAngle={2}
                        stroke="hsl(var(--card))"
                      >
                        {categories.slice(0, 10).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} fillOpacity={i === 0 ? 1 : 0.55} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => [formatINR(v), "Spend"]} contentStyle={tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-16 text-center">
                    <span className="text-[10px] uppercase tracking-wide text-muted-foreground">{topGroupLabel}</span>
                    <span className="max-w-full truncate text-sm font-semibold">{topCategory?.name}</span>
                    <span className="text-lg font-bold text-primary">{pctOf(topCategory?.total ?? 0).toFixed(0)}%</span>
                  </div>
                </div>
                <div className="mt-3 max-h-[200px] space-y-1.5 overflow-y-auto">
                  {categories.map((c, i) => (
                    <div
                      key={c.name}
                      className={"flex items-center gap-2 rounded-md px-1.5 py-0.5 text-sm " + (i === 0 ? "bg-primary/10 font-semibold" : "")}
                    >
                      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="min-w-0 flex-1 truncate">{c.name}</span>
                      <span className="w-12 text-right text-xs text-muted-foreground">{pctOf(c.total).toFixed(1)}%</span>
                      <span className="w-24 text-right font-medium tabular-nums">{formatINR(c.total)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">{groupLabel} Movement (this month vs last)</CardTitle>
          </CardHeader>
          <CardContent className="min-w-0">
            {movement.length === 0 ? (
              <div className="py-10 text-center text-sm text-muted-foreground">Not enough data to compare months.</div>
            ) : (
              <div className="max-w-full overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{groupLabel}</TableHead>
                      <TableHead className="text-right">Last</TableHead>
                      <TableHead className="text-right">This</TableHead>
                      <TableHead className="text-right">Change</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movement.map((c) => (
                      <TableRow key={c.name}>
                        <TableCell className="max-w-[140px] truncate font-medium">{c.name}</TableCell>
                        <TableCell className="whitespace-nowrap text-right tabular-nums">{formatINR(c.previous)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold tabular-nums">
                          {formatINR(c.current)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <Badge variant={c.delta > 0 ? "destructive" : "secondary"}>
                            {c.delta > 0 ? "+" : ""}
                            {formatINR(c.delta)}
                            {c.pct != null ? ` (${c.pct > 0 ? "+" : ""}${c.pct.toFixed(0)}%)` : ""}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default ExpensesAnalytics;
