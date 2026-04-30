import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ExternalLink, Check, Settings2, ArrowRight, Pencil, X, Plus, Trash2, Type, Copy, KeyRound, Plug, Loader2 } from "lucide-react";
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

  useEffect(() => {
    fetchData();
  }, [storeId]);

  const fetchData = async () => {
    const [{ data: platform }, { data: store }] = await Promise.all([
      supabase.from("platform_softwares").select("*").eq("is_active", true).order("display_order"),
      supabase.from("store_softwares").select("*").eq("store_id", storeId),
    ]);
    setPlatformSoftwares((platform as any[]) || []);
    setStoreSoftwares((store as any[]) || []);
    setLoading(false);
  };

  const getPlatformSoftware = (platformId: string) =>
    platformSoftwares.find((ps) => ps.id === platformId);

  const tryConnectAddon = async (platformId: string): Promise<boolean> => {
    const ps = getPlatformSoftware(platformId);
    if (!ps?.addon_supabase_url) return true; // simple redirect software, nothing to do
    setConnecting(true);
    try {
      const { data, error } = await supabase.functions.invoke("addon-connect", {
        body: { store_id: storeId, software_id: platformId },
      });
      if (error) throw error;
      if (data?.api_key) {
        setApiKeyDialog({ name: ps.name, key: data.api_key });
      }
      if (data?.registration_mode === "manual") {
        toast({
          title: "Connection active — manual setup needed",
          description: data.warning || "Copy the generated API key into the add-on software so it can pull store data.",
        });
        return true;
      }
      toast({ title: "Connected", description: `${ps.name} is now connected.` });
      return true;
    } catch (e: any) {
      toast({ title: "Connection failed", description: e.message || "Could not connect add-on.", variant: "destructive" });
      return false;
    } finally {
      setConnecting(false);
    }
  };

  const tryRevokeAddon = async (platformId: string) => {
    const ps = getPlatformSoftware(platformId);
    if (!ps?.addon_supabase_url) return;
    try {
      await supabase.functions.invoke("addon-revoke", {
        body: { store_id: storeId, software_id: platformId },
      });
    } catch (e) {
      // non-fatal
      console.warn("revoke failed", e);
    }
  };

  const toggleSoftware = async (ssId: string, currentActive: boolean) => {
    const ss = storeSoftwares.find(s => s.id === ssId);
    if (!ss) return;
    const turningOn = !currentActive;
    if (turningOn) {
      const ok = await tryConnectAddon(ss.platform_software_id);
      if (!ok) return;
    } else {
      await tryRevokeAddon(ss.platform_software_id);
    }
    const { error } = await supabase
      .from("store_softwares")
      .update({ is_active: turningOn } as any)
      .eq("id", ssId);
    if (!error) {
      toast({ title: turningOn ? "Software enabled" : "Software disabled" });
      fetchData();
    }
  };

  const addSoftware = async (platformId: string) => {
    const { data: inserted, error } = await supabase
      .from("store_softwares")
      .insert({ store_id: storeId, platform_software_id: platformId, is_active: true } as any)
      .select("id")
      .single();
    if (error) {
      console.error("addSoftware failed:", error);
      toast({
        title: "Could not add software",
        description: error.message,
        variant: "destructive",
      });
      return;
    }
    const ok = await tryConnectAddon(platformId);
    if (!ok) {
      await supabase
        .from("store_softwares")
        .delete()
        .eq("id", (inserted as any)?.id);
      return;
    }
    setAddDialogOpen(false);
    toast({ title: "Software added" });
    fetchData();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const ss = storeSoftwares.find(s => s.id === deleteTarget.id);
    if (ss) await tryRevokeAddon(ss.platform_software_id);
    const { error } = await supabase
      .from("store_softwares")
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
      .from("store_softwares")
      .update({ custom_url: urlInput || null } as any)
      .eq("id", ssId);
    setEditingUrl(null);
    setUrlInput("");
    toast({ title: "URL saved" });
    fetchData();
  };

  const saveRename = async (ssId: string) => {
    await supabase
      .from("store_softwares")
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
                    className="flex flex-col items-center gap-3 p-5 rounded-2xl bg-white hover:shadow-lg hover:scale-[1.03] transition-all text-center group cursor-pointer"
                  >
                    {ps.logo_url ? (
                      <div className="w-24 h-24 rounded-2xl bg-muted shadow-sm flex items-center justify-center overflow-hidden">
                        <img src={ps.logo_url} alt={ps.name} className="w-16 h-16 object-contain" />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-2xl bg-muted shadow-sm flex items-center justify-center">
                        {(() => { const Icon = getIcon(ps.icon_name); return <Icon className="w-12 h-12 text-muted-foreground" />; })()}
                      </div>
                    )}
                    <div className="mt-1">
                      <p className="text-sm font-bold lowercase text-foreground">{ps.name}</p>
                      <p className="text-xs text-muted-foreground line-clamp-3 mt-1 leading-relaxed">{ps.description}</p>
                    </div>
                    <span className="text-xs text-foreground font-semibold flex items-center gap-1 mt-auto pt-2">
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
                  "group relative overflow-hidden rounded-[2rem] border bg-white shadow-none",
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
                    <CardDescription className="mx-auto max-w-[16rem] text-base leading-8 text-foreground/70">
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

      {/* API Key Reveal Dialog (one-time) */}
      <Dialog open={!!apiKeyDialog} onOpenChange={(v) => { if (!v) setApiKeyDialog(null); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-primary" /> API Key Generated
            </DialogTitle>
            <DialogDescription>
              Copy this key now — it will not be shown again. Paste it into <span className="font-semibold">{apiKeyDialog?.name}</span> to complete the connection.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="rounded-lg border bg-muted p-3 font-mono text-xs break-all">
              {apiKeyDialog?.key}
            </div>
            <Button
              className="w-full gap-2"
              onClick={() => {
                if (apiKeyDialog?.key) {
                  navigator.clipboard.writeText(apiKeyDialog.key);
                  toast({ title: "Copied to clipboard" });
                }
              }}
            >
              <Copy className="w-4 h-4" /> Copy API Key
            </Button>
            <p className="text-[11px] text-muted-foreground">
              Treat this like a password. If lost, disable + re-enable this software to generate a new key.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};