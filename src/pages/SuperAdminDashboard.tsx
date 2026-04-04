import { useState, useEffect, useMemo } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
import { useNavigate } from "react-router-dom";
import { 
  Shield, Store, Plus, Copy, Check, LogOut, 
  MoreVertical, Trash2, Mail, User, Search, X, Users, Calendar, Play, Pause,
  Phone, Building, Eye, Edit, Filter, Menu, ChevronLeft, ChevronRight, Settings, CreditCard, Tag, BarChart3, Ticket, Receipt, RefreshCw, MessageSquare,
  AlertCircle, AlertTriangle, CheckCircle2, CirclePause, Clock, IndianRupee, Percent, Target, Workflow, ExternalLink, LayoutGrid
} from "lucide-react";
import { getTicketKpis } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis } from "@/components/superadmin/query-kpi";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import SuperAdminSettings from "@/components/superadmin/SuperAdminSettings";
import PlanSettings from "@/components/superadmin/PlanSettings";
import SubscriptionManagement from "@/components/superadmin/SubscriptionManagement";
import SuperAdminAnalytics from "@/components/superadmin/SuperAdminAnalytics";
import TicketManagement from "@/components/superadmin/TicketManagement";
import ContactQueriesPanel from "@/components/superadmin/ContactQueriesPanel";
import BranchManagementPanel from "@/components/superadmin/BranchManagementPanel";
import TransactionHistory from "@/components/superadmin/TransactionHistory";
import PromoCodeManagement from "@/components/superadmin/PromoCodeManagement";
import StoreDirectory from "@/components/superadmin/StoreDirectory";
import ConnectedProductsPanel from "@/components/superadmin/ConnectedProductsPanel";
import StoreSubscriptionHistory from "@/components/superadmin/StoreSubscriptionHistory";
import ConnectedSoftwaresPage from "@/components/superadmin/ConnectedSoftwaresPage";
import { CreateStoreDialog } from "@/components/admin/CreateStoreDialog";
import { SoftwareBadge } from "@/components/superadmin/SoftwareBadge";
import { generateStoreAccessCode } from "@/lib/access-codes";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";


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
  latestSubscriptionEndDate?: string | null;
  lastSubscriptionActivityAt?: string | null;
}

interface DashboardQueryUpdate {
  id: string;
  status: string;
  lifecycle_state: string;
  lead_stage: string;
  first_contacted_at: string | null;
  created_at: string;
}

interface DashboardTicketUpdate {
  id: string;
  status: string;
  created_at: string;
  updated_at: string;
}

interface DashboardSubscription {
  id: string;
  store_id: string;
  amount: number;
  payment_status: string;
  created_at: string;
  plan_type: string;
}

interface NewStoreForm {
  name: string;
  email: string;
  contactNumber: string;
  whatsappNumber: string;
  ownerName: string;
  ownerEmail: string;
  ownerContactNumber: string;
  ownerWhatsappNumber: string;
  secondOwnerName: string;
  secondOwnerEmail: string;
  secondOwnerContactNumber: string;
  secondOwnerWhatsappNumber: string;
}


const SuperAdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<string>("stores");
  const [connectedProducts, setConnectedProducts] = useState<{ product_name: string; product_slug: string; is_active: boolean; dashboard_url: string | null }[]>([]);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [isAddingStore, setIsAddingStore] = useState(false);
  const [isCreateStoreOpen, setIsCreateStoreOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [stores, setStores] = useState<StoreData[]>([]);
  const [queryUpdates, setQueryUpdates] = useState<DashboardQueryUpdate[]>([]);
  const [ticketUpdates, setTicketUpdates] = useState<DashboardTicketUpdate[]>([]);
  const [subscriptionUpdates, setSubscriptionUpdates] = useState<DashboardSubscription[]>([]);
  const [directorShareEnabled, setDirectorShareEnabled] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [deleteConfirmStore, setDeleteConfirmStore] = useState<StoreData | null>(null);
  const [viewProfileStore, setViewProfileStore] = useState<StoreData | null>(null);
  const [editProfileStore, setEditProfileStore] = useState<StoreData | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [subHistoryStore, setSubHistoryStore] = useState<StoreData | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [newStore, setNewStore] = useState<NewStoreForm>({
    name: "",
    email: "",
    contactNumber: "",
    whatsappNumber: "",
    ownerName: "",
    ownerEmail: "",
    ownerContactNumber: "",
    ownerWhatsappNumber: "",
    secondOwnerName: "",
    secondOwnerEmail: "",
    secondOwnerContactNumber: "",
    secondOwnerWhatsappNumber: "",
  });

  const fetchConnectedProducts = async () => {
    const { data } = await supabase
      .from("connected_products")
      .select("product_name, product_slug, is_active, dashboard_url")
      .eq("is_active", true)
      .order("created_at", { ascending: true });
    setConnectedProducts((data as any) ?? []);
  };

  useEffect(() => {
    fetchStores();
    fetchDashboardUpdates();
    fetchDirectorShareStatus();
    fetchConnectedProducts();
  }, [activeTab]);

  useEffect(() => {
    const dashboardChannel = supabase
      .channel('superadmin-dashboard-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'stores' },
        () => {
          fetchStores();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'store_subscriptions' },
        () => {
          fetchStores();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_stores' },
        () => {
          fetchStores();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_tickets' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_subscriptions' },
        () => {
          fetchDashboardUpdates();
          fetchStores();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_leads' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_transactions' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'synced_analytics' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'connected_products' },
        () => {
          fetchDashboardUpdates();
          fetchStores();
          fetchConnectedProducts();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'contact_queries' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'support_tickets' },
        () => {
          fetchDashboardUpdates();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'super_admin_settings' },
        () => {
          fetchDirectorShareStatus();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(dashboardChannel);
    };
  }, []);

  const fetchStores = async () => {
    const [{ data: storesData, error }, { data: subscriptionsData, error: subscriptionsError }, { data: syncedStoresData }] = await Promise.all([
      supabase
        .from("stores")
        .select("*, branches(name)")
        .order("created_at", { ascending: false }),
      supabase
        .from("store_subscriptions")
        .select("store_id, end_date, created_at, payment_status")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_stores" as any)
        .select("*")
        .order("synced_at", { ascending: false }),
    ]);

    if (error) {
      console.error("Error fetching stores:", error);
      return;
    }

    if (subscriptionsError) {
      console.error("Error fetching store subscriptions:", subscriptionsError);
    }

    const subscriptionsByStore = new Map<string, { latestSubscriptionEndDate: string | null; lastSubscriptionActivityAt: string | null }>();

    (subscriptionsData || []).forEach((subscription) => {
      const existing = subscriptionsByStore.get(subscription.store_id);
      const candidateEndDate = subscription.end_date;
      const candidateActivityDate = subscription.end_date || subscription.created_at;

      if (!existing) {
        subscriptionsByStore.set(subscription.store_id, {
          latestSubscriptionEndDate: candidateEndDate,
          lastSubscriptionActivityAt: candidateActivityDate,
        });
        return;
      }

      const existingEndTime = existing.latestSubscriptionEndDate ? new Date(existing.latestSubscriptionEndDate).getTime() : -Infinity;
      const candidateEndTime = candidateEndDate ? new Date(candidateEndDate).getTime() : -Infinity;
      const existingActivityTime = existing.lastSubscriptionActivityAt ? new Date(existing.lastSubscriptionActivityAt).getTime() : -Infinity;
      const candidateActivityTime = candidateActivityDate ? new Date(candidateActivityDate).getTime() : -Infinity;

      subscriptionsByStore.set(subscription.store_id, {
        latestSubscriptionEndDate: candidateEndTime > existingEndTime ? candidateEndDate : existing.latestSubscriptionEndDate,
        lastSubscriptionActivityAt: candidateActivityTime > existingActivityTime ? candidateActivityDate : existing.lastSubscriptionActivityAt,
      });
    });

    // Map synced stores from connected products into the same shape
    const syncedStores = (syncedStoresData || []).map((s: any) => ({
      id: s.id,
      _external_store_id: s.external_store_id,
      name: s.name || "Unknown",
      owner_name: s.owner_name || "",
      email: s.email || "",
      access_code: s.store_code || "SYNCED",
      status: s.status || "active",
      created_at: s.synced_at || s.created_at,
      branch_id: s.branch_id || null,
      branch_name: s.branch_name || null,
      staffCount: 0,
      contact_number: s.contact_number || "",
      latestSubscriptionEndDate: null,
      lastSubscriptionActivityAt: null,
      _source: "synced" as const,
      _product_slug: s.product_slug,
      _created_from_hierarchy: s.created_from_hierarchy || false,
      _created_by_level: s.created_by_level || null,
    }));

    // Build a lookup from access_code → product_slug from synced stores
    const slugByAccessCode = new Map<string, string>();
    for (const s of syncedStores) {
      if (s.access_code && s._product_slug) {
        slugByAccessCode.set(s.access_code, s._product_slug);
      }
    }

    const localStores = (storesData || []).map((store) => {
      const subscriptionMeta = subscriptionsByStore.get(store.id);
      // Enrich local stores with product_slug from matching synced record
      const matchedSlug = slugByAccessCode.get(store.access_code) || null;
      return {
        ...store,
        branch_name: Array.isArray(store.branches) ? store.branches[0]?.name ?? null : store.branches?.name ?? null,
        staffCount: 0,
        latestSubscriptionEndDate: subscriptionMeta?.latestSubscriptionEndDate || null,
        lastSubscriptionActivityAt: subscriptionMeta?.lastSubscriptionActivityAt || null,
        _source: "local" as const,
        _product_slug: matchedSlug,
        _created_from_hierarchy: (store as any).created_via === "hierarchy",
      };
    });

    // Combine local + synced, avoiding duplicates by external_store_id matching local id
    const localIds = new Set(localStores.map((s) => s.id));
    const localAccessCodes = new Set(localStores.map((s) => s.access_code));
    const uniqueSynced = syncedStores.filter((s: any) => 
      !localIds.has(s._external_store_id) && !localAccessCodes.has(s.access_code)
    );

    setStores([...localStores, ...uniqueSynced]);
  };

  const fetchDashboardUpdates = async () => {
    const [{ data: queriesData, error: queriesError }, { data: ticketsData, error: ticketsError }, { data: subsData, error: subsError }] = await Promise.all([
      supabase
        .from("contact_queries")
        .select("id, status, lifecycle_state, lead_stage, first_contacted_at, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("support_tickets")
        .select("id, status, created_at, updated_at")
        .order("updated_at", { ascending: false }),
      supabase
        .from("store_subscriptions")
        .select("id, store_id, amount, payment_status, created_at, plan_type")
        .order("created_at", { ascending: false }),
    ]);

    if (queriesError) {
      console.error("Error fetching contact query updates:", queriesError);
    } else {
      setQueryUpdates((queriesData as DashboardQueryUpdate[] | null) ?? []);
    }

    if (ticketsError) {
      console.error("Error fetching support ticket updates:", ticketsError);
    } else {
      setTicketUpdates((ticketsData as DashboardTicketUpdate[] | null) ?? []);
    }

    if (subsError) {
      console.error("Error fetching subscription updates:", subsError);
    } else {
      setSubscriptionUpdates((subsData as DashboardSubscription[] | null) ?? []);
    }
  };

  const fetchDirectorShareStatus = async () => {
    const { data, error } = await supabase
      .from("super_admin_settings")
      .select("ticket_link_enabled")
      .single();

    if (!error) {
      setDirectorShareEnabled(Boolean(data?.ticket_link_enabled));
    }
  };

  const handleAddStore = async () => {
    if (!newStore.name.trim() || !newStore.ownerName.trim() || !newStore.email.trim()) {
      toast({
        title: "Missing information",
        description: "Please fill in Store Name, Store Email, and Owner Name.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const accessCode = await generateStoreAccessCode(newStore.name);

      const { data, error } = await supabase
        .from("stores")
        .insert({
          name: newStore.name,
          email: newStore.email,
          contact_number: newStore.contactNumber || null,
          whatsapp_number: newStore.whatsappNumber || null,
          owner_name: newStore.ownerName,
          owner_email: newStore.ownerEmail || null,
          owner_contact_number: newStore.ownerContactNumber || null,
          owner_whatsapp_number: newStore.ownerWhatsappNumber || null,
          second_owner_name: newStore.secondOwnerName || null,
          second_owner_email: newStore.secondOwnerEmail || null,
          second_owner_contact_number: newStore.secondOwnerContactNumber || null,
          second_owner_whatsapp_number: newStore.secondOwnerWhatsappNumber || null,
          access_code: accessCode,
        })
        .select()
        .single();

      if (error) {
        console.error("Error creating store:", error);
        toast({
          title: "Error creating store",
          description: error.message,
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }

      setStores([{ ...data, staffCount: 0 }, ...stores]);
      setNewStore({
        name: "",
        email: "",
        contactNumber: "",
        whatsappNumber: "",
        ownerName: "",
        ownerEmail: "",
        ownerContactNumber: "",
        ownerWhatsappNumber: "",
        secondOwnerName: "",
        secondOwnerEmail: "",
        secondOwnerContactNumber: "",
        secondOwnerWhatsappNumber: "",
      });
      setIsAddingStore(false);
      setIsLoading(false);

      toast({
        title: "Store created successfully!",
        description: `Access code: ${accessCode}`,
      });
    } catch (error) {
      toast({
        title: "Error creating store",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  const handleUpdateProfile = async () => {
    if (!editProfileStore) return;

    setIsLoading(true);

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

    if (error) {
      toast({
        title: "Error updating store",
        description: error.message,
        variant: "destructive",
      });
      setIsLoading(false);
      return;
    }

    setStores(stores.map(s => s.id === editProfileStore.id ? { ...s, ...editProfileStore } : s));
    setIsEditingProfile(false);
    setEditProfileStore(null);
    setIsLoading(false);
    
    toast({
      title: "Store updated successfully!",
    });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast({
      title: "Code copied!",
      description: "The access code has been copied to clipboard.",
    });
  };

  const handleResumeStore = async (store: StoreData) => {
    const { error } = await supabase
      .from("stores")
      .update({ status: "active" })
      .eq("id", store.id);

    if (error) {
      toast({
        title: "Error resuming store",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setStores(stores.map(s => s.id === store.id ? { ...s, status: "active" } : s));
    toast({
      title: "Store resumed",
      description: `${store.name} is now active. The access code will work again.`,
    });
  };

  const handleFreezeStore = async (store: StoreData) => {
    const { error } = await supabase
      .from("stores")
      .update({ status: "frozen" })
      .eq("id", store.id);

    if (error) {
      toast({
        title: "Error freezing store",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    setStores(stores.map(s => s.id === store.id ? { ...s, status: "frozen" } : s));
    toast({
      title: "Store frozen",
      description: `${store.name} is now frozen. The access code will not work until resumed.`,
    });
  };

  const handleDeleteStore = async () => {
    if (!deleteConfirmStore) return;

    const { error } = await supabase
      .from("stores")
      .delete()
      .eq("id", deleteConfirmStore.id);

    if (error) {
      console.error("Error deleting store:", error);
      toast({
        title: "Error deleting store",
        description: error.message,
        variant: "destructive",
      });
      setDeleteConfirmStore(null);
      return;
    }

    setStores(stores.filter((s) => s.id !== deleteConfirmStore.id));
    toast({
      title: "Store deleted",
      description: "The store has been permanently removed.",
    });
    setDeleteConfirmStore(null);
  };

  const handleLogout = () => {
    navigate("/");
  };

  const getStatusBadge = (status: string) => {
    if (status === "frozen") {
      return <Badge variant="secondary" className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Frozen</Badge>;
    }
    return <Badge variant="secondary" className="bg-green-500/20 text-green-400 border-green-500/30">Active</Badge>;
  };

  const totalStoresCount = stores.length;
  const activeStoresCount = stores.filter(s => s.status === "active").length;
  const frozenStoresCount = stores.filter(s => s.status === "frozen").length;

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
    const totalSubscriptions = paidSubs.length;
    const planCounts = paidSubs.reduce<Record<string, number>>((acc, s) => {
      const label = getPlanLabel(s.plan_type);
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    }, {});
    return { ticketStats, queryStats, totalRevenue, totalSubscriptions, planCounts };
  }, [ticketUpdates, queryUpdates, subscriptionUpdates]);


  // Filter stores based on search query and status
  const filteredStores = stores.filter(store => {
    const matchesSearch = 
      store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.access_code.toLowerCase().includes(searchQuery.toLowerCase());

    const oneYearAgo = new Date();
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
    const subscriptionReferenceDate = store.latestSubscriptionEndDate || store.lastSubscriptionActivityAt || store.created_at;
    const isSubscriptionOverdueYear = new Date(subscriptionReferenceDate) < oneYearAgo;
    
    const matchesStatus = 
      statusFilter === "all" ||
      store.status === statusFilter ||
      (statusFilter === "subscription-overdue-year" && isSubscriptionOverdueYear);
    
    return matchesSearch && matchesStatus;
  });

  const openViewProfile = (store: StoreData) => {
    setViewProfileStore(store);
  };

  const openEditProfile = (store: StoreData) => {
    setEditProfileStore({ ...store });
    setIsEditingProfile(true);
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
      {/* Brand Header */}
      <div className={cn("p-4 border-b border-border", isMobile ? "" : sidebarCollapsed ? "p-2" : "")}>
        <div className="flex items-center gap-3">
          {(isMobile || !sidebarCollapsed) && (
            <div className="overflow-hidden">
              <img src={menufyLogo} alt="MENUfy" className="h-12" />
              <span className="text-xs text-muted-foreground">Super Admin</span>
            </div>
          )}
        </div>
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1">
      <nav className="p-2 space-y-1">
        {/* Stores Tab */}
        {(() => {
          const storesButton = (
            <button
              onClick={() => {
                setActiveTab("stores");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "stores" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Store className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Dashboard</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {storesButton}
                </TooltipTrigger>
                <TooltipContent side="right">Dashboard</TooltipContent>
              </Tooltip>
            );
          }

          return storesButton;
        })()}

        {/* Analytics Tab */}
        {(() => {
          const analyticsButton = (
            <button
              onClick={() => {
                setActiveTab("analytics");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "analytics" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Analytics</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {analyticsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Analytics</TooltipContent>
              </Tooltip>
            );
          }

          return analyticsButton;
        })()}

        {/* Subscriptions Tab */}
        {(() => {
          const subscriptionsButton = (
            <button
              onClick={() => {
                setActiveTab("subscriptions");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "subscriptions" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <CreditCard className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Subscriptions</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {subscriptionsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Subscriptions</TooltipContent>
              </Tooltip>
            );
          }

          return subscriptionsButton;
        })()}
        {/* Transactions Tab */}
        {(() => {
          const transactionsButton = (
            <button
              onClick={() => {
                setActiveTab("transactions");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "transactions" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Receipt className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Transactions</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {transactionsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Transactions</TooltipContent>
              </Tooltip>
            );
          }

          return transactionsButton;
        })()}

        {/* Plans Tab */}
        {(() => {
          const plansButton = (
            <button
              onClick={() => {
                setActiveTab("plans");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "plans" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Tag className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Plan Settings</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {plansButton}
                </TooltipTrigger>
                <TooltipContent side="right">Plan Settings</TooltipContent>
              </Tooltip>
            );
          }

          return plansButton;
        })()}

        {/* Promo Codes Tab */}
        {(() => {
          const promoButton = (
            <button
              onClick={() => {
                setActiveTab("promocodes");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "promocodes" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Tag className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Promo Codes</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {promoButton}
                </TooltipTrigger>
                <TooltipContent side="right">Promo Codes</TooltipContent>
              </Tooltip>
            );
          }

          return promoButton;
        })()}

        {/* Store Directory */}
        {(() => {
          const directoryButton = (
            <button
              onClick={() => {
                setActiveTab("directory");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "directory" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Building className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Store Directory</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {directoryButton}
                </TooltipTrigger>
                <TooltipContent side="right">Store Directory</TooltipContent>
              </Tooltip>
            );
          }

          return directoryButton;
        })()}

        {/* Tickets Tab */}
        {(() => {
          const ticketsButton = (
            <button
              onClick={() => {
                setActiveTab("tickets");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "tickets" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Ticket className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Support Tickets</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {ticketsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Support Tickets</TooltipContent>
              </Tooltip>
            );
          }

          return ticketsButton;
        })()}

        {(() => {
          const branchesButton = (
            <button
              onClick={() => {
                if (!directorShareEnabled) return;
                setActiveTab("branches");
                if (isMobile) setMobileMenuOpen(false);
              }}
              disabled={!directorShareEnabled}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "branches"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !directorShareEnabled && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Building className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Branches</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {branchesButton}
                </TooltipTrigger>
                <TooltipContent side="right">
                  {directorShareEnabled ? "Branches" : "Enable Director Dashboard in Settings first"}
                </TooltipContent>
              </Tooltip>
            );
          }

          return branchesButton;
        })()}

        {/* Queries Tab */}
        {(() => {
          const queriesButton = (
            <button
              onClick={() => {
                setActiveTab("queries");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "queries"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Queries</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {queriesButton}
                </TooltipTrigger>
                <TooltipContent side="right">Queries</TooltipContent>
              </Tooltip>
            );
          }

          return queriesButton;
        })()}

        {/* Connected Software */}
        {(() => {
          const integrationsButton = (
            <button
              onClick={() => {
                setActiveTab("integrations");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "integrations"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Workflow className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Integrations</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {integrationsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Integrations</TooltipContent>
              </Tooltip>
            );
          }

          return integrationsButton;
        })()}

        {/* Connected Softwares Tab */}
        {(() => {
          const connSoftwaresButton = (
            <button
              onClick={() => {
                setActiveTab("connected-softwares");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "connected-softwares"
                  ? "bg-primary/10 text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Connected Softwares</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {connSoftwaresButton}
                </TooltipTrigger>
                <TooltipContent side="right">Connected Softwares</TooltipContent>
              </Tooltip>
            );
          }

          return connSoftwaresButton;
        })()}

        {(() => {
          const settingsButton = (
            <button
              onClick={() => {
                setActiveTab("settings");
                if (isMobile) setMobileMenuOpen(false);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                activeTab === "settings" 
                  ? "bg-primary/10 text-primary" 
                  : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Settings className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>Settings</span>}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip>
                <TooltipTrigger asChild>
                  {settingsButton}
                </TooltipTrigger>
                <TooltipContent side="right">Settings</TooltipContent>
              </Tooltip>
            );
          }

          return settingsButton;
        })()}

        {/* Dynamic Connected Product Tabs */}
        {connectedProducts.length > 0 && (
          <>
            {(isMobile || !sidebarCollapsed) && (
              <div className="mt-4 mb-1 px-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-semibold">Connected Products</p>
              </div>
            )}
            {sidebarCollapsed && !isMobile && (
              <div className="mt-4 mb-1 border-t border-border" />
            )}
            {connectedProducts.map((product) => {
              const productButton = (
                <button
                  key={`product_${product.product_slug}`}
                  onClick={() => {
                    if (product.dashboard_url) {
                      window.open(product.dashboard_url, '_blank', 'noopener,noreferrer');
                    } else {
                      toast({ title: "No dashboard URL configured", description: "Edit this product in Integrations to add a Dashboard URL.", variant: "destructive" });
                    }
                    if (isMobile) setMobileMenuOpen(false);
                  }}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                    "text-muted-foreground hover:bg-muted hover:text-foreground",
                    !isMobile && sidebarCollapsed && "justify-center px-2"
                  )}
                >
                  <ExternalLink className="w-4 h-4 shrink-0" />
                  {(isMobile || !sidebarCollapsed) && <span className="truncate">{product.product_name}</span>}
                </button>
              );

              if (!isMobile && sidebarCollapsed) {
                return (
                  <Tooltip key={`product_${product.product_slug}`}>
                    <TooltipTrigger asChild>
                      {productButton}
                    </TooltipTrigger>
                    <TooltipContent side="right">{product.product_name}</TooltipContent>
                  </Tooltip>
                );
              }

              return productButton;
            })}
          </>
        )}
      </nav>
      </ScrollArea>

      {/* Footer with Theme & Logout */}
      <div className={cn(
        "p-4 border-t border-border space-y-2",
        !isMobile && sidebarCollapsed && "p-2"
      )}>
        {!isMobile && sidebarCollapsed ? (
          <>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="w-full text-destructive hover:text-destructive hover:bg-destructive/10"
                  onClick={handleLogout}
                >
                  <LogOut className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">Logout</TooltipContent>
            </Tooltip>
          </>
        ) : (
          <>
            <Button 
              variant="ghost" 
              className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={handleLogout}
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
          </>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-card border-b border-border flex items-center justify-between px-4 z-50">
          <div className="flex items-center gap-3">
            <img src={menufyLogo} alt="MENUfy" className="h-10" />
          </div>
        <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon">
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-64 p-0">
            <div className="flex flex-col h-full">
              <SidebarContent isMobile />
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop Sidebar - Fixed */}
      <aside className={cn(
        "hidden lg:flex fixed top-0 left-0 h-screen bg-card border-r border-border flex-col transition-all duration-300 z-40",
        sidebarCollapsed ? "w-16" : "w-56"
      )}>
        {/* Toggle Button */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-20 -right-3 h-6 w-6 rounded-full border border-border bg-card shadow-sm hover:bg-muted z-10"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="h-3 w-3" />
          ) : (
            <ChevronLeft className="h-3 w-3" />
          )}
        </Button>

        <SidebarContent />
      </aside>

      {/* Main content - with left margin for fixed sidebar */}
      <main className={cn(
        "min-h-screen pt-14 lg:pt-0 transition-all duration-300",
        sidebarCollapsed ? "lg:ml-16" : "lg:ml-56"
      )}>
        <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
          {/* Stores Tab */}
          {activeTab === "stores" && (
            <>
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8">
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Store Management</h1>
              <p className="text-muted-foreground text-sm sm:text-base mt-1">Manage all stores and generate access codes</p>
            </div>
            <Button variant="hero" className="gap-2 w-full sm:w-auto" onClick={() => setIsCreateStoreOpen(true)}>
              <Plus className="w-5 h-5" />
              Add Store
            </Button>
            <CreateStoreDialog open={isCreateStoreOpen} onOpenChange={(open) => { setIsCreateStoreOpen(open); if (!open) fetchStores(); }} showSoftwareDropdown createdByLevel="director" />
            <Dialog open={isAddingStore} onOpenChange={setIsAddingStore}>
              <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh]">
                <DialogHeader>
                  <DialogTitle>Add New Store</DialogTitle>
                  <DialogDescription>
                    Create a new store and generate a unique access code.
                  </DialogDescription>
                </DialogHeader>
                <ScrollArea className="max-h-[70vh] pr-4">
                  <div className="space-y-6 mt-4">
                    {/* Store Information */}
                    <div className="space-y-4">
                      <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <Building className="w-4 h-4" />
                        Store Information
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="storeName">Store Name *</Label>
                          <Input
                            id="storeName"
                            placeholder="e.g., Morning Brew Cafe"
                            value={newStore.name}
                            onChange={(e) => setNewStore({ ...newStore, name: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="storeEmail">Store Email ID *</Label>
                          <Input
                            id="storeEmail"
                            type="email"
                            placeholder="e.g., store@example.com"
                            value={newStore.email}
                            onChange={(e) => setNewStore({ ...newStore, email: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="storeContact">Store Contact Number</Label>
                          <Input
                            id="storeContact"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.contactNumber}
                            onChange={(e) => setNewStore({ ...newStore, contactNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="storeWhatsapp">Store WhatsApp Number</Label>
                          <Input
                            id="storeWhatsapp"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.whatsappNumber}
                            onChange={(e) => setNewStore({ ...newStore, whatsappNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Owner Information */}
                    <div className="space-y-4">
                      <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Owner Information
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="ownerName">Owner Name *</Label>
                          <Input
                            id="ownerName"
                            placeholder="e.g., John Doe"
                            value={newStore.ownerName}
                            onChange={(e) => setNewStore({ ...newStore, ownerName: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ownerEmail">Owner Email ID</Label>
                          <Input
                            id="ownerEmail"
                            type="email"
                            placeholder="e.g., owner@example.com"
                            value={newStore.ownerEmail}
                            onChange={(e) => setNewStore({ ...newStore, ownerEmail: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ownerContact">Owner Contact Number</Label>
                          <Input
                            id="ownerContact"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.ownerContactNumber}
                            onChange={(e) => setNewStore({ ...newStore, ownerContactNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="ownerWhatsapp">Owner WhatsApp Number</Label>
                          <Input
                            id="ownerWhatsapp"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.ownerWhatsappNumber}
                            onChange={(e) => setNewStore({ ...newStore, ownerWhatsappNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Second Owner Information */}
                    <div className="space-y-4">
                      <h3 className="font-semibold text-foreground flex items-center gap-2">
                        <User className="w-4 h-4" />
                        Second Owner Information (Optional)
                      </h3>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <Label htmlFor="secondOwnerName">Second Owner Name</Label>
                          <Input
                            id="secondOwnerName"
                            placeholder="e.g., Jane Doe"
                            value={newStore.secondOwnerName}
                            onChange={(e) => setNewStore({ ...newStore, secondOwnerName: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="secondOwnerEmail">Second Owner Email ID</Label>
                          <Input
                            id="secondOwnerEmail"
                            type="email"
                            placeholder="e.g., second@example.com"
                            value={newStore.secondOwnerEmail}
                            onChange={(e) => setNewStore({ ...newStore, secondOwnerEmail: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="secondOwnerContact">Second Owner Contact Number</Label>
                          <Input
                            id="secondOwnerContact"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.secondOwnerContactNumber}
                            onChange={(e) => setNewStore({ ...newStore, secondOwnerContactNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="secondOwnerWhatsapp">Second Owner WhatsApp Number</Label>
                          <Input
                            id="secondOwnerWhatsapp"
                            placeholder="e.g., +91 9876543210"
                            value={newStore.secondOwnerWhatsappNumber}
                            onChange={(e) => setNewStore({ ...newStore, secondOwnerWhatsappNumber: e.target.value })}
                            className="bg-background"
                          />
                        </div>
                      </div>
                    </div>

                    <Button 
                      variant="hero" 
                      className="w-full" 
                      onClick={handleAddStore}
                      disabled={isLoading}
                    >
                      {isLoading ? "Creating..." : "Create Store"}
                    </Button>
                  </div>
                </ScrollArea>
              </DialogContent>
            </Dialog>
          </div>

          {/* Ticket stats overview */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
          </div>
          <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Assigned" value={dashboardKpis.ticketStats.total} icon={Users} />
            <KpiCard label="Resolved" value={dashboardKpis.ticketStats.resolved} icon={CheckCircle2} />
            <KpiCard label="Delayed" value={dashboardKpis.ticketStats.overdue} icon={AlertTriangle} accent={dashboardKpis.ticketStats.overdue > 0 ? "text-destructive" : undefined} />
            <KpiCard label="Delayed %" value={`${dashboardKpis.ticketStats.delayedPct}%`} icon={Percent} accent={dashboardKpis.ticketStats.delayedPct > 20 ? "text-destructive" : undefined} />
            <KpiCard label="Open" value={dashboardKpis.ticketStats.open} icon={AlertCircle} />
            <KpiCard label="In Progress" value={dashboardKpis.ticketStats.inProgress} icon={Clock} />
          </div>

          {/* Lead stats overview */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
          </div>
          <div className="mb-3 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
            <KpiCard label="Assigned" value={dashboardKpis.queryStats.total} icon={MessageSquare} />
            <KpiCard label="Converted" value={dashboardKpis.queryStats.converted} sub={`${dashboardKpis.queryStats.conversionPct}% conversion`} icon={Target} accent={dashboardKpis.queryStats.converted > 0 ? "text-[hsl(var(--green-subtle-foreground))]" : undefined} />
            <KpiCard label="Conversion %" value={`${dashboardKpis.queryStats.conversionPct}%`} icon={Percent} />
            <KpiCard label="Delayed" value={dashboardKpis.queryStats.overdue} icon={AlertTriangle} accent={dashboardKpis.queryStats.overdue > 0 ? "text-destructive" : undefined} />
            <KpiCard label="Active" value={dashboardKpis.queryStats.active} icon={Workflow} />
            <KpiCard label="Hold" value={dashboardKpis.queryStats.hold} icon={CirclePause} />
          </div>

          {/* Performance overview */}
          <div className="space-y-1.5">
            <Badge variant="outline" className="text-[10px]">Performance overview</Badge>
          </div>
          <div className="mb-5 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-7">
            <KpiCard label="Total Stores" value={totalStoresCount} sub={`${activeStoresCount} active · ${frozenStoresCount} frozen`} icon={Store} />
            <KpiCard label="Total Revenue" value={currencyFormatter.format(dashboardKpis.totalRevenue)} icon={IndianRupee} />
            <KpiCard label="Subscriptions" value={dashboardKpis.totalSubscriptions} icon={CheckCircle2} />
            <KpiCard label="Starter Sold" value={dashboardKpis.planCounts["Starter"] ?? 0} icon={Store} />
            <KpiCard label="Growth Sold" value={dashboardKpis.planCounts["Growth"] ?? 0} icon={Store} />
            <KpiCard label="Pro Sold" value={dashboardKpis.planCounts["Pro"] ?? 0} icon={Store} />
            <KpiCard label="All Stores" value={totalStoresCount} sub="Assigned across branches" icon={Building} />
          </div>


          {/* Stores list */}
          <div className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="p-4 sm:p-6 border-b border-border space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <h2 className="text-lg sm:text-xl font-semibold text-foreground">
                  {statusFilter === "all"
                    ? "All Stores"
                    : statusFilter === "active"
                      ? "Active Stores"
                      : statusFilter === "frozen"
                        ? "Frozen Stores"
                        : "Subscription Overdue 1+ Year"}
                </h2>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-4">
                  <Button
                    type="button"
                    variant={statusFilter === "subscription-overdue-year" ? "default" : "outline"}
                    onClick={() => setStatusFilter((current) => current === "subscription-overdue-year" ? "all" : "subscription-overdue-year")}
                    className="w-full sm:w-auto"
                  >
                    No Subscription 1+ Year
                  </Button>
                  {/* Sort by status */}
                  <Select value={statusFilter === "subscription-overdue-year" ? "all" : statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-full sm:w-44 bg-background">
                      <Filter className="w-4 h-4 mr-2" />
                      <SelectValue placeholder="Filter by status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">ALL STORES</SelectItem>
                      <SelectItem value="active">ACTIVE STORES</SelectItem>
                      <SelectItem value="frozen">FROZEN STORES</SelectItem>
                    </SelectContent>
                  </Select>
                  {/* Search bar */}
                  <div className="relative w-full sm:w-80">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search stores..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-10 pr-10 bg-background"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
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
                <p className="text-muted-foreground">
                  {searchQuery || statusFilter !== "all"
                    ? "No stores found matching your criteria."
                    : "No stores yet. Add your first store to get started."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredStores.map((store) => (
                  <div key={store.id} className="p-4 sm:p-6 hover:bg-muted/50 transition-colors">
                    <div className="flex items-start sm:items-center justify-between gap-3">
                      <div className="flex items-start sm:items-center gap-3 sm:gap-4 flex-1 min-w-0">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-secondary rounded-lg flex items-center justify-center shrink-0">
                          <Store className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-foreground text-sm sm:text-base truncate">{store.name}</h3>
                            {getStatusBadge(store.status)}
                            <SoftwareBadge slug={(store as any)._product_slug} />
                            {(store as any)._created_from_hierarchy && (
                              <Badge variant="outline" className="text-[10px] border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-400">
                                Created via Hierarchy
                              </Badge>
                            )}
                          </div>
                          <p className="text-xs sm:text-sm text-muted-foreground truncate">
                            {store.owner_name} • {store.email}
                          </p>
                          <div className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border/70 bg-secondary/30 px-2.5 py-1.5 text-xs sm:text-sm text-foreground">
                            <span className="font-medium text-muted-foreground">Assigned Branch:</span>
                            <span className="truncate font-semibold text-foreground">{store.branch_name || "Unassigned"}</span>
                          </div>
                          <p className="text-xs text-muted-foreground">{store.staffCount || 0} staff members</p>
                          {/* Access code on mobile */}
                          <div className="flex items-center gap-2 mt-2 sm:hidden">
                            <span className="text-xs text-muted-foreground">Code:</span>
                            <code className="text-primary font-mono font-bold text-xs">{store.access_code}</code>
                            <button
                              onClick={() => handleCopyCode(store.access_code)}
                              className="p-1 hover:bg-muted rounded transition-colors"
                            >
                              {copiedCode === store.access_code ? (
                                <Check className="w-3 h-3 text-green-500" />
                              ) : (
                                <Copy className="w-3 h-3 text-muted-foreground" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-4">
                        {/* Access code on desktop */}
                        <div className="hidden sm:block text-right">
                          <p className="text-sm text-muted-foreground">Access Code</p>
                          <div className="flex items-center gap-2">
                            <code className="text-primary font-mono font-bold">{store.access_code}</code>
                            <button
                              onClick={() => handleCopyCode(store.access_code)}
                              className="p-1 hover:bg-muted rounded transition-colors"
                            >
                              {copiedCode === store.access_code ? (
                                <Check className="w-4 h-4 text-green-500" />
                              ) : (
                                <Copy className="w-4 h-4 text-muted-foreground" />
                              )}
                            </button>
                          </div>
                        </div>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-10 sm:w-10">
                              <MoreVertical className="w-4 h-4 sm:w-5 sm:h-5" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="bg-card border-border">
                            <DropdownMenuItem onClick={() => openViewProfile(store)}>
                              <Eye className="w-4 h-4 mr-2" />
                              View Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => openEditProfile(store)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Edit Profile
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setSubHistoryStore(store)}>
                              <Receipt className="w-4 h-4 mr-2" />
                              Subscription History
                            </DropdownMenuItem>
                            {store.status === "frozen" ? (
                              <DropdownMenuItem 
                                className="text-green-500 focus:text-green-500"
                                onClick={() => handleResumeStore(store)}
                              >
                                <Play className="w-4 h-4 mr-2" />
                                Resume Store
                              </DropdownMenuItem>
                            ) : (
                              <DropdownMenuItem 
                                className="text-yellow-500 focus:text-yellow-500"
                                onClick={() => handleFreezeStore(store)}
                              >
                                <Pause className="w-4 h-4 mr-2" />
                                Freeze Store
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem 
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteConfirmStore(store)}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete Store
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
          </>
          )}

          {/* Subscriptions Tab */}
          {activeTab === "subscriptions" && (
            <SubscriptionManagement />
          )}

          {/* Transactions Tab */}
          {activeTab === "transactions" && (
            <TransactionHistory />
          )}

          {/* Analytics Tab */}
          {activeTab === "analytics" && (
            <SuperAdminAnalytics dataSource="synced" />
          )}

          {/* Plan Settings Tab */}
          {activeTab === "plans" && (
            <PlanSettings />
          )}

          {/* Promo Codes Tab */}
          {activeTab === "promocodes" && (
            <PromoCodeManagement />
          )}

          {/* Tickets Tab */}
          {activeTab === "tickets" && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Support Tickets</h1>
                  <p className="text-muted-foreground text-sm mt-1">
                    Manage and respond to store support requests
                  </p>
                </div>
                <Button variant="outline" onClick={() => window.location.reload()} size="sm">
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Refresh
                </Button>
              </div>
              <TicketManagement />
            </div>
          )}

          {/* Queries Tab */}
          {activeTab === "queries" && (
            <ContactQueriesPanel />
          )}

          {/* Settings Tab */}
          {activeTab === "settings" && (
            <SuperAdminSettings />
          )}

          {/* Store Directory Tab */}
          {activeTab === "directory" && (
            <StoreDirectory />
          )}

          {activeTab === "branches" && (
            <BranchManagementPanel />
          )}

          {/* Connected Software Tab */}
          {activeTab === "integrations" && (
            <ConnectedProductsPanel />
          )}

          {activeTab === "connected-softwares" && (
            <ConnectedSoftwaresPage />
          )}


        </div>
      </main>
      {/* View Profile Dialog */}
      <Dialog open={!!viewProfileStore} onOpenChange={() => setViewProfileStore(null)}>
        <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Store Profile</DialogTitle>
            <DialogDescription>
              View store and owner details
            </DialogDescription>
          </DialogHeader>
          {viewProfileStore && (
            <ScrollArea className="max-h-[70vh] pr-4">
              <div className="space-y-6 mt-4">
                {/* Store Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <Building className="w-4 h-4" />
                    Store Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Store Name</p>
                      <p className="font-medium text-foreground">{viewProfileStore.name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Store Email ID</p>
                      <p className="font-medium text-foreground">{viewProfileStore.email}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Store Contact Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.contact_number || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Store WhatsApp Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.whatsapp_number || "-"}</p>
                    </div>
                  </div>
                </div>

                {/* Owner Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Owner Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Owner Name</p>
                      <p className="font-medium text-foreground">{viewProfileStore.owner_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Owner Email ID</p>
                      <p className="font-medium text-foreground">{viewProfileStore.owner_email || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Owner Contact Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.owner_contact_number || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Owner WhatsApp Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.owner_whatsapp_number || "-"}</p>
                    </div>
                  </div>
                </div>

                {/* Second Owner Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Second Owner Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm text-muted-foreground">Second Owner Name</p>
                      <p className="font-medium text-foreground">{viewProfileStore.second_owner_name || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Second Owner Email ID</p>
                      <p className="font-medium text-foreground">{viewProfileStore.second_owner_email || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Second Owner Contact Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.second_owner_contact_number || "-"}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Second Owner WhatsApp Number</p>
                      <p className="font-medium text-foreground">{viewProfileStore.second_owner_whatsapp_number || "-"}</p>
                    </div>
                  </div>
                </div>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditingProfile} onOpenChange={(open) => { if (!open) { setIsEditingProfile(false); setEditProfileStore(null); } }}>
        <DialogContent className="bg-card border-border max-w-2xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>Edit Store Profile</DialogTitle>
            <DialogDescription>
              Update store and owner details
            </DialogDescription>
          </DialogHeader>
          {editProfileStore && (
            <ScrollArea className="max-h-[70vh] pr-4">
              <div className="space-y-6 mt-4">
                {/* Store Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <Building className="w-4 h-4" />
                    Store Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Store Name *</Label>
                      <Input
                        value={editProfileStore.name}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, name: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Store Email ID *</Label>
                      <Input
                        type="email"
                        value={editProfileStore.email}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, email: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Store Contact Number</Label>
                      <Input
                        value={editProfileStore.contact_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, contact_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Store WhatsApp Number</Label>
                      <Input
                        value={editProfileStore.whatsapp_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, whatsapp_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                  </div>
                </div>

                {/* Owner Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Owner Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Owner Name *</Label>
                      <Input
                        value={editProfileStore.owner_name}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, owner_name: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Owner Email ID</Label>
                      <Input
                        type="email"
                        value={editProfileStore.owner_email || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, owner_email: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Owner Contact Number</Label>
                      <Input
                        value={editProfileStore.owner_contact_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, owner_contact_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Owner WhatsApp Number</Label>
                      <Input
                        value={editProfileStore.owner_whatsapp_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, owner_whatsapp_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                  </div>
                </div>

                {/* Second Owner Information */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-foreground flex items-center gap-2">
                    <User className="w-4 h-4" />
                    Second Owner Information
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Second Owner Name</Label>
                      <Input
                        value={editProfileStore.second_owner_name || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, second_owner_name: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Second Owner Email ID</Label>
                      <Input
                        type="email"
                        value={editProfileStore.second_owner_email || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, second_owner_email: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Second Owner Contact Number</Label>
                      <Input
                        value={editProfileStore.second_owner_contact_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, second_owner_contact_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Second Owner WhatsApp Number</Label>
                      <Input
                        value={editProfileStore.second_owner_whatsapp_number || ""}
                        onChange={(e) => setEditProfileStore({ ...editProfileStore, second_owner_whatsapp_number: e.target.value })}
                        className="bg-background"
                      />
                    </div>
                  </div>
                </div>

                <Button 
                  variant="hero" 
                  className="w-full" 
                  onClick={handleUpdateProfile}
                  disabled={isLoading}
                >
                  {isLoading ? "Updating..." : "Update Store"}
                </Button>
              </div>
            </ScrollArea>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={!!deleteConfirmStore} onOpenChange={() => setDeleteConfirmStore(null)}>
        <AlertDialogContent className="bg-card border-border">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Store Permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteConfirmStore?.name}</strong> and all its data including orders, menu items, and everything else. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDeleteStore}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete Permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <StoreSubscriptionHistory
        store={subHistoryStore}
        open={!!subHistoryStore}
        onOpenChange={(open) => { if (!open) setSubHistoryStore(null); }}
      />
    </div>
  );
};

export default SuperAdminDashboard;
