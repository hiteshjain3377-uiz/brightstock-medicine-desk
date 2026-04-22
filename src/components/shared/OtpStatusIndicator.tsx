import { cn } from "@/lib/utils";
import type { UseEmailOtpReturn } from "@/hooks/useEmailOtp";

interface OtpStatusIndicatorProps {
  otp: UseEmailOtpReturn;
  /** Total attempts allowed (used in helper text). Defaults to 3. */
  totalAttempts?: number;
  /** Layout variant: "stacked" (centered, for full-screen flows) or "inline" (compact). */
  variant?: "stacked" | "inline";
  className?: string;
}

/**
 * Single source of truth for the OTP expiry / attempts / lockout UI.
 * Used in both Create Store and Change Password flows so behaviour stays identical.
 */
export function OtpStatusIndicator({
  otp,
  totalAttempts = 3,
  variant = "stacked",
  className,
}: OtpStatusIndicatorProps) {
  if (otp.status !== "sent") return null;

  const stacked = variant === "stacked";
  const attemptsLow = otp.attemptsRemaining <= 1;

  return (
    <div
      className={cn(
        stacked ? "text-center space-y-1" : "space-y-1",
        className,
      )}
    >
      {/* Expiry / expired */}
      {otp.expired ? (
        <p className="text-destructive text-xs font-medium">
          Code expired. Please request a new code.
        </p>
      ) : otp.expirySeconds > 0 && !otp.lockedOut ? (
        <p className="text-muted-foreground text-xs">
          Code expires in{" "}
          <span
            className={cn(
              "font-semibold tabular-nums",
              otp.expirySeconds <= 60 ? "text-destructive" : "text-foreground",
            )}
          >
            {otp.formatMmSs(otp.expirySeconds)}
          </span>
        </p>
      ) : null}

      {/* Attempts counter — visible the moment a code is sent, hidden once expired */}
      {!otp.expired && (
        <p
          className={cn(
            "text-xs font-medium tabular-nums",
            attemptsLow ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {otp.attemptsRemaining} of {totalAttempts} attempt
          {totalAttempts === 1 ? "" : "s"} remaining
          <span className="ml-1 font-normal text-muted-foreground/80">
            · resets when you request a new code
          </span>
        </p>
      )}
    </div>
  );
}
