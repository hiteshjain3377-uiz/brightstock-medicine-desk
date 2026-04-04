import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import { Wifi, WifiOff, CloudUpload } from "lucide-react";
import { useEffect, useState } from "react";
import { getUnsyncedOrders } from "@/lib/offline-db";
import { syncPendingOrders } from "@/lib/offline-sync";
import { useToast } from "@/hooks/use-toast";

export const OfflineIndicator = () => {
  const { isOnline, wasOffline } = useOnlineStatus();
  const [pendingCount, setPendingCount] = useState(0);
  const { toast } = useToast();

  useEffect(() => {
    const checkPending = async () => {
      const pending = await getUnsyncedOrders();
      setPendingCount(pending.length);
    };
    checkPending();
    const interval = setInterval(checkPending, 5000);
    return () => clearInterval(interval);
  }, []);

  // Auto-sync when back online
  useEffect(() => {
    if (wasOffline && isOnline && pendingCount > 0) {
      syncPendingOrders().then((result) => {
        if (result.synced > 0) {
          toast({
            title: "Orders Synced!",
            description: `${result.synced} offline order(s) synced successfully.`,
          });
        }
        if (result.failed > 0) {
          toast({
            title: "Sync Warning",
            description: `${result.failed} order(s) failed to sync. Will retry.`,
            variant: "destructive",
          });
        }
      });
    }
  }, [wasOffline, isOnline, pendingCount]);

  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium shadow-lg transition-all ${
        !isOnline
          ? "bg-destructive text-destructive-foreground"
          : pendingCount > 0
          ? "bg-yellow-500 text-yellow-950"
          : "bg-green-500 text-white"
      }`}
    >
      {!isOnline ? (
        <>
          <WifiOff className="w-4 h-4" />
          Offline Mode
          {pendingCount > 0 && (
            <span className="bg-white/20 px-2 py-0.5 rounded-full text-xs">
              {pendingCount} pending
            </span>
          )}
        </>
      ) : pendingCount > 0 ? (
        <>
          <CloudUpload className="w-4 h-4 animate-pulse" />
          Syncing {pendingCount} order(s)...
        </>
      ) : null}
    </div>
  );
};
