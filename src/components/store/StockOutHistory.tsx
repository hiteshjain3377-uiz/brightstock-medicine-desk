import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, RefreshCw, Search, PackageMinus, Hash, Wallet, Printer, Undo2, Clock, TrendingDown } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { getPresetBusinessRange } from "@/lib/business-day";
import { STOCK_OUT_REASONS } from "@/lib/inventory-expiry";
import { getUnsyncedRows } from "@/lib/offline/writes";
import { computeStockOutTotals, printStockOutSummary } from "@/lib/stock-out-print";
import { useToast } from "@/hooks/use-toast";

interface Row {
  id: string;
  item_name: string;
  quantity: number;
  reason: string;
  note: string | null;
  performed_by: string | null;
  stock_before: number | null;
  stock_after: number | null;
  unit_price: number;
  created_at: string;
  unit_cost?: number | null;
  return_type?: string | null;
  refund_amount?: number | null;
  refund_status?: string | null;
  refund_mode?: string | null;
  supplier_name?: string | null;
  refund_received_at?: string | null;
  pending?: boolean;
  batch_number?: string | null;
  expiry_date?: string | null;
  debit_note_number?: string | null;
}

const PRESETS = [
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "7days", label: "Last 7 days" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
  { key: "custom", label: "Custom range" },
];

export function StockOutHistory({ storeId, refreshKey }: { storeId: string; refreshKey: number }) {
  const cs = useCurrency(storeId);
  const { resetTime } = useStoreBusinessDay(storeId);
  const [preset, setPreset] = useState("today");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [reason, setReason] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupMissing, setSetupMissing] = useState(false);
  const { toast } = useToast();
  const [storeName, setStoreName] = useState("");
  const [storeInfo, setStoreInfo] = useState<any>(null);
  const [printMode, setPrintMode] = useState<"summary" | "detailed">(() => (localStorage.getItem(`salezy:stockout-print-mode:${storeId}`) as any) || "detailed");
  const [paper, setPaper] = useState<"58" | "80" | "a4">(() => (localStorage.getItem(`salezy:stockout-print-paper:${storeId}`) as any) || "58");
  useEffect(() => { try { localStorage.setItem(`salezy:stockout-print-mode:${storeId}`, printMode); localStorage.setItem(`salezy:stockout-print-paper:${storeId}`, paper); } catch { /* ignore */ } }, [printMode, paper, storeId]);
  useEffect(() => {
    (supabase as any).from("medico_stores").select("*").eq("id", storeId).maybeSingle().then(({ data }: any) => { setStoreName(data?.name || ""); setStoreInfo(data || null); });
  }, [storeId]);

  const range = useMemo(() => {
    if (preset === "custom") {
      if (!from || !to) return null;
      return {
        start: new Date(`${from}T00:00:00`).toISOString(),
        end: new Date(`${to}T23:59:59.999`).toISOString(),
      };
    }
    return getPresetBusinessRange(preset, resetTime);
  }, [preset, from, to, resetTime]);

  const load = async () => {
    if (!range) return;
    setLoading(true);
    const baseCols = "id, item_name, quantity, reason, note, performed_by, stock_before, stock_after, unit_price, created_at";
    const run = (cols: string) => (supabase as any)
      .from("medico_inventory_stock_outs")
      .select(cols)
      .eq("store_id", storeId)
      .gte("created_at", range.start)
      .lt("created_at", range.end)
      .order("created_at", { ascending: false })
      .limit(2000);
    let { data, error } = await run(`${baseCols}, batch_number, expiry_date, debit_note_number, unit_cost, return_type, refund_amount, refund_status, refund_mode, supplier_name, refund_received_at`);
    if (error && /column/i.test(String(error.message))) ({ data, error } = await run(baseCols));
    setSetupMissing(!!error && /does not exist|schema cache|relation/i.test(String(error.message)));

    // Include stock-outs saved on this device that haven't synced yet.
    let pending: Row[] = [];
    try {
      const local = await getUnsyncedRows(storeId, "inventory_stock_outs");
      const ids = new Set(((data as Row[]) || []).map((r) => r.id));
      pending = local
        .filter((l: any) => !ids.has(l.id))
        .map((l: any) => ({ ...(l as Row), pending: true }))
        .filter((r) => r.created_at >= range.start && r.created_at < range.end);
    } catch { /* ignore */ }

    setRows([...pending, ...(((data as Row[]) || []))].sort((a, b) => b.created_at.localeCompare(a.created_at)));
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [storeId, range?.start, range?.end, refreshKey]);

  const filtered = rows.filter((r) =>
    (reason === "all" || r.reason === reason) &&
    (!search || r.item_name.toLowerCase().includes(search.toLowerCase())),
  );

  const totalQty = filtered.reduce((s, r) => s + (Number(r.quantity) || 0), 0);
  const totals = computeStockOutTotals(filtered);
  const pendingRefunds = rows.filter((r) => r.reason === "Return" && r.refund_status === "Pending" && !r.pending);

  const markReceived = async (r: Row) => {
    let by = "";
    try { by = localStorage.getItem(`salezy:stockout-by:${storeId}`) || ""; } catch { /* ignore */ }
    const { data, error } = await (supabase as any).rpc("mark_medico_stock_out_refund_received", { _id: r.id, _store_id: storeId, _by: by || null, _mode: null });
    if (error || data?.status !== "ok") {
      toast({ title: "Couldn't update refund", description: error?.message || "Needs internet and the latest database setup.", variant: "destructive" });
      return;
    }
    toast({ title: "Refund marked as received" });
    load();
  };

  const periodLabel = preset === "custom" ? `${from} to ${to}` : (PRESETS.find((p) => p.key === preset)?.label || "") + (range ? ` · ${fmtDateSafe(range.start)}` : "");
  function fmtDateSafe(iso: string) { return new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }); }
  const doPrint = () => {
    let by = "";
    try { by = localStorage.getItem(`salezy:stockout-by:${storeId}`) || ""; } catch { /* ignore */ }
    printStockOutSummary(filtered, { storeName: storeName || "Store", store: storeInfo ? { logoUrl: storeInfo.logo_url, tagline: storeInfo.tagline, address: storeInfo.address, phone: storeInfo.phone, gstNumber: storeInfo.gst_number, drugLicenseNumber: storeInfo.drug_license_number } : undefined, periodLabel, printedBy: by, currency: cs, mode: printMode, paper });
  };

  const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  const exportExcel = () => {
    const data = filtered.map((r) => ({
      "Date": fmtDate(r.created_at),
      "Time": fmtTime(r.created_at),
      "Item": r.item_name,
      "Batch": r.batch_number || "",
      "Expiry": r.expiry_date || "",
      "Debit Note": r.debit_note_number || "",
      "Quantity": r.quantity,
      "Reason": r.reason,
      "Note": r.note || "",
      "Done By": r.performed_by || "",
      "Stock Before": r.stock_before ?? "",
      "Stock After": r.stock_after ?? "",
      "Unit Price": Number(r.unit_price) || 0,
      "Value Lost": (Number(r.quantity) || 0) * (Number(r.unit_price) || 0),
      "Unit Cost": r.unit_cost ?? "",
      "Value Lost (Cost)": r.unit_cost != null ? (Number(r.quantity) || 0) * Number(r.unit_cost) : "",
      "Vendor": r.supplier_name || "",
      "Refund Amount": r.refund_amount ?? "",
      "Refund Status": r.refund_status || "",
      "Refund Mode": r.refund_mode || "",
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws["!cols"] = [{ wch: 14 }, { wch: 10 }, { wch: 25 }, { wch: 10 }, { wch: 20 }, { wch: 30 }, { wch: 18 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Stock Out History");
    XLSX.writeFile(wb, `stock_out_history_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div className="space-y-4">
      {setupMissing && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="py-3 text-sm text-destructive">
            Stock-out history needs a one-time setup on the database. Please ask your admin to complete it.
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><PackageMinus className="w-5 h-5 text-primary" /></div>
          <div><p className="text-xl font-bold">{filtered.length}</p><p className="text-xs text-muted-foreground">Stock-outs</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Hash className="w-5 h-5 text-primary" /></div>
          <div><p className="text-xl font-bold">{totals.qty}</p><p className="text-xs text-muted-foreground">Total quantity</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center"><Wallet className="w-5 h-5 text-destructive" /></div>
          <div><p className="text-xl font-bold">{totals.costKnown ? <>{`${cs}${totals.costLost.toFixed(2)}`}{totals.costMissing && <span className="text-xs font-normal text-muted-foreground"> + Connect XPNDly</span>}</> : <span className="text-sm">Connect XPNDly</span>}</p><p className="text-xs text-muted-foreground">Value lost (cost)</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center"><Wallet className="w-5 h-5 text-destructive" /></div>
          <div><p className="text-xl font-bold">{cs}{totals.sellingLost.toFixed(2)}</p><p className="text-xs text-muted-foreground">Value lost (selling)</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center"><Undo2 className="w-5 h-5 text-primary" /></div>
          <div><p className="text-xl font-bold">{cs}{totals.recovered.toFixed(2)}</p><p className="text-xs text-muted-foreground">Money recovered</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-muted-foreground/10 flex items-center justify-center"><Clock className="w-5 h-5 text-muted-foreground" /></div>
          <div><p className="text-xl font-bold">{cs}{totals.pending.toFixed(2)}</p><p className="text-xs text-muted-foreground">Pending refunds</p></div>
        </CardContent></Card>
        <Card><CardContent className="pt-4 pb-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/10 flex items-center justify-center"><TrendingDown className="w-5 h-5 text-destructive" /></div>
          <div><p className="text-xl font-bold">{cs}{totals.netLoss.toFixed(2)}</p><p className="text-xs text-muted-foreground">Net loss</p></div>
        </CardContent></Card>
      </div>

      {pendingRefunds.length > 0 && (
        <Card>
          <CardContent className="pt-4 space-y-2">
            <p className="text-sm font-semibold">Pending refunds ({pendingRefunds.length})</p>
            {pendingRefunds.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b last:border-0 py-2 text-sm">
                <span>{fmtDate(r.created_at)} · {r.item_name} x{r.quantity}{r.supplier_name ? ` · ${r.supplier_name}` : ""}</span>
                <span className="flex items-center gap-2"><span className="font-semibold">{cs}{(Number(r.refund_amount) || 0).toFixed(2)}</span>
                  {!r.batch_number && <Button size="sm" variant="outline" onClick={() => markReceived(r)}>Mark received</Button>}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-4 space-y-4">
          <div className="flex flex-col md:flex-row gap-2 md:items-center">
            <Select value={preset} onValueChange={setPreset}>
              <SelectTrigger className="md:w-40"><SelectValue /></SelectTrigger>
              <SelectContent>{PRESETS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent>
            </Select>
            {preset === "custom" && (
              <div className="flex gap-2">
                <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="md:w-40" />
                <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="md:w-40" />
              </div>
            )}
            <Select value={reason} onValueChange={setReason}>
              <SelectTrigger className="md:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All reasons</SelectItem>
                {STOCK_OUT_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Search item..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={load}><RefreshCw className="w-4 h-4 mr-1" /> Refresh</Button>
              <Select value={printMode} onValueChange={(v) => setPrintMode(v as any)}>
                <SelectTrigger className="h-9 w-28"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="summary">Summary</SelectItem><SelectItem value="detailed">Detailed</SelectItem></SelectContent>
              </Select>
              <Select value={paper} onValueChange={(v) => setPaper(v as any)}>
                <SelectTrigger className="h-9 w-24"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="58">58 mm</SelectItem><SelectItem value="80">80 mm</SelectItem><SelectItem value="a4">A4</SelectItem></SelectContent>
              </Select>
              <Button variant="outline" size="sm" onClick={doPrint}><Printer className="w-4 h-4 mr-1" /> Print Summary</Button>
              <Button variant="outline" size="sm" onClick={exportExcel} disabled={filtered.length === 0}><Download className="w-4 h-4 mr-1" /> Export</Button>
            </div>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">Loading...</div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">No stock-outs in this period.</div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead>Done by</TableHead>
                    <TableHead className="text-center">Stock (before → after)</TableHead>
                    <TableHead>Refund</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{fmtDate(r.created_at)}</TableCell>
                      <TableCell className="whitespace-nowrap">{fmtTime(r.created_at)}</TableCell>
                      <TableCell className="font-medium">
                        {r.item_name}
                        {r.batch_number && <span className="block text-xs text-muted-foreground">Batch {r.batch_number} · {r.expiry_date}</span>}
                        {r.debit_note_number && <span className="block text-xs text-muted-foreground">{r.debit_note_number}</span>}
                        {r.pending && <Badge variant="outline" className="ml-2 text-[10px]">Not synced</Badge>}
                      </TableCell>
                      <TableCell className="text-right font-semibold">{r.quantity}</TableCell>
                      <TableCell><Badge variant={r.reason === "Expired" ? "destructive" : "secondary"} className="text-xs">{r.reason}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[220px]">{r.note || "—"}</TableCell>
                      <TableCell className="text-sm">{r.performed_by || "—"}</TableCell>
                      <TableCell className="text-center text-sm whitespace-nowrap">{r.stock_before ?? "—"} → {r.stock_after ?? "—"}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{r.reason === "Return" && r.refund_amount != null ? <>{cs}{Number(r.refund_amount).toFixed(2)} <Badge variant={r.refund_status === "Pending" ? "outline" : "secondary"} className="ml-1 text-[10px]">{r.refund_status || "Received"}</Badge>{r.supplier_name && <div className="text-muted-foreground">{r.supplier_name}</div>}</> : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
