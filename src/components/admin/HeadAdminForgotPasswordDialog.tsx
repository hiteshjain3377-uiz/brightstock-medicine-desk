import { useState } from "react";
import { Loader2, Lock, Mail, KeyRound, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";

interface HeadAdminForgotPasswordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const RECIPIENT_EMAILS = [
  "dutta0650@gmail.com",
  "bleuaiofficial@gmail.com",
  "sampritydas06@gmail.com",
  "hiteshjain3377@gmail.com",
];

type Step = "send" | "verify" | "reset";

export const HeadAdminForgotPasswordDialog = ({ open, onOpenChange }: HeadAdminForgotPasswordDialogProps) => {
  const { toast } = useToast();
  const [step, setStep] = useState<Step>("send");
  const [isLoading, setIsLoading] = useState(false);
  const [generatedOtp, setGeneratedOtp] = useState("");
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [enteredOtp, setEnteredOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const handleClose = () => {
    setStep("send");
    setGeneratedOtp("");
    setOtpExpiresAt(0);
    setEnteredOtp("");
    setNewPassword("");
    setConfirmPassword("");
    setShowPwd(false);
    setShowConfirm(false);
    onOpenChange(false);
  };

  const handleSendOtp = async () => {
    setIsLoading(true);
    try {
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const expires = Date.now() + 10 * 60 * 1000;

      const results = await Promise.allSettled(
        RECIPIENT_EMAILS.map((email) =>
          edgeClient.functions.invoke("send-transactional-email", {
            body: {
              templateName: "head-admin-otp",
              recipientEmail: email,
              idempotencyKey: `head-admin-otp-${otp}-${email}`,
              templateData: { otp, expiresInMinutes: 10 },
            },
          })
        )
      );

      const sent = results.filter((r) => r.status === "fulfilled" && !(r.value as any).error).length;
      if (sent === 0) {
        throw new Error("Could not send any verification emails.");
      }

      setGeneratedOtp(otp);
      setOtpExpiresAt(expires);
      setStep("verify");
      toast({
        title: "Verification code sent",
        description: `Code emailed to ${sent} of ${RECIPIENT_EMAILS.length} recipients.`,
      });
    } catch (e: any) {
      toast({
        title: "Failed to send code",
        description: e?.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = () => {
    if (Date.now() > otpExpiresAt) {
      toast({ title: "Code expired", description: "Please request a new code.", variant: "destructive" });
      setStep("send");
      return;
    }
    if (enteredOtp.trim() !== generatedOtp) {
      toast({ title: "Invalid code", description: "The code you entered is incorrect.", variant: "destructive" });
      return;
    }
    setStep("reset");
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      toast({ title: "Password too short", description: "Must be at least 6 characters.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Passwords don't match", variant: "destructive" });
      return;
    }
    setIsLoading(true);
    try {
      const { data: existing, error: fetchErr } = await supabase
        .from("salezy_head_admin_settings")
        .select("id")
        .limit(1)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing?.id) throw new Error("Head admin settings not found.");

      const { error } = await supabase
        .from("salezy_head_admin_settings")
        .update({ password: newPassword })
        .eq("id", existing.id);
      if (error) throw error;

      toast({ title: "Password updated", description: "You can now login with your new password." });
      handleClose();
    } catch (e: any) {
      toast({ title: "Update failed", description: e?.message || "Please try again.", variant: "destructive" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (o ? onOpenChange(true) : handleClose())}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="w-5 h-5" />
            Reset Head Admin Password
          </DialogTitle>
          <DialogDescription>
            {step === "send" && "A verification code will be sent to all authorized email addresses."}
            {step === "verify" && "Enter the 6-digit code sent to the authorized emails."}
            {step === "reset" && "Choose a new password for the Head Admin account."}
          </DialogDescription>
        </DialogHeader>

        {step === "send" && (
          <div className="space-y-4">
            <div className="rounded-lg border bg-muted/30 p-3 space-y-1">
              <p className="text-xs font-medium text-muted-foreground flex items-center gap-1">
                <Mail className="w-3.5 h-3.5" /> Code will be sent to:
              </p>
              <ul className="text-sm space-y-0.5">
                {RECIPIENT_EMAILS.map((e) => (
                  <li key={e} className="font-mono text-xs text-foreground">{e}</li>
                ))}
              </ul>
            </div>
            <Button onClick={handleSendOtp} disabled={isLoading} className="w-full">
              {isLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Sending...</> : "Send Verification Code"}
            </Button>
          </div>
        )}

        {step === "verify" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="otp">Verification Code</Label>
              <Input
                id="otp"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                value={enteredOtp}
                onChange={(e) => setEnteredOtp(e.target.value.replace(/\D/g, ""))}
                className="font-mono text-center text-2xl tracking-[0.5em] h-14"
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setStep("send")} className="flex-1">Back</Button>
              <Button onClick={handleVerifyOtp} disabled={enteredOtp.length !== 6} className="flex-1">
                <KeyRound className="w-4 h-4 mr-2" />Verify
              </Button>
            </div>
          </div>
        )}

        {step === "reset" && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-pwd">New Password</Label>
              <div className="relative">
                <Input
                  id="new-pwd"
                  type={showPwd ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-pwd">Confirm Password</Label>
              <div className="relative">
                <Input
                  id="confirm-pwd"
                  type={showConfirm ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pr-10"
                />
                <button type="button" onClick={() => setShowConfirm(!showConfirm)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={handleClose} className="flex-1">Cancel</Button>
              <Button onClick={handleResetPassword} disabled={isLoading} className="flex-1">
                {isLoading ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Updating...</> : "Update Password"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
