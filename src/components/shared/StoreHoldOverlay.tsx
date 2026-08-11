import { PauseCircle } from "lucide-react";
import { format } from "date-fns";

interface StoreHoldOverlayProps {
  storeName?: string;
  holdStartedAt?: string | null;
  /** Render as a full-page screen (default) or an in-content panel. */
  variant?: "fullscreen" | "panel";
}

/**
 * Renders a non-dismissible "Store is on hold" screen.
 * Used by both the admin dashboard (panel) and external customer/staff
 * pages (fullscreen) to fully disable the UI while the store is paused.
 */
export const StoreHoldOverlay = ({
  storeName,
  holdStartedAt,
  variant = "fullscreen",
}: StoreHoldOverlayProps) => {
  const Wrapper = ({ children }: { children: React.ReactNode }) =>
    variant === "fullscreen" ? (
      <div className="min-h-screen w-full flex items-center justify-center bg-background p-6">
        {children}
      </div>
    ) : (
      <div className="min-h-[60vh] w-full flex items-center justify-center p-6">{children}</div>
    );

  return (
    <Wrapper>
      <div className="max-w-md w-full rounded-2xl border border-border bg-card shadow-lg p-8 text-center space-y-4">
        <div className="mx-auto w-16 h-16 rounded-full bg-amber-500/10 flex items-center justify-center">
          <PauseCircle className="w-9 h-9 text-amber-500" />
        </div>
        <div className="space-y-1">
          <h2 className="text-xl font-bold">Store is on hold</h2>
          <p className="text-sm text-muted-foreground">
            {storeName ? `${storeName} has been temporarily paused.` : "This store has been temporarily paused."} All
            features — POS, orders, digital catalog, cash counters and external links — are disabled until the
            store is resumed.
          </p>
        </div>
        {holdStartedAt && (
          <p className="text-xs text-muted-foreground">
            Held since {format(new Date(holdStartedAt), "dd MMM yyyy, p")}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Your subscription and add-on timelines are paused — no days are being consumed while on hold.
        </p>
      </div>
    </Wrapper>
  );
};

export default StoreHoldOverlay;
