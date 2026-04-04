import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, ExternalLink, MessageSquare, MoreVertical, Pencil, Plus, Search, Ticket, Trash2, UserPlus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { generateBisionnAccessCode, getBranchCodeFromName } from "@/lib/access-codes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface BranchExecutive {
  id: string;
  branch_id: string | null;
  parent_manager_access_id: string | null;
  name: string;
  access_code: string;
  access_password: string;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

interface ManagerExecutivePanelProps {
  managerAccessId: string;
  managerName: string;
  branchId: string | null;
  branchName?: string;
}

const ManagerExecutivePanel = ({ managerAccessId, managerName, branchId, branchName }: ManagerExecutivePanelProps) => {
  const { toast } = useToast();
  const [executives, setExecutives] = useState<BranchExecutive[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "enabled" | "disabled">("all");
  const [execTicketCounts, setExecTicketCounts] = useState<Record<string, number>>({});
  const [execQueryCounts, setExecQueryCounts] = useState<Record<string, number>>({});

  // Add executive dialog
  const [addingExecutive, setAddingExecutive] = useState(false);
  const [newExecName, setNewExecName] = useState("");
  const [newExecCode, setNewExecCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);

  // Edit executive dialog
  const [editingExecutive, setEditingExecutive] = useState<BranchExecutive | null>(null);
  const [editName, setEditName] = useState("");

  // Delete executive dialog
  const [deletingExecutive, setDeletingExecutive] = useState<BranchExecutive | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    void fetchExecutives();
    void fetchExecWorkloadCounts();

    const channel = supabase
      .channel(`exec-panel-${managerAccessId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'branch_executives' }, () => {
        void fetchExecutives();
        void fetchExecWorkloadCounts();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'support_tickets' }, () => {
        void fetchExecWorkloadCounts();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'contact_queries' }, () => {
        void fetchExecWorkloadCounts();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [managerAccessId]);

  const fetchExecutives = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("branch_executives" as any)
      .select("*")
      .eq("parent_manager_access_id", managerAccessId)
      .order("created_at", { ascending: true });

    if (error) {
      toast({ title: "Failed to load executives", description: error.message, variant: "destructive" });
      setExecutives([]);
    } else {
      setExecutives(((data as unknown) as BranchExecutive[] | null) ?? []);
    }
    setLoading(false);
  };

  const fetchExecWorkloadCounts = async () => {
    const [{ data: ticketData }, { data: queryData }] = await Promise.all([
      supabase
        .from("support_tickets")
        .select("assigned_executive_id")
        .eq("assigned_manager_access_id", managerAccessId)
        .not("assigned_executive_id", "is", null),
      supabase
        .from("contact_queries")
        .select("assigned_executive_id")
        .eq("assigned_manager_access_id", managerAccessId)
        .not("assigned_executive_id", "is", null),
    ]);

    const tCounts: Record<string, number> = {};
    const qCounts: Record<string, number> = {};
    (ticketData ?? []).forEach((t: any) => {
      tCounts[t.assigned_executive_id] = (tCounts[t.assigned_executive_id] || 0) + 1;
    });
    (queryData ?? []).forEach((q: any) => {
      qCounts[q.assigned_executive_id] = (qCounts[q.assigned_executive_id] || 0) + 1;
    });
    setExecTicketCounts(tCounts);
    setExecQueryCounts(qCounts);
  };

  const filteredExecutives = useMemo(() => {
    return executives.filter((exec) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        exec.name.toLowerCase().includes(query) ||
        exec.access_code.toLowerCase().includes(query);
      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "enabled" && exec.is_enabled) ||
        (statusFilter === "disabled" && !exec.is_enabled);
      return matchesSearch && matchesStatus;
    });
  }, [executives, searchQuery, statusFilter]);

  const totalExecutives = executives.length;
  const liveExecutives = executives.filter((e) => e.is_enabled).length;

  const openAddDialog = async () => {
    setGeneratingCode(true);
    setNewExecName("");
    setNewExecCode("");
    setAddingExecutive(true);
    try {
      const code = await generateBisionnAccessCode("EX", getBranchCodeFromName(branchName ?? null));
      setNewExecCode(code);
    } catch {
      toast({ title: "Failed to generate access code", variant: "destructive" });
    }
    setGeneratingCode(false);
  };

  const handleAddExecutive = async () => {
    if (!newExecName.trim()) {
      toast({ title: "Executive name is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("branch_executives" as any).insert({
      branch_id: branchId,
      parent_manager_access_id: managerAccessId,
      name: newExecName.trim(),
      access_code: newExecCode.trim().toUpperCase(),
      access_password: newExecCode.trim().toUpperCase(),
      is_enabled: true,
    } as any);

    if (error) {
      toast({ title: "Failed to add executive", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Executive added" });
      setAddingExecutive(false);
      await fetchExecutives();
    }
    setSaving(false);
  };

  const handleSaveEdit = async () => {
    if (!editingExecutive || !editName.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from("branch_executives" as any)
      .update({ name: editName.trim() } as any)
      .eq("id", editingExecutive.id);

    if (error) {
      toast({ title: "Failed to update executive", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Executive updated" });
      setEditingExecutive(null);
      await fetchExecutives();
    }
    setSaving(false);
  };

  const handleToggleEnabled = async (exec: BranchExecutive) => {
    const { error } = await supabase
      .from("branch_executives" as any)
      .update({ is_enabled: !exec.is_enabled } as any)
      .eq("id", exec.id);

    if (error) {
      toast({ title: "Failed to update executive", description: error.message, variant: "destructive" });
    } else {
      toast({ title: exec.is_enabled ? "Executive disabled" : "Executive enabled" });
      await fetchExecutives();
    }
  };

  const handleDeleteExecutive = async () => {
    if (!deletingExecutive) return;
    setIsDeleting(true);
    const { error } = await supabase
      .from("branch_executives" as any)
      .delete()
      .eq("id", deletingExecutive.id);

    if (error) {
      toast({ title: "Failed to delete executive", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Executive deleted" });
      setDeletingExecutive(null);
      await fetchExecutives();
    }
    setIsDeleting(false);
  };

  const copyCode = async (code: string, id: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2000);
    toast({ title: "Access code copied" });
  };

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">All Executives</h2>
            <p className="text-xs text-muted-foreground">Manage executives under {managerName}.</p>
          </div>
          <Button onClick={() => void openAddDialog()} size="sm" className="gap-1.5 rounded-lg">
            <Plus className="h-3.5 w-3.5" />
            Add Executive
          </Button>
        </div>

        {/* Stats — slim cards matching reference style */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Executives", value: totalExecutives, Icon: UserPlus },
            { label: "Live Executives", value: liveExecutives, Icon: Users },
            { label: "Distributed Tickets", value: Object.values(execTicketCounts).reduce((a, b) => a + b, 0), Icon: Ticket },
            { label: "Distributed Leads", value: Object.values(execQueryCounts).reduce((a, b) => a + b, 0), Icon: MessageSquare },
          ].map((card) => (
            <div key={card.label} className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
              <div>
                <p className="text-xs text-muted-foreground">{card.label}</p>
                <p className="text-xl font-bold leading-tight text-foreground">{card.value}</p>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
                <card.Icon className="h-4 w-4 text-primary" />
              </div>
            </div>
          ))}
        </div>

        {/* Search & filter */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search executive name or code..."
              className="h-9 bg-background pl-9 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "enabled" | "disabled")}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground sm:w-[160px]"
          >
            <option value="all">All</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>

        {/* Executive table */}
        {loading ? (
          <div className="rounded-xl border border-dashed border-border/70 p-4 text-center text-sm text-muted-foreground">
            Loading executives...
          </div>
        ) : filteredExecutives.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <Users className="mx-auto mb-2 h-10 w-10 opacity-30" />
            <p className="text-sm">{executives.length === 0 ? "No executives added yet" : "No executives found"}</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Executive", "Status", "Tickets", "Leads", "Access Code", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredExecutives.map((exec) => {
                  const isCopied = copiedId === exec.id;
                  const ticketCount = execTicketCounts[exec.id] ?? 0;
                  const queryCount = execQueryCounts[exec.id] ?? 0;
                  return (
                    <tr key={exec.id} className="border-b border-border/50 last:border-0 transition-colors hover:bg-muted/30">
                      <td className="px-4 py-2.5 font-semibold text-foreground">{exec.name || "Unnamed"}</td>
                      <td className="px-4 py-2.5">
                        <Badge variant={exec.is_enabled ? "secondary" : "outline"} className="text-[10px]">
                          {exec.is_enabled ? "Live" : "Disabled"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-foreground">{ticketCount}</td>
                      <td className="px-4 py-2.5 font-medium text-foreground">{queryCount}</td>
                      <td className="px-4 py-2.5">
                        <code className="font-mono text-xs font-bold text-foreground">{exec.access_code || "—"}</code>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!exec.access_code?.trim()} onClick={() => void copyCode(exec.access_code, exec.id)}>
                            {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" className="h-7 w-7">
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onClick={() => {
                                const url = `${window.location.origin}/shared/management?code=${exec.access_code}`;
                                window.open(url, "_blank");
                              }}>
                                <Eye className="mr-2 h-3.5 w-3.5" /> View Executive
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => { setEditingExecutive(exec); setEditName(exec.name); }}>
                                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => void handleToggleEnabled(exec)}>
                                <Eye className="mr-2 h-3.5 w-3.5" /> {exec.is_enabled ? "Disable" : "Enable"}
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                const url = `${window.location.origin}/shared/management?code=${exec.access_code}`;
                                navigator.clipboard.writeText(url);
                                toast({ title: "Share link copied" });
                              }}>
                                <ExternalLink className="mr-2 h-3.5 w-3.5" /> Share Link
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingExecutive(exec)}>
                                <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Executive Dialog */}
      <Dialog open={addingExecutive} onOpenChange={(open) => !open && setAddingExecutive(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Executive</DialogTitle>
            <DialogDescription>
              Add an executive under {managerName}. Access code is auto-generated.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-exec-name">Executive Name</Label>
              <Input
                id="new-exec-name"
                value={newExecName}
                onChange={(e) => setNewExecName(e.target.value)}
                placeholder="Enter executive name"
              />
            </div>
            <div className="space-y-2">
              <Label>Access Code</Label>
              <Input
                value={generatingCode ? "Generating..." : newExecCode}
                readOnly
                disabled
                className="font-mono font-bold tracking-wider"
              />
              <p className="text-xs text-muted-foreground">
                Initial password matches the access code.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddingExecutive(false)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleAddExecutive()} disabled={saving || generatingCode}>
              {saving ? "Adding..." : "Add Executive"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Executive Dialog */}
      <Dialog open={Boolean(editingExecutive)} onOpenChange={(open) => !open && setEditingExecutive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Executive</DialogTitle>
            <DialogDescription>Update the executive name.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-exec-name">Executive Name</Label>
              <Input
                id="edit-exec-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Enter executive name"
              />
            </div>
            {editingExecutive && (
              <div className="space-y-2">
                <Label>Access Code</Label>
                <Input
                  value={editingExecutive.access_code}
                  readOnly
                  disabled
                  className="font-mono font-bold tracking-wider"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingExecutive(null)} disabled={saving}>Cancel</Button>
            <Button onClick={() => void handleSaveEdit()} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Executive Confirm */}
      <AlertDialog open={Boolean(deletingExecutive)} onOpenChange={(open) => !open && setDeletingExecutive(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete executive?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {deletingExecutive?.name || "this executive"} and their access.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => { e.preventDefault(); void handleDeleteExecutive(); }}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Executive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

export default ManagerExecutivePanel;
