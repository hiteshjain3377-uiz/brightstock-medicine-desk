import { useCallback, useEffect, useMemo, useState } from "react";
import { Banknote, CreditCard, FileSpreadsheet, History, IndianRupee, Loader2, NotebookPen, RefreshCw, RotateCcw, Smartphone, Wallet } from "lucide-react";
import * as XLSX from "xlsx";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { getPresetBusinessRange, getBusinessDayRange, shiftBusinessDate } from "@/lib/business-day";
import { summarizeCashRegisterSales } from "@/lib/report-calculations";
import { fetchCounterExpenses } from "@/lib/counter-expenses";
import { DatePresetDropdown } from "./DatePresetDropdown";
import { CashHistoryReport } from "./CashHistoryReport";
import { cn } from "@/lib/utils";

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7days", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
];

/** Pharmacy cash register: reads bills through the store's own adapter (Local file on desktop/phone). */
export function CashRegisterReport({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const { symbol } = useCurrency(storeId) as any;
  const cur = symbol || "₹";
  const { resetTime, businessDate, loaded } = useStoreBusinessDay(storeId);
  const [preset, setPreset] = useState("today");
  const [custom, setCustom] = useState<{ from: Date; to: Date } | null>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [dues, setDues] = useState({ amount: 0, count: 0 });
  const [cashExpenses, setCashExpenses] = useState(0);
  const [loading, setLoading] = useState(true);
  const [opening, setOpening] = useState("");
  const [actual, setActual] = useState("");
  const [saving, setSaving] = useState(false);
  const [closedAt, setClosedAt] = useState<string | null>(null);

  const range = useMemo(() => {
    if (preset === "custom" && custom) {
      const f = custom.from.toLocaleDateString("en-CA");
      const t = custom.to.toLocaleDateString("en-CA");
      const tz = resetTime || "00:00";
      return { start: getBusinessDayRange(f, null, null, tz).start, end: getBusinessDayRange(t, null, null, tz).end, from: f, to: t };
    }
    const r = getPresetBusinessRange(preset, resetTime);
    const days = preset === "yesterday" ? -1 : 0;
    const to = shiftBusinessDate(businessDate, days);
    const from = preset === "7days" ? shiftBusinessDate(businessDate, -6) : preset === "month" ? `${businessDate.slice(0, 7)}-01` : preset === "year" ? `${businessDate.slice(0, 4)}-01-01` : to;
    return { ...r, from, to };
  }, [preset, custom, resetTime, businessDate]);

  const singleDay = range.from === range.to;

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const { data, error } = await (supabase as any).from("medico_orders").select("*")
        .eq("store_id", storeId).gte("created_at", range.start).lt("created_at", range.end);
      if (error) throw error;
      const rows = data || [];
      setOrders(rows);
      const due = rows.filter((o: any) => o.status !== "deleted" && Number(o.due_amount) > 0);
      setDues({ amount: due.reduce((s: number, o: any) => s + Number(o.due_amount || 0), 0), count: due.length });
      const exp = await fetchCounterExpenses({ storeId, fromDate: range.from, toDate: range.to }).catch(() => []);
      setCashExpenses((exp as any[]).reduce((s: number, e: any) => s + Number(e.amount || 0), 0));
      if (singleDay) {
        const { data: reg } = await (supabase as any).from("medico_cash_register").select("*").eq("store_id", storeId).eq("date", range.from);
        const row = (reg || []).find((r: any) => !r.counter_name) || null;
        setOpening(row ? String(row.opening_balance ?? "") : "");
        setActual(row?.actual_cash != null ? String(row.actual_cash) : "");
        setClosedAt(row?.closed_at || null);
      }
    } catch (e: any) {
      toast({ title: "Couldn't load cash register", description: e?.message, variant: "destructive" });
    } finally { setLoading(false); }
  }, [storeId, range.start, range.end, range.from, range.to, singleDay, toast]);

  useEffect(() => { if (loaded) void load(); }, [loaded, load]);

  const s = useMemo(() => summarizeCashRegisterSales(orders).summary, [orders]);
  const money = (n: number) => `${cur}${Math.round(n * 100) / 100 === Math.round(n) ? Math.round(n).toLocaleString("en-IN") : n.toFixed(2)}`;
  const expected = (Number(opening) || 0) + s.cashSales - cashExpenses - s.refundTotal;
  const difference = actual === "" ? null : (Number(actual) || 0) - expected;

  const saveClosing = async () => {
    setSaving(true);
    const payload = {
      store_id: storeId, date: range.from, opening_balance: Number(opening) || 0,
      cash_sales: s.cashSales, upi_sales: s.upiSales, card_sales: s.cardSales,
      cash_expenses: cashExpenses, actual_cash: actual === "" ? null : Number(actual) || 0,
      difference: difference, closed_at: actual === "" ? null : new Date().toISOString(),
    };
    try {
      const { data: existing } = await (supabase as any).from("medico_cash_register").select("id, counter_name").eq("store_id", storeId).eq("date", range.from);
      const row = (existing || []).find((r: any) => !r.counter_name);
      const res = row
        ? await (supabase as any).from("medico_cash_register").update(payload).eq("id", row.id)
        : await (supabase as any).from("medico_cash_register").insert(payload);
      if (res.error) throw res.error;
      setClosedAt(payload.closed_at);
      toast({ title: actual === "" ? "Opening cash saved" : "Day closed", description: "Saved in this store's records." });
    } catch (e: any) {
      toast({ title: "Couldn't save", description: e?.message, variant: "destructive" });
    } finally { setSaving(false); }
  };

  const exportExcel = () => {
    const rows = [
      { Item: "Period", Value: `${range.from} to ${range.to}` },
      { Item: "Total sales", Value: s.totalSales }, { Item: "Bills", Value: s.totalOrders },
      { Item: "Cash", Value: s.cashSales }, { Item: "UPI", Value: s.upiSales }, { Item: "Card", Value: s.cardSales },
      { Item: "Dues (Khata)", Value: dues.amount }, { Item: "Refunds", Value: s.refundTotal },
      { Item: "Tax collected", Value: s.taxCollected }, { Item: "Discounts given", Value: s.discountsGiven },
      { Item: "Cash expenses", Value: cashExpenses },
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Cash Register");
    XLSX.writeFile(wb, `cash-register-${range.from}_${range.to}.xlsx`);
  };

  const cards = [
    { label: "Total Sales", value: s.totalSales, count: s.totalOrders, icon: IndianRupee, tone: "text-foreground" },
    { label: "Cash Sales", value: s.cashSales, count: s.cashOrderCount, icon: Banknote, tone: "text-emerald-600" },
    { label: "UPI Sales", value: s.upiSales, count: s.upiOrderCount, icon: Smartphone, tone: "text-blue-600" },
    { label: "Card Sales", value: s.cardSales, count: s.cardOrderCount, icon: CreditCard, tone: "text-violet-600" },
    { label: "Dues (Khata)", value: dues.amount, count: dues.count, icon: NotebookPen, tone: "text-rose-600" },
    { label: "Refunds", value: s.refundTotal, count: s.refundCount, icon: RotateCcw, tone: "text-amber-600" },
  ];
  const methods = [
    { label: "Cash", value: s.cashSales, count: s.cashOrderCount, icon: Wallet, bg: "bg-emerald-50 dark:bg-emerald-950/30" },
    { label: "UPI", value: s.upiSales, count: s.upiOrderCount, icon: Smartphone, bg: "bg-blue-50 dark:bg-blue-950/30" },
    { label: "Card", value: s.cardSales, count: s.cardOrderCount, icon: CreditCard, bg: "bg-violet-50 dark:bg-violet-950/30" },
  ];
  const activeLabel = preset === "custom" && custom ? `${range.from} – ${range.to}` : PRESETS.find(p => p.key === preset)?.label || "Today";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Cash Register Report</h1>
        <p className="text-sm text-muted-foreground">Daily closing and payment breakdown</p>
      </div>
      <Tabs defaultValue="register">
        <TabsList className={PILL_TABS_LIST + " grid max-w-md grid-cols-2"}>
          <TabsTrigger value="register" className={PILL_TAB_TRIGGER + " items-center gap-2"}><IndianRupee className="h-4 w-4" />Cash Register</TabsTrigger>
          <TabsTrigger value="history" className={PILL_TAB_TRIGGER + " items-center gap-2"}><History className="h-4 w-4" />History</TabsTrigger>
        </TabsList>
        <TabsContent value="register" className="mt-4 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <DatePresetDropdown options={PRESETS} activeKey={preset} triggerLabel={activeLabel} onSelect={(k) => { setPreset(k); setCustom(null); }}
              custom={{ from: custom?.from || new Date(), to: custom?.to || new Date(), onApply: (from, to) => { setCustom({ from, to }); setPreset("custom"); } }} className="w-full sm:w-56" />
            <div className="flex gap-2">
              <Button onClick={exportExcel}><FileSpreadsheet className="mr-2 h-4 w-4" />Export Excel</Button>
              <Button variant="outline" onClick={() => void load()} disabled={loading}><RefreshCw className={cn("mr-2 h-4 w-4", loading && "animate-spin")} />Refresh</Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
            {cards.map(c => (
              <Card key={c.label}><CardContent className="p-4">
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground"><c.icon className="h-4 w-4" />{c.label}</div>
                <div className={cn("mt-1 text-2xl font-bold", c.tone)}>{money(c.value)}</div>
                <div className="text-xs text-muted-foreground">{c.count} bills</div>
              </CardContent></Card>
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-lg">Payment Method Breakdown</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {methods.map(m => (
                  <div key={m.label} className={cn("flex items-center justify-between rounded-lg p-3", m.bg)}>
                    <div className="flex items-center gap-3"><m.icon className="h-5 w-5" /><div><div className="font-medium">{m.label}</div><div className="text-xs text-muted-foreground">{m.count} bills</div></div></div>
                    <div className="text-lg font-bold">{money(m.value)}</div>
                  </div>
                ))}
                <Separator />
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Tax Collected</span><span>{cur}{s.taxCollected.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Discounts Given</span><span className="text-destructive">-{cur}{s.discountsGiven.toFixed(2)}</span></div>
                <div className="flex justify-between text-sm"><span className="text-muted-foreground">Cash Expenses</span><span className="text-destructive">-{cur}{cashExpenses.toFixed(2)}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-lg">Day Closing</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                {!singleDay ? (
                  <p className="text-sm text-muted-foreground">Pick a single day to enter opening cash and close the register.</p>
                ) : (<>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5"><Label htmlFor="cr-opening">Opening cash</Label><Input id="cr-opening" type="number" inputMode="decimal" value={opening} onChange={e => setOpening(e.target.value)} placeholder="0" /></div>
                    <div className="space-y-1.5"><Label htmlFor="cr-actual">Cash counted in drawer</Label><Input id="cr-actual" type="number" inputMode="decimal" value={actual} onChange={e => setActual(e.target.value)} placeholder="Enter at closing" /></div>
                  </div>
                  <div className="space-y-1.5 rounded-lg bg-muted p-3 text-sm">
                    <div className="flex justify-between"><span>Opening + cash sales</span><span>{money((Number(opening) || 0) + s.cashSales)}</span></div>
                    <div className="flex justify-between"><span>Less expenses and refunds</span><span>-{money(cashExpenses + s.refundTotal)}</span></div>
                    <div className="flex justify-between font-semibold"><span>Expected cash</span><span>{money(expected)}</span></div>
                    {difference !== null && <div className={cn("flex justify-between font-semibold", difference < 0 ? "text-destructive" : "text-emerald-600")}><span>Difference</span><span>{difference >= 0 ? "+" : "-"}{money(Math.abs(difference))}</span></div>}
                  </div>
                  <Button className="w-full" onClick={saveClosing} disabled={saving}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{actual === "" ? "Save opening cash" : "Close day"}</Button>
                  {closedAt && <p className="text-center text-xs text-muted-foreground">Closed at {new Date(closedAt).toLocaleString("en-IN")}</p>}
                </>)}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="history" className="mt-4"><CashHistoryReport storeId={storeId} /></TabsContent>
      </Tabs>
    </div>
  );
}
