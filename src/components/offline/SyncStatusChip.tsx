import { useEffect, useState, useSyncExternalStore } from "react";
import { CheckCircle2, CloudUpload, AlertTriangle, RefreshCw, Trash2, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getOfflineStore, subscribeOfflineStore } from "@/lib/offline/session";
import { useConnectivity } from "@/lib/offline/connectivity";
import { getStorageModeSync } from "@/lib/storage-mode";
import { cn } from "@/lib/utils";
import { getSyncCounts, subscribeSyncState, listAttentionItems, retryItem, discardItem, runSync } from "@/lib/offline/sync-engine";
import type { SyncQueueItem } from "@/lib/offline/db";

const ENTITY_LABEL: Record<SyncQueueItem["entity"], string> = {
  orders: "Bill", order_items: "Bill items", order_status: "Order status",
  table_status: "Table status", cash_register: "Cash register", counter_expenses: "Cash expense",
  catalog_items: "Stock update", inventory_stock_outs: "Stock out",
};

export function SyncStatusChip({ className }: { className?: string }) {
  const { isOnline } = useConnectivity();
  const storeId = useSyncExternalStore(subscribeOfflineStore, getOfflineStore, () => null);
  const counts = useSyncExternalStore(subscribeSyncState, getSyncCounts, getSyncCounts);
  const [items, setItems] = useState<SyncQueueItem[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setItems([]);
    setOpen(false);
    setError("");
  }, [storeId]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void listAttentionItems().then(rows => { if (alive) setItems(rows); }).catch(() => {
      if (alive) setError("Unable to read saved changes. Try again.");
    });
    return () => { alive = false; };
  }, [open, storeId, counts.failed, counts.conflict]);

  if (!storeId || getStorageModeSync(storeId) === "local") return null;
  const attention = counts.failed + counts.conflict;
  const synced = isOnline && counts.pending === 0 && attention === 0;
  const label = attention ? `${attention} ${attention === 1 ? "change needs" : "changes need"} attention`
    : counts.pending ? `${counts.pending} ${counts.pending === 1 ? "change" : "changes"} pending sync`
    : synced ? "All changes synced" : "Offline";

  async function act(action: () => Promise<unknown>) {
    setBusy(true); setError("");
    try { await action(); setItems(await listAttentionItems()); }
    catch { setError("Unable to update saved changes. Try again."); }
    finally { setBusy(false); }
  }

  if (synced) return (
    <span title="All changes synced" aria-label="All changes synced" className={cn("inline-flex items-center gap-1.5 text-[11px] text-muted-foreground", className)}>
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--green-subtle-foreground))]" />
      <span className="sync-status-label">All changes synced</span>
    </span>
  );

  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button variant="ghost" size="sm" className={cn("h-auto min-h-7 max-w-full gap-1.5 px-2 py-1 text-[11px] font-normal", attention ? "text-destructive" : "text-muted-foreground", className)}>
        {synced ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[hsl(var(--green-subtle-foreground))]" />
          : attention ? <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          : isOnline ? <CloudUpload className="h-3.5 w-3.5 shrink-0 motion-safe:animate-pulse" />
          : <WifiOff className="h-3.5 w-3.5 shrink-0" />}
        <span className="whitespace-normal text-left">{label}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3">
      <p className="text-xs font-semibold">Sync status</p>
      <p className="text-[11px] text-muted-foreground">{isOnline ? "Connected" : "Offline"} · This store on this device</p>
      {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      {items.length === 0 ? <p className="text-[11px] text-muted-foreground">{counts.pending ? `${counts.pending} ${counts.pending === 1 ? "change" : "changes"} waiting to upload.` : "Nothing waiting."}</p>
        : <div className="max-h-64 space-y-2 overflow-y-auto">{items.map(item => <div key={item.id} className="border-b border-border pb-2">
          <p className="break-words text-[11px] font-medium">{ENTITY_LABEL[item.entity]}{item.label ? ` · ${item.label}` : ""}</p>
          <p className="break-words text-[11px] text-muted-foreground">{item.status === "conflict" ? "Changed on another device — review before retrying." : item.last_error || "Upload failed"}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" disabled={busy || !isOnline} onClick={() => void act(() => retryItem(item.id))}><RefreshCw className="mr-1 h-3 w-3" />Retry</Button>
            {item.entity !== "orders" && item.entity !== "order_items" && <Button size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-destructive" disabled={busy} onClick={() => {
              if (window.confirm("Discard this saved change? It will not upload. This does not undo changes already saved online.")) void act(() => discardItem(item.id));
            }}><Trash2 className="mr-1 h-3 w-3" />Discard</Button>}
          </div>
        </div>)}</div>}
      {isOnline && <Button size="sm" variant="secondary" className="h-7 w-full text-[11px]" disabled={busy} onClick={() => void act(runSync)}><CloudUpload className="mr-2 h-3.5 w-3.5" />Sync now</Button>}
    </PopoverContent>
  </Popover>;
}