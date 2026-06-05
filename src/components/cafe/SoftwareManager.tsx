import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ExternalLink, Check, Settings2, ArrowRight, Pencil, X, Plus, Trash2, Type, KeyRound, Plug, Loader2, ShieldCheck, RefreshCw, Unplug, Copy } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn } from "@/lib/utils";
import { Checkbox } from "@/components/ui/checkbox";
import HeroBannerCarousel from "@/components/cafe/HeroBannerCarousel";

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
  data_permissions: string[];
}

interface StoreSoftware {
  id: string;
  store_id: string;
  platform_software_id: string;
  custom_url: string | null;
  custom_name: string | null;
  is_active: boolean;
}

interface SoftwareManagerProps {
  storeId: string;
}

export const SoftwareManager = ({ storeId }: SoftwareManagerProps) => {
  const { toast } = useToast();
  const [platformSoftwares, setPlatformSoftwares] = useState<PlatformSoftware[]>([]);
  const [storeSoftwares, setStoreSoftwares] = useState<StoreSoftware[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingUrl, setEditingUrl] = useState<string | null>(null);
  const [urlInput, setUrlInput] = useState("");
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState("");
  const [connectDialog, setConnectDialog] = useState<{ platformId: string; ssId?: string } | null>(null);
  const [connectKey, setConnectKey] = useState("");
  const [connectLabel, setConnectLabel] = useState("");
  const [connectPermissions, setConnectPermissions] = useState<string[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [existingConnection, setExistingConnection] = useState<{
    id: string;
    api_key_prefix: string;
    connection_label: string | null;
    connected_at: string;
    data_permissions: string[];
  } | null>(null);
  const [replaceMode, setReplaceMode] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [inboundKeyDialog, setInboundKeyDialog] = useState<{
    addon: string;
    key: string;
    endpoint: string;
    permissions: string[];
  } | null>(null);

  useEffect(() => {
    fetchData();
  }, [storeId]);

  const fetchData = async () => {
    const [{ data: platform }, { data: store }] = await Promise.all([
      supabase.from("menufy_platform_softwares").select("*").eq("is_active", true).order("display_order"),
      supabase.from("menufy_store_softwares").select("*").eq("store_id", storeId),
    ]);
    setPlatformSoftwares((platform as any[]) || []);
    setStoreSoftwares((store as any[]) || []);
    setLoading(false);
  };

  const getPlatformSoftware = (platformId: string) =>
    platformSoftwares.find((ps) => ps.id === platformId);

  const openConnectDialog = async (platformId: string, ssId?: string) => {
    const ps = getPlatformSoftware(platformId);
    if (!ps) return;
    setConnectKey("");
    setConnectLabel("");
    setConnectPermissions(Array.isArray(ps.data_permissions) ? [...ps.data_permissions] : []);
    setReplaceMode(false);
    setExistingConnection(null);
    setConnectDialog({ platformId, ssId });

    // Look up existing active connection (if any) so we can show its state.
    const { data: existing } = await supabase
      .from("menufy_store_addon_connections")
      .select("id, api_key_prefix, connection_label, connected_at, data_permissions")
      .eq("store_id", storeId)
      .eq("software_id", platformId)
      .eq("status", "active")
      .order("connected_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      setExistingConnection({
        id: (existing as any).id,
        api_key_prefix: (existing as any).api_key_prefix,
        connection_label: (existing as any).connection_label ?? null,
        connected_at: (existing as any).connected_at,
        data_permissions: Array.isArray((existing as any).data_permissions)
          ? (existing as any).data_permissions
          : [],
      });
      setConnectLabel((existing as any).connection_label ?? "");
    }
  };

  const closeConnectDialog = () => {
    if (connecting || disconnecting) return;
    setConnectDialog(null);
    setExistingConnection(null);
    setReplaceMode(false);
    setConnectKey("");
  };

  const disconnectAddon = async () => {
    if (!connectDialog || !existingConnection) return;
    setDisconnecting(true);
    try {
      // Best-effort revoke notification to add-on
      try {
        await edgeClient.functions.invoke("addon-revoke", {
          body: { store_id: storeId, software_id: connectDialog.platformId },
        });
      } catch (_) { /* non-blocking */ }

      const { error } = await supabase
        .from("menufy_store_addon_connections")
        .update({ status: "revoked", revoked_at: new Date().toISOString() } as any)
        .eq("id", existingConnection.id);
      if (error) throw error;

      toast({ title: "Disconnected", description: "The add-on can no longer access this store." });
      setConnectDialog(null);
      setExistingConnection(null);
      setReplaceMode(false);
      fetchData();
    } catch (e: any) {
      toast({ title: "Disconnect failed", description: e.message || "Could not disconnect.", variant: "destructive" });
    } finally {
      setDisconnecting(false);
    }
  };

  const submitConnect = async () => {
    if (!connectDialog) return;
    const ps = getPlatformSoftware(connectDialog.platformId);
    if (!ps) return;
    const key = connectKey.trim();
    if (key.length < 10) {
      toast({ title: "API key required", description: "Paste the API key generated by the add-on (min 10 characters).", variant: "destructive" });
      return;
    }
    setConnecting(true);
    try {
      const { data, error } = await edgeClient.functions.invoke("addon-connect", {
        body: {
          store_id: storeId,
          software_id: connectDialog.platformId,
          api_key: key,
          permissions: connectPermissions,
          connection_label: connectLabel.trim() || null,
        },
      });
      if (error) throw error;
      if ((data as any)?.error) throw new Error((data as any).error);

      // Also register in the new generic `installed_addons` table so the
      // outbound push dispatcher (addon-push) can route events to this add-on.
      // Best-effort — failures here don't block the legacy connection.
      let inboundInfo: { key?: string; endpoint?: string; permissions?: string[] } = {};
      try {
        const { data: instData } = await edgeClient.functions.invoke("addon-install", {
          body: {
            store_id: storeId,
            software_id: connectDialog.platformId,
            api_key: key,
            connection_label: connectLabel.trim() || null,
          },
        });
        if (instData && (instData as any).inbound_api_key) {
          inboundInfo = {
            key: (instData as any).inbound_api_key,
            endpoint: (instData as any).inbound_endpoint,
            permissions: (instData as any).inbound_permissions,
          };
        }
      } catch (e) {
        console.warn("[addon-install] secondary registration failed", e);
      }

      if (inboundInfo.key) {
        setInboundKeyDialog({
          addon: ps.name,
          key: inboundInfo.key,
          endpoint: inboundInfo.endpoint || "",
          permissions: inboundInfo.permissions || [],
        });
      }
      toast({ title: "Connected", description: `${ps.name} is now connected and can pull store data.` });
      setConnectDialog(null);
      fetchData();
    } catch (e: any) {
      toast({ title: "Connection failed", description: e.message || "Could not save connection.", variant: "destructive" });
    } finally {
      setConnecting(false);
    }
  };

  const tryRevokeAddon = async (platformId: string) => {
    const ps = getPlatformSoftware(platformId);
    if (!ps?.addon_supabase_url) return;
    try {
      await edgeClient.functions.invoke("addon-revoke", {
        body: { store_id: storeId, software_id: platformId },
      });
    } catch (e) {
      console.warn("revoke failed", e);
    }
  };

  const toggleSoftware = async (ssId: string, currentActive: boolean) => {
    const ss = storeSoftwares.find(s => s.id === ssId);
    if (!ss) return;
    const turningOn = !currentActive;
    if (!turningOn) {
      await tryRevokeAddon(ss.platform_software_id);
    }
    const { error } = await supabase
      .from("menufy_store_softwares")
      .update({ is_active: turningOn } as any)
      .eq("id", ssId);
    if (!error) {
      toast({ title: turningOn ? "Software enabled" : "Software disabled" });
      fetchData();
    }
  };

  const addSoftware = async (platformId: string) => {
    const { error } = await supabase
      .from("menufy_store_softwares")
      .insert({ store_id: storeId, platform_software_id: platformId, is_active: true } as any)
      .select("id")
      .single();
    if (error) {
      console.error("addSoftware failed:", error);
      toast({ title: "Could not add software", description: error.message, variant: "destructive" });
      return;
    }
    setAddDialogOpen(false);
    toast({ title: "Software added", description: "Click Connect to link your API key for data pull." });
    fetchData();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const ss = storeSoftwares.find(s => s.id === deleteTarget.id);
    if (ss) await tryRevokeAddon(ss.platform_software_id);
    const { error } = await supabase
      .from("menufy_store_softwares")
      .delete()
      .eq("id", deleteTarget.id);
    if (!error) {
      toast({ title: "Software removed" });
      fetchData();
    }
    setDeleteTarget(null);
  };

  const saveUrl = async (ssId: string) => {
    await supabase
      .from("menufy_store_softwares")
      .update({ custom_url: urlInput || null } as any)
      .eq("id", ssId);
    setEditingUrl(null);
    setUrlInput("");
    toast({ title: "URL saved" });
    fetchData();
  };

  const saveRename = async (ssId: string) => {
    await supabase
      .from("menufy_store_softwares")
      .update({ custom_name: renameInput || null } as any)
      .eq("id", ssId);
    setRenamingId(null);
    setRenameInput("");
    toast({ title: "Software renamed" });
    fetchData();
  };

  const launchSoftware = (ps: PlatformSoftware, ss: StoreSoftware) => {
    const url = ss?.custom_url || ps.default_url;
    if (url) {
      window.open(url, "_blank");
    } else {
      toast({ title: "No URL configured", description: "Set a URL for this software first.", variant: "destructive" });
    }
  };

  const getIcon = (iconName: string) => {
    const Icon = (LucideIcons as any)[iconName];
    return Icon || LucideIcons.Box;
  };

  const renderSoftwareIcon = (ps: PlatformSoftware, className?: string) => {
    if (ps.logo_url) {
      return (
        <div className={cn("w-10 h-10 rounded-lg bg-muted flex items-center justify-center overflow-hidden", className)}>
          <img src={ps.logo_url} alt={ps.name} className="w-6 h-6 object-contain" />
        </div>
      );
    }
    const Icon = getIcon(ps.icon_name);
    return (
      <div className={cn("w-10 h-10 rounded-lg flex items-center justify-center", className)}>
        <Icon className="w-5 h-5" />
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

  // All linked store softwares (active ones shown as cards)
  const enabledLinks = storeSoftwares.filter((ss) => ss.is_active);

  return (
    <div className="space-y-6">
      <HeroBannerCarousel />
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">My Softwares</h2>
          <p className="text-sm text-muted-foreground">
            Manage and switch between your enabled software products
          </p>
        </div>
        <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-2">
              <Plus className="w-4 h-4" /> Add Software
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add Software</DialogTitle>
              <DialogDescription>Select a software to add to your store. You can add the same software multiple times and rename each one.</DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5 pt-4">
              {platformSoftwares.map((ps) => {
                return (
                  <button
                    key={ps.id}
                    onClick={() => addSoftware(ps.id)}
                    className="flex min-h-[250px] flex-col items-center gap-3 rounded-2xl border border-border bg-card p-5 text-center text-card-foreground shadow-sm transition-all hover:scale-[1.03] hover:border-primary/40 hover:bg-accent/30 hover:shadow-lg group cursor-pointer"
                  >
                    {ps.logo_url ? (
                      <div className="w-24 h-24 rounded-2xl border border-border bg-muted shadow-sm flex items-center justify-center overflow-hidden">
                        <img src={ps.logo_url} alt={ps.name} className="w-16 h-16 object-contain" />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-2xl border border-border bg-muted shadow-sm flex items-center justify-center">
                        {(() => { const Icon = getIcon(ps.icon_name); return <Icon className="w-12 h-12 text-muted-foreground" />; })()}
                      </div>
                    )}
                    <div className="mt-1 w-full min-w-0">
                      <p className="text-sm font-bold lowercase text-card-foreground truncate">{ps.name}</p>
                    </div>
                    <span className="text-xs text-primary font-semibold flex items-center gap-1 mt-auto pt-2">
                      Add it <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </button>
                );
              })}
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {enabledLinks.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {enabledLinks.map((ss, index) => {
            const ps = getPlatformSoftware(ss.platform_software_id);
            if (!ps) return null;
            const displayName = ss.custom_name || ps.name;
            const hasUrl = !!(ss.custom_url || ps.default_url);
            const isCurrentApp = ps.name === "Restaurant POS" && !ss.custom_name;

            return (
              <Card
                key={ss.id}
                className={cn(
                  "group relative overflow-hidden rounded-[2rem] border border-border bg-card text-card-foreground shadow-sm",
                  isCurrentApp && "ring-2 ring-primary/20"
                )}
              >
                {isCurrentApp && (
                  <div className="absolute right-4 top-4 z-10">
                    <Badge variant="secondary" className="rounded-full px-3 py-1 text-[10px] uppercase tracking-[0.16em]">
                      Current
                    </Badge>
                  </div>
                )}

                <CardHeader className="items-center px-6 pb-3 pt-8 text-center">
                  {ps.logo_url ? (
                    <div className="mb-4 flex h-32 w-32 items-center justify-center rounded-[2rem] shadow-sm bg-muted">
                      <img src={ps.logo_url} alt={ps.name} className="h-20 w-20 object-contain" />
                    </div>
                  ) : (
                    <div className="mb-4 flex h-32 w-32 items-center justify-center rounded-[2rem] shadow-sm bg-muted">
                      {(() => {
                        const Icon = getIcon(ps.icon_name);
                        return <Icon className="h-16 w-16 text-muted-foreground" />;
                      })()}
                    </div>
                  )}

                  <div className="space-y-2">
                    <CardTitle className="text-[2rem] font-bold leading-none tracking-tight lowercase">
                      {displayName}
                    </CardTitle>
                    <CardDescription className="mx-auto max-w-[16rem] text-base leading-8 text-muted-foreground">
                      {ps.description || "Launch this connected software from your dashboard."}
                    </CardDescription>
                  </div>
                </CardHeader>

                <CardContent className="px-6 pb-6 pt-0">
                  {renamingId === ss.id ? (
                    <div className="mb-4 space-y-2 text-left">
                      <Label className="text-xs">Custom Name</Label>
                      <div className="flex gap-2">
                        <Input
                          value={renameInput}
                          onChange={(e) => setRenameInput(e.target.value)}
                          placeholder={ps.name}
                          className="h-10 rounded-full bg-background/80"
                          autoFocus
                        />
                        <Button size="sm" className="h-10 rounded-full px-3" onClick={() => saveRename(ss.id)}>
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-10 rounded-full px-3" onClick={() => setRenamingId(null)}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ) : editingUrl === ss.id ? (
                    <div className="mb-4 space-y-2 text-left">
                      <Label className="text-xs">Software URL</Label>
                      <div className="flex gap-2">
                        <Input
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          placeholder="https://your-software.lovable.app"
                          className="h-10 rounded-full bg-background/80"
                        />
                        <Button size="sm" className="h-10 rounded-full px-3" onClick={() => saveUrl(ss.id)}>
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-10 rounded-full px-3" onClick={() => setEditingUrl(null)}>
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ) : isCurrentApp ? (
                    <div className="mb-4 rounded-full border border-border/60 bg-background/70 px-4 py-3 text-center text-sm font-medium text-foreground/70">
                      You&apos;re here
                    </div>
                  ) : hasUrl ? (
                    <Button size="lg" className="mb-6 h-14 w-full rounded-2xl px-5 text-lg font-semibold bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => launchSoftware(ps, ss)}>
                      <span className="flex items-center gap-3">
                        <ExternalLink className="h-5 w-5" /> Open
                      </span>
                      <ArrowRight className="ml-auto h-5 w-5" />
                    </Button>
                  ) : (
                    <Button size="lg" variant="outline" className="mb-6 h-14 w-full rounded-2xl px-5 text-lg font-semibold" onClick={() => { setEditingUrl(ss.id); setUrlInput(ss.custom_url || ""); }}>
                      <Settings2 className="mr-2 h-5 w-5" /> Set URL
                    </Button>
                  )}

                  <div className="flex items-center justify-between border-t border-border/60 pt-4 text-sm">
                    <span className="text-muted-foreground">Enabled</span>
                    <div className="flex items-center gap-1.5">
                      {!isCurrentApp && ps.addon_supabase_url && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 rounded-full text-primary"
                          title="Connect API key"
                          onClick={() => openConnectDialog(ps.id, ss.id)}
                        >
                          <Plug className="h-4 w-4" />
                        </Button>
                      )}
                      {!isCurrentApp && (
                        <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full text-destructive hover:text-destructive" onClick={() => setDeleteTarget({ id: ss.id, name: displayName })}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                      {!isCurrentApp && (
                        <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => { setRenamingId(ss.id); setRenameInput(ss.custom_name || ""); }}>
                          <Type className="h-4 w-4" />
                        </Button>
                      )}
                      {!isCurrentApp && (
                        <Button size="icon" variant="ghost" className="h-8 w-8 rounded-full" onClick={() => { setEditingUrl(ss.id); setUrlInput(ss.custom_url || ""); }}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                      )}
                      <Switch
                        checked={true}
                        onCheckedChange={() => toggleSoftware(ss.id, true)}
                        disabled={isCurrentApp}
                      />
                    </div>
                  </div>

                  {!isCurrentApp && !editingUrl && !renamingId && (
                    <div className="pt-4 text-center">
                      <button
                        type="button"
                        className="inline-flex items-center gap-2 text-base font-semibold text-primary transition-opacity hover:opacity-80"
                        onClick={() => hasUrl ? launchSoftware(ps, ss) : setEditingUrl(ss.id)}
                      >
                        {hasUrl ? "Check it out" : "Add URL"}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <p>No softwares added yet.</p>
            <Button size="sm" className="mt-4 gap-2" onClick={() => setAddDialogOpen(true)}>
              <Plus className="w-4 h-4" /> Add Your First Software
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this software from your store. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Connect Add-on Dialog (paste API key generated on the add-on side) */}
      <Dialog open={!!connectDialog} onOpenChange={(v) => { if (!v) closeConnectDialog(); }}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          {(() => {
            const ps = connectDialog ? getPlatformSoftware(connectDialog.platformId) : null;
            if (!ps) return null;

            const apiBaseUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/menufy-api`;
            const copyValue = (label: string, value: string) => {
              navigator.clipboard.writeText(value).then(
                () => toast({ title: `${label} copied` }),
                () => toast({ title: "Copy failed", variant: "destructive" }),
              );
            };
            const IntegrationIds = (
              <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Integration IDs</Label>
                  <span className="text-[10px] text-muted-foreground">Paste into your add-on's MENUfy settings</span>
                </div>
                {[
                  { label: "Store ID", value: storeId },
                  { label: "Software ID", value: ps.id },
                  { label: "MENUfy API Base URL", value: apiBaseUrl },
                ].map((row) => (
                  <div key={row.label} className="space-y-1">
                    <Label className="text-[10px] text-muted-foreground">{row.label}</Label>
                    <div className="flex items-center gap-1.5">
                      <Input value={row.value} readOnly className="font-mono text-[11px] h-8 bg-background" />
                      <Button
                        size="icon"
                        variant="outline"
                        className="h-8 w-8 shrink-0"
                        onClick={() => copyValue(row.label, row.value)}
                        title={`Copy ${row.label}`}
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            );

            // Connected mode — existing active connection and not in replace mode
            if (existingConnection && !replaceMode) {
              const masked = `${existingConnection.api_key_prefix}${"•".repeat(20)}`;
              const connectedDate = new Date(existingConnection.connected_at).toLocaleString();
              return (
                <>
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-green-600" /> {ps.name} is connected
                    </DialogTitle>
                    <DialogDescription>
                      MENUfy stores only a hashed copy of your API key, so the full key cannot be shown again here. You can replace it with a new one or disconnect this software.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-2">
                    {IntegrationIds}
                    <div className="rounded-lg border bg-green-500/5 border-green-500/30 p-3 space-y-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-green-700 dark:text-green-400">
                        <Check className="w-3.5 h-3.5" /> Active connection
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-[10px] uppercase tracking-wide text-muted-foreground">Saved API key</Label>
                        <div className="font-mono text-xs bg-background border rounded px-2 py-1.5 break-all">
                          {masked}
                        </div>
                      </div>
                      {existingConnection.connection_label && (
                        <div className="text-xs">
                          <span className="text-muted-foreground">Label: </span>
                          <span className="font-medium">{existingConnection.connection_label}</span>
                        </div>
                      )}
                      <div className="text-xs text-muted-foreground">
                        Connected on {connectedDate}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Granted permissions</Label>
                      <div className="flex flex-wrap gap-1.5">
                        {existingConnection.data_permissions.length === 0 && (
                          <span className="text-xs text-muted-foreground">None</span>
                        )}
                        {existingConnection.data_permissions.map((p) => {
                          const opt = DATA_PERMISSION_OPTIONS.find(o => o.key === p);
                          return (
                            <Badge key={p} variant="secondary" className="text-[10px]">
                              {opt?.label ?? p}
                            </Badge>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
                    <Button variant="outline" onClick={closeConnectDialog} disabled={disconnecting}>
                      Close
                    </Button>
                    <Button
                      variant="outline"
                      onClick={disconnectAddon}
                      disabled={disconnecting}
                      className="gap-2 text-destructive hover:text-destructive"
                    >
                      {disconnecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Unplug className="w-4 h-4" />}
                      Disconnect
                    </Button>
                    <Button
                      onClick={() => {
                        setReplaceMode(true);
                        setConnectKey("");
                        setConnectPermissions(
                          existingConnection.data_permissions.length > 0
                            ? [...existingConnection.data_permissions]
                            : Array.isArray(ps.data_permissions) ? [...ps.data_permissions] : []
                        );
                      }}
                      disabled={disconnecting}
                      className="gap-2"
                    >
                      <RefreshCw className="w-4 h-4" /> Replace key
                    </Button>
                  </div>
                </>
              );
            }

            // Paste mode — fresh connect OR replacing an existing key
            const isReplacing = replaceMode && !!existingConnection;
            return (
              <>
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2">
                    {isReplacing ? <RefreshCw className="w-5 h-5 text-primary" /> : <Plug className="w-5 h-5 text-primary" />}
                    {isReplacing ? `Replace API key for ${ps.name}` : `Connect ${ps.name}`}
                  </DialogTitle>
                  <DialogDescription>
                    {isReplacing
                      ? `Generate a new API key inside ${ps.name} and paste it below. The previous key will be overwritten and stop working immediately.`
                      : (<>Generate an API key inside <span className="font-semibold">{ps.name}</span> for this store, then paste it below. MENUfy will only store a hashed copy.</>)}
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                  {IntegrationIds}
                  <div className="space-y-1.5">
                    <Label className="text-xs">Add-on URL</Label>
                    <div className="flex items-center gap-2">
                      <Input value={ps.addon_supabase_url || ""} readOnly className="bg-muted text-xs" />
                      {ps.addon_supabase_url && (
                        <Button
                          size="icon"
                          variant="outline"
                          className="h-9 w-9 shrink-0"
                          onClick={() => window.open(ps.addon_supabase_url!, "_blank")}
                          title="Open add-on"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Open this app, generate an API key for this store, then paste it here. Also enter the three Integration IDs above into {ps.name}'s MENUfy connection settings.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5" /> {isReplacing ? `New API Key from ${ps.name}` : `API Key from ${ps.name}`}
                    </Label>
                    <Input
                      value={connectKey}
                      onChange={(e) => setConnectKey(e.target.value)}
                      placeholder="Paste the key here"
                      className="font-mono text-xs"
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Connection Label (optional)</Label>
                    <Input
                      value={connectLabel}
                      onChange={(e) => setConnectLabel(e.target.value)}
                      placeholder="e.g. Main Branch — Accountancy"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-xs">Data Permissions (what {ps.name} can read)</Label>
                    <div className="grid grid-cols-2 gap-2 rounded-lg border p-3">
                      {DATA_PERMISSION_OPTIONS.map((opt) => {
                        const allowed = (ps.data_permissions || []).includes(opt.key);
                        const disabled = !allowed;
                        return (
                          <label
                            key={opt.key}
                            className={cn(
                              "flex items-center gap-2 text-xs",
                              disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"
                            )}
                          >
                            <Checkbox
                              checked={connectPermissions.includes(opt.key)}
                              disabled={disabled}
                              onCheckedChange={(v) => {
                                setConnectPermissions((prev) =>
                                  v ? Array.from(new Set([...prev, opt.key])) : prev.filter((k) => k !== opt.key)
                                );
                              }}
                            />
                            <span>{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      Only options enabled for this software by HeadAdmin can be granted.
                    </p>
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (isReplacing) {
                        setReplaceMode(false);
                        setConnectKey("");
                      } else {
                        closeConnectDialog();
                      }
                    }}
                    disabled={connecting}
                  >
                    {isReplacing ? "Back" : "Cancel"}
                  </Button>
                  <Button onClick={submitConnect} disabled={connecting} className="gap-2">
                    {connecting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {isReplacing ? "Replace Key" : "Save Connection"}
                  </Button>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>

      <Dialog open={!!inboundKeyDialog} onOpenChange={(o) => !o && setInboundKeyDialog(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Save your write-back key</DialogTitle>
            <DialogDescription>
              {inboundKeyDialog?.addon} can write data back into this store
              (e.g. expense items → Inventory). Paste this key into the add-on's
              "Source connection" form. <strong>It will only be shown once.</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Inbound API key</div>
              <div className="flex gap-2">
                <code className="flex-1 break-all rounded border bg-muted px-2 py-1 text-xs">
                  {inboundKeyDialog?.key}
                </code>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    navigator.clipboard.writeText(inboundKeyDialog?.key || "");
                    toast({ title: "Copied" });
                  }}
                >
                  Copy
                </Button>
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground mb-1">Endpoint</div>
              <code className="block break-all rounded border bg-muted px-2 py-1 text-xs">
                {inboundKeyDialog?.endpoint}
              </code>
            </div>
            <div className="text-xs text-muted-foreground">
              Permissions granted: {(inboundKeyDialog?.permissions || []).join(", ") || "—"}
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => setInboundKeyDialog(null)}>I've saved it</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};