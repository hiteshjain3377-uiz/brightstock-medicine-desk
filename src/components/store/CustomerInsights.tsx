import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CalendarCheck, Activity, CalendarDays, UserPlus, Repeat, UserX, TrendingUp, MessageCircle, Users } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { isNameKey } from "@/lib/customer-name-key";

export interface InsightCustomer {
  name: string;
  phone: string;
  total_orders: number;
  last_visit_at?: string | null;
  first_visit_at?: string | null;
  last_reminded_at?: string | null;
}

export interface VisitEntry {
  key: string;
  at: string;
}

interface Props {
  customers: InsightCustomer[];
  visits: VisitEntry[];
  onRemind: (customer: InsightCustomer) => void;
}

const DAY = 86400000;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const monthKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}`;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const PRIMARY = "hsl(var(--primary))";
const MUTED = "hsl(var(--muted-foreground))";

export const CustomerInsights = ({ customers, visits, onRemind }: Props) => {
  const [daysFilter, setDaysFilter] = useState("30");

  const stats = useMemo(() => {
    const now = new Date();
    const today = startOfDay(now);
    const thisMonth = monthKey(now);
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = monthKey(lastMonthDate);

    const sets = {
      today: new Set<string>(),
      week: new Set<string>(),
      month: new Set<string>(),
      lastMonth: new Set<string>(),
    };
    const firstVisit = new Map<string, number>();
    visits.forEach((v) => {
      const t = new Date(v.at).getTime();
      if (isNaN(t)) return;
      const prev = firstVisit.get(v.key);
      if (prev === undefined || t < prev) firstVisit.set(v.key, t);
      const d = new Date(t);
      if (startOfDay(d) === today) sets.today.add(v.key);
      if (t >= today - 6 * DAY) sets.week.add(v.key);
      const mk = monthKey(d);
      if (mk === thisMonth) sets.month.add(v.key);
      if (mk === lastMonth) sets.lastMonth.add(v.key);
    });

    let newThisMonth = 0;
    let returningThisMonth = 0;
    sets.month.forEach((k) => {
      const f = firstVisit.get(k);
      if (f !== undefined && monthKey(new Date(f)) === thisMonth) newThisMonth += 1;
      else returningThisMonth += 1;
    });

    const notVisited30 = customers.filter((c) => c.last_visit_at && now.getTime() - new Date(c.last_visit_at).getTime() >= 30 * DAY).length;
    const withVisits = customers.filter((c) => c.total_orders > 0);
    const avgVisits = withVisits.length ? withVisits.reduce((s, c) => s + c.total_orders, 0) / withVisits.length : 0;

    // Monthly series (last 6 months)
    const months: { label: string; visited: number; New: number; Returning: number }[] = [];
    for (let i = 5; i >= 0; i--) {
      const md = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mk = monthKey(md);
      const set = new Set<string>();
      visits.forEach((v) => {
        if (monthKey(new Date(v.at)) === mk) set.add(v.key);
      });
      let nw = 0;
      let rt = 0;
      set.forEach((k) => {
        const f = firstVisit.get(k);
        if (f !== undefined && monthKey(new Date(f)) === mk) nw += 1;
        else rt += 1;
      });
      months.push({
        label: md.toLocaleString("en-US", { month: "short" }) + " " + String(md.getFullYear()).slice(2),
        visited: set.size,
        New: nw,
        Returning: rt,
      });
    }

    // Bills by weekday (last 90 days)
    const weekdayCounts = WEEKDAYS.map((label) => ({ label, bills: 0 }));
    visits.forEach((v) => {
      const t = new Date(v.at).getTime();
      if (!isNaN(t) && now.getTime() - t <= 90 * DAY) weekdayCounts[new Date(t).getDay()].bills += 1;
    });

    const change = sets.lastMonth.size > 0
      ? Math.round(((sets.month.size - sets.lastMonth.size) / sets.lastMonth.size) * 100)
      : null;

    return {
      today: sets.today.size,
      week: sets.week.size,
      month: sets.month.size,
      lastMonth: sets.lastMonth.size,
      newThisMonth,
      returningThisMonth,
      notVisited30,
      avgVisits,
      months,
      weekdayCounts,
      change,
    };
  }, [customers, visits]);

  const days = Number(daysFilter);
  const lapsed = useMemo(() => {
    const now = Date.now();
    return customers
      .filter((c) => c.last_visit_at)
      .map((c) => ({ c, ago: Math.floor((now - new Date(c.last_visit_at as string).getTime()) / DAY) }))
      .filter((x) => x.ago >= days)
      .sort((a, b) => b.ago - a.ago);
  }, [customers, days]);

  const countFor = (n: number) => {
    const now = Date.now();
    return customers.filter((c) => c.last_visit_at && Math.floor((now - new Date(c.last_visit_at).getTime()) / DAY) >= n).length;
  };

  const kpis = [
    { label: "Visited Today", value: stats.today, icon: CalendarCheck },
    { label: "Visited Last 7 Days", value: stats.week, icon: Activity },
    { label: "Visited This Month", value: stats.month, icon: CalendarDays },
    { label: "Visited Last Month", value: stats.lastMonth, icon: CalendarDays },
    { label: "New This Month", value: stats.newThisMonth, icon: UserPlus },
    { label: "Returning This Month", value: stats.returningThisMonth, icon: Repeat },
    { label: "Not Visited in 30+ Days", value: stats.notVisited30, icon: UserX },
    { label: "Avg Visits / Customer", value: stats.avgVisits.toFixed(1), icon: TrendingUp },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Card key={k.label}>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-lg bg-primary/10 flex items-center justify-center">
                  <k.icon className="w-5 h-5 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-base sm:text-xl lg:text-2xl font-bold leading-tight">{k.value}</p>
                  <p className="text-xs text-muted-foreground">{k.label}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Users className="w-3.5 h-3.5" />
        {customers.length} customers overall
        {stats.change !== null && ` · ${stats.change > 0 ? "+" : ""}${stats.change}% visitors this month vs last month`}
      </p>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <CardTitle className="text-lg">Customers Who Haven't Visited</CardTitle>
          <Select value={daysFilter} onValueChange={setDaysFilter}>
            <SelectTrigger className="w-full sm:w-[240px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[15, 30, 45, 60].map((n) => (
                <SelectItem key={n} value={String(n)}>Last visit {n}+ days ago ({countFor(n)})</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          {lapsed.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground text-sm">No customers in this range</div>
          ) : (
            <div className="overflow-x-auto max-h-[480px] overflow-y-auto">
              <Table className="text-xs [&_th]:whitespace-nowrap [&_td]:whitespace-nowrap">
                <TableHeader>
                  <TableRow>
                    <TableHead>Customer</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead className="text-center">Bills</TableHead>
                    <TableHead className="text-center">Last Visit</TableHead>
                    <TableHead className="text-center">Days Ago</TableHead>
                    <TableHead className="text-center">Last Reminded</TableHead>
                    <TableHead className="text-center">Reminder</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {lapsed.map(({ c, ago }) => (
                    <TableRow key={c.phone}>
                      <TableCell className="font-medium">{c.name}</TableCell>
                      <TableCell>{isNameKey(c.phone) ? <span className="text-muted-foreground">No phone</span> : c.phone}</TableCell>
                      <TableCell className="text-center">{c.total_orders}</TableCell>
                      <TableCell className="text-center">{new Date(c.last_visit_at as string).toLocaleDateString()}</TableCell>
                      <TableCell className="text-center">{ago}d</TableCell>
                      <TableCell className="text-center">
                        {c.last_reminded_at ? new Date(c.last_reminded_at).toLocaleDateString() : "—"}
                      </TableCell>
                      <TableCell className="text-center">
                        <Button size="sm" variant="outline" className="h-7 gap-1" disabled={isNameKey(c.phone)} onClick={() => onRemind(c)}>
                          <MessageCircle className="w-3 h-3" /> Remind
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader><CardTitle className="text-lg">Customers Visited per Month</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.months}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="visited" name="Customers" fill={PRIMARY} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-lg">New vs Returning Customers</CardTitle></CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.months}>
                  <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="New" stackId="a" fill={PRIMARY} />
                  <Bar dataKey="Returning" stackId="a" fill={MUTED} radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Customer Bills by Weekday (last 90 days)</CardTitle></CardHeader>
        <CardContent>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.weekdayCounts}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="bills" name="Bills" fill={PRIMARY} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
