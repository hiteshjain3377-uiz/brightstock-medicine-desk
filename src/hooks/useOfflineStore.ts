import { useEffect } from "react";
import { getOfflineStore, setOfflineStore } from "@/lib/offline/session";
import { ensureSyncEngine, stopSyncEngine } from "@/lib/offline/sync-engine";
import { startOfflineMirror, stopOfflineMirror } from "@/lib/offline/mirror";

export function useOfflineStore(storeId: string | null) {
  useEffect(() => {
    if (!storeId) return;
    setOfflineStore(storeId);
    ensureSyncEngine();
    startOfflineMirror(storeId);
    return () => {
      if (getOfflineStore() === storeId) { setOfflineStore(null); stopSyncEngine(); stopOfflineMirror(); }
    };
  }, [storeId]);
}