import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Eye, MoreVertical, Pencil, Plus, Search, Share2, Trash2, Users, UserPlus } from "lucide-react";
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
import { isTicketOverdue } from "@/components/superadmin/ticket-kpi";
import { isQueryOverdue } from "@/components/superadmin/query-kpi";
import { ManagerReportDialog } from "./ManagerReportDialog";
import type { Branch, BranchManagerAccess } from "./types";

interface BranchManagerPerformance {
  id: string;
  name: string;
  newStoresAdded: number;
  assignedTickets: number;
  assignedLeads: number;
  repliedTickets: number;
  resolvedTickets: number;
}

interface BranchManagerAccessPanelProps {
  branch: Branch;
  managerPerformance?: BranchManagerPerformance[];
}

interface TicketRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  subject: string;
  store_name: string;
  status: string;
  created_at?: string;
  updated_at?: string;
  last_replied_by_manager_access_id: string | null;
  resolved_by_manager_access_id: string | null;
}

interface QueryRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  name: string;
  business_name: string;
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  updated_at: string;
  first_contacted_at: string | null;
  last_comment_preview: string | null;
}

interface StoreRecord {
  id: string;
  name: string;
  branch_id: string | null;
  assigned_manager_access_id?: string | null;
  created_by_manager_access_id?: string | null;
  created_by_executive_id?: string | null;
  created_at: string;
}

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

export const BranchManagerAccessPanel = ({ branch, managerPerformance = [] }: BranchManagerAccessPanelProps) => {
  const { toast } = useToast();
  const [entries, setEntries] = useState<BranchManagerAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "enabled" | "disabled">("all");

  // Data for report dialog & stats
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [stores, setStores] = useState<StoreRecord[]>([]);

  // Manager report dialog
  const [viewingManager, setViewingManager] = useState<{ id: string; name: string } | null>(null);

  // Executive management
  const [executives, setExecutives] = useState<BranchExecutive[]>([]);
  const [viewingExecutivesForManager, setViewingExecutivesForManager] = useState<BranchManagerAccess | null>(null);
  const [addingExecutive, setAddingExecutive] = useState(false);
  const [newExecutiveName, setNewExecutiveName] = useState("");
  const [newExecutiveCode, setNewExecutiveCode] = useState("");
  const [generatingExecCode, setGeneratingExecCode] = useState(false);
  const [editingExecutive, setEditingExecutive] = useState<BranchExecutive | null>(null);
  const [editExecName, setEditExecName] = useState("");
  const [deletingExecutive, setDeletingExecutive] = useState<BranchExecutive | null>(null);
  const [isDeletingExec, setIsDeletingExec] = useState(false);
  const [execCopiedId, setExecCopiedId] = useState<string | null>(null);

  // Dialog states
  const [addingManager, setAddingManager] = useState(false);
  const [newManagerName, setNewManagerName] = useState("");
  const [newManagerCode, setNewManagerCode] = useState("");
  const [generatingCode, setGeneratingCode] = useState(false);

  const [editingManager, setEditingManager] = useState<BranchManagerAccess | null>(null);
  const [editName, setEditName] = useState("");

  const [deletingManager, setDeletingManager] = useState<BranchManagerAccess | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    void fetchEntries();
    void fetchBranchData();
    void fetchExecutives();

    // Realtime subscription for stores changes to update counts
    const channel = supabase
      .channel(`branch-manager-stores-${branch.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'stores' }, () => {
        void fetchBranchData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [branch.id]);

  const fetchEntries = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("manager_external_accesses" as any)
      .select("id, branch_id, name, access_code, access_password, is_enabled, created_at, updated_at")
      .eq("branch_id", branch.id)
      .order("created_at", { ascending: true });

    if (error) {
      toast({ title: "Failed to load branch managers", description: error.message, variant: "destructive" });
      setEntries([]);
      setLoading(false);
      return;
    }

    const rows = ((data as unknown) as BranchManagerAccess[] | null) ?? [];
    setEntries(rows);
    setLoading(false);
  };

  const fetchBranchData = async () => {
    const [ticketsRes, queriesRes, storesRes] = await Promise.all([
      supabase
        .from("support_tickets")
        .select("id, branch_id, assigned_manager_access_id, subject, store_name, status, created_at, updated_at, last_replied_by_manager_access_id, resolved_by_manager_access_id")
        .eq("branch_id", branch.id),
      supabase
        .from("contact_queries")
        .select("id, branch_id, assigned_manager_access_id, name, business_name, lifecycle_state, lead_stage, created_at, updated_at, first_contacted_at, last_comment_preview")
        .eq("branch_id", branch.id),
      supabase
        .from("stores")
        .select("id, name, branch_id, assigned_manager_access_id, created_by_manager_access_id, created_by_executive_id, created_at")
        .eq("branch_id", branch.id),
    ]);

    setTickets((ticketsRes.data as unknown as TicketRecord[]) ?? []);
    setQueries((queriesRes.data as unknown as QueryRecord[]) ?? []);
    setStores((storesRes.data as unknown as StoreRecord[]) ?? []);
  };

  const fetchExecutives = async () => {
    const { data } = await supabase
      .from("branch_executives" as any)
      .select("*")
      .eq("branch_id", branch.id)
      .order("created_at", { ascending: true });
    setExecutives(((data as unknown) as BranchExecutive[] | null) ?? []);
  };

  const getManagerStats = (managerId: string) => {
    const managerTickets = tickets.filter((t) => t.assigned_manager_access_id === managerId);
    const managerQueries = queries.filter((q) => q.assigned_manager_access_id === managerId);

    const assignedTickets = managerTickets.length;
    const delayedTickets = managerTickets.filter((t) =>
      isTicketOverdue({ status: t.status, created_at: t.created_at ?? new Date().toISOString() })
    ).length;
    const assignedLeads = managerQueries.length;
    const delayedLeads = managerQueries.filter(isQueryOverdue).length;

    // Stores created by this manager directly
    const managerCreatedStores = stores.filter((s) => s.created_by_manager_access_id === managerId).length;
    // Stores created by executives under this manager
    const managerExecIds = executives.filter((e) => e.parent_manager_access_id === managerId).map((e) => e.id);
    const execCreatedStores = stores.filter((s) => s.created_by_executive_id && managerExecIds.includes(s.created_by_executive_id)).length;
    const totalStoresCreated = managerCreatedStores + execCreatedStores;

    return { assignedTickets, delayedTickets, assignedLeads, delayedLeads, totalStoresCreated };
  };

  const getExecStoreCount = (execId: string) =>
    stores.filter((s) => s.created_by_executive_id === execId).length;

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      const query = searchQuery.toLowerCase();
      const matchesSearch =
        entry.name.toLowerCase().includes(query) ||
        entry.access_code.toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "all" ||
        (statusFilter === "enabled" && entry.is_enabled) ||
        (statusFilter === "disabled" && !entry.is_enabled);

      return matchesSearch && matchesStatus;
    });
  }, [entries, searchQuery, statusFilter]);

  const totalManagers = entries.length;
  const enabledCount = entries.filter((e) => e.is_enabled && e.name.trim() && e.access_code.trim()).length;

  const openAddDialog = async () => {
    setGeneratingCode(true);
    setNewManagerName("");
    setNewManagerCode("");
    setAddingManager(true);
    try {
      const code = await generateBisionnAccessCode("MG", getBranchCodeFromName(branch.name));
      setNewManagerCode(code);
    } catch {
      toast({ title: "Failed to generate access code", variant: "destructive" });
    }
    setGeneratingCode(false);
  };

  const handleAddManager = async () => {
    if (!newManagerName.trim()) {
      toast({ title: "Manager name is required", variant: "destructive" });
      return;
    }
    if (!newManagerCode.trim()) {
      toast({ title: "Access code is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("manager_external_accesses" as any).insert({
      branch_id: branch.id,
      name: newManagerName.trim(),
      access_code: newManagerCode.trim().toUpperCase(),
      access_password: newManagerCode.trim().toUpperCase(),
      is_enabled: true,
    } as any);

    if (error) {
      toast({ title: "Failed to add manager", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Manager added" });
      setAddingManager(false);
      await fetchEntries();
    }
    setSaving(false);
  };

  const openEditDialog = (entry: BranchManagerAccess) => {
    setEditingManager(entry);
    setEditName(entry.name);
  };

  const handleSaveEdit = async () => {
    if (!editingManager) return;
    if (!editName.trim()) {
      toast({ title: "Manager name is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const { error } = await supabase
      .from("manager_external_accesses" as any)
      .update({ name: editName.trim() } as any)
      .eq("id", editingManager.id);

    if (error) {
      toast({ title: "Failed to update manager", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Manager updated" });
      setEditingManager(null);
      await fetchEntries();
    }
    setSaving(false);
  };

  const handleToggleEnabled = async (entry: BranchManagerAccess) => {
    const { error } = await supabase
      .from("manager_external_accesses" as any)
      .update({ is_enabled: !entry.is_enabled } as any)
      .eq("id", entry.id);

    if (error) {
      toast({ title: "Failed to update manager", description: error.message, variant: "destructive" });
    } else {
      toast({ title: entry.is_enabled ? "Manager disabled" : "Manager enabled" });
      await fetchEntries();
    }
  };

  const handleDeleteManager = async () => {
    if (!deletingManager) return;
    setIsDeleting(true);
    const { error } = await supabase
      .from("manager_external_accesses" as any)
      .delete()
      .eq("id", deletingManager.id);

    if (error) {
      toast({ title: "Failed to delete manager", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Manager deleted" });
      setDeletingManager(null);
      await fetchEntries();
    }
    setIsDeleting(false);
  };

  const copyCode = async (code: string, id: string, type: "manager" | "exec") => {
    await navigator.clipboard.writeText(code);
    if (type === "manager") {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2000);
    } else {
      setExecCopiedId(id);
      window.setTimeout(() => setExecCopiedId((c) => (c === id ? null : c)), 2000);
    }
    toast({ title: "Access code copied" });
  };

  const openManagerLink = (entry: BranchManagerAccess) => {
    if (!branch.access_code?.trim()) {
      toast({ title: "Set branch credentials first", variant: "destructive" });
      return;
    }
    if (!entry.name.trim() || !entry.access_code.trim()) {
      toast({ title: "Save this manager first", variant: "destructive" });
      return;
    }
    const link = `${window.location.origin}/shared/tickets/${branch.slug}?manager=${entry.id}`;
    window.open(link, "_blank", "noopener,noreferrer");
  };

  // --- Executive handlers ---
  const openAddExecutiveDialog = async (manager: BranchManagerAccess) => {
    setViewingExecutivesForManager(manager);
    setGeneratingExecCode(true);
    setNewExecutiveName("");
    setNewExecutiveCode("");
    setAddingExecutive(true);
    try {
      const code = await generateBisionnAccessCode("EX", getBranchCodeFromName(branch.name));
      setNewExecutiveCode(code);
    } catch {
      toast({ title: "Failed to generate access code", variant: "destructive" });
    }
    setGeneratingExecCode(false);
  };

  const handleAddExecutive = async () => {
    if (!newExecutiveName.trim() || !viewingExecutivesForManager) {
      toast({ title: "Executive name is required", variant: "destructive" });
      return;
    }

    setSaving(true);
    const { error } = await supabase.from("branch_executives" as any).insert({
      branch_id: branch.id,
      parent_manager_access_id: viewingExecutivesForManager.id,
      name: newExecutiveName.trim(),
      access_code: newExecutiveCode.trim().toUpperCase(),
      access_password: newExecutiveCode.trim().toUpperCase(),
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

  const handleToggleExecEnabled = async (exec: BranchExecutive) => {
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

  const handleSaveExecEdit = async () => {
    if (!editingExecutive || !editExecName.trim()) return;
    setSaving(true);
    const { error } = await supabase
      .from("branch_executives" as any)
      .update({ name: editExecName.trim() } as any)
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

  const handleDeleteExecutive = async () => {
    if (!deletingExecutive) return;
    setIsDeletingExec(true);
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
    setIsDeletingExec(false);
  };

  const getExecutivesForManager = (managerId: string) =>
    executives.filter((e) => e.parent_manager_access_id === managerId);

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">All Managers</h2>
            <p className="text-xs text-muted-foreground">Manage branch managers. Each gets a separate access code and share link.</p>
          </div>
          <Button onClick={() => void openAddDialog()} size="sm" className="gap-1.5 rounded-lg">
            <Plus className="h-3.5 w-3.5" />
            Add Manager
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 gap-3" style={{ maxWidth: 440 }}>
          {[
            { label: "Total Managers", value: totalManagers, Icon: Users },
            { label: "Live Managers", value: enabledCount, Icon: UserPlus },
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
              placeholder="Search manager name or code..."
              className="h-9 bg-background pl-9 text-sm"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "enabled" | "disabled")}
            className="h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground sm:w-[150px]"
          >
            <option value="all">All</option>
            <option value="enabled">Enabled</option>
            <option value="disabled">Disabled</option>
          </select>
        </div>

        {/* Warning */}
        {!branch.access_code?.trim() && (
          <div className="rounded-xl border border-dashed border-border/70 p-3 text-xs text-muted-foreground">
            Set the branch access code first to activate and share branch manager dashboards.
          </div>
        )}

        {/* Manager list */}
        {loading ? (
          <div className="rounded-xl border border-dashed border-border/70 p-4 text-center text-sm text-muted-foreground">
            Loading managers...
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <Users className="mx-auto mb-2 h-10 w-10 opacity-30" />
            <p className="text-sm">{entries.length === 0 ? "No managers added yet" : "No managers found"}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => {
              const isCopied = copiedId === entry.id;
              const canShare = Boolean(branch.access_code?.trim() && entry.name.trim() && entry.access_code.trim());
              const stats = getManagerStats(entry.id);
              const managerExecs = getExecutivesForManager(entry.id);

              return (
                <div key={entry.id} className="rounded-xl border border-border bg-card transition-colors hover:border-primary/30">
                  {/* Manager row */}
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-semibold text-foreground">{entry.name || "Unnamed Manager"}</span>
                        <Badge variant={entry.is_enabled ? "secondary" : "outline"} className="text-[10px]">
                          {entry.is_enabled ? "Live" : "Disabled"}
                        </Badge>
                      </div>
                      <div className="mt-1 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                        <span>{stats.assignedTickets} tickets</span>
                        <span className={stats.delayedTickets > 0 ? "font-medium text-destructive" : ""}>{stats.delayedTickets} delayed</span>
                        <span>{stats.assignedLeads} leads</span>
                        <span className={stats.delayedLeads > 0 ? "font-medium text-destructive" : ""}>{stats.delayedLeads} delayed</span>
                        {managerExecs.length > 0 && <span>{managerExecs.length} exec{managerExecs.length !== 1 ? "s" : ""}</span>}
                        <span className="font-medium">{stats.totalStoresCreated} store{stats.totalStoresCreated !== 1 ? "s" : ""} created</span>
                        {managerExecs.length > 0 && <span>{managerExecs.length} exec{managerExecs.length !== 1 ? "s" : ""}</span>}
                      </div>
                    </div>

                    <code className="hidden font-mono text-xs font-bold text-foreground sm:block">{entry.access_code || "—"}</code>

                    <div className="flex items-center gap-1">
                      <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!entry.access_code?.trim()} onClick={() => void copyCode(entry.access_code, entry.id, "manager")}>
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
                            const link = `${window.location.origin}/shared/tickets/${branch.slug}?manager=${entry.id}`;
                            window.open(link, "_blank", "noopener,noreferrer");
                          }}>
                            <Eye className="mr-2 h-3.5 w-3.5" /> View Manager
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(entry)}>
                            <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => void handleToggleEnabled(entry)}>
                            <Eye className="mr-2 h-3.5 w-3.5" /> {entry.is_enabled ? "Disable" : "Enable"}
                          </DropdownMenuItem>
                          <DropdownMenuItem disabled={!canShare} onClick={() => openManagerLink(entry)}>
                            <Share2 className="mr-2 h-3.5 w-3.5" /> Share Link
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => void openAddExecutiveDialog(entry)}>
                            <UserPlus className="mr-2 h-3.5 w-3.5" /> Add Executive
                          </DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingManager(entry)}>
                            <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>

                  {/* Executives under this manager */}
                  {managerExecs.length > 0 && (
                    <div className="border-t border-border/50 bg-secondary/10 px-4 py-2">
                      <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                        Executives ({managerExecs.length})
                      </p>
                      <div className="space-y-1">
                        {managerExecs.map((exec) => {
                          const isExecCopied = execCopiedId === exec.id;
                          return (
                            <div key={exec.id} className="flex items-center justify-between rounded-lg border border-border/40 bg-card px-3 py-1.5">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium text-foreground">{exec.name}</span>
                                <Badge variant={exec.is_enabled ? "secondary" : "outline"} className="text-[9px]">
                                  {exec.is_enabled ? "Live" : "Off"}
                                </Badge>
                                <span className="text-[10px] text-muted-foreground">{getExecStoreCount(exec.id)} store{getExecStoreCount(exec.id) !== 1 ? "s" : ""} created</span>
                              </div>
                              <div className="flex items-center gap-1">
                                <code className="hidden text-[10px] font-bold text-foreground sm:block">{exec.access_code}</code>
                                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => void copyCode(exec.access_code, exec.id, "exec")}>
                                  {isExecCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                                </Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6">
                                      <MoreVertical className="h-3 w-3" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                   <DropdownMenuContent align="end" className="w-44">
                                    <DropdownMenuItem onClick={() => {
                                      const url = `${window.location.origin}/shared/management?code=${exec.access_code}`;
                                      window.open(url, "_blank", "noopener,noreferrer");
                                    }}>
                                      <Eye className="mr-2 h-3.5 w-3.5" /> View Executive
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => { setEditingExecutive(exec); setEditExecName(exec.name); }}>
                                      <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => void handleToggleExecEnabled(exec)}>
                                      <Eye className="mr-2 h-3.5 w-3.5" /> {exec.is_enabled ? "Disable" : "Enable"}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => {
                                      const url = `${window.location.origin}/shared/management?code=${exec.access_code}`;
                                      navigator.clipboard.writeText(url);
                                      toast({ title: "Executive share link copied" });
                                    }}>
                                      <Share2 className="mr-2 h-3.5 w-3.5" /> Share Link
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => void openAddExecutiveDialog(entries.find(m => m.id === exec.parent_manager_access_id) ?? entries[0])}>
                                      <UserPlus className="mr-2 h-3.5 w-3.5" /> Add Executive
                                    </DropdownMenuItem>
                                    <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => setDeletingExecutive(exec)}>
                                      <Trash2 className="mr-2 h-3.5 w-3.5" /> Delete
                                    </DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* View Manager Report Dialog */}
      <ManagerReportDialog
        branchName={branch.name}
        manager={viewingManager}
        stores={stores}
        tickets={tickets}
        queries={queries}
        open={Boolean(viewingManager)}
        onOpenChange={(open) => !open && setViewingManager(null)}
      />

      {/* Add Manager Dialog */}
      <Dialog open={addingManager} onOpenChange={(open) => !open && setAddingManager(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Manager</DialogTitle>
            <DialogDescription>
              Create a new manager profile. The access code is auto-generated and the initial password matches it.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-manager-name">Manager Name</Label>
              <Input
                id="new-manager-name"
                value={newManagerName}
                onChange={(e) => setNewManagerName(e.target.value)}
                placeholder="Enter manager name"
              />
            </div>
            <div className="space-y-2">
              <Label>Access Code</Label>
              <Input
                value={generatingCode ? "Generating..." : newManagerCode}
                readOnly
                disabled
                className="font-mono font-bold tracking-wider"
              />
              <p className="text-xs text-muted-foreground">
                Initial password is automatically the same as this access code unless the manager changes it later.
              </p>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setAddingManager(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void handleAddManager()} disabled={saving || generatingCode}>
              {saving ? "Adding..." : "Add Manager"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Manager Dialog */}
      <Dialog open={Boolean(editingManager)} onOpenChange={(open) => !open && setEditingManager(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Manager</DialogTitle>
            <DialogDescription>Update the manager name.</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-manager-name">Manager Name</Label>
              <Input
                id="edit-manager-name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                placeholder="Enter manager name"
              />
            </div>
            {editingManager && (
              <div className="space-y-2">
                <Label>Access Code</Label>
                <Input
                  value={editingManager.access_code}
                  readOnly
                  disabled
                  className="font-mono font-bold tracking-wider"
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingManager(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveEdit()} disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Manager Confirm */}
      <AlertDialog open={Boolean(deletingManager)} onOpenChange={(open) => !open && setDeletingManager(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete manager?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {deletingManager?.name || "this manager"} and their access. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteManager();
              }}
              disabled={isDeleting}
            >
              {isDeleting ? "Deleting..." : "Delete Manager"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Add Executive Dialog */}
      <Dialog open={addingExecutive} onOpenChange={(open) => !open && setAddingExecutive(false)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Executive</DialogTitle>
            <DialogDescription>
              Add an executive under {viewingExecutivesForManager?.name || "this manager"}. Access code is auto-generated.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-exec-name">Executive Name</Label>
              <Input
                id="new-exec-name"
                value={newExecutiveName}
                onChange={(e) => setNewExecutiveName(e.target.value)}
                placeholder="Enter executive name"
              />
            </div>
            <div className="space-y-2">
              <Label>Access Code</Label>
              <Input
                value={generatingExecCode ? "Generating..." : newExecutiveCode}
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
            <Button variant="outline" onClick={() => setAddingExecutive(false)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void handleAddExecutive()} disabled={saving || generatingExecCode}>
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
                value={editExecName}
                onChange={(e) => setEditExecName(e.target.value)}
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
            <Button variant="outline" onClick={() => setEditingExecutive(null)} disabled={saving}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveExecEdit()} disabled={saving}>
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
            <AlertDialogCancel disabled={isDeletingExec}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(e) => {
                e.preventDefault();
                void handleDeleteExecutive();
              }}
              disabled={isDeletingExec}
            >
              {isDeletingExec ? "Deleting..." : "Delete Executive"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
