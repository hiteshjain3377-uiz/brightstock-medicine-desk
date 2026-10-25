import type { SyncQueueItem } from "./db";

function changeKey(item: SyncQueueItem): string {
  if (item.entity === "order_items" && typeof item.payload.order_id === "string") {
    return `order:${item.payload.order_id}`;
  }
  if (item.entity === "orders") return `order:${item.row_id}`;
  return `${item.entity}:${item.row_id}`;
}

/** A bill and all its lines count as one action, within the authorized store. */
export function countSyncChanges(items: SyncQueueItem[], storeId: string | null) {
  const groups = { pending: new Set<string>(), failed: new Set<string>(), conflict: new Set<string>() };
  for (const item of items) {
    if (!storeId || item.store_id !== storeId) continue;
    const status = item.status === "syncing" ? "pending" : item.status;
    groups[status].add(changeKey(item));
  }
  return { pending: groups.pending.size, failed: groups.failed.size, conflict: groups.conflict.size };
}