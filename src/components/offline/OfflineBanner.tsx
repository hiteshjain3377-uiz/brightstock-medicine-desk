import { WifiOff } from "lucide-react";
import { useConnectivity } from "@/lib/offline/connectivity";

/**
 * Persistent, unmissable offline banner. Mounted once at app level.
 * Hidden on public customer routes so diners never see staff messaging.
 */
export const OfflineBanner = () => {
  const { isOnline } = useConnectivity();

  const path = typeof window !== "undefined" ? window.location.pathname : "/";
  const isStaffRoute = /^\/(admin|cash-counter|shared|demo)(\/|$)/.test(path);
  if (isOnline || !isStaffRoute) return null;

  return (
    <div className="fixed top-0 inset-x-0 z-[100] bg-destructive text-destructive-foreground">
      <div className="flex items-center justify-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium text-center">
        <WifiOff className="w-4 h-4 shrink-0" />
        <span>You're offline — changes are being saved locally and will sync automatically.</span>
      </div>
    </div>
  );
};
