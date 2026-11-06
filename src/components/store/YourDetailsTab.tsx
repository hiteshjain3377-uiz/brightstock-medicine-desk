import { useState, useEffect, type ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Save, Store as StoreIcon, UserCircle, Users } from "lucide-react";
import { syncStoreById } from "@/lib/superadmin-sync";
import { storeRegistrationDetails } from "@/lib/store-registration-details";

interface YourDetailsTabProps {
  storeId: string;
}

interface DetailsForm {
  name: string;
  email: string;
  contact_number: string;
  business_whatsapp_number: string;
  gst_number: string;
  address_state: string;
  country_name: string;
  owner_name: string;
  owner_email: string;
  owner_contact_number: string;
  owner_whatsapp_number: string;
  second_owner_name: string;
  second_owner_email: string;
  second_owner_contact_number: string;
  second_owner_whatsapp_number: string;
}

const EMPTY: DetailsForm = {
  name: "",
  email: "",
  contact_number: "",
  business_whatsapp_number: "",
  gst_number: "",
  address_state: "",
  country_name: "",
  owner_name: "",
  owner_email: "",
  owner_contact_number: "",
  owner_whatsapp_number: "",
  second_owner_name: "",
  second_owner_email: "",
  second_owner_contact_number: "",
  second_owner_whatsapp_number: "",
};

export const YourDetailsTab = ({ storeId, children }: YourDetailsTabProps & { children?: ReactNode }) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<DetailsForm>(EMPTY);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("salezy_stores")
        .select(
          "name, email, contact_number, business_whatsapp_number, gst_number, address_state, country_name, owner_name, owner_email, owner_contact_number, owner_whatsapp_number, second_owner_name, second_owner_email, second_owner_contact_number, second_owner_whatsapp_number"
        )
        .eq("id", storeId)
        .maybeSingle();

      if (error) {
        toast({ title: "Failed to load details", description: error.message, variant: "destructive" });
      } else if (data) {
        setForm({
          name: data.name ?? "",
          email: data.email ?? "",
          contact_number: data.contact_number ?? "",
          business_whatsapp_number: data.business_whatsapp_number ?? "",
          gst_number: data.gst_number ?? "",
          address_state: data.address_state ?? "",
          country_name: data.country_name ?? "",
          owner_name: data.owner_name ?? "",
          owner_email: data.owner_email ?? "",
          owner_contact_number: data.owner_contact_number ?? "",
          owner_whatsapp_number: data.owner_whatsapp_number ?? "",
          second_owner_name: data.second_owner_name ?? "",
          second_owner_email: data.second_owner_email ?? "",
          second_owner_contact_number: data.second_owner_contact_number ?? "",
          second_owner_whatsapp_number: data.second_owner_whatsapp_number ?? "",
        });
      }
      setLoading(false);
    };
    if (storeId) load();
  }, [storeId, toast]);

  const set = (k: keyof DetailsForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((p) => ({ ...p, [k]: e.target.value }));

  const handleSave = async () => {
    if (!form.email.trim()) {
      toast({ title: "Store email is required", variant: "destructive" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) {
      toast({ title: "Please enter a valid store email", variant: "destructive" });
      return;
    }
    if (!form.owner_name.trim()) {
      toast({ title: "Owner name is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("salezy_stores")
      .update({
        // name is intentionally NOT updated (locked)
        email: form.email.trim().toLowerCase(),
        contact_number: form.contact_number.trim() || null,
        business_whatsapp_number: form.business_whatsapp_number.trim() || null,
        ...storeRegistrationDetails(form.gst_number, form.address_state),
        owner_name: form.owner_name.trim(),
        owner_email: form.owner_email.trim().toLowerCase() || null,
        owner_contact_number: form.owner_contact_number.trim() || null,
        owner_whatsapp_number: form.owner_whatsapp_number.trim() || null,
        second_owner_name: form.second_owner_name.trim() || null,
        second_owner_email: form.second_owner_email.trim().toLowerCase() || null,
        second_owner_contact_number: form.second_owner_contact_number.trim() || null,
        second_owner_whatsapp_number: form.second_owner_whatsapp_number.trim() || null,
      })
      .eq("id", storeId);

    setSaving(false);

    if (error) {
      toast({ title: "Failed to update", description: error.message, variant: "destructive" });
      return;
    }

    // Push to Hub (HeadAdmin) so the store directory reflects the new details
    void syncStoreById("head-admin", storeId);

    toast({ title: "✓ Your details have been updated successfully" });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6">
      {/* Store Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <StoreIcon className="w-5 h-5" />
            Store Information
          </CardTitle>
          <CardDescription>Update your store contact details</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4 items-start">
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="store-name">Store Name (locked)</Label>
            <Input id="store-name" value={form.name} disabled readOnly />
            <p className="text-xs text-muted-foreground">
              Store name cannot be changed. Contact Head Admin if a change is required.
            </p>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="store-email">Store Email *</Label>
            <Input id="store-email" type="email" value={form.email} onChange={set("email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-country">Country</Label>
            <Input id="store-country" value={form.country_name} readOnly />
          </div>
          <div className="space-y-2">
            <Label htmlFor="store-state">State</Label>
            <Input id="store-state" value={form.address_state} onChange={set("address_state")} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="store-gst">Store GST No.</Label>
            <Input id="store-gst" value={form.gst_number} onChange={set("gst_number")} maxLength={15} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="store-contact">Store Contact Number</Label>
            <Input id="store-contact" type="tel" value={form.contact_number} onChange={set("contact_number")} />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="store-wa">Store WhatsApp Number</Label>
            <Input
              id="store-wa"
              type="tel"
              value={form.business_whatsapp_number}
              onChange={set("business_whatsapp_number")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Owner Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCircle className="w-5 h-5" />
            Owner Information
          </CardTitle>
          <CardDescription>Primary owner details</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4 items-start">
          <div className="space-y-2">
            <Label htmlFor="owner-name">Owner Name *</Label>
            <Input id="owner-name" value={form.owner_name} onChange={set("owner_name")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-email">Owner Email</Label>
            <Input id="owner-email" type="email" value={form.owner_email} onChange={set("owner_email")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-contact">Owner Contact Number</Label>
            <Input
              id="owner-contact"
              type="tel"
              value={form.owner_contact_number}
              onChange={set("owner_contact_number")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="owner-wa">Owner WhatsApp Number</Label>
            <Input
              id="owner-wa"
              type="tel"
              value={form.owner_whatsapp_number}
              onChange={set("owner_whatsapp_number")}
            />
          </div>
        </CardContent>
      </Card>

      {/* Second Owner Information */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="w-5 h-5" />
            Second Owner Information (Optional)
          </CardTitle>
          <CardDescription>Optional secondary owner details</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2 lg:grid-cols-4 items-start">
          <div className="space-y-2">
            <Label htmlFor="so-name">Second Owner Name</Label>
            <Input id="so-name" value={form.second_owner_name} onChange={set("second_owner_name")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="so-email">Second Owner Email</Label>
            <Input
              id="so-email"
              type="email"
              value={form.second_owner_email}
              onChange={set("second_owner_email")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="so-contact">Second Owner Contact Number</Label>
            <Input
              id="so-contact"
              type="tel"
              value={form.second_owner_contact_number}
              onChange={set("second_owner_contact_number")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="so-wa">Second Owner WhatsApp Number</Label>
            <Input
              id="so-wa"
              type="tel"
              value={form.second_owner_whatsapp_number}
              onChange={set("second_owner_whatsapp_number")}
            />
          </div>
        </CardContent>
      </Card>

      {children && <div>{children}</div>}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
};

export default YourDetailsTab;
