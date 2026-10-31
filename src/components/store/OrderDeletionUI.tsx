import { useCallback, useEffect, useState } from "react";
import { Bell, Eye, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import { deletionAction, type OrderDeletion, type DeletionAccess } from "@/lib/order-deletion";
import { type DeletionMode } from "@/lib/order-deletion-access";

const AuditLine = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm">
    <span className="text-muted-foreground">{label}</span>
    <span className="min-w-0 break-words text-right">{value}</span>
  </div>
);

const deletionBadge = (status: OrderDeletion["status"]) => (
  <Badge variant={status === "approved" ? "destructive" : status === "pending" ? "secondary" : "outline"}>
    {status === "approved" ? "DELETED" : status.toUpperCase()}
  </Badge>
);

export function DeleteOrderDialog({ order, storeId, mode, counterName, onClose, onDone }: {
  order: { id: string; order_number: string; total_amount: number } | null;
  storeId: string; mode: DeletionMode; counterName?: string; onClose: () => void; onDone: () => void;
}) {
  const [reason, setReason] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const currency = useCurrency(storeId);
  useEffect(() => { setReason(""); setPassword(""); }, [order?.id]);
  const submit = async () => {
    if (!order || busy) return;
    setBusy(true);
    try {
      await deletionAction({ storeId, mode, password, counterName }, mode === "admin" ? "delete" : "request", { order_id: order.id, reason });
      toast({ title: mode === "admin" ? "Order deleted" : "Deletion request sent to admin" });
      onDone(); onClose();
    } catch (e) { toast({ title: "Could not complete deletion", description: e instanceof Error ? e.message : "Please try again", variant: "destructive" }); }
    finally { setBusy(false); }
  };
  return <Dialog open={Boolean(order)} onOpenChange={o => { if (!o && !busy) onClose(); }}>
    <DialogContent className="max-w-md max-h-[90dvh] overflow-y-auto">
      <DialogHeader><DialogTitle>{mode === "admin" ? "Delete order" : "Request order deletion"} #{order?.order_number}</DialogTitle>
        <DialogDescription>{mode === "admin" ? "The original bill stays in Deleted Orders. Collected payments remain refunds owed; no refund is sent automatically." : "The order stays active until the store admin approves."}</DialogDescription></DialogHeader>
      <p className="text-sm">Amount: <b>{currency}{Number(order?.total_amount || 0).toFixed(2)}</b></p>
      <Textarea aria-label="Deletion reason" placeholder="Reason for deleting (required)" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} />
      <Input type="password" autoComplete="current-password" aria-label={mode === "admin" ? "Store admin password" : "Counter password"} placeholder={mode === "admin" ? "Store admin password" : "Counter password"} value={password} onChange={e => setPassword(e.target.value)} />
      <DialogFooter><Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button variant="destructive" disabled={busy || !reason.trim() || !password} onClick={submit}>{busy ? "Saving…" : mode === "admin" ? "Delete order" : "Send request"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}

export function DeletedOrdersHistory({ storeId, mode = "admin", counterName, onChanged, compact = false, onPendingCount }: {
  storeId: string; mode?: DeletionMode; counterName?: string; onChanged?: () => void;
  compact?: boolean; onPendingCount?: (count: number) => void;
}) {
  const [password, setPassword] = useState("");
  const [access, setAccess] = useState<DeletionAccess | null>(null);
  const [rows, setRows] = useState<OrderDeletion[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<OrderDeletion | null>(null);
  const currency = useCurrency(storeId);
  const { toast } = useToast();
  const reload = useCallback(async (a: DeletionAccess) => {
    try {
      const next: OrderDeletion[] = await deletionAction(a, "list") || [];
      setRows(next); setError("");
      if (a.mode === "counter") for (const row of next.filter(r => r.status !== "pending" && !r.counter_seen)) {
        toast({ title: row.status === "approved" ? `Deletion approved: #${row.order_number}` : `Deletion rejected: #${row.order_number}`, description: row.status === "approved" ? "The order has been removed." : "The order stays active." });
        await deletionAction(a, "seen", { request_id: row.id });
      }
    }
    catch (e) { setError(e instanceof Error ? e.message : "History unavailable"); }
  }, [toast]);
  useEffect(() => {
    setAccess(null); setRows([]); setPassword(""); setSelected(null);
  }, [storeId, mode, counterName]);
  useEffect(() => {
    onPendingCount?.(access && access.storeId === storeId && !error ? rows.filter(r => r.status === "pending").length : 0);
  }, [access, storeId, rows, error, onPendingCount]);
  useEffect(() => {
    if (!access) return;
    const id = setInterval(() => { void reload(access); onChanged?.(); }, 20000);
    return () => clearInterval(id);
  }, [access, reload, onChanged]);
  const unlock = async () => {
    setBusy(true);
    const a = { storeId, mode, password, counterName };
    try { await deletionAction(a, "list"); setAccess(a); setPassword(""); await reload(a); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "History unavailable"); }
    finally { setBusy(false); }
  };
  const decide = async (action: "approve" | "reject") => {
    if (!access || !selected) return;
    setBusy(true);
    try { await deletionAction(access, action, { request_id: selected.id }); setSelected(null); await reload(access); onChanged?.(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update request"); }
    finally { setBusy(false); }
  };
  const list = rows.filter(r => (filter === "all" || r.status === filter) && `${r.order_number} ${r.reason} ${r.requested_by}`.toLowerCase().includes(query.toLowerCase()));
  const money = (value: number) => `${currency}${Number(value || 0).toFixed(2)}`;
  const date = (value: string | null) => value ? new Date(value).toLocaleString() : "—";
  return <div className={compact ? "space-y-3" : "space-y-4"}>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!access ? <div className={`flex flex-wrap gap-2 max-w-md ${compact ? "p-3" : ""}`}>
      <Input type="password" aria-label="History password" placeholder={mode === "admin" ? "Store admin password" : "Counter password"} value={password} onChange={e => setPassword(e.target.value)} />
      <Button disabled={busy || !password} onClick={unlock}>{busy ? "Verifying…" : "Open deletion history"}</Button>
    </div> : compact ? <>
      <div className="max-h-80 overflow-y-auto">
        {!rows.some(r => r.status === "pending") && <p className="p-4 text-sm text-muted-foreground">No pending requests.</p>}
        {rows.filter(r => r.status === "pending").map(r => (
          <Button key={r.id} variant="ghost" className="w-full h-auto whitespace-normal rounded-none text-left justify-start p-3 border-b border-border hover:bg-muted text-sm font-normal" onClick={() => setSelected(r)}>
            <span className="space-y-0.5 min-w-0 break-words">
              <span className="block"><b>{r.counter_name || r.requested_by}</b> has requested to delete Order #{r.order_number} worth {money(r.order_amount)}.</span>
              <span className="block text-xs text-muted-foreground">{date(r.created_at)} · Reason: {r.reason}</span>
            </span>
          </Button>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="mx-3 mb-3" onClick={() => { setAccess(null); setRows([]); }}>Lock history</Button>
    </> : <>
      <p className="text-sm font-medium">{rows.filter(r => r.status === "pending").length} pending deletion requests</p>
      <div className="flex flex-wrap gap-2">
        <Input aria-label="Search deletions" placeholder="Search order, person or reason" value={query} onChange={e => setQuery(e.target.value)} className="max-w-xs" />
        {(["all", "approved", "pending", "rejected"] as const).map(f => <Button key={f} size="sm" variant={filter === f ? "default" : "outline"} onClick={() => setFilter(f)}>{f === "approved" ? "Deleted" : f[0].toUpperCase() + f.slice(1)}</Button>)}
        <Button variant="ghost" onClick={() => { setAccess(null); setRows([]); }}>Lock history</Button>
      </div>
      {!list.length && <p className="py-6 text-sm text-muted-foreground">No deletion records yet.</p>}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map(r => <div key={r.id} className="border border-border rounded-md p-4 space-y-2 min-w-0">
          <div className="flex flex-wrap justify-between gap-2"><b>#{r.order_number}</b>{deletionBadge(r.status)}</div>
          <AuditLine label="Amount" value={money(r.order_amount)} />
          <AuditLine label="Order date" value={date(r.order_created_at)} />
          <AuditLine label="Items" value={(r.order_snapshot?.items || []).map((item: any) => `${item.quantity} × ${item.item_name || item.name}${item.variant_label ? ` (${item.variant_label})` : ""}`).join(", ") || "—"} />
          <AuditLine label={r.source === "counter" ? "Requested by" : "Deleted by"} value={r.requested_by} />
          <AuditLine label="Date" value={date(r.created_at)} />
          <AuditLine label="Reason" value={r.reason} />
          {r.reviewed_by && <AuditLine label={r.status === "rejected" ? "Rejected by" : "Approved by"} value={r.reviewed_by} />}
          {r.refund_amount > 0 && <p className="text-sm text-destructive">Refund owed: {money(r.refund_amount)}</p>}
          <Button size="sm" variant="outline" className="w-full" onClick={() => { setSelected(r); if (mode === "counter" && r.status !== "pending" && access) void deletionAction(access, "seen", { request_id: r.id }).then(() => reload(access)).catch(() => {}); }}><Eye className="h-4 w-4 mr-1" />View details</Button>
        </div>)}
      </div>
    </>}
    <Dialog open={Boolean(selected)} onOpenChange={o => { if (!o && !busy) setSelected(null); }}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle className="flex flex-wrap items-center gap-2">Order #{selected?.order_number} {selected && deletionBadge(selected.status)}</DialogTitle><DialogDescription>{selected?.source === "counter" ? `Requested by ${selected?.counter_name || selected?.requested_by}` : `Deleted by ${selected?.requested_by}`}</DialogDescription></DialogHeader>
        {selected && <div className="space-y-2">
          <AuditLine label="Order date" value={date(selected.order_created_at)} />
          <AuditLine label="Amount" value={money(selected.order_amount)} />
          <AuditLine label="Customer" value={selected.order_snapshot?.customer_name || "—"} />
          <AuditLine label="Payment" value={`${selected.order_snapshot?.payment_method || "—"} · ${selected.order_snapshot?.payment_status || "pending"}`} />
          <AuditLine label="Order type" value={selected.order_snapshot?.order_type || "—"} />
          <AuditLine label="Requested / deleted by" value={selected.requested_by} />
          <AuditLine label="Request time" value={date(selected.created_at)} />
          <AuditLine label="Reason" value={selected.reason} />
          <AuditLine label="Approval" value={selected.status} />
          {selected.reviewed_by && <AuditLine label={selected.status === "rejected" ? "Rejected by" : "Approved by"} value={`${selected.reviewed_by} · ${date(selected.reviewed_at)}`} />}
        </div>}
        <div className="border-t border-border pt-2 text-sm font-medium">Items</div>
        {selected && !(selected.order_snapshot?.items || []).length && <p className="text-sm text-muted-foreground">No items saved.</p>}
        {(selected?.order_snapshot?.items || []).map((item: any, i: number) => <div key={i} className="flex justify-between gap-3 text-sm"><span className="min-w-0 break-words">{item.quantity} × {item.item_name || item.name}{item.variant_label ? ` (${item.variant_label})` : ""}</span><span>{money(Number(item.total_price ?? (Number(item.unit_price ?? item.price) || 0) * Number(item.quantity || 0)))}</span></div>)}
        {Number(selected?.refund_amount) > 0 && <p className="text-sm text-destructive">Refund owed: {money(selected?.refund_amount || 0)} ({selected?.refund_method || "—"})</p>}
        {Number(selected?.dues_reversed) > 0 && <p className="text-sm">Dues removed: {money(selected?.dues_reversed || 0)}</p>}
        {mode === "admin" && selected?.status === "pending" && <DialogFooter><Button variant="outline" disabled={busy} onClick={() => decide("reject")}>Reject request</Button><Button variant="destructive" disabled={busy} onClick={() => decide("approve")}>Approve deletion</Button></DialogFooter>}
      </DialogContent>
    </Dialog>
  </div>;
}

export function DeletionRequestsBell({ storeId }: { storeId: string }) {
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => { setPendingCount(0); }, [storeId]);
  return <Popover><PopoverTrigger asChild>
    <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Deletion requests" title="Deletion requests">
      <Bell className="h-5 w-5" />
      {pendingCount > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center px-1">{pendingCount}</span>}
    </Button>
  </PopoverTrigger><PopoverContent forceMount align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0 data-[state=closed]:hidden">
    <h2 className="p-3 border-b border-border font-medium text-sm">Deletion requests</h2>
    <DeletedOrdersHistory key={storeId} storeId={storeId} compact onPendingCount={setPendingCount} />
  </PopoverContent></Popover>;
}

export { Trash2 as DeleteIcon };