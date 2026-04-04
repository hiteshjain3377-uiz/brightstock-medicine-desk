import { useEffect, useMemo, useState } from "react";
import { BarChart3, Loader2, Sparkles, Store, TrendingUp } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { generateBisionnAccessCode, getBranchCodeFromName } from "@/lib/access-codes";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BranchCreateCard } from "@/components/superadmin/branch/BranchCreateCard";
import { BranchAnalyticsTab } from "@/components/superadmin/branch/BranchAnalyticsTab";
import { BranchComparisonTab } from "@/components/superadmin/branch/BranchComparisonTab";
import { BranchDashboardTab } from "@/components/superadmin/branch/BranchDashboardTab";
import { BranchOverviewTab } from "@/components/superadmin/branch/BranchOverviewTab";
import { BranchReportDialog } from "@/components/superadmin/branch/BranchReportDialog";
import { BranchUnassignedStoresTab } from "@/components/superadmin/branch/BranchUnassignedStoresTab";
import type { Branch, BranchPerformance, OrderRecord, StoreRecord } from "@/components/superadmin/branch/types";

interface StoreWithManagerAccess extends StoreRecord {}

interface ManagerRecord {
  id: string;
  name: string;
  branch_id: string | null;
}

interface QueryRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  lifecycle_state: string;
  lead_stage: string;
  created_at: string;
  updated_at: string;
  first_contacted_at: string | null;
  last_comment_preview: string | null;
  name: string;
  business_name: string;
}

interface TicketRecord {
  id: string;
  branch_id: string | null;
  assigned_manager_access_id: string | null;
  status: string;
  subject: string;
  store_name: string;
  created_at: string;
  updated_at?: string;
  last_replied_by_manager_access_id: string | null;
  resolved_by_manager_access_id: string | null;
}

interface SubscriptionRecord {
  store_id: string;
  plan_type: string;
  amount: number | null;
  created_at: string;
  payment_status: string;
}

type BranchManagementTab = "dashboard" | "analytics" | "branch-comparison" | "branches" | "unassigned-stores";

interface BranchManagementPanelProps {
  hideTabs?: boolean;
  forcedTab?: BranchManagementTab;
}

const createSlug = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);

const BranchManagementPanel = ({ hideTabs = false, forcedTab }: BranchManagementPanelProps) => {
  const { toast } = useToast();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [stores, setStores] = useState<StoreWithManagerAccess[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [branchPerformance, setBranchPerformance] = useState<BranchPerformance[]>([]);
  const [managers, setManagers] = useState<ManagerRecord[]>([]);
  const [queries, setQueries] = useState<QueryRecord[]>([]);
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchManagerName, setNewBranchManagerName] = useState("");
  const [newBranchDescription, setNewBranchDescription] = useState("");
  const [activeTab, setActiveTab] = useState<BranchManagementTab>(forcedTab ?? "dashboard");
  const [branchSearchQuery, setBranchSearchQuery] = useState("");
  const [branchStatusFilter, setBranchStatusFilter] = useState<"all" | "active" | "private">("all");

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (forcedTab) {
      setActiveTab(forcedTab);
    }
  }, [forcedTab]);

  const loadData = async () => {
    setLoading(true);

    const [
      { data: branchData },
      { data: storeData },
      { data: orderData },
      { data: subscriptionData },
      { data: managerData },
      { data: queryData },
      { data: ticketData },
    ] = await Promise.all([
      supabase.from("branches" as any).select("*").order("created_at", { ascending: true }),
      supabase.from("stores").select("id, name, branch_id, assigned_manager_access_id, created_at, created_by_manager_access_id").order("name", { ascending: true }),
      supabase.from("orders").select("store_id, total_amount, created_at"),
      supabase.from("store_subscriptions").select("store_id, plan_type, amount, created_at, payment_status"),
      supabase.from("manager_external_accesses" as any).select("id, name, branch_id").eq("is_enabled", true).order("created_at", { ascending: true }),
      supabase.from("contact_queries").select("id, branch_id, assigned_manager_access_id, lifecycle_state, lead_stage, created_at, updated_at, first_contacted_at, last_comment_preview, name, business_name").order("created_at", { ascending: false }),
      supabase.from("support_tickets").select("id, branch_id, assigned_manager_access_id, status, subject, store_name, created_at, updated_at, last_replied_by_manager_access_id, resolved_by_manager_access_id"),
    ]);

    const normalizedBranches = ((branchData as unknown as Branch[] | null) ?? []);
    const normalizedStores = ((storeData as StoreWithManagerAccess[] | null) ?? []);
    const normalizedOrders = ((orderData as OrderRecord[] | null) ?? []);
    const normalizedSubscriptions = ((subscriptionData as SubscriptionRecord[] | null) ?? []);
    const normalizedManagers = ((managerData as unknown) as ManagerRecord[] | null) ?? [];
    const normalizedQueries = ((queryData as QueryRecord[] | null) ?? []);
    const normalizedTickets = ((ticketData as TicketRecord[] | null) ?? []);
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const performanceMap = normalizedBranches.reduce<Record<string, BranchPerformance>>((acc, branch) => {
      const branchStores = normalizedStores.filter((store) => store.branch_id === branch.id);
      const storeIds = new Set(branchStores.map((store) => store.id));
      const totalRevenue = normalizedOrders.reduce((sum, order) => {
        if (!storeIds.has(order.store_id)) return sum;
        return sum + Number(order.total_amount ?? 0);
      }, 0);

      acc[branch.id] = {
        branchId: branch.id,
        totalRevenue,
        totalStores: branchStores.length,
        recentStoreOpenings: branchStores.filter((store) => new Date(store.created_at) >= thirtyDaysAgo).length,
      };

      return acc;
    }, {});

    setBranches(normalizedBranches);
    setStores(normalizedStores);
    setOrders(normalizedOrders);
    setSubscriptions(normalizedSubscriptions);
    setManagers(normalizedManagers);
    setQueries(normalizedQueries);
    setTickets(normalizedTickets);
    setBranchPerformance(Object.values(performanceMap));
    setSelectedBranchId((current) => current ?? normalizedBranches[0]?.id ?? null);
    setLoading(false);
  };

  const selectedBranch = useMemo(
    () => branches.find((branch) => branch.id === selectedBranchId) ?? null,
    [branches, selectedBranchId],
  );

  const selectedBranchManagerPerformance = useMemo(() => {
    if (!selectedBranch) return [];

    return managers
      .filter((manager) => manager.branch_id === selectedBranch.id)
      .map((manager) => ({
        id: manager.id,
        name: manager.name,
        newStoresAdded: stores.filter(
          (store) => store.branch_id === selectedBranch.id && store.created_by_manager_access_id === manager.id,
        ).length,
        assignedStores: stores.filter(
          (store) => store.branch_id === selectedBranch.id && store.assigned_manager_access_id === manager.id,
        ).length,
        assignedTickets: tickets.filter(
          (ticket) => ticket.branch_id === selectedBranch.id && ticket.assigned_manager_access_id === manager.id,
        ).length,
        assignedLeads: queries.filter(
          (query) => query.branch_id === selectedBranch.id && query.assigned_manager_access_id === manager.id,
        ).length,
        repliedTickets: tickets.filter(
          (ticket) => ticket.branch_id === selectedBranch.id && ticket.last_replied_by_manager_access_id === manager.id,
        ).length,
        resolvedTickets: tickets.filter(
          (ticket) => ticket.branch_id === selectedBranch.id && ticket.resolved_by_manager_access_id === manager.id,
        ).length,
      }));
  }, [managers, selectedBranch, stores, tickets, queries]);

  const handleCreateBranch = async () => {
    const name = newBranchName.trim();
    if (!name) {
      toast({ title: "Enter a branch name", variant: "destructive" });
      return;
    }

    const slug = createSlug(name);
    if (!slug) {
      toast({ title: "Invalid branch name", variant: "destructive" });
      return;
    }

    setCreating(true);

    try {
      const branchCode = getBranchCodeFromName(name);
      const generatedAccessCode = await generateBisionnAccessCode("BR", branchCode);
      const { data, error } = await supabase
        .from("branches" as any)
        .insert({
          name,
          slug,
          manager_name: newBranchManagerName.trim() || null,
          description: newBranchDescription.trim() || null,
          access_code: generatedAccessCode,
          external_access_password: generatedAccessCode,
          external_access_enabled: true,
        } as any)
        .select()
        .single();

      if (error) {
        toast({ title: "Failed to create branch", description: error.message, variant: "destructive" });
      } else if (data) {
        const createdBranch = data as unknown as Branch;
        setBranches((current) => [...current, createdBranch]);
        setBranchPerformance((current) => [
          ...current,
          { branchId: createdBranch.id, totalRevenue: 0, totalStores: 0, recentStoreOpenings: 0 },
        ]);
        setSelectedBranchId(createdBranch.id);
        setActiveTab("branches");
        setNewBranchName("");
        setNewBranchManagerName("");
        setNewBranchDescription("");
        setIsCreateDialogOpen(false);
        toast({ title: "Branch created" });
      }
    } catch (error) {
      toast({ title: "Failed to create branch", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    }
    setCreating(false);
  };

  const handleSaveBranchAccess = async (branchId: string, accessCode: string, password: string) => {
    const trimmedAccessCode = accessCode.trim().toUpperCase();
    const trimmedPassword = password.trim();

    if (!trimmedAccessCode) {
      toast({ title: "Access code required", variant: "destructive" });
      return false;
    }

    const finalPassword = trimmedPassword || trimmedAccessCode;

    const { data, error } = await supabase
      .from("branches" as any)
      .update({
        external_access_enabled: true,
        access_code: trimmedAccessCode,
        external_access_password: finalPassword,
      } as any)
      .eq("id", branchId)
      .select()
      .single();

    if (error) {
      toast({ title: "Failed to save branch credentials", description: error.message, variant: "destructive" });
      return false;
    }

    if (data) {
      const updatedBranch = data as unknown as Branch;
      setBranches((current) => current.map((branch) => (branch.id === branchId ? updatedBranch : branch)));
    }

    toast({ title: "Branch credentials saved" });
    return true;
  };

  const handleUpdateBranch = async (branchId: string, values: { name: string; manager_name: string; description: string }) => {
    const name = values.name.trim();
    if (!name) {
      toast({ title: "Branch name is required", variant: "destructive" });
      return false;
    }

    const slug = createSlug(name);
    const { data, error } = await supabase
      .from("branches" as any)
      .update({
        name,
        slug,
        manager_name: values.manager_name.trim() || null,
        description: values.description.trim() || null,
      } as any)
      .eq("id", branchId)
      .select()
      .single();

    if (error) {
      toast({ title: "Failed to update branch", description: error.message, variant: "destructive" });
      return false;
    }

    if (data) {
      const updatedBranch = data as unknown as Branch;
      setBranches((current) => current.map((branch) => (branch.id === branchId ? updatedBranch : branch)));
    }

    toast({ title: "Branch updated" });
    return true;
  };

  const handleDeleteBranch = async (branchId: string) => {
    const { error: unassignError } = await supabase.from("stores").update({ branch_id: null } as any).eq("branch_id", branchId);

    if (unassignError) {
      toast({ title: "Failed to delete branch", description: unassignError.message, variant: "destructive" });
      return false;
    }

    const { error } = await supabase.from("branches" as any).delete().eq("id", branchId);

    if (error) {
      toast({ title: "Failed to delete branch", description: error.message, variant: "destructive" });
      return false;
    }

    setStores((current) => current.map((store) => (store.branch_id === branchId ? { ...store, branch_id: null } : store)));
    setManagers((current) => current.filter((manager) => manager.branch_id !== branchId));
    setTickets((current) => current.filter((ticket) => ticket.branch_id !== branchId));
    setQueries((current) => current.filter((query) => query.branch_id !== branchId));
    setBranches((current) => {
      const next = current.filter((branch) => branch.id !== branchId);
      setSelectedBranchId((selected) => (selected === branchId ? next[0]?.id ?? null : selected));
      return next;
    });
    setBranchPerformance((current) => current.filter((metric) => metric.branchId !== branchId));
    setIsReportOpen(false);
    toast({ title: "Branch deleted" });
    return true;
  };

  const assignStoreToBranch = async (storeId: string, branchId: string | null) => {
    const previousBranchId = stores.find((store) => store.id === storeId)?.branch_id ?? null;
    const { error } = await supabase.from("stores").update({ branch_id: branchId } as any).eq("id", storeId);

    if (error) {
      toast({ title: "Failed to update store branch", description: error.message, variant: "destructive" });
      return;
    }

    setStores((current) => current.map((store) => (store.id === storeId ? { ...store, branch_id: branchId } : store)));
    setBranchPerformance((current) =>
      current.map((metric) => {
        if (metric.branchId === branchId) {
          return {
            ...metric,
            totalStores: metric.totalStores + 1,
            recentStoreOpenings: metric.recentStoreOpenings + 1,
          };
        }

        if (metric.branchId === previousBranchId) {
          return {
            ...metric,
            totalStores: Math.max(metric.totalStores - 1, 0),
            recentStoreOpenings: Math.max(metric.recentStoreOpenings - 1, 0),
          };
        }

        return metric;
      }),
    );
  };

  const copyBranchAccessCode = async (branchId: string) => {
    const branch = branches.find((item) => item.id === branchId);
    const accessCode = branch?.access_code?.trim();

    if (!accessCode) {
      toast({ title: "Access code unavailable", variant: "destructive" });
      return;
    }

    await navigator.clipboard.writeText(accessCode);
    toast({ title: "Access code copied" });
  };

  const copyBranchLink = async (slug: string) => {
    const branch = branches.find((item) => item.slug === slug);
    if (!branch?.external_access_password?.trim()) {
      toast({ title: "Set branch credentials first", variant: "destructive" });
      return;
    }

    const shareUrl = `${window.location.origin}/shared/tickets/${slug}`;
    window.open(shareUrl, "_blank", "noopener,noreferrer");
  };

  const handleViewBranch = (branchId: string) => {
    const branch = branches.find((b) => b.id === branchId);
    if (branch) {
      window.open(`/shared/tickets/${branch.slug}`, "_blank");
    }
  };

  const renderTabHeader = () => {
    const headers: Record<string, { title: string; desc: string }> = {
      dashboard: { title: "Branch Management", desc: "Track all branch performance, revenue, store growth, and overall branch activity." },
      analytics: { title: "Branch Analytics", desc: "See total leads, conversion rate, revenue, new stores, preferred plans, and trend insights." },
      "branch-comparison": { title: "Branch Comparison", desc: "Compare branches by conversions, revenue, store assignments, and store creation source." },
      "unassigned-stores": { title: "Unassigned Stores", desc: "Assign stores to branches." },
    };

    if (activeTab === "branches" && selectedBranch) {
      return (
        <div>
          <h1 className="text-lg font-bold text-foreground">{selectedBranch.name} External Management</h1>
          <p className="text-xs text-muted-foreground">Create managers, control access, review store growth, and track each manager's performance.</p>
        </div>
      );
    }

    if (activeTab === "branches") {
      return (
        <div>
          <h1 className="text-lg font-bold text-foreground">All Branches</h1>
          <p className="text-xs text-muted-foreground">Manage branch workspaces, search branches, and open full branch reports.</p>
        </div>
      );
    }

    const h = headers[activeTab];
    if (!h) return null;
    return (
      <div>
        <h1 className="text-lg font-bold text-foreground">{h.title}</h1>
        <p className="text-xs text-muted-foreground">{h.desc}</p>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {renderTabHeader()}

      {hideTabs ? (
        <div className="space-y-6">
          {activeTab === "dashboard" ? (
            <BranchDashboardTab branches={branches} stores={stores} orders={orders} tickets={tickets} queries={queries} performance={branchPerformance} subscriptions={subscriptions} />
          ) : null}

          {activeTab === "analytics" ? (
            <BranchAnalyticsTab
              branches={branches}
              stores={stores}
              orders={orders}
              tickets={tickets}
              queries={queries}
              subscriptions={subscriptions}
              defaultTab="overview"
            />
          ) : null}

          {activeTab === "branch-comparison" ? (
            <BranchAnalyticsTab
              branches={branches}
              stores={stores}
              orders={orders}
              tickets={tickets}
              queries={queries}
              subscriptions={subscriptions}
              defaultTab="comparison-table"
            />
          ) : null}

          {activeTab === "branches" ? (
            <BranchOverviewTab
              branches={branches}
              stores={stores}
              selectedBranchId={selectedBranchId}
              searchQuery={branchSearchQuery}
              statusFilter={branchStatusFilter}
              onSearchChange={setBranchSearchQuery}
              onStatusFilterChange={setBranchStatusFilter}
              onSelect={setSelectedBranchId}
              onAddBranch={() => setIsCreateDialogOpen(true)}
              onCopyAccessCode={copyBranchAccessCode}
              onShareBranch={copyBranchLink}
              onSaveBranchPassword={handleSaveBranchAccess}
              onUpdateBranch={handleUpdateBranch}
              onDeleteBranch={handleDeleteBranch}
              onViewBranch={handleViewBranch}
            />
          ) : null}

          {activeTab === "unassigned-stores" ? (
            <BranchUnassignedStoresTab
              selectedBranch={selectedBranch}
              branches={branches}
              stores={stores}
              assignStoreToBranch={assignStoreToBranch}
            />
          ) : null}
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as BranchManagementTab)} className="space-y-6">
          <div className="flex justify-start">
            <TabsList>
              <TabsTrigger value="dashboard" className="gap-2">
                <BarChart3 className="h-4 w-4" />
                Dashboard
              </TabsTrigger>
              <TabsTrigger value="analytics" className="gap-2">
                <TrendingUp className="h-4 w-4" />
                Analytics
              </TabsTrigger>
              <TabsTrigger value="branch-comparison" className="gap-2">
                <Store className="h-4 w-4" />
                Branch Comparison
              </TabsTrigger>
              <TabsTrigger value="branches" className="gap-2">
                <Sparkles className="h-4 w-4" />
                All Branches
              </TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="dashboard" className="mt-0">
            <BranchDashboardTab branches={branches} stores={stores} orders={orders} tickets={tickets} queries={queries} performance={branchPerformance} subscriptions={subscriptions} />
          </TabsContent>

          <TabsContent value="analytics" className="mt-0">
            <BranchAnalyticsTab
              branches={branches}
              stores={stores}
              orders={orders}
              tickets={tickets}
              queries={queries}
              subscriptions={subscriptions}
              defaultTab="overview"
            />
          </TabsContent>

          <TabsContent value="branch-comparison" className="mt-0">
            <BranchComparisonTab
              branches={branches}
              stores={stores}
              orders={orders}
              tickets={tickets}
              queries={queries}
              subscriptions={subscriptions}
            />
          </TabsContent>

          <TabsContent value="branches" className="mt-0">
            <BranchOverviewTab
              branches={branches}
              stores={stores}
              selectedBranchId={selectedBranchId}
              searchQuery={branchSearchQuery}
              statusFilter={branchStatusFilter}
              onSearchChange={setBranchSearchQuery}
              onStatusFilterChange={setBranchStatusFilter}
              onSelect={setSelectedBranchId}
              onAddBranch={() => setIsCreateDialogOpen(true)}
              onCopyAccessCode={copyBranchAccessCode}
              onShareBranch={copyBranchLink}
              onSaveBranchPassword={handleSaveBranchAccess}
              onUpdateBranch={handleUpdateBranch}
              onDeleteBranch={handleDeleteBranch}
              onViewBranch={handleViewBranch}
            />
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
        <DialogContent className="max-w-[520px] border-0 bg-transparent p-0 shadow-none">
          <BranchCreateCard
            newBranchName={newBranchName}
            newBranchManagerName={newBranchManagerName}
            newBranchDescription={newBranchDescription}
            creating={creating}
            onNameChange={setNewBranchName}
            onManagerNameChange={setNewBranchManagerName}
            onDescriptionChange={setNewBranchDescription}
            onCreate={handleCreateBranch}
          />
        </DialogContent>
      </Dialog>

      <BranchReportDialog
        branch={selectedBranch}
        stores={stores}
        orders={orders}
        tickets={tickets}
        queries={queries}
        managerPerformance={selectedBranchManagerPerformance}
        open={isReportOpen}
        onOpenChange={setIsReportOpen}
      />
    </div>
  );
};

export default BranchManagementPanel;
