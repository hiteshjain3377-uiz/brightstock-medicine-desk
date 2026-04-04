import { useState } from "react";
import { Building2, Copy, Eye, Filter, KeyRound, MoreVertical, Pencil, Plus, Search, Share2, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { Branch, StoreRecord } from "./types";

interface BranchOverviewTabProps {
  branches: Branch[];
  stores: StoreRecord[];
  selectedBranchId: string | null;
  searchQuery: string;
  statusFilter: "all" | "active" | "private";
  onSearchChange: (value: string) => void;
  onStatusFilterChange: (value: "all" | "active" | "private") => void;
  onSelect: (branchId: string) => void;
  onAddBranch: () => void;
  onCopyAccessCode: (branchId: string) => Promise<void>;
  onShareBranch: (slug: string) => Promise<void>;
  onSaveBranchPassword: (branchId: string, accessCode: string, password: string) => Promise<boolean>;
  onUpdateBranch: (branchId: string, values: { name: string; manager_name: string; description: string }) => Promise<boolean>;
  onDeleteBranch: (branchId: string) => Promise<boolean>;
  onViewBranch: (branchId: string) => void;
}

export const BranchOverviewTab = ({
  branches,
  stores,
  selectedBranchId,
  searchQuery,
  statusFilter,
  onSearchChange,
  onStatusFilterChange,
  onSelect,
  onAddBranch,
  onCopyAccessCode,
  onShareBranch,
  onSaveBranchPassword,
  onUpdateBranch,
  onDeleteBranch,
  onViewBranch,
}: BranchOverviewTabProps) => {
  const [passwordBranch, setPasswordBranch] = useState<Branch | null>(null);
  const [editingBranch, setEditingBranch] = useState<Branch | null>(null);
  const [deleteBranch, setDeleteBranch] = useState<Branch | null>(null);
  const [accessCodeValue, setAccessCodeValue] = useState("");
  const [passwordValue, setPasswordValue] = useState("");
  const [editName, setEditName] = useState("");
  const [editManagerName, setEditManagerName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingBranch, setDeletingBranch] = useState(false);

  const filteredBranches = branches.filter((branch) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch =
      branch.name.toLowerCase().includes(query) ||
      branch.slug.toLowerCase().includes(query) ||
      (branch.description ?? "").toLowerCase().includes(query) ||
      (branch.manager_name ?? "").toLowerCase().includes(query);

    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && branch.external_access_enabled) ||
      (statusFilter === "private" && !branch.external_access_enabled);

    return matchesSearch && matchesStatus;
  });

  const totalBranches = branches.length;

  const openPasswordDialog = (branch: Branch) => {
    setPasswordBranch(branch);
    setAccessCodeValue(branch.access_code ?? "");
    setPasswordValue(branch.access_code ?? branch.external_access_password ?? "");
  };

  const openEditDialog = (branch: Branch) => {
    setEditingBranch(branch);
    setEditName(branch.name);
    setEditManagerName(branch.manager_name ?? "");
    setEditDescription(branch.description ?? "");
  };

  const handleSavePassword = async () => {
    if (!passwordBranch) return;
    setSavingPassword(true);
    const success = await onSaveBranchPassword(passwordBranch.id, accessCodeValue, accessCodeValue);
    setSavingPassword(false);
    if (success) {
      setPasswordBranch(null);
      setAccessCodeValue("");
      setPasswordValue("");
    }
  };

  const handleSaveEdit = async () => {
    if (!editingBranch) return;
    setSavingEdit(true);
    const success = await onUpdateBranch(editingBranch.id, {
      name: editName,
      manager_name: editManagerName,
      description: editDescription,
    });
    setSavingEdit(false);
    if (success) {
      setEditingBranch(null);
    }
  };

  const handleDeleteBranch = async () => {
    if (!deleteBranch) return;
    setDeletingBranch(true);
    const success = await onDeleteBranch(deleteBranch.id);
    setDeletingBranch(false);
    if (success) {
      setDeleteBranch(null);
    }
  };

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-bold text-foreground">All Branches</h2>
            <p className="text-xs text-muted-foreground">Manage and organize all branch workspaces.</p>
          </div>
          <Button onClick={onAddBranch} size="sm" className="gap-1.5 rounded-lg">
            <Plus className="h-3.5 w-3.5" />
            Add Branch
          </Button>
        </div>

        {/* Stats */}
        <div className="flex items-center justify-between rounded-xl border border-border bg-card px-4 py-3" style={{ maxWidth: 220 }}>
          <div>
            <p className="text-xs text-muted-foreground">Total Branches</p>
            <p className="text-xl font-bold leading-tight text-foreground">{totalBranches}</p>
          </div>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            <Building2 className="h-4 w-4 text-primary" />
          </div>
        </div>

        {/* Search & filter */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search branch name, slug, manager..."
              className="h-9 bg-background pl-9 text-sm"
            />
          </div>
          <Select value={statusFilter} onValueChange={(value: "all" | "active" | "private") => onStatusFilterChange(value)}>
            <SelectTrigger className="h-9 w-full gap-2 text-xs sm:w-[150px]">
              <Filter className="h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="All" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="active">Live</SelectItem>
              <SelectItem value="private">Private</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Branch table */}
        {filteredBranches.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <Building2 className="mx-auto mb-2 h-10 w-10 opacity-30" />
            <p className="text-sm">No branches found</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Branch", "Status", "Stores", "Manager", "Access Code", ""].map((h) => (
                    <th key={h} className="px-4 py-2.5 text-left text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredBranches.map((branch) => {
                  const storeCount = stores.filter((store) => store.branch_id === branch.id).length;
                  const isSelected = branch.id === selectedBranchId;

                  return (
                    <tr
                      key={branch.id}
                      onClick={() => onSelect(branch.id)}
                      className={cn(
                        "cursor-pointer border-b border-border/50 last:border-0 transition-colors hover:bg-muted/30",
                        isSelected && "bg-secondary/20",
                      )}
                    >
                      <td className="px-4 py-2.5">
                        <p className="font-semibold text-foreground">{branch.name}</p>
                        <p className="text-[11px] text-muted-foreground">/{branch.slug}</p>
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant={branch.external_access_enabled ? "secondary" : "outline"} className="text-[10px]">
                          {branch.external_access_enabled ? "Live" : "Private"}
                        </Badge>
                      </td>
                      <td className="px-4 py-2.5 font-medium text-foreground">{storeCount}</td>
                      <td className="px-4 py-2.5 text-muted-foreground">{branch.manager_name?.trim() || "—"}</td>
                      <td className="px-4 py-2.5">
                        <code className="font-mono text-xs font-bold text-foreground">{branch.access_code || "—"}</code>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex items-center justify-end gap-1">
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={!branch.access_code?.trim()} onClick={(event) => { event.stopPropagation(); void onCopyAccessCode(branch.id); }}>
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button type="button" variant="ghost" size="icon" className="h-7 w-7" onClick={(event) => event.stopPropagation()}>
                                <MoreVertical className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                              <DropdownMenuItem onClick={(event) => { event.stopPropagation(); onSelect(branch.id); onViewBranch(branch.id); }}>
                                <Eye className="mr-2 h-3.5 w-3.5" /> View Branch
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(event) => { event.stopPropagation(); openEditDialog(branch); }}>
                                <Pencil className="mr-2 h-3.5 w-3.5" /> Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={(event) => { event.stopPropagation(); openPasswordDialog(branch); }}>
                                <KeyRound className="mr-2 h-3.5 w-3.5" /> Access Settings
                              </DropdownMenuItem>
                              <DropdownMenuItem disabled={!branch.external_access_password?.trim()} onClick={(event) => { event.stopPropagation(); void onShareBranch(branch.slug); }}>
                                <Share2 className="mr-2 h-3.5 w-3.5" /> Share Link
                              </DropdownMenuItem>
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={(event) => { event.stopPropagation(); setDeleteBranch(branch); }}>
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

      <Dialog open={Boolean(passwordBranch)} onOpenChange={(open) => !open && setPasswordBranch(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Branch access settings</DialogTitle>
            <DialogDescription>
              The branch starts with password same as access code. No separate password is needed unless you decide to change it later.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="branch-access-code">Access Code</Label>
              <Input
                id="branch-access-code"
                type="text"
                value={accessCodeValue}
                readOnly
                disabled
                className="font-mono"
              />
            </div>
            <div className="rounded-xl border border-border/70 bg-muted/30 p-3 text-sm text-muted-foreground">
              Initial password will match this access code automatically. You only need a separate password later if you choose to change it from the shared portal.
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setPasswordBranch(null)} disabled={savingPassword}>
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editingBranch)} onOpenChange={(open) => !open && setEditingBranch(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit branch</DialogTitle>
            <DialogDescription>
              Update the branch details and branch manager name.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-branch-name">Branch Name</Label>
              <Input id="edit-branch-name" value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Enter branch name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-branch-manager-name">Branch Manager Name</Label>
              <Input id="edit-branch-manager-name" value={editManagerName} onChange={(e) => setEditManagerName(e.target.value)} placeholder="Enter branch manager name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-branch-description">Description</Label>
              <Textarea
                id="edit-branch-description"
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="Add a short note about the branch"
                className="min-h-[110px] resize-none"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBranch(null)} disabled={savingEdit}>
              Cancel
            </Button>
            <Button onClick={() => void handleSaveEdit()} disabled={savingEdit}>
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteBranch)} onOpenChange={(open) => !open && setDeleteBranch(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete branch?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete {deleteBranch?.name ?? "this branch"}. Any connected stores will be unassigned first. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingBranch}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteBranch();
              }}
              disabled={deletingBranch}
            >
              Delete Branch
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};