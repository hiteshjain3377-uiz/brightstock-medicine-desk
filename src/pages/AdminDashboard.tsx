import { cq, ck } from "@/lib/offline/cached-query";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { useOfflineStore } from "@/hooks/useOfflineStore";
import { SyncStatusChip } from "@/components/offline/SyncStatusChip";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";
import pharmacySidebarLogo from "@/assets/medico/sidebar-pharmacy.webp.asset.json";
import { useNavigate } from "react-router-dom";
import { LocalDesktopGate } from "@/components/local/LocalDesktopGate";
import { 
  LogOut, LayoutDashboard, UtensilsCrossed, 
  ShoppingCart, ClipboardList, Gift, Settings, UtensilsCrossed as MenuIcon, QrCode, BarChart3, Wallet,
  ChevronLeft, ChevronRight, Menu, X, ChefHat, Armchair, Users, Package, Monitor, BookOpen, Bot, CalendarDays, Lock, HelpCircle, AppWindow, Plug, Percent, Repeat, Boxes, Briefcase, Truck, Scale, Receipt, TrendingUp
} from "lucide-react";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { PRO_ONLY_TABS, LOCAL_HIDDEN_TABS } from "@/lib/subscription-plans";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { ThemeToggle, applyAdminTheme, getStoredAdminTheme } from "@/components/ThemeToggle";

import { StoreDashboard } from "@/components/store/StoreDashboard";
import { POSBilling } from "@/components/store/POSBilling";
import { POSKeyboardShortcutsHelp } from "@/components/store/POSKeyboardShortcutsHelp";
import { OrderManagement } from "@/components/store/OrderManagement";
import { PromotionManagement } from "@/components/store/PromotionManagement";
import { StoreAnalytics } from "@/components/store/StoreAnalytics";
import { CashRegisterReport } from "@/components/store/CashRegisterReport";
import { StoreSettings } from "@/components/store/StoreSettings";
import QRCodeManager from "@/components/store/QRCodeManager";


import { CustomerManagement } from "@/components/store/CustomerManagement";
import { InventoryManagement } from "@/components/store/InventoryManagement";
import { UniqueItemsList } from "@/components/store/UniqueItemsList";
import { StoreSwitcher } from "@/components/store/StoreSwitcher";
import { StoreAssistant } from "@/components/store/StoreAssistant";
import { OrderNotification } from "@/components/store/OrderNotification";

import { SubscriptionGate } from "@/components/subscription/SubscriptionGate";
import { useStoreHold } from "@/hooks/useStoreHold";
import { StoreHoldOverlay } from "@/components/shared/StoreHoldOverlay";
import { HelpAndGuide } from "@/components/store/HelpAndGuide";
import { SoftwareManager } from "@/components/store/SoftwareManager";

import { ExpensesOperational } from "@/components/local/ExpensesOperational";
import { ExpensesInventory } from "@/components/local/ExpensesInventory";
import { ExpensesVendors } from "@/components/local/ExpensesVendors";
import { PnlStatement } from "@/components/accountancy/PnlStatement";
import { BalanceSheet } from "@/components/accountancy/BalanceSheet";
import { GstReports } from "@/components/accountancy/GstReports";
import { DiscountsReport } from "@/components/admin/DiscountsReport";
import { RepeatCustomersReport } from "@/components/admin/RepeatCustomersReport";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/lib/supabase";
import { setCurrentLocalStoreId } from "@/lib/current-local-store";
import { callSessions, clearSessionToken, describeDevice } from "@/lib/admin-session";
import { clearOrderStaffToken } from "@/lib/order-staff-session";
import { DeletionRequestsBell } from "@/components/store/OrderDeletionUI";
import { isDemoMode as isDemoSession } from "@/lib/demo-supabase";
import { refreshStorageMode } from "@/lib/storage-mode";
import { activateStoreIfMainPlanActive } from "@/lib/store-subscription-status";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [storeData, setStoreData] = useState<{ id: string; name: string; created_at?: string } | null>(null);
  const [pendingOrderCount, setPendingOrderCount] = useState(0);
  const [newOrderAlertCount, setNewOrderAlertCount] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(false);
  const [customerDetailsEnabled, setCustomerDetailsEnabled] = useState(false);
  const [activeCounterName, setActiveCounterName] = useState<string | undefined>(undefined);
  const [cashCountersEnabled, setCashCountersEnabled] = useState(false);
  const [linkedBranches, setLinkedBranches] = useState<Array<{ storeId: string; label: string; prefix: string }>>([]);
  const [contentShell, setContentShell] = useState<HTMLDivElement | null>(null);
  const statusActionsRef = useRef<HTMLDivElement>(null);
  const activeTabRef = useRef(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab === 'orders') setNewOrderAlertCount(0);
  }, [activeTab]);

  // Dark mode is scoped to Store Admin only. Apply on mount, clear on unmount.
  useEffect(() => {
    applyAdminTheme(getStoredAdminTheme());
    return () => {
      applyAdminTheme("light");
    };
  }, []);


  const { tier, isPro, isLocal, isLoading: tierLoading, hasFeature, counterLimit } = useSubscriptionTier(storeData?.id || null);
  const { isOnHold, holdStartedAt } = useStoreHold(storeData?.id || null);
  useOfflineStore(!tierLoading && tier && !isOnHold ? storeData?.id || null : null);

  // Build nav items dynamically based on operations setting + tier
  const allNavItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
    { id: "pos", label: "POS", icon: ShoppingCart },
    { id: "orders", label: "Bills", icon: ClipboardList },
    { id: "cashregister", label: "Cash Register", icon: Wallet },
    ...(cashCountersEnabled && counterLimit > 0 ? [{ id: "cashcounters", label: "Cash Counters", icon: Monitor }] : []),
    { id: "qrcodes", label: "QR Catalog", icon: QrCode },
    { id: "inventory", label: "Inventory", icon: Package },
    { id: "unique-items", label: "Unique Items", icon: Boxes },
    { id: "operational-expenses", label: "Operational Expenses", icon: Briefcase },
    { id: "inventory-expenses", label: "Inventory Expenses", icon: Package },
    { id: "vendors", label: "Vendors", icon: Truck },
    { id: "pnl", label: "P&L Statement", icon: TrendingUp },
    { id: "balance-sheet", label: "Balance Sheet", icon: Scale },
    { id: "gst-reports", label: "GST Reports", icon: Receipt },
    { id: "customers", label: "Customers", icon: Users },
    { id: "promotions", label: "Promotions", icon: Gift },
    { id: "softwares", label: "My Softwares", icon: AppWindow },
    { id: "helpguide", label: "Help & Guide", icon: HelpCircle },
    { id: "settings", label: "Settings", icon: Settings },
    { id: "discounts", label: "Discounts", icon: Percent },
    { id: "repeat-customers", label: "Repeat Customers", icon: Repeat },
  ];

  // Presentation-only hiding: keep the modules intact for future restoration.
  const hiddenAdminTabs = ["qrcodes", "discounts", "repeat-customers"];
  const navItems = allNavItems
    .filter(item => !hiddenAdminTabs.includes(item.id))
    // Operational, inventory and vendor expenses are Local-plan only (plus Demo Mode), like the Expenses tab.
    .filter(item => !["operational-expenses", "inventory-expenses", "vendors", "pnl", "balance-sheet", "gst-reports"].includes(item.id) || isLocal || isDemoSession())
    .filter(item => !(isLocal && LOCAL_HIDDEN_TABS.includes(item.id)))
    .map(item => ({
      ...item,
      locked: !isPro && PRO_ONLY_TABS.includes(item.id) && !(isLocal && item.id === "customers"),
    }));

  useEffect(() => {
    const loadStore = async () => {
      const stored = localStorage.getItem("currentStore");
      if (stored) {
        const store = JSON.parse(stored);
        // Fetch full store data including created_at and status
        const { data: fullStore } = await cq(ck(store.id, "staff:store"), () => supabase
          .from("medico_stores")
          .select("id, name, created_at, operations_display_enabled, status, require_customer_details, cash_counters_enabled")
          .eq("id", store.id)
          .single(), { fresh: true, offlineOnlyFallback: true });
        
        if (fullStore) {
          // If store is frozen, only keep it frozen when the main plan is expired.
          // Expired add-ons must never freeze the store.
          if (fullStore.status === "frozen") {
            const activeMainSubscription = await activateStoreIfMainPlanActive(fullStore.id);
            if (activeMainSubscription) {
              fullStore.status = "active";
            } else {
            // Keep store in localStorage so subscription page can access it
            localStorage.setItem("currentStore", JSON.stringify({
              id: fullStore.id,
              name: fullStore.name,
              created_at: fullStore.created_at,
            }));
            navigate("/subscription");
            return;
            }
          }
          // Seed local-routing context: every operational supabase.from(...) call
          // in store screens uses this store id to decide cloud vs IndexedDB.
          setCurrentLocalStoreId(fullStore.id);
          if (isOnlineNow()) await refreshStorageMode(fullStore.id);
          setStoreData({ id: fullStore.id, name: fullStore.name, created_at: fullStore.created_at });
          setCustomerDetailsEnabled((fullStore as any).require_customer_details || false);
          setCashCountersEnabled((fullStore as any).cash_counters_enabled || false);
        } else {
          // Store not found
          localStorage.removeItem("currentStore");
          navigate("/admin/login");
        }
      } else {
        navigate("/admin/login");
      }
    };
    loadStore();
  }, [navigate]);

  // Linked branches for the Unique Items branch filter (salezy_ tables only)
  useEffect(() => {
    if (!storeData?.id) return;
    if (!hasFeature("Multi-Store Management")) { setLinkedBranches([]); return; }
    (async () => {
      const { data: links } = await supabase
        .from("medico_linked_stores")
        .select("linked_store_id")
        .eq("primary_store_id", storeData.id);
      const ids = (links || []).map((l: any) => l.linked_store_id).filter(Boolean);
      if (ids.length === 0) { setLinkedBranches([]); return; }
      const { data: stores } = await supabase.from("medico_stores").select("id, name").in("id", ids);
      setLinkedBranches((stores || []).map((s: any) => ({ storeId: s.id, label: s.name, prefix: "salezy" })));
    })();
  }, [storeData?.id, tier, tierLoading]);

  // Fetch pending order count
  useEffect(() => {
    if (!storeData?.id) return;

    const fetchPendingCount = async () => {
      const today = new Date().toISOString().split('T')[0];
      const { count } = await supabase
        .from("medico_orders")
        .select("*", { count: "exact", head: true })
        .eq("store_id", storeData.id)
        .eq("status", "pending")
        .gte("created_at", `${today}T00:00:00`);
      
      setPendingOrderCount(count || 0);
    };

    fetchPendingCount();

    // Subscribe to order changes
    const channel = supabase
      .channel('pending-orders-count')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'medico_orders',
        filter: `store_id=eq.${storeData.id}`
      }, (payload) => {
        fetchPendingCount();
        if (payload.eventType === 'INSERT' && activeTabRef.current !== 'orders') {
          setNewOrderAlertCount((c) => c + 1);
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeData?.id]);

  // Real-time listener for store status changes (e.g., frozen by super admin)
  useEffect(() => {
    if (!storeData?.id) return;

    const channel = supabase
      .channel('store-status-watch')
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'medico_stores',
        filter: `id=eq.${storeData.id}`
      }, async (payload) => {
        const newStatus = (payload.new as any)?.status;
        if (newStatus === 'frozen') {
          const activeMainSubscription = await activateStoreIfMainPlanActive(storeData.id);
          if (activeMainSubscription) return;
          navigate("/subscription");
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeData?.id, navigate, toast]);
  // Track this device's login; sign out if removed from another device
  useEffect(() => {
    if (!storeData?.id || isDemoSession()) return;
    const id = storeData.id;
    const kick = () => {
      clearOrderStaffToken(id, "admin");
      clearSessionToken();
      localStorage.removeItem("currentStore");
      setCurrentLocalStoreId(null);
      toast({ title: "Signed out", description: "This device's access was removed.", variant: "destructive" });
      navigate("/admin/login");
    };
    const check = async (action: string) => {
      if (!isOnlineNow()) return;
      try {
        const r = await callSessions(action, id, action === "register" ? { device_name: describeDevice() } : {});
        if (r?.revoked) kick();
      } catch { /* network issue: try again later */ }
    };
    check("register");
    const t = setInterval(() => check("check"), 30000);
    return () => clearInterval(t);
  }, [storeData?.id, navigate, toast]);

  const handleLogout = () => {
    if (storeData?.id) clearOrderStaffToken(storeData.id, "admin");
    localStorage.removeItem("currentStore");
    clearSessionToken();
    setCurrentLocalStoreId(null);
    toast({ title: "Logged out successfully" });
    navigate("/admin/login");
  };

  const handleNavClick = (id: string) => {
    setActiveTab(id);
    setMobileCatalogOpen(false);
  };

  // Keep the same mounted notification panel, even when a banner or delayed
  // page load moves the heading. Only its position and reserved space change.
  useLayoutEffect(() => {
    const shell = contentShell;
    if (!shell || isLocal) return;
    const actions = statusActionsRef.current;
    if (!actions) {
      // Tabs without status actions (e.g. My Softwares): clear any reserved
      // space left over from the previous tab so headers span full width.
      shell.removeAttribute("data-admin-aligned");
      shell.style.removeProperty("--admin-status-space");
      return;
    }
    let frame = 0;
    const align = () => {
      const header = shell.querySelector<HTMLElement>("[data-admin-page-header]");
      shell.toggleAttribute("data-admin-aligned", Boolean(header));
      shell.style.setProperty("--admin-status-space", `${actions.offsetWidth + 16}px`);
      actions.style.top = header ? `${header.getBoundingClientRect().top - shell.getBoundingClientRect().top}px` : "0px";
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(align);
    };
    align();
    const resize = new ResizeObserver(schedule);
    resize.observe(shell);
    resize.observe(actions);
    const mutations = new MutationObserver(schedule);
    mutations.observe(shell, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, [contentShell, activeTab, storeData?.id, tierLoading, isLocal, isOnHold]);

  if (!storeData || tierLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const renderContent = () => {
    if (!tier) return <p className="text-muted-foreground">An active subscription is required to use store features.</p>;
    if ((activeTab === "cashcounters" && counterLimit === 0) ||
        (isLocal && LOCAL_HIDDEN_TABS.includes(activeTab)) ||
        (!isPro && ["repeat-customers"].includes(activeTab))) {
      return <p className="text-muted-foreground">This feature is not included in your subscription plan.</p>;
    }
    switch (activeTab) {
      case "dashboard":
        return <StoreDashboard storeId={storeData.id} storeName={storeData.name} />;
      case "analytics":
        return (
          <div className="space-y-4">
            <div data-admin-page-header>
              <h2 className="text-xl font-bold">Analytics</h2>
              <p className="text-sm text-muted-foreground">Track your store performance and insights</p>
            </div>
            <StoreAnalytics storeId={storeData.id} />
          </div>
        );
      case "pos":
        return (
          <div className="space-y-4">
            <div data-admin-page-header className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-xl font-bold">POS Billing</h2>
                <p className="text-sm text-muted-foreground">Create and manage bills from the counter</p>
              </div>
              <POSKeyboardShortcutsHelp />
            </div>
            <POSBilling storeId={storeData.id} counterName={activeCounterName} />
          </div>
        );
      case "orders":
        return <OrderManagement storeId={storeData.id} />;
      case "qrcodes":
        return <QRCodeManager storeId={storeData.id} />;
      case "inventory":
        return <InventoryManagement storeId={storeData.id} />;
      case "unique-items":
        return <UniqueItemsList storeId={storeData.id} branches={linkedBranches} />;
      case "customers":
        return <CustomerManagement storeId={storeData.id} />;
      case "discounts":
        return <DiscountsReport storeId={storeData.id} />;
      case "repeat-customers":
        return <RepeatCustomersReport storeId={storeData.id} />;
      case "cashregister":
        return <CashRegisterReport storeId={storeData.id} onOpenPOSForCounter={(counterName) => { setActiveCounterName(counterName); setActiveTab("pos"); }} defaultTab="register" hideTabs={["counters", "analytics"]} />;
      case "cashcounters":
        return <CashRegisterReport storeId={storeData.id} onOpenPOSForCounter={(counterName) => { setActiveCounterName(counterName); setActiveTab("pos"); }} defaultTab="counters" hideTabs={["register"]} isPro={isPro} />;
      case "operational-expenses":
        return <ExpensesOperational storeId={storeData.id} />;
      case "inventory-expenses":
        return <ExpensesInventory storeId={storeData.id} />;
      case "vendors":
        return <ExpensesVendors storeId={storeData.id} />;
      case "pnl":
        return <PnlStatement storeId={storeData.id} />;
      case "balance-sheet":
        return <BalanceSheet storeId={storeData.id} />;
      case "gst-reports":
        return <GstReports storeId={storeData.id} />;
      case "promotions":
        return <PromotionManagement storeId={storeData.id} onNavigateToSettings={() => setActiveTab("settings")} />;
      case "softwares":
        return <SoftwareManager storeId={storeData.id} />;
      case "helpguide":
        return <HelpAndGuide storeId={storeData.id} storeName={storeData.name} />;
      case "settings":
        return <StoreSettings storeId={storeData.id} storeCreatedAt={storeData.created_at} onCustomerSettingChange={setCustomerDetailsEnabled} onCashCountersSettingChange={setCashCountersEnabled} />;
      default:
        return <StoreDashboard storeId={storeData.id} />;
    }
  };

  const SidebarContent = ({ isMobile = false }: { isMobile?: boolean }) => (
    <>
      {/* Brand Header */}
      <div className={cn("border-b border-border", sidebarCollapsed && !isMobile ? "px-1 py-3" : "px-3 py-4")}>
        <div className={cn("flex items-center", sidebarCollapsed && !isMobile ? "justify-center" : "justify-start")}>
          {(isMobile || !sidebarCollapsed) ? (
            <div className="overflow-hidden">
              <img src={salezyLogo} alt="MEDIco" className="h-12" />
            </div>
          ) : (
            <img src={pharmacySidebarLogo.url} alt="MEDIco pharmacy" className="h-14 w-14 shrink-0 object-contain" />
          )}
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 space-y-1 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isLocked = (item as any).locked;
          
          const navButton = (
            <button
              key={item.id}
              onClick={() => {
                if (isLocked) {
                  toast({ title: "Pro Feature", description: `${item.label} requires a Pro plan. Upgrade to unlock!` });
                  return;
                }
                isMobile ? handleNavClick(item.id) : setActiveTab(item.id);
              }}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors relative",
                isLocked
                  ? "text-muted-foreground/50 cursor-not-allowed"
                  : isActive 
                    ? "bg-primary/10 text-primary" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                !isMobile && sidebarCollapsed && "justify-center px-2"
              )}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {(isMobile || !sidebarCollapsed) && <span>{item.label}</span>}
              {isLocked && (isMobile || !sidebarCollapsed) && (
                <Lock className="w-3 h-3 ml-auto text-muted-foreground/50" />
              )}
              {item.id === "orders" && pendingOrderCount > 0 && !isLocked && (
                <Badge className={cn(
                  "h-5 min-w-5 px-1.5 flex items-center justify-center text-xs bg-primary text-primary-foreground",
                  newOrderAlertCount > 0 && "animate-pulse ring-2 ring-destructive/40",
                  !isMobile && sidebarCollapsed ? "absolute -top-1 -right-1" : "ml-auto"
                )}>
                  {pendingOrderCount}
                </Badge>
              )}
              {item.id === "orders" && newOrderAlertCount > 0 && !isLocked && (isMobile || !sidebarCollapsed) && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-primary animate-pulse ml-1">
                  New
                </span>
              )}
            </button>
          );

          if (!isMobile && sidebarCollapsed) {
            return (
              <Tooltip key={item.id}>
                <TooltipTrigger asChild>
                  {navButton}
                </TooltipTrigger>
                <TooltipContent side="right">
                  {item.label}
                </TooltipContent>
              </Tooltip>
            );
          }

          return navButton;
        })}
      </nav>

      {/* Footer with Theme & Logout */}
      <div className={cn(
        "px-3 py-2 border-t border-border space-y-1",
        !isMobile && sidebarCollapsed && "px-2 py-1.5"
      )}>
        {!isMobile && sidebarCollapsed ? (
          <>
            <div className="flex justify-center">
              <ThemeToggle />
            </div>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="icon"
                  className="w-full h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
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
            <div className="flex items-center justify-between px-1 h-7">
              <span className="text-xs text-muted-foreground">Theme</span>
              <ThemeToggle />
            </div>
            <Button 
              variant="ghost" 
              size="sm"
              className="w-full h-8 justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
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
    <LocalDesktopGate storeId={storeData.id} isLocal={isLocal}>
    <SubscriptionGate 
      storeId={storeData.id} 
      storeName={storeData.name}
      storeCreatedAt={storeData.created_at || new Date().toISOString()}
    >
      <div className="min-h-screen bg-background">
        {/* Real-time Order Notifications */}
        <OrderNotification 
          storeId={storeData.id} 
          onNavigateToOrders={() => setActiveTab("orders")}
        />

        {/* Mobile Header */}
        <div className="lg:hidden fixed top-0 left-0 right-0 h-20 bg-card border-b border-border flex items-center justify-between px-4 z-50">
          <div className="flex items-center gap-3">
            <img src={salezyLogo} alt="MEDIco" className="h-12" />
          </div>
          <Sheet open={mobileCatalogOpen} onOpenChange={setMobileCatalogOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu">
                {mobileCatalogOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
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
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3 w-3" />
            ) : (
              <ChevronLeft className="h-3 w-3" />
            )}
          </Button>

          <SidebarContent />
        </aside>

        {/* Main Content - with left margin for fixed sidebar */}
        <main className={cn(
          "min-h-screen min-w-0 pt-20 lg:pt-0 transition-all duration-300",
          sidebarCollapsed ? "lg:ml-16" : "lg:ml-56"
        )}>
          <div className={cn("min-w-0 px-3 pt-0 pb-24 sm:px-5 sm:pb-24 lg:px-6", activeTab === "pos" || activeTab === "dashboard" ? "lg:pb-6" : "lg:pb-24")}>
            <div ref={setContentShell} className={cn("relative min-w-0", !isLocal && "admin-status-shell")}>
            {!isLocal && activeTab !== "softwares" && <div ref={statusActionsRef} className="admin-status-actions absolute right-0 top-0 flex max-w-56 sm:max-w-60 justify-end items-center gap-1"><DeletionRequestsBell storeId={storeData.id} /><SyncStatusChip /></div>}
            {isOnHold && activeTab !== "settings" ? (
              <StoreHoldOverlay
                variant="panel"
                storeName={storeData.name}
                holdStartedAt={holdStartedAt}
              />
            ) : (
              renderContent()
            )}
            </div>
          </div>
        </main>

        {/* Floating Assistant Button */}
        <Sheet open={assistantOpen} onOpenChange={setAssistantOpen}>
          <SheetTrigger asChild>
            <button
              className={cn(
                "fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center transition-all hover:scale-105 hover:shadow-xl",
                assistantOpen && "scale-0 opacity-0"
              )}
              aria-label="Open Assistant"
            >
              <img src="/subida-cabc1f53.png" alt="Assistant logo" className="w-8 h-8 max-w-full object-contain" />
            </button>
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:w-[440px] p-0 flex flex-col">
            <div className="flex-1 overflow-hidden p-4">
              <StoreAssistant storeId={storeData.id} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </SubscriptionGate>
    </LocalDesktopGate>
  );
};

export default AdminDashboard;
