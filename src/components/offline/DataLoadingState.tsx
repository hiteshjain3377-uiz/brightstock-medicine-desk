import { Loader2, WifiOff } from "lucide-react";
import { useConnectivity } from "@/lib/offline/connectivity";

/**
 * Inline "what is loading right now" indicator.
 *
 * Offline screens read from the local snapshot, which is near-instant, but the
 * first paint before IndexedDB answers used to look like an empty screen. This
 * makes that moment explicit instead of silent.
 */
export const DataLoadingState = ({
  label = "Loading",
  offlineLabel,
}: {
  label?: string;
  offlineLabel?: string;
}) => {
  const { isOnline } = useConnectivity();
  const text = isOnline ? label : offlineLabel || `${label} from saved copy`;
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"
    >
      {isOnline ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <WifiOff className="h-3.5 w-3.5" />
      )}
      <span>{text}…</span>
      <span className="ml-auto h-1 w-24 overflow-hidden rounded-full bg-border">
        <span className="block h-full w-1/3 animate-[loading-sweep_1.1s_ease-in-out_infinite] rounded-full bg-primary/70" />
      </span>
    </div>
  );
};
