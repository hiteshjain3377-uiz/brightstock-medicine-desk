import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Search, Store, Calendar, UserPlus, Loader2, Building, IndianRupee, GitBranch, Download } from "lucide-react";
import { format } from "date-fns";
import QuickDateFilter from "./QuickDateFilter";
import { exportSheetsToExcel } from "@/lib/excel";

interface StoreRecord {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  status: string;
  created_at: string;
  branch_id: string | null;
  contact_number: string | null;
  whatsapp_number: string | null;
  owner_contact_number: string | null;
  owner_whatsapp_number: string | null;
  owner_email: string | null;
  second_owner_name: string | null;
  second_owner_email: string | null;
  second_owner_contact_number: string | null;
  second_owner_whatsapp_number: string | null;
  source: "registration" | "admin";
}

interface BranchOption {
  id: string;
  name: string;
}

const StoreDirectory = () => {
  const { toast } = useToast();
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [branchFilter, setBranchFilter] = useState("all");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [selectedStoreIds, setSelectedStoreIds] = useState<Set<string>>(new Set());
  const [bulkBranchDialogOpen, setBulkBranchDialogOpen] = useState(false);
  const [bulkTargetBranch, setBulkTargetBranch] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [switchBranchDialogOpen, setSwitchBranchDialogOpen] = useState(false);
  const [switchFromBranch, setSwitchFromBranch] = useState("");
  const [switchToBranch, setSwitchToBranch] = useState("");
  const [switchSaving, setSwitchSaving] = useState(false);

  useEffect(() => {
    fetchStores();
    fetchRevenue();
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    const { data } = await supabase.from("branches" as any).select("id, name").order("name", { ascending: true });
    setBranches(((data as unknown) as BranchOption[] | null) ?? []);
  };

  const fetchRevenue = async () => {
    const { data } = await supabase
      .from("store_subscriptions")
      .select("amount, payment_status")
      .in("payment_status", ["completed", "paid"]);
    
    const revenue = (data || []).reduce((sum, s) => sum + (s.amount || 0), 0);
    setTotalRevenue(revenue);
  };

  const fetchStores = async () => {
    setLoading(true);

    const { data: allStores } = await supabase
      .from("stores")
      .select("id, name, owner_name, email, status, created_at, branch_id, contact_number, whatsapp_number, owner_email, owner_contact_number, owner_whatsapp_number, second_owner_name, second_owner_email, second_owner_contact_number, second_owner_whatsapp_number")
      .order("created_at", { ascending: false });

    const { data: registrations } = await supabase
      .from("store_registration_requests")
      .select("created_store_id");

    const registeredStoreIds = new Set(
      (registrations || [])
        .filter((r) => r.created_store_id)
        .map((r) => r.created_store_id)
    );

    const enriched: StoreRecord[] = (allStores || []).map((s) => ({
      ...s,
      branch_id: s.branch_id ?? null,
      source: registeredStoreIds.has(s.id) ? "registration" : "admin",
    }));

    setStores(enriched);
    setLoading(false);
  };

  const filtered = stores.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase());
    const storeDate = new Date(s.created_at);
    const matchesDate =
      (!dateRange.from || storeDate >= dateRange.from) &&
      (!dateRange.to || storeDate <= dateRange.to);
    const matchesBranch =
      branchFilter === "all" ||
      (branchFilter === "unassigned" ? !s.branch_id : s.branch_id === branchFilter);
    return matchesSearch && matchesDate && matchesBranch;
  });

  const totalStores = filtered.length;
  const fromRegistration = filtered.filter((s) => s.source === "registration").length;
  const fromAdmin = filtered.filter((s) => s.source === "admin").length;

  const toggleStoreSelection = (storeId: string) => {
    setSelectedStoreIds((prev) => {
      const next = new Set(prev);
      if (next.has(storeId)) next.delete(storeId);
      else next.add(storeId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedStoreIds.size === filtered.length) {
      setSelectedStoreIds(new Set());
    } else {
      setSelectedStoreIds(new Set(filtered.map((s) => s.id)));
    }
  };

  const handleBulkChangeBranch = async () => {
    if (!bulkTargetBranch || selectedStoreIds.size === 0) return;
    setBulkSaving(true);

    const targetBranchId = bulkTargetBranch === "unassigned" ? null : bulkTargetBranch;
    const ids = Array.from(selectedStoreIds);

    const { error } = await supabase
      .from("stores")
      .update({ branch_id: targetBranchId } as any)
      .in("id", ids);

    if (error) {
      toast({ title: "Failed to update branches", description: error.message, variant: "destructive" });
    } else {
      setStores((current) =>
        current.map((store) =>
          ids.includes(store.id) ? { ...store, branch_id: targetBranchId } : store,
        ),
      );
      setSelectedStoreIds(new Set());
      setBulkBranchDialogOpen(false);
      setBulkTargetBranch("");
      toast({ title: `${ids.length} store(s) updated` });
    }
    setBulkSaving(false);
  };

  const handleSwitchBranch = async () => {
    if (!switchFromBranch || !switchToBranch || switchFromBranch === switchToBranch) return;
    setSwitchSaving(true);

    const sourceIds = stores
      .filter((s) => (switchFromBranch === "unassigned" ? !s.branch_id : s.branch_id === switchFromBranch))
      .map((s) => s.id);

    if (sourceIds.length === 0) {
      toast({ title: "No stores found in the source branch", variant: "destructive" });
      setSwitchSaving(false);
      return;
    }

    const targetBranchId = switchToBranch === "unassigned" ? null : switchToBranch;
    const { error } = await supabase
      .from("stores")
      .update({ branch_id: targetBranchId } as any)
      .in("id", sourceIds);

    if (error) {
      toast({ title: "Failed to switch branches", description: error.message, variant: "destructive" });
    } else {
      setStores((current) =>
        current.map((store) =>
          sourceIds.includes(store.id) ? { ...store, branch_id: targetBranchId } : store,
        ),
      );
      setSwitchBranchDialogOpen(false);
      setSwitchFromBranch("");
      setSwitchToBranch("");
      toast({ title: `${sourceIds.length} store(s) switched successfully` });
    }
    setSwitchSaving(false);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30">Active</Badge>;
      case "frozen":
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Frozen</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getSourceBadge = (source: "registration" | "admin") => {
    if (source === "registration") {
      return (
        <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-500 border-blue-500/20">
          <UserPlus className="w-3 h-3 mr-1" />
          Create Store
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[11px] bg-amber-500/10 text-amber-600 border-amber-500/20">
        <Building className="w-3 h-3 mr-1" />
        Add Store
      </Badge>
    );
  };

  const getBranchName = (branchId: string | null) => {
    if (!branchId) return "Unassigned";
    return branches.find((b) => b.id === branchId)?.name ?? "Unknown";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Store Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage all stores and generate access codes</p>
        </div>
        <Button
          onClick={() => {
            const storeExportData = filtered.map(s => {
              const branchName = getBranchName(s.branch_id);
              return {
                "Store Name": s.name, "Store Email": s.email,
                "Store Contact Number": s.contact_number ?? "", "Store WhatsApp Number": s.whatsapp_number ?? "",
                "Owner Name": s.owner_name, "Owner Email": s.owner_email ?? "",
                "Owner Contact Number": s.owner_contact_number ?? "", "Owner WhatsApp Number": s.owner_whatsapp_number ?? "",
                "Second Owner Name": s.second_owner_name ?? "", "Second Owner Email": s.second_owner_email ?? "",
                "Second Owner Contact": s.second_owner_contact_number ?? "", "Second Owner WhatsApp": s.second_owner_whatsapp_number ?? "",
                "Status": s.status, "Source": s.source === "registration" ? "Create Store" : "Add Store",
                "Branch": branchName,
                "Created At": format(new Date(s.created_at), "dd MMM yyyy, hh:mm a"),
              };
            });
            exportSheetsToExcel([{
              name: "Store Directory",
              data: storeExportData,
              cols: Array(16).fill({ wch: 22 }),
            }], `store_directory_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
          }}
          variant="outline"
          className="gap-2 w-full sm:w-auto"
        >
          <Download className="h-4 w-4" /> Export Excel
        </Button>
      </div>

      {/* Quick Date Filter */}
      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Store className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Total Stores</span>
          </div>
          <p className="text-xl font-bold text-foreground">{totalStores}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <UserPlus className="w-4 h-4 text-blue-500" />
            <span className="text-xs text-muted-foreground">Via Create Store</span>
          </div>
          <p className="text-xl font-bold text-foreground">{fromRegistration}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building className="w-4 h-4 text-amber-500" />
            <span className="text-xs text-muted-foreground">Via Add Store</span>
          </div>
          <p className="text-xl font-bold text-foreground">{fromAdmin}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <IndianRupee className="w-4 h-4 text-green-500" />
            <span className="text-xs text-muted-foreground">Total Revenue</span>
          </div>
          <p className="text-xl font-bold text-foreground">₹{totalRevenue.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by store name, owner, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-background"
          />
        </div>

        {branches.length > 0 && (
          <Select value={branchFilter} onValueChange={setBranchFilter}>
            <SelectTrigger className="w-full sm:w-48 bg-background">
              <GitBranch className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {branches.map((b) => (
                <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Bulk action bar */}
      <div className="flex flex-wrap items-center gap-2">
        {branches.length >= 2 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl"
            onClick={() => { setSwitchFromBranch(""); setSwitchToBranch(""); setSwitchBranchDialogOpen(true); }}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Quick Switch Branch
          </Button>
        )}
        {selectedStoreIds.size > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl"
            onClick={() => { setBulkTargetBranch(""); setBulkBranchDialogOpen(true); }}
          >
            <GitBranch className="h-3.5 w-3.5" />
            Change Branch ({selectedStoreIds.size})
          </Button>
        )}
      </div>

      {/* Store List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Store className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No stores found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Select all */}
          <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 px-4 py-2.5">
            <Checkbox
              checked={selectedStoreIds.size === filtered.length && filtered.length > 0}
              onCheckedChange={toggleSelectAll}
            />
            <span className="text-xs text-muted-foreground">
              {selectedStoreIds.size > 0 ? `${selectedStoreIds.size} selected` : "Select all"}
            </span>
          </div>

          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
            >
              <div className="flex items-start gap-3">
                <Checkbox
                  checked={selectedStoreIds.has(s.id)}
                  onCheckedChange={() => toggleStoreSelection(s.id)}
                  className="mt-1"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground truncate">{s.name}</h3>
                        {getStatusBadge(s.status)}
                        {getSourceBadge(s.source)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Owner: {s.owner_name} • {s.email}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(s.created_at), "dd MMM yyyy, hh:mm a")}
                        </span>
                        <span className="flex items-center gap-1">
                          <GitBranch className="w-3 h-3" />
                          {getBranchName(s.branch_id)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Bulk Change Branch Dialog */}
      <Dialog open={bulkBranchDialogOpen} onOpenChange={setBulkBranchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Branch for {selectedStoreIds.size} Store(s)</DialogTitle>
            <DialogDescription>Select the target branch to assign the selected stores to.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <Select value={bulkTargetBranch} onValueChange={setBulkTargetBranch}>
              <SelectTrigger className="w-full bg-background">
                <SelectValue placeholder="Select branch..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassigned">Unassigned (Remove Branch)</SelectItem>
                {branches.map((b) => (
                  <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkBranchDialogOpen(false)} disabled={bulkSaving}>Cancel</Button>
            <Button onClick={handleBulkChangeBranch} disabled={!bulkTargetBranch || bulkSaving}>
              {bulkSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Update Branch
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick Switch Branch Dialog */}
      <Dialog open={switchBranchDialogOpen} onOpenChange={setSwitchBranchDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Quick Switch Branch</DialogTitle>
            <DialogDescription>Move all stores from one branch to another in one click.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">From Branch</label>
              <Select value={switchFromBranch} onValueChange={setSwitchFromBranch}>
                <SelectTrigger className="w-full bg-background">
                  <SelectValue placeholder="Select source branch..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned</SelectItem>
                  {branches.map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name} ({stores.filter((s) => s.branch_id === b.id).length} stores)</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-foreground">To Branch</label>
              <Select value={switchToBranch} onValueChange={setSwitchToBranch}>
                <SelectTrigger className="w-full bg-background">
                  <SelectValue placeholder="Select target branch..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">Unassigned (Remove Branch)</SelectItem>
                  {branches.filter((b) => b.id !== switchFromBranch).map((b) => (
                    <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {switchFromBranch && (
              <p className="text-sm text-muted-foreground">
                This will move <span className="font-semibold text-foreground">
                  {stores.filter((s) => (switchFromBranch === "unassigned" ? !s.branch_id : s.branch_id === switchFromBranch)).length}
                </span> store(s) to the selected target branch.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSwitchBranchDialogOpen(false)} disabled={switchSaving}>Cancel</Button>
            <Button onClick={handleSwitchBranch} disabled={!switchFromBranch || !switchToBranch || switchFromBranch === switchToBranch || switchSaving}>
              {switchSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Switch All Stores
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default StoreDirectory;
