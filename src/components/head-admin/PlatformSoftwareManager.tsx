import { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, ExternalLink, Loader2, Upload, X, ImageIcon, Plug } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import { getHeadAdminCreds } from "@/lib/head-admin-session";

const DATA_PERMISSION_OPTIONS = [
  { key: "sales", label: "Sales" },
  { key: "orders", label: "Orders" },
  { key: "expenses", label: "Expenses" },
  { key: "staff", label: "Staff" },
  { key: "cash_register", label: "Cash Register" },
  { key: "inventory", label: "Inventory" },
  { key: "customers", label: "Customers" },
];

interface PlatformSoftware {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  default_url: string | null;
  is_active: boolean;
  display_order: number;
  logo_url: string | null;
  addon_supabase_url: string | null;
  webhook_endpoint: string | null;
  webhook_enabled: boolean;
  data_permissions: string[];
}

const ICON_OPTIONS = [
  "UtensilsCrossed", "ClipboardCheck", "Calculator", "Package", "Users",
  "Calendar", "BarChart3", "ShoppingCart", "Truck", "Briefcase",
  "Monitor", "Smartphone", "Building", "Warehouse", "CreditCard",
  "FileText", "Settings", "Box", "AppWindow", "Store",
];

const PlatformSoftwareManager = () => {
  const { toast } = useToast();
  const [softwares, setSoftwares] = useState<PlatformSoftware[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PlatformSoftware | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<PlatformSoftware | null>(null);

  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formIcon, setFormIcon] = useState("Box");
  const [formUrl, setFormUrl] = useState("");
  const [formLogoUrl, setFormLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [useCustomLogo, setUseCustomLogo] = useState(false);
  const [formAddonUrl, setFormAddonUrl] = useState("");
  const [formWebhook, setFormWebhook] = useState("");
  const [formWebhookEnabled, setFormWebhookEnabled] = useState(false);
  const [formPermissions, setFormPermissions] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { fetchSoftwares(); }, []);

  const fetchSoftwares = async () => {
    const { data } = await supabase
      .from("menufy_platform_softwares")
      .select("*")
      .order("display_order");
    setSoftwares((data as PlatformSoftware[]) || []);
    setLoading(false);
  };

  const resetIntegrationFields = () => {
    setFormAddonUrl("");
    setFormWebhook("");
    setFormWebhookEnabled(false);
    setFormPermissions([]);
  };

  const openAdd = () => {
    setEditing(null);
    setFormName("");
    setFormDescription("");
    setFormIcon("Box");
    setFormUrl("");
    setFormLogoUrl(null);
    setUseCustomLogo(false);
    resetIntegrationFields();
    setDialogOpen(true);
  };

  const openEdit = (sw: PlatformSoftware) => {
    setEditing(sw);
    setFormName(sw.name);
    setFormDescription(sw.description || "");
    setFormIcon(sw.icon_name);
    setFormUrl(sw.default_url || "");
    setFormLogoUrl(sw.logo_url || null);
    setUseCustomLogo(!!sw.logo_url);
    setFormAddonUrl(sw.addon_supabase_url || "");
    setFormWebhook(sw.webhook_endpoint || "");
    setFormWebhookEnabled(!!sw.webhook_enabled);
    setFormPermissions(Array.isArray(sw.data_permissions) ? sw.data_permissions : []);
    setDialogOpen(true);
  };

  const togglePermission = (key: string) => {
    setFormPermissions((prev) => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const handleUploadLogo = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please upload an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max 2MB allowed.", variant: "destructive" });
      return;
    }

    setUploading(true);
    const ext = (file.name.split(".").pop() || "png").toLowerCase();
    const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

    const creds = getHeadAdminCreds();
    if (!creds) {
      toast({ title: "Session expired", description: "Please sign in to Head Admin again.", variant: "destructive" });
      setUploading(false);
      return;
    }

    const dataBase64: string = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

    const { data: uploadRes, error } = await edgeClient.functions.invoke("upload-public-asset", {
      body: {
        bucket: "software-logos",
        fileName,
        contentType: file.type,
        dataBase64,
        headAdminAccessCode: creds.accessCode,
        headAdminPassword: creds.password,
      },
    });

    if (error || !uploadRes?.success) {
      toast({ title: "Upload failed", description: error?.message || uploadRes?.error || "Unknown error", variant: "destructive" });
      setUploading(false);
      return;
    }

    setFormLogoUrl(uploadRes.publicUrl as string);
    setUseCustomLogo(true);
    setUploading(false);
    toast({ title: "Logo uploaded" });
  };

  const removeLogo = () => {
    setFormLogoUrl(null);
    setUseCustomLogo(false);
  };

  const handleSave = async () => {
    if (!formName.trim()) {
      toast({ title: "Name required", variant: "destructive" });
      return;
    }
    setSaving(true);
    const payload = {
      name: formName.trim(),
      description: formDescription.trim() || null,
      icon_name: formIcon,
      default_url: formUrl.trim() || null,
      logo_url: useCustomLogo ? formLogoUrl : null,
      addon_supabase_url: formAddonUrl.trim() || null,
      addon_supabase_anon_key: null,
      webhook_endpoint: formWebhook.trim() || null,
      webhook_enabled: formWebhookEnabled,
      data_permissions: formPermissions,
    };

    if (editing) {
      const { error } = await supabase
        .from("menufy_platform_softwares")
        .update({ ...payload, updated_at: new Date().toISOString() } as any)
        .eq("id", editing.id);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); }
      else { toast({ title: "Software updated" }); }
    } else {
      const maxOrder = softwares.length > 0 ? Math.max(...softwares.map(s => s.display_order)) + 1 : 0;
      const { error } = await supabase
        .from("menufy_platform_softwares")
        .insert({ ...payload, display_order: maxOrder, is_active: true } as any);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); }
      else { toast({ title: "Software added" }); }
    }

    setSaving(false);
    setDialogOpen(false);
    fetchSoftwares();
  };

  const toggleActive = async (sw: PlatformSoftware) => {
    await supabase
      .from("menufy_platform_softwares")
      .update({ is_active: !sw.is_active, updated_at: new Date().toISOString() })
      .eq("id", sw.id);
    toast({ title: sw.is_active ? "Software disabled" : "Software enabled" });
    fetchSoftwares();
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    await supabase.from("menufy_store_softwares").delete().eq("platform_software_id", deleteConfirm.id);
    await supabase.from("menufy_platform_softwares").delete().eq("id", deleteConfirm.id);
    toast({ title: "Software deleted" });
    setDeleteConfirm(null);
    fetchSoftwares();
  };

  const getIcon = (iconName: string) => {
    const Icon = (LucideIcons as any)[iconName];
    return Icon || LucideIcons.Box;
  };

  const renderSoftwareIcon = (sw: PlatformSoftware, size: "sm" | "md" = "md") => {
    const dim = size === "sm" ? "w-8 h-8" : "w-10 h-10";
    const imgDim = size === "sm" ? "w-5 h-5" : "w-6 h-6";
    const iconDim = size === "sm" ? "w-4 h-4" : "w-5 h-5";

    if (sw.logo_url) {
      return (
        <div className={cn(dim, "rounded-lg bg-muted flex items-center justify-center overflow-hidden")}>
          <img src={sw.logo_url} alt={sw.name} className={cn(imgDim, "object-contain")} />
        </div>
      );
    }
    const Icon = getIcon(sw.icon_name);
    return (
      <div className={cn(dim, "rounded-lg bg-primary/10 flex items-center justify-center text-primary")}>
        <Icon className={iconDim} />
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Platform Softwares</h1>
          <p className="text-sm text-muted-foreground">
            Define the softwares available for stores to use
          </p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="w-4 h-4" /> Add Software
        </Button>
      </div>

      {softwares.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No softwares configured yet. Click "Add Software" to create one.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {softwares.map((sw) => (
            <Card key={sw.id} className={cn("relative transition-all", !sw.is_active && "opacity-50")}>
              <CardHeader className="pb-3">
                <div className="flex items-center gap-3">
                  {renderSoftwareIcon(sw)}
                  <div className="flex-1 min-w-0">
                    <CardTitle className="text-sm flex items-center gap-2">
                      {sw.name}
                      {!sw.is_active && <Badge variant="secondary" className="text-[10px]">Disabled</Badge>}
                    </CardTitle>
                    <CardDescription className="text-xs line-clamp-1">{sw.description || "No description"}</CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                {sw.default_url && (
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ExternalLink className="w-3 h-3 shrink-0" />
                    <span className="truncate">{sw.default_url}</span>
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">Active</span>
                    <Switch checked={sw.is_active} onCheckedChange={() => toggleActive(sw)} />
                  </div>
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(sw)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteConfirm(sw)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Software" : "Add Software"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Software Name *</Label>
              <Input value={formName} onChange={(e) => setFormName(e.target.value)} placeholder="e.g. Attendance Manager" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input value={formDescription} onChange={(e) => setFormDescription(e.target.value)} placeholder="Short description" />
            </div>
            <div className="space-y-2">
              <Label>Default URL</Label>
              <Input value={formUrl} onChange={(e) => setFormUrl(e.target.value)} placeholder="https://your-software.lovable.app" />
            </div>

            {/* Logo Upload */}
            <div className="space-y-2">
              <Label>Custom Logo</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadLogo(f);
                  e.target.value = "";
                }}
              />
              {formLogoUrl ? (
                <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
                  <img src={formLogoUrl} alt="Logo" className="w-12 h-12 object-contain rounded-md border" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-muted-foreground truncate">Custom logo uploaded</p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => fileInputRef.current?.click()}>
                      Change
                    </Button>
                    <Button size="sm" variant="ghost" className="h-7 text-xs text-destructive" onClick={removeLogo}>
                      <X className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full gap-2 h-16 border-dashed"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      <span className="text-sm">Upload Logo (max 2MB)</span>
                    </>
                  )}
                </Button>
              )}
              {!useCustomLogo && (
                <p className="text-[11px] text-muted-foreground">
                  No logo? A Lucide icon will be used as fallback.
                </p>
              )}
            </div>

            {/* Icon Picker (fallback) */}
            {!useCustomLogo && (
              <div className="space-y-2">
                <Label>Fallback Icon</Label>
                <div className="grid grid-cols-5 gap-2">
                  {ICON_OPTIONS.map((name) => {
                    const Ic = getIcon(name);
                    return (
                      <button
                        key={name}
                        onClick={() => setFormIcon(name)}
                        className={cn(
                          "flex flex-col items-center gap-1 p-2 rounded-lg border text-xs transition-colors",
                          formIcon === name
                            ? "border-primary bg-primary/10 text-primary"
                            : "border-border hover:bg-muted text-muted-foreground"
                        )}
                      >
                        <Ic className="w-4 h-4" />
                        <span className="truncate w-full text-center text-[9px]">{name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Integration / Add-on Connection */}
            <div className="space-y-3 rounded-lg border border-dashed p-3">
              <div className="flex items-center gap-2">
                <Plug className="w-4 h-4 text-primary" />
                <Label className="text-sm font-semibold">Add-on Integration (optional)</Label>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Configure these only for connected add-on softwares with their own backend. Leave blank for simple redirect-only softwares.
                Store admins will paste an API key generated inside the add-on to complete each connection.
              </p>
              <div className="space-y-2">
                <Label className="text-xs">Add-on Base URL</Label>
                <Input
                  value={formAddonUrl}
                  onChange={(e) => setFormAddonUrl(e.target.value)}
                  placeholder="https://accountancy.example.com"
                />
                <p className="text-[10px] text-muted-foreground">
                  Shown to store admins on the connect screen so they know where to generate the API key.
                </p>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Webhook Endpoint (on add-on side)</Label>
                <Input
                  value={formWebhook}
                  onChange={(e) => setFormWebhook(e.target.value)}
                  placeholder="https://addon.example.com/webhooks/menufy"
                />
                <div className="flex items-center gap-2">
                  <Switch checked={formWebhookEnabled} onCheckedChange={setFormWebhookEnabled} />
                  <span className="text-xs text-muted-foreground">Enable webhooks for this software</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-xs">Data Permissions (what add-on can read)</Label>
                <div className="grid grid-cols-2 gap-2">
                  {DATA_PERMISSION_OPTIONS.map((opt) => (
                    <label key={opt.key} className="flex items-center gap-2 text-xs cursor-pointer">
                      <Checkbox
                        checked={formPermissions.includes(opt.key)}
                        onCheckedChange={() => togglePermission(opt.key)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editing ? "Update" : "Add"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete "{deleteConfirm?.name}"?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This will also remove it from all stores. This action cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PlatformSoftwareManager;
