import { useState, useEffect, useMemo } from "react";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";
import { useNavigate } from "react-router-dom";
import {
  Store, Plus, Copy, Check, LogOut, MoreVertical, Trash2, Mail, User, Search, X, Users, Play, Pause,
  Phone, Building, Eye, Edit, Filter, Menu, ChevronLeft, ChevronRight, Settings, CreditCard, Tag, BarChart3, Ticket, Receipt, MessageSquare,
  AlertCircle, AlertTriangle, CheckCircle2, CirclePause, Clock, IndianRupee, Percent, Target, Workflow, AppWindow, ImageIcon
} from "lucide-react";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import PlanSettings from "@/components/superadmin/PlanSettings";
import SubscriptionManagement from "@/components/superadmin/SubscriptionManagement";
import SuperAdminAnalytics from "@/components/superadmin/SuperAdminAnalytics";
import TicketManagement from "@/components/superadmin/TicketManagement";
import ContactQueriesPanel from "@/components/superadmin/ContactQueriesPanel";
import TransactionHistory from "@/components/superadmin/TransactionHistory";
import PromoCodeManagement from "@/components/superadmin/PromoCodeManagement";
import StoreDirectory from "@/components/superadmin/StoreDirectory";
import StoreSubscriptionHistory from "@/components/superadmin/StoreSubscriptionHistory";
import { CreateStoreDialog } from "@/components/admin/CreateStoreDialog";
import HeadAdminSettings from "@/components/head-admin/HeadAdminSettings";
import PlatformSoftwareManager from "@/components/head-admin/PlatformSoftwareManager";
import ConnectionMonitoring from "@/components/head-admin/ConnectionMonitoring";
import AddonApiDocs from "@/components/head-admin/AddonApiDocs";
import HeroBannerManager from "@/components/head-admin/HeroBannerManager";
import TestimonialsManager from "@/components/head-admin/TestimonialsManager";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useSuperAdminAutoSync } from "@/hooks/useSuperAdminAutoSync";
import { pushStoreDeletion, syncStoreById } from "@/lib/superadmin-sync";
import { clearHeadAdminCreds, getHeadAdminCreds } from "@/lib/head-admin-session";

interface StoreData {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  access_code: string;
  status: string;
  created_at: string;
  updated_at?: string;
  contact_number?: string;
  whatsapp_number?: string;
  business_whatsapp_number?: string;
  owner_email?: string;
  owner_contact_number?: string;
  owner_whatsapp_number?: string;
  second_owner_name?: string;
  second_owner_email?: string;
  second_owner_contact_number?: string;
  second_owner_whatsapp_number?: string;
  slug?: string;
  tagline?: string;
  address?: string;
  google_location_url?: string;
  google_review_url?: string;
  country_name?: string;
  country_code?: string;
  currency?: string;
  currency_code?: string;
  currency_symbol?: string;
  latitude?: number | null;
  longitude?: number | null;
  geo_fence_radius?: number | null;
  gst_percentage?: number | null;
  takeaway_packing_charge?: number | null;
  upi_id?: string;
  upi_name?: string;
  email_verified?: boolean;
  email_verified_at?: string | null;
  created_via?: string;
  latestSubscriptionEndDate?: string | null;
  lastSubscriptionActivityAt?: string | null;
  [key: string]: any;
}

type TabType = "stores" | "analytics" | "subscriptions" | "transactions" | "plans" | "promocodes" | "directory" | "tickets" | "queries" | "softwares" | "banners" | "testimonials" | "settings";

const sidebarItems: { key: TabType; label: string; icon: any }[] = [
  { key: "stores", label: "Dashboard", icon: Store },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "subscriptions", label: "Subscriptions", icon: CreditCard },
  { key: "transactions", label: "Transactions", icon: Receipt },
  { key: "plans", label: "Plan Settings", icon: Tag },
  { key: "promocodes", label: "Promo Codes", icon: Tag },
  { key: "directory", label: "Store Directory", icon: Building },
  { key: "tickets", label: "Support Tickets", icon: Ticket },
  { key: "queries", label: "Leads / Queries", icon: MessageSquare },
  { key: "softwares", label: "Softwares", icon: AppWindow },
  { key: "banners", label: "Hero Banners", icon: ImageIcon },
  { key: "testimonials", label: "Testimonials", icon: MessageSquare },
  { key: "settings", label: "Settings", icon: Settings },
];

const HeadAdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<TabType>("stores");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isCreateStoreOpen, setIsCreateStoreOpen] = useState(false);
  const [stores, setStores] = useState<StoreData[]>([]);
  const [queryUpdates, setQueryUpdates] = useState<any[]>([]);
  const [ticketUpdates, setTicketUpdates] = useState<any[]>([]);
  const [subscriptionUpdates, setSubscriptionUpdates] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteConfirmStore, setDeleteConfirmStore] = useState<StoreData | null>(null);
  const [viewProfileStore, setViewProfileStore] = useState<StoreData | null>(null);
  const [subHistoryStore, setSubHistoryStore] = useState<StoreData | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(false);

  // Auto-sync local changes to SuperAdmin in real-time
  useSuperAdminAutoSync("head-admin");

  useEffect(() => {
    const verifySession = async () => {
      const creds = getHeadAdminCreds();
      if (!creds) {
        navigate("/head-admin/login", { replace: true });
        return;
      }

      const { data, error } = await edgeClient.functions.invoke("verify-head-admin-login", {
        body: creds,
      });

      if (error || !data?.valid) {
        clearHeadAdminCreds();
        toast({ title: "Session expired", description: "Please sign in again before uploading files.", variant: "destructive" });
        navigate("/head-admin/login", { replace: true });
      }
    };

    void verifySession();
  }, [navigate, toast]);

  useEffect(() => {
    fetchStores();
    fetchDashboardUpdates();
  }, [activeTab]);

  useEffect(() => {
    const channel = supabase
      .channel('head-admin-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medico_stores' }, () => fetchStores())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medico_store_subscriptions' }, () => { fetchStores(); fetchDashboardUpdates(); })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medico_contact_queries' }, () => fetchDashboardUpdates())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'medico_support_tickets' }, () => fetchDashboardUpdates())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const fetchStores = async () => {
    const [{ data: storesData, error }, { data: subsData }] = await Promise.all([
      supabase.from("medico_stores").select("*").order("created_at", { ascending: false }),
      supabase.from("medico_store_subscriptions").select("store_id, end_date, created_at, payment_status").order("created_at", { ascending: false }),
    ]);
    if (error) return;

    const subsByStore = new Map<string, { latestSubscriptionEndDate: string | null; lastSubscriptionActivityAt: string | null }>();
    (subsData || []).forEach((s) => {
      const existing = subsByStore.get(s.store_id);
      const endDate = s.end_date;
      const activityDate = s.end_date || s.created_at;
      if (!existing) {
        subsByStore.set(s.store_id, { latestSubscriptionEndDate: endDate, lastSubscriptionActivityAt: activityDate });
        return;
      }
      const eEnd = existing.latestSubscriptionEndDate ? new Date(existing.latestSubscriptionEndDate).getTime() : -Infinity;
      const cEnd = endDate ? new Date(endDate).getTime() : -Infinity;
      const eAct = existing.lastSubscriptionActivityAt ? new Date(existing.lastSubscriptionActivityAt).getTime() : -Infinity;
      const cAct = activityDate ? new Date(activityDate).getTime() : -Infinity;
      subsByStore.set(s.store_id, {
        latestSubscriptionEndDate: cEnd > eEnd ? endDate : existing.latestSubscriptionEndDate,
        lastSubscriptionActivityAt: cAct > eAct ? activityDate : existing.lastSubscriptionActivityAt,
      });
    });

    setStores((storesData || []).map((store) => {
      const meta = subsByStore.get(store.id);
      return { ...store, latestSubscriptionEndDate: meta?.latestSubscriptionEndDate || null, lastSubscriptionActivityAt: meta?.lastSubscriptionActivityAt || null };
    }));
  };

  const fetchDashboardUpdates = async () => {
    const [{ data: q }, { data: t }, { data: s }] = await Promise.all([
      supabase.from("medico_contact_queries").select("id, status, lifecycle_state, lead_stage, first_contacted_at, created_at").order("created_at", { ascending: false }),
      supabase.from("medico_support_tickets").select("id, status, created_at, updated_at").order("updated_at", { ascending: false }),
      supabase.from("medico_store_subscriptions").select("id, store_id, amount, payment_status, created_at, plan_type").order("created_at", { ascending: false }),
    ]);
    setQueryUpdates(q ?? []);
    setTicketUpdates(t ?? []);
    setSubscriptionUpdates(s ?? []);
  };

  const currencyFormatter = useMemo(() => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }), []);

  const getPlanLabel = (planType: string) => {
    if (planType.startsWith("pro_")) return "Pro";
    if (planType.startsWith("growth_")) return "Growth";
    return "Starter";
  };

  const dashboardKpis = useMemo(() => {
    const ticketStats = getTicketKpis(ticketUpdates);
    const queryStats = getQueryKpis(queryUpdates);
    const paidSubs = subscriptionUpdates.filter(s => s.payment_status === "completed" || s.payment_status === "paid");
    const totalRevenue = paidSubs.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const planCounts = paidSubs.reduce<Record<string, number>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    }, {});
    return { ticketStats, queryStats, totalRevenue, totalSubscriptions: paidSubs.length, planCounts };
  }, [ticketUpdates, queryUpdates, subscriptionUpdates]);

  const totalStoresCount = stores.length;
  const activeStoresCount = stores.filter(s => s.status === "active").length;
  const frozenStoresCount = stores.filter(s => s.status === "frozen").length;

  const filteredStores = stores.filter(store => {
    const matchesSearch = store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.access_code.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = statusFilter === "all" || store.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast({ title: "Code copied!", description: "Access code copied to clipboard." });
  };

  const handleFreezeStore = async (store: StoreData) => {
    const { error } = await supabase.from("medico_stores").update({ status: "frozen" }).eq("id", store.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setStores(stores.map(s => s.id === store.id ? { ...s, status: "frozen" } : s));
    void syncStoreById("head-admin", store.id);
    toast({ title: "Store frozen" });
  };

  const handleResumeStore = async (store: StoreData) => {
    const { error } = await supabase.from("medico_stores").update({ status: "active" }).eq("id", store.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    setStores(stores.map(s => s.id === store.id ? { ...s, status: "active" } : s));
    void syncStoreById("head-admin", store.id);
    toast({ title: "Store resumed" });
  };

  const handleDeleteStore = async () => {
    if (!deleteConfirmStore) return;
    const { error } = await supabase.from("medico_stores").delete().eq("id", deleteConfirmStore.id);
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); setDeleteConfirmStore(null); return; }
    setStores(stores.filter(s => s.id !== deleteConfirmStore.id));
    void pushStoreDeletion("head-admin", deleteConfirmStore.id);
    toast({ title: "Store deleted" });
    setDeleteConfirmStore(null);
  };

  const handleLogout = () => {
    clearHeadAdminCreds();
    navigate("/head-admin/login", { replace: true });
  };

  const KpiCard = ({ label, value, sub, icon: Icon, accent }: { label: string; value: string | number; sub?: string; icon: any; accent?: string }) => (
    <div className="rounded-2xl border border-border/70 bg-card px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
          <p className={`mt-1 text-xl font-bold ${accent ?? "text-foreground"}`}>{value}</p>
          {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <>
      <div className={cn("p-4 border-b border-border", isMobile ? "" : sidebarCollapsed ? "p-2" : "")}>
        <div className="flex items-center gap-3">
          {(isMobile || !sidebarCollapsed) && (
            <div className="overflow-hidden">
              <img src={salezyLogo} alt="MEDIco" className="h-12" />
              <span className="text-xs text-muted-foreground">Head Admin</span>
            </div>
          )}
        </div>
      </div>

      <nav className="flex-1 p-2 space-y-1">
        {sidebarItems.map(({ key, label, icon: Icon }) => {
          const btn = (
            <button
              key={key}
              onClick={() => { setActiveTab(key); if (isMobile) setMobileCatalogOpen(false); }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === key ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>{label}</span>}
            </button>
          );
          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip key={key}>
                <TooltipTrigger asChild>{btn}</TooltipTrigger>
                <TooltipContent side="right">{label}</TooltipContent>
              </Tooltip>
            );
          }
          return <div key={key}>{btn}</div>;
        })}
      </nav>

      <div className={cn("p-4 border-t border-border space-y-2", !isMobile && sidebarCollapsed && "p-2")}>
        {!isMobile && sidebarCollapsed ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="w-full text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleLogout}>
                <LogOut className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Logout</TooltipContent>
          </Tooltip>
        ) : (
          <Button variant="ghost" className="w-full justify-start text-red-600 hover:text-red-700 hover:bg-red-50" onClick={handleLogout}>
            <LogOut className="w-4 h-4 mr-2" />
            Logout
          </Button>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f5f5f5' }}>
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-card border-b border-border flex items-center justify-between px-4 z-50">
        <div className="flex items-center gap-3">
          <img src={salezyLogo} alt="MEDIco" className="h-10" />
        </div>
        <Sheet open={mobileCatalogOpen} onOpenChange={setMobileCatalogOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              {mobileCatalogOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex flex-col h-full"><SidebarContent isMobile /></div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop Sidebar */}
      <aside className={cn("hidden lg:flex fixed top-0 left-0 h-screen bg-card border-r border-border flex-col transition-all duration-300 z-40", sidebarCollapsed ? "w-16" : "w-56")}>
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-20 -right-3 h-6 w-6 rounded-full border border-border bg-card shadow-sm hover:bg-muted z-10"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
        </Button>
        <SidebarContent />
      </aside>

      {/* Main Content */}
      <main className={cn("min-h-screen pt-14 lg:pt-0 transition-all duration-300", sidebarCollapsed ? "lg:ml-16" : "lg:ml-56")}>
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">

          {/* Stores Tab */}
          {activeTab === "stores" && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Store Management</h1>
                  <p className="text-muted-foreground text-sm mt-1">Manage all stores in this software</p>
                </div>
                <Button variant="hero" className="gap-2 w-full sm:w-auto" onClick={() => setIsCreateStoreOpen(true)}>
                  <Plus className="w-5 h-5" /> Add Store
                </Button>
                <CreateStoreDialog open={isCreateStoreOpen} onOpenChange={(open) => { setIsCreateStoreOpen(open); if (!open) fetchStores(); }} />
              </div>

              {/* KPI Section */}
              <div className="space-y-1.5"><Badge variant="outline" className="text-[10px]">Ticket stats</Badge></div>
              <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <KpiCard label="Assigned" value={dashboardKpis.ticketStats.total} icon={Users} />
                <KpiCard label="Resolved" value={dashboardKpis.ticketStats.resolved} icon={CheckCircle2} />
                <KpiCard label="Delayed" value={dashboardKpis.ticketStats.overdue} icon={AlertTriangle} accent={dashboardKpis.ticketStats.overdue > 0 ? "text-primary" : undefined} />
                <KpiCard label="Delayed %" value={`${dashboardKpis.ticketStats.delayedPct}%`} icon={Percent} accent={dashboardKpis.ticketStats.delayedPct > 20 ? "text-primary" : undefined} />
                <KpiCard label="Open" value={dashboardKpis.ticketStats.open} icon={AlertCircle} />
                <KpiCard label="In Progress" value={dashboardKpis.ticketStats.inProgress} icon={Clock} />
              </div>

              <div className="space-y-1.5"><Badge variant="outline" className="text-[10px]">Lead stats</Badge></div>
              <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
                <KpiCard label="Assigned" value={dashboardKpis.queryStats.total} icon={MessageSquare} />
                <KpiCard label="Converted" value={dashboardKpis.queryStats.converted} sub={`${dashboardKpis.queryStats.conversionPct}%`} icon={Target} />
                <KpiCard label="Conversion %" value={`${dashboardKpis.queryStats.conversionPct}%`} icon={Percent} />
                <KpiCard label="Delayed" value={dashboardKpis.queryStats.overdue} icon={AlertTriangle} accent={dashboardKpis.queryStats.overdue > 0 ? "text-primary" : undefined} />
                <KpiCard label="Active" value={dashboardKpis.queryStats.active} icon={Workflow} />
                <KpiCard label="Hold" value={dashboardKpis.queryStats.hold} icon={CirclePause} />
              </div>

              <div className="space-y-1.5"><Badge variant="outline" className="text-[10px]">Performance overview</Badge></div>
              <div className="mb-5 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
                <KpiCard label="Total Stores" value={totalStoresCount} sub={`${activeStoresCount} active · ${frozenStoresCount} frozen`} icon={Store} />
                <KpiCard label="Active Stores" value={activeStoresCount} icon={CheckCircle2} />
                <KpiCard label="Frozen Stores" value={frozenStoresCount} icon={CirclePause} accent={frozenStoresCount > 0 ? "text-destructive" : undefined} />
                <KpiCard label="Total Revenue" value={currencyFormatter.format(dashboardKpis.totalRevenue)} icon={IndianRupee} />
                <KpiCard label="Subscriptions" value={dashboardKpis.totalSubscriptions} icon={CheckCircle2} />
                <KpiCard label="Starter" value={dashboardKpis.planCounts["Starter"] ?? 0} icon={Store} />
                <KpiCard label="Growth" value={dashboardKpis.planCounts["Growth"] ?? 0} icon={Store} />
                <KpiCard label="Pro" value={dashboardKpis.planCounts["Pro"] ?? 0} icon={Store} />
              </div>

              {/* Store List */}
              <div className="bg-card border border-border rounded-xl overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-border">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <h2 className="text-lg font-semibold text-foreground">All Stores</h2>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                      <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-full sm:w-44 bg-background">
                          <Filter className="w-4 h-4 mr-2" />
                          <SelectValue placeholder="Filter" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Stores</SelectItem>
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="frozen">Frozen</SelectItem>
                        </SelectContent>
                      </Select>
                      <div className="relative w-full sm:w-80">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <Input placeholder="Search stores..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-10 pr-10 bg-background" />
                        {searchQuery && (
                          <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                {filteredStores.length === 0 ? (
                  <div className="p-12 text-center">
                    <Store className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <h3 className="text-lg font-semibold text-foreground mb-2">No stores found</h3>
                  </div>
                ) : (
                  <div className="divide-y divide-border">
                    {filteredStores.map((store) => (
                      <div key={store.id} className="p-4 sm:p-6 hover:bg-muted/30 transition-colors">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-semibold text-foreground truncate">{store.name}</h3>
                              <Badge variant="secondary" className={store.status === "frozen" ? "bg-yellow-500/20 text-yellow-600 border-yellow-500/30" : "bg-green-500/20 text-green-600 border-green-500/30"}>
                                {store.status === "frozen" ? "Frozen" : "Active"}
                              </Badge>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1"><User className="w-3 h-3" />{store.owner_name}</span>
                              <span className="flex items-center gap-1"><Mail className="w-3 h-3" />{store.email}</span>
                              {store.contact_number && <span className="flex items-center gap-1"><Phone className="w-3 h-3" />{maskPhoneNumber(store.contact_number)}</span>}
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <code className="text-xs bg-muted px-2 py-1 rounded font-mono">{store.access_code}</code>
                              <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => handleCopyCode(store.access_code)}>
                                {copiedCode === store.access_code ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                              </Button>
                            </div>
                          </div>

                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon"><MoreVertical className="w-4 h-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setViewProfileStore(store)}><Eye className="w-4 h-4 mr-2" />View Profile</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => setSubHistoryStore(store)}><CreditCard className="w-4 h-4 mr-2" />Subscription History</DropdownMenuItem>
                              {store.status === "active" ? (
                                <DropdownMenuItem onClick={() => handleFreezeStore(store)}><Pause className="w-4 h-4 mr-2" />Freeze</DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onClick={() => handleResumeStore(store)}><Play className="w-4 h-4 mr-2" />Resume</DropdownMenuItem>
                              )}
                              <DropdownMenuItem className="text-primary" onClick={() => setDeleteConfirmStore(store)}><Trash2 className="w-4 h-4 mr-2" />Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === "analytics" && <SuperAdminAnalytics />}
          {activeTab === "subscriptions" && <SubscriptionManagement />}
          {activeTab === "transactions" && <TransactionHistory />}
          {activeTab === "plans" && <PlanSettings />}
          {activeTab === "promocodes" && <PromoCodeManagement />}
          {activeTab === "directory" && <StoreDirectory />}
          {activeTab === "tickets" && <TicketManagement />}
          {activeTab === "queries" && <ContactQueriesPanel />}
          {activeTab === "softwares" && (
            <div className="space-y-8">
              <PlatformSoftwareManager />
              <ConnectionMonitoring />
              <AddonApiDocs />
            </div>
          )}
          {activeTab === "banners" && <HeroBannerManager />}
          {activeTab === "testimonials" && <TestimonialsManager />}
          {activeTab === "settings" && <HeadAdminSettings />}
        </div>
      </main>

      {/* View Profile Dialog */}
      <Dialog open={!!viewProfileStore} onOpenChange={() => setViewProfileStore(null)}>
        <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col overflow-hidden">
          <DialogHeader>
            <DialogTitle>{viewProfileStore?.name}</DialogTitle>
            <DialogDescription>Complete store profile details</DialogDescription>
          </DialogHeader>
          {viewProfileStore && (() => {
            const s = viewProfileStore;
            const fmt = (v: any) => (v === null || v === undefined || v === "" ? "—" : String(v));
            const fmtDate = (v: any) => (v ? new Date(v).toLocaleString() : "—");
            const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
              <div className="space-y-2">
                <h4 className="text-sm font-semibold text-foreground border-b pb-1">{title}</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">{children}</div>
              </div>
            );
            const Field = ({ label, value, mono }: { label: string; value: any; mono?: boolean }) => (
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">{label}</span>
                <span className={cn("break-words", mono && "font-mono text-xs bg-muted px-1.5 py-0.5 rounded w-fit max-w-full")}>{fmt(value)}</span>
              </div>
            );
            return (
              <div className="flex-1 min-h-0 overflow-y-auto pr-4 -mr-2">
                <div className="space-y-5 pb-2">
                  <Section title="Store Information">
                    <Field label="Store Name" value={s.name} />
                    <Field label="Slug" value={s.slug} mono />
                    <Field label="Tagline" value={s.tagline} />
                    <Field label="Status" value={s.status} />
                    <Field label="Access Code" value={s.access_code} mono />
                    <Field label="Created Via" value={s.created_via} />
                    <Field label="Created At" value={fmtDate(s.created_at)} />
                    <Field label="Last Updated" value={fmtDate(s.updated_at)} />
                  </Section>

                  <Section title="Store Contact">
                    <Field label="Store Email" value={s.email} />
                    <Field label="Email Verified" value={s.email_verified ? `Yes (${fmtDate(s.email_verified_at)})` : "No"} />
                    <Field label="Contact Number" value={s.contact_number} />
                    <Field label="WhatsApp Number" value={s.business_whatsapp_number || s.whatsapp_number} />
                  </Section>

                  <Section title="Primary Owner">
                    <Field label="Name" value={s.owner_name} />
                    <Field label="Email" value={s.owner_email} />
                    <Field label="Contact Number" value={s.owner_contact_number} />
                    <Field label="WhatsApp Number" value={s.owner_whatsapp_number} />
                  </Section>

                  <Section title="Secondary Owner">
                    <Field label="Name" value={s.second_owner_name} />
                    <Field label="Email" value={s.second_owner_email} />
                    <Field label="Contact Number" value={s.second_owner_contact_number} />
                    <Field label="WhatsApp Number" value={s.second_owner_whatsapp_number} />
                  </Section>

                  <Section title="Location">
                    <Field label="Address" value={s.address} />
                    <Field label="Country" value={s.country_name} />
                    <Field label="Country Code" value={s.country_code} />
                    <Field label="Latitude" value={s.latitude} />
                    <Field label="Longitude" value={s.longitude} />
                    <Field label="Geo-fence Radius (m)" value={s.geo_fence_radius} />
                    <Field label="Google Location URL" value={s.google_location_url} />
                    <Field label="Google Review URL" value={s.google_review_url} />
                  </Section>

                  <Section title="Billing & Currency">
                    <Field label="Currency" value={s.currency_code || s.currency} />
                    <Field label="Currency Symbol" value={s.currency_symbol} />
                    <Field label="GST Percentage" value={s.gst_percentage != null ? `${s.gst_percentage}%` : "—"} />
                    <Field label="Takeaway Packing Charge" value={s.takeaway_packing_charge} />
                    <Field label="UPI ID" value={s.upi_id} />
                    <Field label="UPI Name" value={s.upi_name} />
                  </Section>

                  <Section title="Subscription">
                    <Field label="Latest Subscription End" value={fmtDate(s.latestSubscriptionEndDate)} />
                    <Field label="Last Subscription Activity" value={fmtDate(s.lastSubscriptionActivityAt)} />
                  </Section>
                </div>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>

      {/* Subscription History Dialog */}
      {subHistoryStore && (
        <StoreSubscriptionHistory
          store={{ id: subHistoryStore.id, name: subHistoryStore.name, created_at: subHistoryStore.created_at, email: subHistoryStore.email }}
          open={!!subHistoryStore}
          onOpenChange={(open) => { if (!open) setSubHistoryStore(null); }}
        />
      )}

      {/* Delete Confirm */}
      <AlertDialog open={!!deleteConfirmStore} onOpenChange={() => setDeleteConfirmStore(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteConfirmStore?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteStore} className="bg-primary text-primary-foreground">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default HeadAdminDashboard;
