import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, GripVertical, ExternalLink, Loader2 } from "lucide-react";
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

  useEffect(() => { fetchSoftwares(); }, []);

  const fetchSoftwares = async () => {
    const { data } = await supabase
      .from("platform_softwares")
      .select("*")
      .order("display_order");
    setSoftwares((data as PlatformSoftware[]) || []);
    setLoading(false);
  };

  const openAdd = () => {
    setEditing(null);
    setFormName("");
    setFormDescription("");
    setFormIcon("Box");
    setFormUrl("");
    setDialogOpen(true);
  };

  const openEdit = (sw: PlatformSoftware) => {
    setEditing(sw);
    setFormName(sw.name);
    setFormDescription(sw.description || "");
    setFormIcon(sw.icon_name);
    setFormUrl(sw.default_url || "");
    setDialogOpen(true);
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
    };

    if (editing) {
      const { error } = await supabase
        .from("platform_softwares")
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq("id", editing.id);
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); }
      else { toast({ title: "Software updated" }); }
    } else {
      const maxOrder = softwares.length > 0 ? Math.max(...softwares.map(s => s.display_order)) + 1 : 0;
      const { error } = await supabase
        .from("platform_softwares")
        .insert({ ...payload, display_order: maxOrder, is_active: true });
      if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); }
      else { toast({ title: "Software added" }); }
    }

    setSaving(false);
    setDialogOpen(false);
    fetchSoftwares();
  };

  const toggleActive = async (sw: PlatformSoftware) => {
    await supabase
      .from("platform_softwares")
      .update({ is_active: !sw.is_active, updated_at: new Date().toISOString() })
      .eq("id", sw.id);
    toast({ title: sw.is_active ? "Software disabled" : "Software enabled" });
    fetchSoftwares();
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    await supabase.from("store_softwares").delete().eq("platform_software_id", deleteConfirm.id);
    await supabase.from("platform_softwares").delete().eq("id", deleteConfirm.id);
    toast({ title: "Software deleted" });
    setDeleteConfirm(null);
    fetchSoftwares();
  };

  const getIcon = (iconName: string) => {
    const Icon = (LucideIcons as any)[iconName];
    return Icon || LucideIcons.Box;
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
          {softwares.map((sw) => {
            const Icon = getIcon(sw.icon_name);
            return (
              <Card key={sw.id} className={cn("relative transition-all", !sw.is_active && "opacity-50")}>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                      <Icon className="w-5 h-5" />
                    </div>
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
            );
          })}
        </div>
      )}

      {/* Add/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-md">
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
            <div className="space-y-2">
              <Label>Icon</Label>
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
