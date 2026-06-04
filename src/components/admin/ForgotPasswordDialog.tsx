import { useState, useEffect, useCallback, useRef } from "react";
import { CheckCircle, Loader2, Lock, Eye, EyeOff, Mail, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useToast } from "@/hooks/use-toast";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

interface ForgotPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = "lookup" | "verify_reset";

const RESEND_COOLDOWN_SECONDS = 60;
const MAX_RESENDS = 3;
const MAX_ATTEMPTS = 3;
const DEFAULT_EXPIRY_MS = 10 * 60 * 1000;

const formatMmSs = (s: number) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
};

export const ForgotPasswordDialog = ({ open, onOpenChange }: ForgotPasswordDialogProps) => {
  const { toast } = useToast();

  const [step, setStep] = useState<Step>("lookup");
  const [accessCode, setAccessCode] = useState("");
  const [storeName, setStoreName] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // OTP state
  const [otp, setOtp] = useState("");
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [expired, setExpired] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendsUsed, setResendsUsed] = useState(0);
  const [attemptsRemaining, setAttemptsRemaining] = useState(MAX_ATTEMPTS);
  const [lockedOut, setLockedOut] = useState(false);

  // Password state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const expiryDeadlineRef = useRef<number>(0);

  // Expiry countdown
  useEffect(() => {
    if (step !== "verify_reset" || expirySeconds <= 0) return;
    const id = setInterval(() => {
      const remaining = Math.max(0, Math.floor((expiryDeadlineRef.current - Date.now()) / 1000));
      setExpirySeconds(remaining);
      if (remaining <= 0) {
        setExpired(true);
        clearInterval(id);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [step, expirySeconds]);

  // Resend cooldown countdown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setInterval(() => setResendCooldown((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(id);
  }, [resendCooldown]);

  const applyExpiry = useCallback((expiresAt?: string | null) => {
    const deadline = expiresAt ? new Date(expiresAt).getTime() : Date.now() + DEFAULT_EXPIRY_MS;
    expiryDeadlineRef.current = deadline;
    setExpirySeconds(Math.max(1, Math.floor((deadline - Date.now()) / 1000)));
    setExpired(false);
  }, []);

  const requestOtp = useCallback(
    async (isResend: boolean) => {
      setIsSubmitting(true);
      try {
        const { data, error } = await edgeClient.functions.invoke("request-store-password-reset", {
          body: { accessCode: accessCode.trim().toUpperCase(), storeName: storeName.trim() },
        });
        if (error) throw error;
        if (!data?.success) {
          toast({
            title: isResend ? "Couldn't resend code" : "Lookup failed",
            description: data?.error || "Please verify your details and try again.",
            variant: "destructive",
          });
          return false;
        }
        setMaskedEmail(data.maskedEmail || "");
        applyExpiry(data.expiresAt);
        setAttemptsRemaining(MAX_ATTEMPTS);
        setLockedOut(false);
        setOtp("");
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        if (isResend) {
          setResendsUsed((n) => n + 1);
          toast({ title: "New code sent", description: `Sent to ${data.maskedEmail}` });
        } else {
          setResendsUsed(0);
          setStep("verify_reset");
          toast({ title: "Verification code sent", description: `Sent to ${data.maskedEmail}` });
        }
        return true;
      } catch (e) {
        console.error("request-store-password-reset error", e);
        toast({
          title: "Error",
          description: "Could not send verification code. Please try again.",
          variant: "destructive",
        });
        return false;
      } finally {
        setIsSubmitting(false);
      }
    },
    [accessCode, storeName, applyExpiry, toast],
  );

  const handleLookup = async () => {
    if (!accessCode.trim() || !storeName.trim()) {
      toast({
        title: "Required fields",
        description: "Please enter both store access code and store name.",
        variant: "destructive",
      });
      return;
    }
    await requestOtp(false);
  };

  const handleResend = async () => {
    if (resendCooldown > 0 || resendsUsed >= MAX_RESENDS) return;
    await requestOtp(true);
  };

  const handleResetPassword = async () => {
    if (expired || lockedOut) {
      toast({
        title: "Code unavailable",
        description: "Please request a new code.",
        variant: "destructive",
      });
      return;
    }
    if (otp.length !== 6) {
      toast({ title: "Enter 6-digit code", variant: "destructive" });
      return;
    }
    if (!newPassword || newPassword.length < 6) {
      toast({ title: "Password too short", description: "Minimum 6 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error } = await edgeClient.functions.invoke("confirm-store-password-reset", {
        body: {
          accessCode: accessCode.trim().toUpperCase(),
          otp: otp.trim(),
          newPassword,
        },
      });

      const payload: any = data ?? null;

      if (error && !payload) {
        // Try to read body from FunctionsHttpError
        const ctx: any = (error as any)?.context;
        let body: any = null;
        try { body = await ctx?.clone?.().json?.(); } catch { /* ignore */ }
        if (body?.error) {
          toast({ title: "Verification failed", description: body.error, variant: "destructive" });
          if (typeof body.attemptsRemaining === "number") {
            setAttemptsRemaining(body.attemptsRemaining);
            if (body.attemptsRemaining <= 0) setLockedOut(true);
          }
          setOtp("");
          return;
        }
        throw error;
      }

      if (!payload?.success) {
        toast({
          title: "Verification failed",
          description: payload?.error || "Incorrect code. Please try again.",
          variant: "destructive",
        });
        if (typeof payload?.attemptsRemaining === "number") {
          setAttemptsRemaining(payload.attemptsRemaining);
          if (payload.attemptsRemaining <= 0) setLockedOut(true);
        }
        setOtp("");
        return;
      }

      toast({
        title: "Password reset",
        description: "Your password has been reset. Please login with your new password.",
      });
      handleClose();
    } catch (e) {
      console.error("confirm-store-password-reset error", e);
      toast({
        title: "Error",
        description: "Failed to reset password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setStep("lookup");
    setAccessCode("");
    setStoreName("");
    setMaskedEmail("");
    setOtp("");
    setExpirySeconds(0);
    setExpired(false);
    setResendCooldown(0);
    setResendsUsed(0);
    setAttemptsRemaining(MAX_ATTEMPTS);
    setLockedOut(false);
    setNewPassword("");
    setConfirmPassword("");
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    onOpenChange(false);
  };

  const resendDisabled =
    isSubmitting || resendCooldown > 0 || resendsUsed >= MAX_RESENDS;
  const verifyDisabled =
    isSubmitting || expired || lockedOut || otp.length !== 6 || !newPassword || !confirmPassword;
  const attemptsLow = attemptsRemaining <= 1;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Forgot Password
          </DialogTitle>
        </DialogHeader>

        {step === "lookup" && (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Enter your store access code and store name. We'll email a verification code to the registered owner.
            </p>

            <div className="space-y-2">
              <Label htmlFor="fp-access-code">Store Access Code</Label>
              <Input
                id="fp-access-code"
                placeholder="e.g. ANK207"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                className="font-mono tracking-wider"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fp-store-name">Store Name</Label>
              <Input
                id="fp-store-name"
                placeholder="Enter your store name"
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
            </div>

            <Button onClick={handleLookup} disabled={isSubmitting} className="w-full">
              {isSubmitting ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending code...</>
              ) : (
                <><Mail className="w-4 h-4 mr-2" /> Send verification code</>
              )}
            </Button>
          </div>
        )}

        {step === "verify_reset" && (
          <div className="space-y-4">
            <div className="flex items-start gap-2 text-sm bg-muted/50 p-3 rounded-lg">
              <ShieldCheck className="w-4 h-4 mt-0.5 text-primary" />
              <div>
                <p>Code sent to <span className="font-medium text-foreground">{maskedEmail}</span></p>
                <p className="text-xs text-muted-foreground mt-0.5">Enter the 6-digit code, then set your new password.</p>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Verification Code</Label>
              <div className="flex justify-center">
                <InputOTP maxLength={6} value={otp} onChange={setOtp} disabled={expired || lockedOut}>
                  <InputOTPGroup>
                    <InputOTPSlot index={0} />
                    <InputOTPSlot index={1} />
                    <InputOTPSlot index={2} />
                    <InputOTPSlot index={3} />
                    <InputOTPSlot index={4} />
                    <InputOTPSlot index={5} />
                  </InputOTPGroup>
                </InputOTP>
              </div>

              <div className="text-center space-y-1 pt-1">
                {expired ? (
                  <p className="text-destructive text-xs font-medium">
                    Code expired. Please request a new code.
                  </p>
                ) : (
                  <p className="text-muted-foreground text-xs">
                    Code expires in{" "}
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        expirySeconds <= 60 ? "text-destructive" : "text-foreground",
                      )}
                    >
                      {formatMmSs(expirySeconds)}
                    </span>
                  </p>
                )}

                {!expired && !lockedOut && (
                  <p
                    className={cn(
                      "text-xs font-medium tabular-nums",
                      attemptsLow ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {attemptsRemaining} of {MAX_ATTEMPTS} attempts remaining
                  </p>
                )}

                {lockedOut && (
                  <p className="text-destructive text-xs font-medium">
                    Too many incorrect attempts. Please request a new code.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-muted-foreground">
                  Resends used: {resendsUsed} / {MAX_RESENDS}
                </span>
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={handleResend}
                  disabled={resendDisabled}
                >
                  {resendCooldown > 0
                    ? `Resend in ${resendCooldown}s`
                    : resendsUsed >= MAX_RESENDS
                      ? "Resend limit reached"
                      : "Resend code"}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fp-new-password">New Password</Label>
              <div className="relative">
                <Input
                  id="fp-new-password"
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10"
                  disabled={expired || lockedOut}
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="fp-confirm-password">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="fp-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pr-10"
                  disabled={expired || lockedOut}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <Button variant="outline" onClick={handleClose} className="flex-1">
                Cancel
              </Button>
              <Button onClick={handleResetPassword} disabled={verifyDisabled} className="flex-1">
                {isSubmitting ? (
                  <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Resetting...</>
                ) : (
                  <><CheckCircle className="w-4 h-4 mr-2" /> Reset Password</>
                )}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
