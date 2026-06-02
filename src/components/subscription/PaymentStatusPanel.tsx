import { CheckCircle2, Loader2, XCircle, CircleDashed } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export type PaymentVerificationStatus =
  | "idle"
  | "pending"
  | "verifying"
  | "success"
  | "failed";

export interface PaymentStatusPanelProps {
  status: PaymentVerificationStatus;
  reason?: string | null;
  paymentId?: string | null;
  className?: string;
}

const META: Record<
  PaymentVerificationStatus,
  { label: string; description: string; tone: string; icon: typeof CheckCircle2 }
> = {
  idle: {
    label: "Awaiting payment",
    description: "Pick a method and click Pay Now to begin.",
    tone: "border-border bg-muted/40 text-muted-foreground",
    icon: CircleDashed,
  },
  pending: {
    label: "Payment in progress",
    description: "Complete the payment in the Razorpay window.",
    tone: "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    icon: Loader2,
  },
  verifying: {
    label: "Verifying payment…",
    description: "Confirming the signature with our server. Do not close this tab.",
    tone: "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    icon: Loader2,
  },
  success: {
    label: "Payment verified",
    description: "Your subscription has been activated.",
    tone: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    icon: CheckCircle2,
  },
  failed: {
    label: "Payment verification failed",
    description: "We could not confirm this payment. See the reason below.",
    tone: "border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300",
    icon: XCircle,
  },
};

export function PaymentStatusPanel({
  status,
  reason,
  paymentId,
  className,
}: PaymentStatusPanelProps) {
  const meta = META[status];
  const Icon = meta.icon;
  const spin = status === "pending" || status === "verifying";

  return (
    <Card
      data-testid="payment-status-panel"
      data-status={status}
      className={cn("border shadow-sm", meta.tone, className)}
    >
      <CardContent className="p-4 space-y-2">
        <div className="flex items-center gap-2">
          <Icon className={cn("w-5 h-5", spin && "animate-spin")} />
          <h4 className="font-semibold text-sm">{meta.label}</h4>
        </div>
        <p className="text-xs leading-relaxed opacity-90">{meta.description}</p>
        {status === "failed" && reason && (
          <p
            data-testid="payment-status-reason"
            className="text-xs font-medium bg-background/60 border border-current/20 rounded px-2 py-1.5"
          >
            Reason: {reason}
          </p>
        )}
        {paymentId && (
          <p className="text-[10px] font-mono opacity-70 break-all">
            Payment ID: {paymentId}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default PaymentStatusPanel;
