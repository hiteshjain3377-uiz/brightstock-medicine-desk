import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ExternalLink, Check, Settings2, ArrowRight, Pencil, X, Plus, Trash2 } from "lucide-react";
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

  const getStoreSoftware = (platformId: string) =>
    storeSoftwares.find((s) => s.platform_software_id === platformId);

  const toggleSoftware = async (platformId: string) => {
    const existing = getStoreSoftware(platformId);
    if (existing) {
      const { error } = await supabase
        .from("store_softwares")
        .update({ is_active: !existing.is_active } as any)
        .eq("id", existing.id);
      if (!error) {
        toast({ title: existing.is_active ? "Software disabled" : "Software enabled" });
        fetchData();
      }
    } else {
      const { error } = await supabase
        .from("store_softwares")
        .insert({ store_id: storeId, platform_software_id: platformId, is_active: true } as any);
      if (!error) {
        toast({ title: "Software added to your store" });
        fetchData();
      }
    }
  };

  const addSoftware = async (platformId: string) => {
    const existing = getStoreSoftware(platformId);
    if (existing) {
      if (!existing.is_active) {
        await supabase
          .from("store_softwares")
          .update({ is_active: true } as any)
          .eq("id", existing.id);
      }
    } else {
      await supabase
        .from("store_softwares")
        .insert({ store_id: storeId, platform_software_id: platformId, is_active: true } as any);
    }
    toast({ title: "Software added" });
    setAddDialogOpen(false);
    fetchData();
  };

  const deleteSoftware = async (platformId: string) => {
    const existing = getStoreSoftware(platformId);
    if (existing) {
      const { error } = await supabase
        .from("store_softwares")
        .delete()
        .eq("id", existing.id);
      if (!error) {
        toast({ title: "Software removed" });
        fetchData();
      }
    }
  };

  const saveUrl = async (platformId: string) => {
    const existing = getStoreSoftware(platformId);
    if (existing) {
      await supabase
        .from("store_softwares")
        .update({ custom_url: urlInput || null } as any)
        .eq("id", existing.id);
    } else {
      await supabase
        .from("store_softwares")
        .insert({ store_id: storeId, platform_software_id: platformId, is_active: true, custom_url: urlInput || null } as any);
    }
    setEditingUrl(null);
    setUrlInput("");
    toast({ title: "URL saved" });
    fetchData();
  };

  const launchSoftware = (ps: PlatformSoftware) => {
    const ss = getStoreSoftware(ps.id);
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

  const enabledSoftwares = platformSoftwares.filter((ps) => {
    const ss = getStoreSoftware(ps.id);
    return ss?.is_active;
  });

  const availableSoftwares = platformSoftwares.filter((ps) => {
    const ss = getStoreSoftware(ps.id);
    return !ss?.is_active;
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">My Softwares</h2>
          <p className="text-sm text-muted-foreground">
            Manage and switch between your enabled software products
          </p>
        </div>
        {availableSoftwares.length > 0 && (
          <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2">
                <Plus className="w-4 h-4" /> Add Software
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Add Software</DialogTitle>
              </DialogHeader>
              <div className="space-y-2 max-h-[60vh] overflow-y-auto">
                {availableSoftwares.map((ps) => (
                  <button
                    key={ps.id}
                    onClick={() => addSoftware(ps.id)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg border hover:bg-accent transition-colors text-left"
                  >
                    {renderSoftwareIcon(ps, "bg-muted text-muted-foreground")}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{ps.name}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{ps.description}</p>
                    </div>
                    <Plus className="w-4 h-4 text-muted-foreground shrink-0" />
                  </button>
                ))}
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {enabledSoftwares.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {enabledSoftwares.map((ps) => {
            const ss = getStoreSoftware(ps.id);
            const hasUrl = !!(ss?.custom_url || ps.default_url);
            const isCurrentApp = ps.name === "Restaurant POS";

            return (
              <Card
                key={ps.id}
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
                      <CardTitle className="text-sm">{ps.name}</CardTitle>
                      <CardDescription className="text-xs line-clamp-1">{ps.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="flex items-center gap-2">
                    {isCurrentApp ? (
                      <Badge variant="outline" className="text-xs gap-1">
                        <Check className="w-3 h-3" /> You&apos;re here
                      </Badge>
                    ) : hasUrl ? (
                      <Button size="sm" className="w-full gap-2" onClick={() => launchSoftware(ps)}>
                        <ExternalLink className="w-3.5 h-3.5" /> Open
                        <ArrowRight className="w-3.5 h-3.5 ml-auto" />
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" className="w-full gap-2" onClick={() => { setEditingUrl(ps.id); setUrlInput(ss?.custom_url || ""); }}>
                        <Settings2 className="w-3.5 h-3.5" /> Set URL
                      </Button>
                    )}
                  </div>

                  {editingUrl === ps.id && (
                    <div className="mt-3 space-y-2">
                      <Label className="text-xs">Software URL</Label>
                      <div className="flex gap-2">
                        <Input
                          value={urlInput}
                          onChange={(e) => setUrlInput(e.target.value)}
                          placeholder="https://your-software.lovable.app"
                          className="text-xs h-8"
                        />
                        <Button size="sm" className="h-8 px-2" onClick={() => saveUrl(ps.id)}>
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
                        <Button size="icon" variant="ghost" className="h-6 w-6 text-destructive hover:text-destructive" onClick={() => deleteSoftware(ps.id)}>
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      )}
                      {!isCurrentApp && hasUrl && (
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => { setEditingUrl(ps.id); setUrlInput(ss?.custom_url || ""); }}>
                          <Pencil className="w-3 h-3" />
                        </Button>
                      )}
                      <Switch
                        checked={true}
                        onCheckedChange={() => toggleSoftware(ps.id)}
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
            {availableSoftwares.length > 0 && (
              <Button size="sm" className="mt-4 gap-2" onClick={() => setAddDialogOpen(true)}>
                <Plus className="w-4 h-4" /> Add Your First Software
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {platformSoftwares.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No softwares available yet. Contact your platform administrator.
          </CardContent>
        </Card>
      )}
    </div>
  );
};