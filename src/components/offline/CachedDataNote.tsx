import { WifiOff } from "lucide-react";
import { useConnectivity } from "@/lib/offline/connectivity";

/**
 * Small inline note shown on screens that are rendering a locally saved
 * snapshot because the device is offline.
 */
export const CachedDataNote = ({ label = "Showing saved data — may be out of date" }: { label?: string }) => {
  const { isOnline } = useConnectivity();
  if (isOnline) return null;
  return (
    <div className="flex items-center gap-2 rounded-md border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
      <WifiOff className="h-3.5 w-3.5" />
      <span>{label}</span>
    </div>
  );
};
