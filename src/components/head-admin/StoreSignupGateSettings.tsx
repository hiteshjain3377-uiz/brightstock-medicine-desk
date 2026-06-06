import { useEffect, useState } from "react";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, Loader2, Eye, EyeOff, Lock, Copy, Check } from "lucide-react";
import { getHeadAdminCreds } from "@/lib/head-admin-session";

const StoreSignupGateSettings = () => {
  const { toast } = useToast();

  const [currentGatePassword, setCurrentGatePassword] = useState<string>("");
  const [loadingCurrent, setLoadingCurrent] = useState(true);
  const [showCurrent, setShowCurrent] = useState(false);
  const [copied, setCopied] = useState(false);

  const [currentInput, setCurrentInput] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showInputs, setShowInputs] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadPassword = async () => {
    try {
      const creds = getHeadAdminCreds();
      if (!creds) {
        setCurrentGatePassword("");
        return;
      }
      const { data, error } = await edgeClient.functions.invoke(
        "manage-store-signup-gate",
        { body: { action: "get", accessCode: creds.accessCode, password: creds.password } },
      );
      if (error) throw error;
      setCurrentGatePassword(String((data as { password?: string })?.password || ""));
    } catch {
      setCurrentGatePassword("");
    } finally {
      setLoadingCurrent(false);
    }
  };

  useEffect(() => {
    loadPassword();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCopy = async () => {
    if (!currentGatePassword) return;
    try {
      await navigator.clipboard.writeText(currentGatePassword);
      setCopied(true);
      toast({ title: "Copied", description: "Store signup password copied." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  const handleUpdate = async () => {
    if (!currentInput || !newPassword || !confirmPassword) {
      toast({ title: "Missing fields", description: "Fill in all password fields.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Mismatch", description: "New password and confirm do not match.", variant: "destructive" });
      return;
    }
    const creds = getHeadAdminCreds();
    if (!creds) {
      toast({ title: "Session expired", description: "Please log in again.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await edgeClient.functions.invoke(
        "manage-store-signup-gate",
        {
          body: {
            action: "update",
            accessCode: creds.accessCode,
            password: creds.password,
            currentGatePassword: currentInput,
            newPassword,
          },
        },
      );
      if (error) throw error;
      const resp = data as { ok?: boolean; error?: string };
      if (!resp?.ok) {
        if (resp?.error === "wrong_current") {
          toast({ title: "Wrong password", description: "Current store-signup password is incorrect.", variant: "destructive" });
        } else {
          toast({ title: "Error", description: resp?.error || "Could not update.", variant: "destructive" });
        }
        return;
      }
      toast({ title: "Password updated", description: "Store signup password has been changed." });
      setCurrentInput("");
      setNewPassword("");
      setConfirmPassword("");
      await loadPassword();
    } catch {
      toast({ title: "Error", description: "Could not update password.", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Lock className="w-5 h-5" />
          Store Signup Page Password
        </CardTitle>
        <CardDescription>
          This password gates the public /store-signup page. Update it here to change what visitors must enter.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Label>Current Password</Label>
          <div className="relative">
            <Input
              type={showCurrent ? "text" : "password"}
              value={loadingCurrent ? "Loading..." : currentGatePassword || "Not set"}
              readOnly
              className="pr-20 font-mono"
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowCurrent(!showCurrent)}
                disabled={!currentGatePassword}
              >
                {showCurrent ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleCopy}
                disabled={!currentGatePassword}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
        </div>

        <div className="pt-2 border-t space-y-4">
          <div className="space-y-2">
            <Label>Current Password</Label>
            <div className="relative">
              <Input
                type={showInputs ? "text" : "password"}
                placeholder="Enter current store-signup password"
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                className="pr-10"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowInputs(!showInputs)}
              >
                {showInputs ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type={showInputs ? "text" : "password"}
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Confirm Password</Label>
              <Input
                type={showInputs ? "text" : "password"}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={handleUpdate} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Update Password
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default StoreSignupGateSettings;
