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
import { ExternalLink, Check, Settings2, ArrowRight, Pencil, X, Plus, Trash2, Type } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { cn } from "@/lib/utils";

interface PlatformSoftware {
  id: string;
  name: string;
  description: string | null;
  icon_name: string;
  default_url: string | null;
  is_active: boolean;
  display_order: number;
  logo_url: string | null;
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

  const toggleSoftware = async (ssId: string, currentActive: boolean) => {
    const { error } = await supabase
      .from("store_softwares")
      .update({ is_active: !currentActive } as any)
      .eq("id", ssId);
    if (!error) {
      toast({ title: currentActive ? "Software disabled" : "Software enabled" });
      fetchData();
    }
  };

  const addSoftware = async (platformId: string) => {
    const { error } = await supabase
      .from("store_softwares")
      .insert({ store_id: storeId, platform_software_id: platformId, is_active: true } as any);
    if (!error) {
      toast({ title: "Software added" });
      fetchData();
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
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
                const pastelColors = [
                  'from-red-100 to-red-50 border-red-200',
                  'from-amber-100 to-yellow-50 border-amber-200',
                  'from-purple-100 to-violet-50 border-purple-200',
                  'from-pink-100 to-rose-50 border-pink-200',
                  'from-blue-100 to-sky-50 border-blue-200',
                  'from-green-100 to-emerald-50 border-green-200',
                  'from-orange-100 to-amber-50 border-orange-200',
                  'from-teal-100 to-cyan-50 border-teal-200',
                ];
                const colorClass = pastelColors[platformSoftwares.indexOf(ps) % pastelColors.length];
                return (
                  <button
                    key={ps.id}
                    onClick={() => addSoftware(ps.id)}
                    className={cn(
                      "flex flex-col items-center gap-3 p-5 rounded-2xl border bg-gradient-to-b hover:shadow-xl hover:scale-[1.03] transition-all text-center group cursor-pointer",
                      colorClass
                    )}
                  >
                    {ps.logo_url ? (
                      <div className="w-24 h-24 rounded-2xl bg-card shadow-lg flex items-center justify-center overflow-hidden border">
                        <img src={ps.logo_url} alt={ps.name} className="w-16 h-16 object-contain" />
                      </div>
                    ) : (
                      <div className="w-24 h-24 rounded-2xl bg-primary/10 shadow-lg flex items-center justify-center border">
                        {(() => { const Icon = getIcon(ps.icon_name); return <Icon className="w-12 h-12 text-primary" />; })()}
                      </div>
                    )}
                    <div className="mt-1">
                      <p className="text-sm font-bold lowercase">{ps.name}</p>
                      <p className="text-xs text-muted-foreground line-clamp-3 mt-1 leading-relaxed">{ps.description}</p>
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {enabledLinks.map((ss) => {
            const ps = getPlatformSoftware(ss.platform_software_id);
            if (!ps) return null;
            const displayName = ss.custom_name || ps.name;
            const hasUrl = !!(ss.custom_url || ps.default_url);
            const isCurrentApp = ps.name === "Restaurant POS" && !ss.custom_name;

            return (
              <Card
                key={ss.id}
                className={cn(
                  "relative overflow-hidden transition-all hover:shadow-md",
                  isCurrentApp && "border-primary/50 bg-primary/5"
                )}
              >
                {isCurrentApp && (
                  <div className="absolute top-2 right-2">
                    <Badge variant="default" className="text-xs">Current</Badge>
                  </div>
                )}
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    {renderSoftwareIcon(ps, cn(
                      isCurrentApp ? "bg-primary/15 text-primary" : "bg-muted text-muted-foreground"
                    ))}
                    <div className="flex-1 min-w-0">
                      <CardTitle className="text-sm">{displayName}</CardTitle>
                      <CardDescription className="text-xs line-clamp-1">{ps.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  {renamingId === ss.id ? (
                    <div className="space-y-2 mb-3">
                      <Label className="text-xs">Custom Name</Label>
                      <div className="flex gap-2">
                        <Input
                          value={renameInput}
                          onChange={(e) => setRenameInput(e.target.value)}
                          placeholder={ps.name}
                          className="text-xs h-8"
                          autoFocus
                        />
                        <Button size="sm" className="h-8 px-2" onClick={() => saveRename(ss.id)}>
                          <Check className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setRenamingId(null)}>
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      {isCurrentApp ? (
                        <Badge variant="outline" className="text-xs gap-1">
                          <Check className="w-3 h-3" /> You&apos;re here
                        </Badge>
                      ) : hasUrl ? (
                        <Button size="sm" className="w-full gap-2" onClick={() => launchSoftware(ps, ss)}>
                          <ExternalLink className="w-3.5 h-3.5" /> Open
                          <ArrowRight className="w-3.5 h-3.5 ml-auto" />
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" className="w-full gap-2" onClick={() => { setEditingUrl(ss.id); setUrlInput(ss.custom_url || ""); }}>
                          <Settings2 className="w-3.5 h-3.5" /> Set URL
                        </Button>
                      )}
                    </div>
                  )}

                  {editingUrl === ss.id && (
                    <div className="mt-3 space-y-2">
                      <Label className="text-xs">Software URL</Label>
                      <div className="flex gap-2">
                        <Input
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          placeholder="https://your-software.lovable.app"
                          className="text-xs h-8"
                        />
                        <Button size="sm" className="h-8 px-2" onClick={() => saveUrl(ss.id)}>
                          <Check className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 px-2" onClick={() => setEditingUrl(null)}>
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between mt-3 pt-3 border-t">
                    <span className="text-xs text-muted-foreground">Enabled</span>
                    <div className="flex items-center gap-2">
                      {!isCurrentApp && (
                        <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => setDeleteTarget({ id: ss.id, name: displayName })}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      )}
                      {!isCurrentApp && (
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setRenamingId(ss.id); setRenameInput(ss.custom_name || ""); }}>
                          <Type className="w-3 h-3" />
                        </Button>
                      )}
                      {!isCurrentApp && hasUrl && (
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditingUrl(ss.id); setUrlInput(ss.custom_url || ""); }}>
                          <Pencil className="w-3 h-3" />
                        </Button>
                      )}
                      <Switch
                        checked={true}
                        onCheckedChange={() => toggleSoftware(ss.id, true)}
                        disabled={isCurrentApp}
                      />
                    </div>
                  </div>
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
    </div>
  );
};