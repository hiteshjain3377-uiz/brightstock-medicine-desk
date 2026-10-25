import { useState, useSyncExternalStore } from "react";
import { CloudUpload, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getOfflineStore } from "@/lib/offline/session";
import { getSyncCounts, subscribeSyncState, listAttentionItems, retryItem, runSync } from "@/lib/offline/sync-engine";
import type { SyncQueueItem } from "@/lib/offline/db";

export function SyncStatusChip() {
  const counts = useSyncExternalStore(subscribeSyncState, getSyncCounts, getSyncCounts);
  const [items, setItems] = useState<SyncQueueItem[]>([]);
  if (!getOfflineStore() || !(counts.pending + counts.failed + counts.conflict)) return null;
  return <div className="fixed bottom-4 right-4 z-50">
    <Popover onOpenChange={open => { if (open) void listAttentionItems().then(setItems); }}>
      <PopoverTrigger asChild><Button size="sm" variant="secondary">
        <CloudUpload className="mr-2 h-4 w-4" />
        {counts.failed + counts.conflict ? `${counts.failed + counts.conflict} changes need attention` : `${counts.pending} changes pending`}
      </Button></PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3">
        <p className="text-sm font-medium">Sync status</p>
        {items.map(item => <div key={item.id} className="border-b border-border pb-2 text-xs">
          <p>{item.label || item.entity}</p><p className="text-destructive">{item.last_error}</p>
          <Button size="sm" variant="outline" onClick={async () => { await retryItem(item.id); setItems(await listAttentionItems()); }}><RefreshCw className="mr-1 h-3 w-3" />Retry</Button>
        </div>)}
        <Button size="sm" variant="outline" onClick={() => void runSync()}><CloudUpload className="mr-2 h-4 w-4" />Sync now</Button>
      </PopoverContent>
    </Popover>
  </div>;
}