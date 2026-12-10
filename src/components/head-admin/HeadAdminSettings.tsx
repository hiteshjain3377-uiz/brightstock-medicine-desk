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
import { getHeadAdminCreds, saveHeadAdminCreds } from "@/lib/head-admin-session";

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

  const [company, setCompany] = useState({
    company_name: "",
    company_address: "",
    company_city: "",
    company_country: "",
    company_pincode: "",
    company_email: "",
    company_gst_number: "",
    company_state: "",
    gst_tax_type: "cgst_sgst",
    invoice_sac_code: "998315",
    subscription_gst_percent: 18,
  });
  const [loadingGst, setLoadingGst] = useState(true);
  const [savingGst, setSavingGst] = useState(false);
  const [settingsId, setSettingsId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { data } = await supabase
          .from("medico_head_admin_settings" as any)
          .select(
            "id, company_name, company_address, company_city, company_country, company_pincode, company_email, company_gst_number, company_state, gst_tax_type, invoice_sac_code, subscription_gst_percent"
          )
          .maybeSingle();
        if (active && data) {
          const d = data as any;
          setSettingsId(d.id);
          setCompany({
            company_name: d.company_name ?? "",
            company_address: d.company_address ?? "",
            company_city: d.company_city ?? "",
            company_country: d.company_country ?? "",
            company_pincode: d.company_pincode ?? "",
            company_email: d.company_email ?? "",
            company_gst_number: d.company_gst_number ?? "",
            company_state: d.company_state ?? "",
            gst_tax_type: d.gst_tax_type ?? "cgst_sgst",
            invoice_sac_code: d.invoice_sac_code ?? "998315",
            subscription_gst_percent: Number(d.subscription_gst_percent ?? 18),
          });
        }
      } catch {
        // columns may not exist yet
      } finally {
        if (active) setLoadingGst(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const setCompanyField = (key: keyof typeof company, value: string | number) =>
    setCompany((prev) => ({ ...prev, [key]: value }));

  const handleSaveGst = async () => {
    if (!settingsId) return;
    setSavingGst(true);
    try {
      const { error } = await supabase
        .from("medico_head_admin_settings" as any)
        .update({
          company_name: company.company_name.trim() || null,
          company_address: company.company_address.trim() || null,
          company_city: company.company_city.trim() || null,
          company_country: company.company_country.trim() || null,
          company_pincode: company.company_pincode.trim() || null,
          company_email: company.company_email.trim() || null,
          company_gst_number: company.company_gst_number.trim() || null,
          company_state: company.company_state.trim() || null,
          gst_tax_type: company.gst_tax_type,
          invoice_sac_code: company.invoice_sac_code.trim() || null,
          subscription_gst_percent: Number(company.subscription_gst_percent) || 0,
          updated_at: new Date().toISOString(),
        } as any)
        .eq('id', settingsId);
      if (error) throw error;
      toast({ title: "Invoice details saved", description: "New invoices will use these company and tax details." });
    } catch {
      toast({ title: "Error", description: "Could not save invoice details.", variant: "destructive" });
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

    const creds = getHeadAdminCreds();
    if (!creds) {
      toast({ title: "Session expired", description: "Please log in again.", variant: "destructive" });
      return;
    }

    setSaving(true);
    try {
      const { data, error } = await edgeClient.functions.invoke("update-head-admin-password", {
        body: { accessCode: creds.accessCode, currentPassword, newPassword },
      });
      if (error) throw error;
      const resp = data as { ok?: boolean; error?: string };
      if (!resp?.ok) {
        const msg =
          resp?.error === "wrong_current" ? "Current password is incorrect."
          : resp?.error === "invalid_length" ? "New password must be at least 6 characters."
          : resp?.error === "unauthorized" ? "Session is invalid. Please log in again."
          : "Could not update password.";
        toast({ title: "Error", description: msg, variant: "destructive" });
        setSaving(false);
        return;
      }

      saveHeadAdminCreds({ accessCode: creds.accessCode, password: newPassword });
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

      {/* Company & invoice details — printed on every subscription invoice */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Company & Invoice Details
          </CardTitle>
          <CardDescription>
            These details appear in the “From” block and tax breakup of every subscription
            invoice. Changes apply to all newly generated invoices automatically.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Business / Company Name</Label>
              <Input
                placeholder={loadingGst ? "Loading..." : "e.g. MEDIco Local by Bisionn"}
                value={company.company_name}
                onChange={(e) => setCompanyField("company_name", e.target.value)}
                disabled={loadingGst}
              />
            </div>
            <div className="space-y-2">
              <Label>Billing Email</Label>
              <Input
                type="email"
                placeholder="e.g. support@bisionn.in"
                value={company.company_email}
                onChange={(e) => setCompanyField("company_email", e.target.value)}
                disabled={loadingGst}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Registered Business Address</Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                placeholder="Location / Street area (e.g. Newtown)"
                value={company.company_address}
                onChange={(e) => setCompanyField("company_address", e.target.value)}
                disabled={loadingGst}
              />
              <Input
                placeholder="City (e.g. Kolkata)"
                value={company.company_city}
                onChange={(e) => setCompanyField("company_city", e.target.value)}
                disabled={loadingGst}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                placeholder="State (e.g. West Bengal)"
                value={company.company_state}
                onChange={(e) => setCompanyField("company_state", e.target.value)}
                disabled={loadingGst}
              />
              <Input
                placeholder="Country (e.g. India)"
                value={company.company_country}
                onChange={(e) => setCompanyField("company_country", e.target.value)}
                disabled={loadingGst}
              />
              <Input
                placeholder="PIN (e.g. 700156)"
                value={company.company_pincode}
                onChange={(e) => setCompanyField("company_pincode", e.target.value)}
                className="font-mono"
                disabled={loadingGst}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Printed on invoices as LOCATION, CITY, STATE, COUNTRY in bold capitals, with the PIN below.
            </p>
          </div>

          <div className="space-y-2">
            <Label>GST Number (GSTIN)</Label>
            <Input
              placeholder="e.g. 22AAAAA0000A1Z5"
              value={company.company_gst_number}
              onChange={(e) => setCompanyField("company_gst_number", e.target.value.toUpperCase())}
              maxLength={20}
              className="font-mono uppercase sm:max-w-sm"
              disabled={loadingGst}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Tax Type</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={company.gst_tax_type}
                onChange={(e) => setCompanyField("gst_tax_type", e.target.value)}
                disabled={loadingGst}
              >
                <option value="cgst_sgst">CGST + SGST</option>
                <option value="igst">IGST</option>
                <option value="none">No tax</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label>Total GST Rate (%)</Label>
              <Input
                type="number"
                min={0}
                max={100}
                step="0.01"
                value={company.subscription_gst_percent}
                onChange={(e) => setCompanyField("subscription_gst_percent", parseFloat(e.target.value) || 0)}
                disabled={loadingGst}
              />
            </div>
            <div className="space-y-2">
              <Label>SAC Code</Label>
              <Input
                placeholder="998315"
                value={company.invoice_sac_code}
                onChange={(e) => setCompanyField("invoice_sac_code", e.target.value)}
                className="font-mono"
                disabled={loadingGst}
              />
            </div>
          </div>

          <Button onClick={handleSaveGst} disabled={savingGst || loadingGst}>
            {savingGst ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Save Invoice Details
          </Button>
          <p className="text-xs text-muted-foreground">
            Leave a field blank to omit it from invoices. Already-issued invoices keep the
            details that applied when they were generated.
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
