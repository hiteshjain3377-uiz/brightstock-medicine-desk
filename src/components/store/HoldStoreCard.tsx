import { useState } from "react";
import { PauseCircle, PlayCircle, Loader2, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { useStoreHold } from "@/hooks/useStoreHold";
import { format, differenceInSeconds } from "date-fns";

interface HoldStoreCardProps {
  storeId: string;
}

/**
 * Card surfaced inside Settings → Subscription that lets the store admin
 * pause / resume the whole store. While on hold:
 *   • Every feature is blocked behind StoreHoldOverlay (admin + external).
 *   • Subscription + add-on countdowns freeze.
 * When resumed we extend every active subscription/add-on end_date by the
 * exact paused duration so no time is lost.
 */
export const HoldStoreCard = ({ storeId }: HoldStoreCardProps) => {
  const { toast } = useToast();
  const { isOnHold, holdStartedAt, isLoading, refresh } = useStoreHold(storeId);
  const [submitting, setSubmitting] = useState(false);
  const [confirmHold, setConfirmHold] = useState(false);
  const [confirmResume, setConfirmResume] = useState(false);

  const extendActiveTimelines = async (heldSeconds: number) => {
    if (heldSeconds <= 0) return;
    const heldMs = heldSeconds * 1000;
    const now = new Date();

    const extend = async (table: string) => {
      const { data } = await supabase
        .from(table)
        .select("id, end_date")
        .eq("store_id", storeId)
        .not("end_date", "is", null);
      const rows = (data || []) as Array<{ id: string; end_date: string }>;
      for (const r of rows) {
        const end = new Date(r.end_date);
        // Only push out rows that were still in the future at hold time
        // (i.e. anything that hasn't already expired before we held).
        if (end.getTime() > now.getTime() - heldMs) {
          const next = new Date(end.getTime() + heldMs).toISOString();
          await supabase.from(table).update({ end_date: next }).eq("id", r.id);
        }
      }
    };

    await Promise.all([
      extend("medico_store_subscriptions"),
      extend("medico_store_addon_subscriptions"),
    ]);
  };

  const doHold = async () => {
    setSubmitting(true);
    const { error } = await supabase
      .from("medico_stores")
      .update({ is_on_hold: true, hold_started_at: new Date().toISOString() })
      .eq("id", storeId);
    setSubmitting(false);
    setConfirmHold(false);
    if (error) {
      toast({
        title: "Could not hold store",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    toast({
      title: "Store on hold",
      description: "All features are now disabled. Subscription timelines are paused.",
    });
    await refresh();
  };

  const doResume = async () => {
    setSubmitting(true);
    const heldSeconds = holdStartedAt
      ? Math.max(0, differenceInSeconds(new Date(), new Date(holdStartedAt)))
      : 0;
    try {
      await extendActiveTimelines(heldSeconds);
    } catch (e) {
      console.error("Failed to extend timelines on resume", e);
    }
    const { error } = await supabase
      .from("medico_stores")
      .update({ is_on_hold: false, hold_started_at: null })
      .eq("id", storeId);
    setSubmitting(false);
    setConfirmResume(false);
    if (error) {
      toast({ title: "Could not resume store", description: error.message, variant: "destructive" });
      return;
    }
    toast({
      title: "Store resumed",
      description:
        heldSeconds > 0
          ? "Your subscription and add-on end dates have been extended by the paused duration."
          : "Your store is active again.",
    });
    await refresh();
  };

  return (
    <>
      <Card className={isOnHold ? "border-amber-500/50" : ""}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              {isOnHold ? (
                <PauseCircle className="w-5 h-5 text-amber-500" />
              ) : (
                <PlayCircle className="w-5 h-5" />
              )}
              Store Hold
            </CardTitle>
            <Badge
              variant={isOnHold ? "secondary" : "default"}
              className={
                isOnHold
                  ? "bg-amber-500/15 text-amber-600 border-amber-500/30"
                  : "bg-emerald-500/15 text-emerald-600 border-emerald-500/30"
              }
            >
              {isOnHold ? "On Hold" : "Active"}
            </Badge>
          </div>
          <CardDescription>
            Temporarily pause the entire store. While on hold POS, orders, operations, cash
            counters, the digital catalog and every external link will stop working — and your
            subscription &amp; add-on timelines will freeze. Resume any time to continue exactly
            where you left off.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isOnHold && holdStartedAt && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm space-y-1">
                <p className="font-medium text-amber-700 dark:text-amber-400">Store paused</p>
                <p className="text-muted-foreground">
                  Held since {format(new Date(holdStartedAt), "dd MMM yyyy, p")}. When you
                  resume we'll automatically extend your subscription &amp; add-on end dates by
                  the paused duration.
                </p>
              </div>
            </div>
          )}

          {isOnHold ? (
            <Button
              className="w-full"
              onClick={() => setConfirmResume(true)}
              disabled={submitting || isLoading}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <PlayCircle className="w-4 h-4 mr-2" />
              )}
              Resume store
            </Button>
          ) : (
            <Button
              variant="outline"
              className="w-full border-amber-500/40 text-amber-600 hover:text-amber-700 hover:bg-amber-500/10"
              onClick={() => setConfirmHold(true)}
              disabled={submitting || isLoading}
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <PauseCircle className="w-4 h-4 mr-2" />
              )}
              Put store on hold
            </Button>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirmHold} onOpenChange={setConfirmHold}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Put the store on hold?</AlertDialogTitle>
            <AlertDialogDescription>
              All features will stop working immediately — POS, orders, operations, cash counters,
              digital catalog and every external link. Your subscription and add-on countdowns will
              freeze until you resume.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doHold} disabled={submitting}>
              {submitting ? "Holding…" : "Yes, hold store"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmResume} onOpenChange={setConfirmResume}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Resume the store?</AlertDialogTitle>
            <AlertDialogDescription>
              All features will become available again. We'll extend your subscription and
              add-on end dates by the paused duration so no time is lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={doResume} disabled={submitting}>
              {submitting ? "Resuming…" : "Yes, resume store"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default HoldStoreCard;
