import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Save, Loader2, Eye, EyeOff, Shield, KeyRound, Copy, Check, Receipt } from "lucide-react";
import ParentIntegration from "@/components/store/ParentIntegration";
import CountryManagement from "@/components/head-admin/CountryManagement";
import StoreSignupGateSettings from "@/components/head-admin/StoreSignupGateSettings";
import { getHeadAdminCreds } from "@/lib/head-admin-session";

interface HeadAdminSettingsProps {
  storeId?: string;
}

const HeadAdminSettings = ({ storeId }: HeadAdminSettingsProps) => {
  const { toast } = useToast();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);

  const [accessCode, setAccessCode] = useState<string>("");
  const [loadingAccessCode, setLoadingAccessCode] = useState(true);
  const [showAccessCode, setShowAccessCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const [companyGstNumber, setCompanyGstNumber] = useState<string>("");
  const [loadingGst, setLoadingGst] = useState(true);
  const [savingGst, setSavingGst] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from("SALEzy_head_admin_settings" as any)
          .select("company_gst_number")
          .maybeSingle();
        if (active && data) {
          setCompanyGstNumber(((data as any).company_gst_number ?? "") as string);
        }
      } catch {
        // ignore
      } finally {
        if (active) setLoadingGst(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const handleSaveGst = async () => {
    setSavingGst(true);
    try {
      const { error } = await supabase
        .from("SALEzy_head_admin_settings" as any)
        .update({ company_gst_number: companyGstNumber.trim() || null, updated_at: new Date().toISOString() } as any)
        .not("id", "is", null);
      if (error) throw error;
      toast({ title: "GST number saved", description: "Your company GST number will now appear on all subscription invoices." });
    } catch {
      toast({ title: "Error", description: "Could not save GST number.", variant: "destructive" });
    }
    setSavingGst(false);
  };


  useEffect(() => {
    (async () => {
      try {
        const creds = getHeadAdminCreds();
        if (!creds) {
          setAccessCode("");
          return;
        }
        const { data, error } = await edgeClient.functions.invoke("get-head-admin-access-code", {
          body: { accessCode: creds.accessCode, password: creds.password },
        });
        if (error) throw error;
        setAccessCode((data as { accessCode?: string })?.accessCode || "");
      } catch {
        setAccessCode("");
      } finally {
        setLoadingAccessCode(false);
      }
    })();
  }, []);

  const handleCopyAccessCode = async () => {
    if (!accessCode) return;
    try {
      await navigator.clipboard.writeText(accessCode);
      setCopied(true);
      toast({ title: "Copied", description: "Access code copied to clipboard." });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed", description: "Could not copy to clipboard.", variant: "destructive" });
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      toast({ title: "Missing fields", description: "Please fill in all password fields.", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Mismatch", description: "New password and confirm password do not match.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { data: settings, error: fetchError } = await supabase
        .from("SALEzy_head_admin_settings")
        .select("password")
        .single();

      if (fetchError) throw fetchError;

      if (currentPassword !== settings.password) {
        toast({ title: "Wrong password", description: "Current password is incorrect.", variant: "destructive" });
        setSaving(false);
        return;
      }

      const { error: updateError } = await supabase
        .from("SALEzy_head_admin_settings")
        .update({ password: newPassword, updated_at: new Date().toISOString() })
        .eq("password", currentPassword);

      if (updateError) throw updateError;

      toast({ title: "Password updated", description: "Your Head Admin password has been changed." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      toast({ title: "Error", description: "Could not update password.", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      {/* Access Code Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="w-5 h-5" />
            Head Admin Access Code
          </CardTitle>
          <CardDescription>
            Use this access code along with your password to log in to the Head Admin portal.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Label>Access Code</Label>
          <div className="relative">
            <Input
              type={showAccessCode ? "text" : "password"}
              value={loadingAccessCode ? "Loading..." : accessCode || "Not set"}
              readOnly
              className="pr-20 font-mono"
            />
            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowAccessCode(!showAccessCode)}
                disabled={!accessCode}
              >
                {showAccessCode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={handleCopyAccessCode}
                disabled={!accessCode}
              >
                {copied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Keep this code private. Anyone with the access code and password can sign in as Head Admin.
          </p>
        </CardContent>
      </Card>

      {/* Change Password Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="w-5 h-5" />
            Change Password
          </CardTitle>
          <CardDescription>Update your Head Admin login password.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Current Password</Label>
            <div className="relative">
              <Input
                type={showPasswords ? "text" : "password"}
                placeholder="Enter current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="pr-10"
              />
              <Button
                variant="ghost"
                size="icon"
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                onClick={() => setShowPasswords(!showPasswords)}
              >
                {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>New Password</Label>
              <Input
                type={showPasswords ? "text" : "password"}
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Confirm Password</Label>
              <Input
                type={showPasswords ? "text" : "password"}
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
          <Button onClick={handleChangePassword} disabled={saving}>
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Update Password
          </Button>
        </CardContent>
      </Card>

      {/* Company GST Number — printed on all subscription invoices */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Company GST Number
          </CardTitle>
          <CardDescription>
            Enter your company GSTIN. It will be shown in the “From” block of every
            subscription / e-invoice that customers receive.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Label>GST Number (GSTIN)</Label>
          <Input
            placeholder={loadingGst ? "Loading..." : "e.g. 22AAAAA0000A1Z5"}
            value={companyGstNumber}
            onChange={(e) => setCompanyGstNumber(e.target.value.toUpperCase())}
            maxLength={20}
            className="font-mono uppercase"
            disabled={loadingGst}
          />
          <Button onClick={handleSaveGst} disabled={savingGst || loadingGst}>
            {savingGst ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save GST Number
          </Button>
          <p className="text-xs text-muted-foreground">
            Leave blank to omit GST number from invoices.
          </p>
        </CardContent>
      </Card>

      {/* Store Signup Page Password */}
      <StoreSignupGateSettings />


      {/* Countries & Pricing */}
      <CountryManagement />

      {/* Parent Integration / API Key Section */}
      <ParentIntegration storeId={storeId || "head-admin"} />
    </div>
  );
};

export default HeadAdminSettings;
