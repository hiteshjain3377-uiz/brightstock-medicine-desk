import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { supabase } from "@/lib/supabase";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, Plus, Printer, Search, Undo2, Hash, Wallet, PackageCheck } from "lucide-react";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { getPresetBusinessRange } from "@/lib/business-day";
import { RETURN_REASONS, REFUND_MODES } from "@/lib/customer-returns";
import { CustomerReturnDialog } from "./CustomerReturnDialog";

const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!),
  );

const PRESETS = [
  { key: "today", label: "Today" }, { key: "yesterday", label: "Yesterday" }, { key: "7days", label: "Last 7 days" },
  { key: "month", label: "This month" }, { key: "year", label: "This year" }, { key: "custom", label: "Custom range" },
];

export function CustomerReturnsTab({ storeId, onChanged }: { storeId: string; onChanged?: () => void }) {
  const cs = useCurrency(storeId);
  const { resetTime } = useStoreBusinessDay(storeId);
  const [preset, setPreset] = useState("today");
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [reason, setReason] = useState("all"); const [mode, setMode] = useState("all"); const [cond, setCond] = useState("all");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupMissing, setSetupMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [storeName, setStoreName] = useState("");

  useEffect(() => { (supabase as any).from("medico_stores").select("name").eq("id", storeId).maybeSingle().then(({ data }: any) => setStoreName(data?.name || "")); }, [storeId]);

  const range = useMemo(() => {
    if (preset === "custom") { if (!from || !to) return null; return { start: new Date(`${from}T00:00:00`).toISOString(), end: new Date(`${to}T23:59:59.999`).toISOString() }; }
    return getPresetBusinessRange(preset, resetTime);
  }, [preset, from, to, resetTime]);

  const load = async () => {
    if (!range) return;
    setLoading(true);
    const { data, error } = await (supabase as any).from("medico_customer_returns").select("*").eq("store_id", storeId).gte("created_at", range.start).lt("created_at", range.end).order("created_at", { ascending: false }).limit(2000);
    setSetupMissing(!!error && /does not exist|schema cache|relation/i.test(String(error.message)));
    setRows(data || []); setLoading(false);
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [storeId, range?.start, range?.end]);

  const q = search.toLowerCase();
  const filtered = rows.filter((r) => (reason === "all" || r.reason === reason) && (mode === "all" || r.refund_mode === mode)
    && (cond === "all" || (cond === "restocked" ? r.restocked : !r.restocked))
    && (!q || [r.item_name, r.order_number, r.customer_phone, r.customer_name, r.credit_note_number].some((v) => (v || "").toLowerCase().includes(q))));

  const groups = new Set(filtered.map((r) => r.return_group_id || r.id)).size;
  const units = filtered.reduce((s, r) => s + Number(r.quantity || 0), 0);
  const refunded = filtered.reduce((s, r) => s + Number(r.refund_amount || 0), 0);
  const restocked = filtered.filter((r) => r.restocked).reduce((s, r) => s + Number(r.quantity || 0), 0);
  const fmt = (n: number) => `${cs}${n.toFixed(2)}`;

  const exportXlsx = () => {
    const ws = XLSX.utils.json_to_sheet(filtered.map((r) => ({ Date: new Date(r.created_at).toLocaleString("en-IN"), "Credit Note": r.credit_note_number, Bill: r.order_number || "", Item: r.item_name, Qty: r.quantity, Condition: r.restocked ? "Back in stock" : "Thrown away", Reason: r.reason, Refund: r.refund_amount, "Refund Mode": r.refund_mode, Customer: r.customer_name || "", Phone: r.customer_phone || "", By: r.performed_by || "", Note: r.note || "" })));
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, "Customer Returns"); XLSX.writeFile(wb, "customer-returns.xlsx");
  };

  const printSlip = (r: any) => {
    const items = rows.filter((x) => (x.return_group_id || x.id) === (r.return_group_id || r.id));
    const total = items.reduce((s, x) => s + Number(x.refund_amount || 0), 0);
    const w = window.open("", "_blank", "width=400,height=600"); if (!w) return;
    w.document.write(`<html><head><title>${escapeHtml(r.credit_note_number || "Return")}</title><style>@page{size:80mm auto;margin:4mm}body{font-family:monospace;font-size:13px;font-weight:600}.c{text-align:center}.r{display:flex;justify-content:space-between}hr{border:none;border-top:1px dashed #000;margin:6px 0}</style></head><body>
      <div class="c"><b style="font-size:16px">${escapeHtml(storeName)}</b><br/>CUSTOMER RETURN</div><hr/>
      <div class="r"><span>Credit Note</span><span>${escapeHtml(r.credit_note_number || "-")}</span></div>
      <div class="r"><span>Date</span><span>${escapeHtml(new Date(r.created_at).toLocaleString("en-IN"))}</span></div>
      ${r.order_number ? `<div class="r"><span>Bill</span><span>${escapeHtml(r.order_number)}</span></div>` : ""}
      ${r.customer_name || r.customer_phone ? `<div class="r"><span>Customer</span><span>${escapeHtml(r.customer_name || "")} ${escapeHtml(r.customer_phone || "")}</span></div>` : ""}<hr/>
      ${items.map((x) => `<div class="r"><span>${escapeHtml(x.item_name)} × ${escapeHtml(x.quantity)}</span><span>${escapeHtml(fmt(Number(x.refund_amount)))}</span></div><div style="font-size:11px">${escapeHtml(x.reason)} · ${x.restocked ? "Back in stock" : "Thrown away"}</div>`).join("")}<hr/>
      <div class="r"><b>Total refunded</b><b>${escapeHtml(fmt(total))}</b></div>
      <div class="r"><span>Refund mode</span><span>${escapeHtml(r.refund_mode)}</span></div>
      ${r.performed_by ? `<div class="r"><span>Processed by</span><span>${escapeHtml(r.performed_by)}</span></div>` : ""}<hr/>
      <div class="c">Customer signature: ____________</div>
      <script>window.onload=()=>{window.print();}</script></body></html>`);
    w.document.close();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <p className="text-sm text-muted-foreground">Items customers bring back. Kept separate from Stock Out History.</p>
        <div className="flex gap-2 w-full lg:w-auto [&>button]:flex-1 lg:[&>button]:flex-none">
          <Button size="sm" className="h-9 w-full lg:w-auto" onClick={exportXlsx} disabled={!filtered.length}><Download className="w-4 h-4 mr-1" />Export Excel</Button>
          <Button onClick={() => setOpen(true)}><Plus className="w-4 h-4 mr-1" />New Return</Button>
        </div>
      </div>

      {setupMissing && <Card className="border-destructive/40"><CardContent className="py-3 text-sm">Customer returns need a one-time database setup before they can be saved.</CardContent></Card>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[{ i: Undo2, l: "Returns", v: groups }, { i: Hash, l: "Units returned", v: units }, { i: Wallet, l: "Total refunded", v: fmt(refunded) }, { i: PackageCheck, l: "Restocked / Thrown away", v: `${restocked} / ${units - restocked}` }].map((c) => (
          <Card key={c.l}><CardContent className="pt-4 pb-4 flex items-center gap-3"><div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center"><c.i className="w-4 h-4 text-primary" /></div><div><p className="text-lg font-bold">{c.v}</p><p className="text-xs text-muted-foreground">{c.l}</p></div></CardContent></Card>
        ))}
      </div>

      <Card><CardContent className="pt-4 grid grid-cols-1 md:grid-cols-5 gap-2">
        <div className="relative md:col-span-2"><Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Item, bill, phone, credit note…" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <Select value={preset} onValueChange={setPreset}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{PRESETS.map((p) => <SelectItem key={p.key} value={p.key}>{p.label}</SelectItem>)}</SelectContent></Select>
        <Select value={reason} onValueChange={setReason}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All reasons</SelectItem>{RETURN_REASONS.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
        <div className="grid grid-cols-2 gap-2">
          <Select value={mode} onValueChange={setMode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All modes</SelectItem>{REFUND_MODES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent></Select>
          <Select value={cond} onValueChange={setCond}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Any condition</SelectItem><SelectItem value="restocked">Back in stock</SelectItem><SelectItem value="discarded">Thrown away</SelectItem></SelectContent></Select>
        </div>
        {preset === "custom" && <><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></>}
      </CardContent></Card>

      <Card><CardContent className="p-0 overflow-x-auto">
        <Table>
          <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Item</TableHead><TableHead>Qty</TableHead><TableHead>Condition</TableHead><TableHead>Reason</TableHead><TableHead>Refund</TableHead><TableHead>Bill</TableHead><TableHead>Customer</TableHead><TableHead className="text-right">Slip</TableHead></TableRow></TableHeader>
          <TableBody>
            {loading ? <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">Loading…</TableCell></TableRow>
              : !filtered.length ? <TableRow><TableCell colSpan={9} className="text-center py-8 text-muted-foreground">No customer returns in this period.</TableCell></TableRow>
              : filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="text-xs whitespace-nowrap">{new Date(r.created_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" })}</TableCell>
                  <TableCell className="font-medium">{r.item_name}</TableCell>
                  <TableCell>{Number(r.quantity)}</TableCell>
                  <TableCell><Badge variant={r.restocked ? "secondary" : "outline"}>{r.restocked ? "Back in stock" : "Thrown away"}</Badge></TableCell>
                  <TableCell className="text-xs">{r.reason}</TableCell>
                  <TableCell className="whitespace-nowrap">{fmt(Number(r.refund_amount || 0))}<div className="text-[11px] text-muted-foreground">{r.refund_mode}</div></TableCell>
                  <TableCell className="text-xs">{r.order_number || "—"}</TableCell>
                  <TableCell className="text-xs">{r.customer_name || ""}{r.customer_phone ? <div className="text-muted-foreground">{r.customer_phone}</div> : null}</TableCell>
                  <TableCell className="text-right"><Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => printSlip(r)}><Printer className="w-4 h-4" /></Button></TableCell>
                </TableRow>
              ))}
          </TableBody>
        </Table>
      </CardContent></Card>

      <CustomerReturnDialog storeId={storeId} open={open} onOpenChange={setOpen} onSaved={() => { load(); onChanged?.(); }} />
    </div>
  );
}
