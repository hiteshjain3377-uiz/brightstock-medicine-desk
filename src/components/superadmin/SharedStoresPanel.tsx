import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import StoreSubscriptionHistory from "./StoreSubscriptionHistory";
import { useToast } from "@/hooks/use-toast";
import { Building2, Check, Copy, Download, Edit, Eye, GitBranch, Loader2, MoreVertical, Pause, Play, Search, Store, X } from "lucide-react";
import { format } from "date-fns";
import { exportSheetsToExcel } from "@/lib/excel";

interface StoreData {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  access_code: string;
  status: string;
  created_at: string;
  branch_id?: string | null;
  branch_name?: string | null;
  staffCount?: number;
  contact_number?: string;
  whatsapp_number?: string;
  owner_email?: string;
  owner_contact_number?: string;
  owner_whatsapp_number?: string;
  second_owner_name?: string;
  second_owner_email?: string;
  second_owner_contact_number?: string;
  second_owner_whatsapp_number?: string;
}

interface BranchOption {
  id: string;
  name: string;
}

interface SharedStoresPanelProps {
  branchId?: string;
}

const ONE_YEAR_IN_MS = 365 * 24 * 60 * 60 * 1000;

const SharedStoresPanel = ({ branchId }: SharedStoresPanelProps) => {
  const { toast } = useToast();
  const [stores, setStores] = useState<StoreData[]>([]);
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [showNoSubscriptionYear, setShowNoSubscriptionYear] = useState(false);
  const [viewProfileStore, setViewProfileStore] = useState<StoreData | null>(null);
  const [editProfileStore, setEditProfileStore] = useState<StoreData | null>(null);
  const [subHistoryStore, setSubHistoryStore] = useState<StoreData | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [latestSubscriptionByStore, setLatestSubscriptionByStore] = useState<Record<string, string | null>>({});
  const [selectedStoreIds, setSelectedStoreIds] = useState<Set<string>>(new Set());
  const [bulkBranchDialogOpen, setBulkBranchDialogOpen] = useState(false);
  const [bulkTargetBranch, setBulkTargetBranch] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);
  const [switchBranchDialogOpen, setSwitchBranchDialogOpen] = useState(false);
  const [switchFromBranch, setSwitchFromBranch] = useState("");
  const [switchToBranch, setSwitchToBranch] = useState("");
  const [switchSaving, setSwitchSaving] = useState(false);

  useEffect(() => {
    void fetchStores();
    void fetchBranches();

    // Subscribe to realtime changes on synced_stores too
    const channel = supabase
      .channel(`shared-stores-sync-${branchId ?? "all"}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_stores" }, () => {
        void fetchStores();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "stores" }, () => {
        void fetchStores();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [branchId]);

  const fetchBranches = async () => {
    const { data } = await supabase.from("branches" as any).select("id, name").order("name", { ascending: true });
    setBranches(((data as unknown) as BranchOption[] | null) ?? []);
  };

  const fetchStores = async () => {
    setLoading(true);
    let query = supabase
      .from("stores")
      .select("*, branches(name)")
      .order("created_at", { ascending: false });

    if (branchId) {
      query = query.eq("branch_id", branchId);
    }

    const [{ data }, { data: syncedStoresData }] = await Promise.all([
      query,
      // Also fetch synced stores from connected products (only when not filtering by branch)
      branchId
        ? Promise.resolve({ data: [] as any[] })
        : supabase.from("synced_stores" as any).select("*").order("synced_at", { ascending: false }),
    ]);

    const normalizedStores = (data || []).map((store: any) => ({
      ...store,
      branch_name: Array.isArray(store.branches) ? store.branches[0]?.name ?? null : store.branches?.name ?? null,
      staffCount: 0,
    }));

    // Merge synced stores that don't already exist locally
    const localIds = new Set(normalizedStores.map((s: any) => s.id));
    const localAccessCodes = new Set(normalizedStores.map((s: any) => s.access_code).filter(Boolean));
    const syncedStores = ((syncedStoresData as any[]) || [])
      .filter((s: any) => !localIds.has(s.id) && !localIds.has(s.external_store_id) && !(s.store_code && localAccessCodes.has(s.store_code)))
      .map((s: any) => ({
        id: s.id,
        name: s.name || "Unknown",
        owner_name: s.owner_name || "",
        email: s.email || "",
        access_code: s.store_code || "SYNCED",
        status: s.status || "active",
        created_at: s.synced_at || s.created_at,
        branch_id: null,
        branch_name: null,
        staffCount: 0,
        _source: "synced" as const,
        _product_slug: s.product_slug,
        _externalStoreId: s.external_store_id,
      }));

    const allStores = [...normalizedStores, ...syncedStores];
    setStores(allStores);

    if (allStores.length === 0) {
      setLatestSubscriptionByStore({});
      setLoading(false);
      return;
    }

    const localStoreIds = normalizedStores.map((store: any) => store.id);
    if (localStoreIds.length > 0) {
      const { data: subscriptions } = await supabase
        .from("store_subscriptions")
        .select("store_id, end_date, created_at")
        .in("store_id", localStoreIds)
        .order("created_at", { ascending: false });

      const latestByStore = (subscriptions || []).reduce<Record<string, string | null>>((accumulator, subscription) => {
        if (!(subscription.store_id in accumulator)) {
          accumulator[subscription.store_id] = subscription.end_date ?? subscription.created_at;
        }
        return accumulator;
      }, {});

      setLatestSubscriptionByStore(latestByStore);
    }
    setLoading(false);
  };

  const storeStats = useMemo(() => {
    const total = stores.length;
    const active = stores.filter((store) => store.status === "active").length;
    const frozen = stores.filter((store) => store.status === "frozen").length;

    return { total, active, frozen };
  }, [stores]);

  const filteredStores = useMemo(() => {
    const now = Date.now();

    return stores.filter((store) => {
      const matchesSearch =
        store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        store.access_code.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === "all" || store.status === statusFilter;

      const matchesBranch =
        branchFilter === "all" ||
        (branchFilter === "unassigned" ? !store.branch_id : store.branch_id === branchFilter);

      const latestSubscriptionDate = latestSubscriptionByStore[store.id];
      const subscriptionReferenceDate = latestSubscriptionDate ?? store.created_at;
      const hasNoSubscriptionForYear = now - new Date(subscriptionReferenceDate).getTime() >= ONE_YEAR_IN_MS;
      const matchesSubscriptionAge = !showNoSubscriptionYear || hasNoSubscriptionForYear;

      return matchesSearch && matchesStatus && matchesBranch && matchesSubscriptionAge;
    });
  }, [latestSubscriptionByStore, searchQuery, showNoSubscriptionYear, statusFilter, branchFilter, stores]);

  const toggleStoreSelection = (storeId: string) => {
    setSelectedStoreIds((prev) => {
      const next = new Set(prev);
      if (next.has(storeId)) next.delete(storeId);
      else next.add(storeId);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedStoreIds.size === filteredStores.length) {
      setSelectedStoreIds(new Set());
    } else {
      setSelectedStoreIds(new Set(filteredStores.map((s) => s.id)));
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
      const targetBranchName = targetBranchId ? branches.find((b) => b.id === targetBranchId)?.name ?? null : null;
      setStores((current) =>
        current.map((store) =>
          ids.includes(store.id) ? { ...store, branch_id: targetBranchId, branch_name: targetBranchName } : store,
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
      const targetBranchName = targetBranchId ? branches.find((b) => b.id === targetBranchId)?.name ?? null : null;
      setStores((current) =>
        current.map((store) =>
          sourceIds.includes(store.id) ? { ...store, branch_id: targetBranchId, branch_name: targetBranchName } : store,
        ),
      );
      setSwitchBranchDialogOpen(false);
      setSwitchFromBranch("");
      setSwitchToBranch("");
      toast({ title: `${sourceIds.length} store(s) switched successfully` });
    }
    setSwitchSaving(false);
  };

  const handleCopyCode = async (code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleUpdateProfile = async () => {
    if (!editProfileStore) return;

    setIsSaving(true);
    const { error } = await supabase
      .from("stores")
      .update({
        name: editProfileStore.name,
        email: editProfileStore.email,
        contact_number: editProfileStore.contact_number || null,
        whatsapp_number: editProfileStore.whatsapp_number || null,
        owner_name: editProfileStore.owner_name,
        owner_email: editProfileStore.owner_email || null,
        owner_contact_number: editProfileStore.owner_contact_number || null,
        owner_whatsapp_number: editProfileStore.owner_whatsapp_number || null,
        second_owner_name: editProfileStore.second_owner_name || null,
        second_owner_email: editProfileStore.second_owner_email || null,
        second_owner_contact_number: editProfileStore.second_owner_contact_number || null,
        second_owner_whatsapp_number: editProfileStore.second_owner_whatsapp_number || null,
      })
      .eq("id", editProfileStore.id);

    if (!error) {
      setStores((current) => current.map((store) => (store.id === editProfileStore.id ? { ...store, ...editProfileStore } : store)));
      setEditProfileStore(null);
    }

    setIsSaving(false);
  };

  const getStatusBadge = (status: string) => {
    if (status === "frozen") {
      return <Badge className="border-transparent bg-orange-subtle text-[hsl(var(--orange-subtle-foreground))]">Frozen</Badge>;
    }

    return <Badge className="border-transparent bg-green-subtle text-[hsl(var(--green-subtle-foreground))]">Active</Badge>;
  };

  return (
    <>
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <Store className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm leading-tight text-muted-foreground">Total Stores</p>
                <p className="text-3xl font-bold leading-none text-foreground">{storeStats.total}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-green-subtle text-[hsl(var(--green-subtle-foreground))]">
                <Play className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm leading-tight text-muted-foreground">Active Stores</p>
                <p className="text-3xl font-bold leading-none text-foreground">{storeStats.active}</p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card px-5 py-4 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-orange-subtle text-[hsl(var(--orange-subtle-foreground))]">
                <Pause className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-sm leading-tight text-muted-foreground">Frozen Stores</p>
                <p className="text-3xl font-bold leading-none text-foreground">{storeStats.frozen}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <div className="space-y-4 border-b border-border p-6">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <h2 className="text-2xl font-bold text-foreground">{branchId ? "Branch Stores" : "All Stores"}</h2>
              </div>

              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
                <Button
                  onClick={() => {
                    exportSheetsToExcel([{
                      name: "Stores",
                      data: filteredStores.map(s => ({
                        "Store Name": s.name, "Store Email": s.email,
                        "Store Contact Number": s.contact_number ?? "", "Store WhatsApp Number": s.whatsapp_number ?? "",
                        "Owner Name": s.owner_name, "Owner Email": s.owner_email ?? "",
                        "Owner Contact Number": s.owner_contact_number ?? "", "Owner WhatsApp Number": s.owner_whatsapp_number ?? "",
                        "Second Owner Name": s.second_owner_name ?? "", "Second Owner Email": s.second_owner_email ?? "",
                        "Second Owner Contact": s.second_owner_contact_number ?? "", "Second Owner WhatsApp": s.second_owner_whatsapp_number ?? "",
                        "Access Code": s.access_code, "Status": s.status,
                        "Branch": s.branch_name ?? "Unassigned",
                        "Created At": format(new Date(s.created_at), "dd MMM yyyy"),
                      })),
                      cols: Array(16).fill({ wch: 22 }),
                    }], `stores_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
                  }}
                  variant="outline"
                  className="gap-2"
                >
                  <Download className="h-4 w-4" /> Export Excel
                </Button>
                <Select value={statusFilter} onValueChange={setStatusFilter}>
                  <SelectTrigger className="w-full bg-background sm:w-44">
                    <SelectValue placeholder="Filter stores" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">ALL STORES</SelectItem>
                    <SelectItem value="active">ACTIVE STORES</SelectItem>
                    <SelectItem value="frozen">FROZEN STORES</SelectItem>
                  </SelectContent>
                </Select>

                {!branchId && branches.length > 0 && (
                  <Select value={branchFilter} onValueChange={setBranchFilter}>
                    <SelectTrigger className="w-full bg-background sm:w-48">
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

                <div className="relative w-full sm:w-80">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search stores..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-background pl-10 pr-10"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={showNoSubscriptionYear ? "default" : "outline"}
                onClick={() => setShowNoSubscriptionYear((current) => !current)}
                className="rounded-xl"
              >
                No Subscription 1+ Year
              </Button>

              {!branchId && branches.length >= 2 && (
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
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : filteredStores.length === 0 ? (
            <div className="p-12 text-center text-muted-foreground">
              <Store className="mx-auto mb-4 h-12 w-12 opacity-40" />
              <p>No stores found</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {/* Select all bar */}
              <div className="flex items-center gap-3 border-b border-border bg-muted/20 px-6 py-2.5">
                <Checkbox
                  checked={selectedStoreIds.size === filteredStores.length && filteredStores.length > 0}
                  onCheckedChange={toggleSelectAll}
                />
                <span className="text-xs text-muted-foreground">
                  {selectedStoreIds.size > 0 ? `${selectedStoreIds.size} selected` : "Select all"}
                </span>
              </div>
              {filteredStores.map((store) => (
                <div key={store.id} className="p-6 transition-colors hover:bg-muted/40">
                  <div className="flex items-start justify-between gap-3 sm:items-center">
                    <div className="flex min-w-0 flex-1 items-start gap-4 sm:items-center">
                      <Checkbox
                        checked={selectedStoreIds.has(store.id)}
                        onCheckedChange={() => toggleStoreSelection(store.id)}
                        className="mt-1 sm:mt-0"
                      />
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-secondary">
                        <Store className="h-6 w-6 text-primary" />
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-xl font-semibold text-foreground">{store.name}</h3>
                          {getStatusBadge(store.status)}
                          {(store as any)._product_slug && (
                            <SoftwareBadge slug={(store as any)._product_slug} />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <span className="truncate">{store.owner_name} • {store.email}</span>
                        </div>
                        <div className="inline-flex max-w-full items-center gap-2 rounded-xl border border-border/70 bg-secondary/30 px-3 py-2 text-sm font-medium text-foreground">
                          <Building2 className="h-4 w-4 shrink-0 text-primary" />
                          <span className="text-muted-foreground">Assigned Branch:</span>
                          <span className="truncate font-semibold text-foreground">{store.branch_name || "Unassigned"}</span>
                        </div>
                        <p className="text-sm text-muted-foreground">{store.staffCount || 0} staff members</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                      <div className="hidden text-right sm:block">
                        <p className="text-sm text-muted-foreground">Access Code</p>
                        <div className="flex items-center justify-end gap-2">
                          <code className="font-mono font-bold text-primary">{store.access_code}</code>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(store.access_code)}
                            className="rounded-md p-1 transition-colors hover:bg-muted"
                          >
                            {copiedCode === store.access_code ? (
                              <Check className="h-4 w-4 text-[hsl(var(--green-subtle-foreground))]" />
                            ) : (
                              <Copy className="h-4 w-4 text-muted-foreground" />
                            )}
                          </button>
                        </div>
                      </div>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-9 w-9">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="border-border bg-card">
                          <DropdownMenuItem onClick={() => setViewProfileStore(store)}>
                            <Eye className="mr-2 h-4 w-4" />
                            View Profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setEditProfileStore({ ...store })}>
                            <Edit className="mr-2 h-4 w-4" />
                            Edit Profile
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => setSubHistoryStore(store)}>
                            <Store className="mr-2 h-4 w-4" />
                            Subscription History
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <Dialog open={!!viewProfileStore} onOpenChange={() => setViewProfileStore(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl border-border bg-card">
          <DialogHeader>
            <DialogTitle>Store Profile</DialogTitle>
            <DialogDescription>View store and owner details.</DialogDescription>
          </DialogHeader>
          {viewProfileStore && (
            <ScrollArea className="max-h-[70vh] pr-4">
              <div className="mt-4 space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <InfoField label="Store Name" value={viewProfileStore.name} />
                  <InfoField label="Store Email" value={viewProfileStore.email} />
                  <InfoField label="Owner Name" value={viewProfileStore.owner_name} />
                  <InfoField label="Owner Email" value={viewProfileStore.owner_email} />
                  <InfoField label="Store Contact" value={viewProfileStore.contact_number} />
                  <InfoField label="Store WhatsApp" value={viewProfileStore.whatsapp_number} />
                  <InfoField label="Owner Contact" value={viewProfileStore.owner_contact_number} />
                  <InfoField label="Owner WhatsApp" value={viewProfileStore.owner_whatsapp_number} />
                  <InfoField label="Second Owner" value={viewProfileStore.second_owner_name} />
                  <InfoField label="Second Owner Email" value={viewProfileStore.second_owner_email} />
                  <InfoField label="Second Owner Contact" value={viewProfileStore.second_owner_contact_number} />
                  <InfoField label="Second Owner WhatsApp" value={viewProfileStore.second_owner_whatsapp_number} />
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!editProfileStore} onOpenChange={() => setEditProfileStore(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl border-border bg-card">
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
            <DialogDescription>Update store and owner information.</DialogDescription>
          </DialogHeader>
          {editProfileStore && (
            <ScrollArea className="max-h-[70vh] pr-4">
              <div className="mt-4 space-y-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <EditableField label="Store Name" value={editProfileStore.name} onChange={(value) => setEditProfileStore({ ...editProfileStore, name: value })} />
                  <EditableField label="Store Email" value={editProfileStore.email} onChange={(value) => setEditProfileStore({ ...editProfileStore, email: value })} />
                  <EditableField label="Owner Name" value={editProfileStore.owner_name} onChange={(value) => setEditProfileStore({ ...editProfileStore, owner_name: value })} />
                  <EditableField label="Owner Email" value={editProfileStore.owner_email || ""} onChange={(value) => setEditProfileStore({ ...editProfileStore, owner_email: value })} />
                  <EditableField label="Store Contact" value={editProfileStore.contact_number || ""} onChange={(value) => setEditProfileStore({ ...editProfileStore, contact_number: value })} />
                  <EditableField label="Store WhatsApp" value={editProfileStore.whatsapp_number || ""} onChange={(value) => setEditProfileStore({ ...editProfileStore, whatsapp_number: value })} />
                  <EditableField label="Owner Contact" value={editProfileStore.owner_contact_number || ""} onChange={(value) => setEditProfileStore({ ...editProfileStore, owner_contact_number: value })} />
                  <EditableField label="Owner WhatsApp" value={editProfileStore.owner_whatsapp_number || ""} onChange={(value) => setEditProfileStore({ ...editProfileStore, owner_whatsapp_number: value })} />
                </div>

                <Button onClick={handleUpdateProfile} disabled={isSaving} className="w-full">
                  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                  Save Changes
                </Button>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      <StoreSubscriptionHistory
        store={subHistoryStore ? {
          id: subHistoryStore.id,
          name: subHistoryStore.name,
          created_at: subHistoryStore.created_at,
          _source: (subHistoryStore as any)._source,
          _externalStoreId: (subHistoryStore as any)._externalStoreId || subHistoryStore.id,
        } : null}
        open={!!subHistoryStore}
        onOpenChange={(open) => {
          if (!open) setSubHistoryStore(null);
        }}
      />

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
              <Label>From Branch</Label>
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
              <Label>To Branch</Label>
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
    </>
  );
};

const InfoField = ({ label, value }: { label: string; value?: string | null }) => (
  <div className="space-y-2">
    <Label>{label}</Label>
    <div className="min-h-10 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-foreground">
      {value || "—"}
    </div>
  </div>
);

const EditableField = ({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div className="space-y-2">
    <Label>{label}</Label>
    <Input value={value} onChange={(e) => onChange(e.target.value)} className="bg-background" />
  </div>
);

export default SharedStoresPanel;
