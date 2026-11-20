import { cq, ck } from "@/lib/offline/cached-query";
import { isOnlineNow } from "@/lib/offline/connectivity";
import { useOfflineStore } from "@/hooks/useOfflineStore";
import { SyncStatusChip } from "@/components/offline/SyncStatusChip";
import { useState, useEffect, useRef } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { getOrderStaffToken, issueOrderStaffSession } from "@/lib/order-staff-session";
import { isDemoMode } from "@/lib/demo-supabase";
import { CounterCashRegister } from "@/components/counter/CounterCashRegister";
import { CounterPendingPayments } from "@/components/counter/CounterPendingPayments";
import { POSBilling } from "@/components/store/POSBilling";
import { POSKeyboardShortcutsHelp } from "@/components/store/POSKeyboardShortcutsHelp";
import { CounterOrdersTab } from "@/components/counter/CounterOrdersTab";
import { CounterAnalytics } from "@/components/counter/CounterAnalytics";
import { CashHistoryReport } from "@/components/store/CashHistoryReport";
import { CustomerManagement } from "@/components/store/CustomerManagement";
import { OrderNotification } from "@/components/store/OrderNotification";
import { Clock, ShoppingBag, ListOrdered, Lock, Users, BarChart3, Calendar } from "lucide-react";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";
import { useToast } from "@/hooks/use-toast";
import { useStoreHold } from "@/hooks/useStoreHold";
import { StoreHoldOverlay } from "@/components/shared/StoreHoldOverlay";
import { setCurrentLocalStoreId } from "@/lib/current-local-store";
import { refreshStorageMode } from "@/lib/storage-mode";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { applyCounterManifest, COUNTER_ICON_URL } from "@/lib/counter-pwa";
import { CounterInstallButton } from "@/components/counter/CounterInstallButton";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Menu, Bot } from "lucide-react";
import { StoreAssistant } from "@/components/store/StoreAssistant";
import { cn } from "@/lib/utils";
import { getPermittedCounters } from "@/lib/plan-entitlements";

const EmployeeCashCounter = () => {
  const { storeId, counterName } = useParams<{ storeId: string; counterName: string }>();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const { isPro, counterLimit, isLoading: tierLoading } = useSubscriptionTier(storeId || null);
  const [counterAllowed, setCounterAllowed] = useState(false);
  const [checkingCounter, setCheckingCounter] = useState(true);
  const { isOnHold, holdStartedAt } = useStoreHold(storeId);
  const decodedCounterName = counterName || "Counter 1";
  const { toast } = useToast();
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);

  const [storeName, setStoreName] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState("register");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useEffect(() => {
    if (!storeId) return;
    return applyCounterManifest({ storeId, counterName: decodedCounterName, storeName });
  }, [storeId, decodedCounterName, storeName]);
  const [newOrderAlertCount, setNewOrderAlertCount] = useState(0);
  const activeTabRef = useRef(activeTab);

  useEffect(() => {
    activeTabRef.current = activeTab;
    if (activeTab === "orders") setNewOrderAlertCount(0);
  }, [activeTab]);

  // Realtime subscription: bump alert badge on the Orders tab when a new
  // order arrives while the user is on a different tab.
  useEffect(() => {
    if (!storeId) return;
    const channel = supabase
      .channel(`counter-new-order-alert-${storeId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "medico_orders", filter: `store_id=eq.${storeId}` },
        () => {
          if (activeTabRef.current !== "orders") {
            setNewOrderAlertCount((c) => c + 1);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId]);

  // Password gate state
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  useOfflineStore(isAuthenticated && counterAllowed && !checkingAuth && !tierLoading && !isOnHold ? storeId || null : null);

  useEffect(() => {
    if (storeId) {
      loadStore();
      checkCounterPassword();
    }
  }, [storeId, decodedCounterName]);

  useEffect(() => {
    let alive = true;
    setCounterAllowed(false);
    setCheckingCounter(true);
    if (!storeId || counterLimit === 0) { setCheckingCounter(false); return; }
    void (async () => {
      const { data, error } = await cq(ck(storeId, "staff:permitted_counters"), () => supabase.from("medico_store_counters")
        .select("id, counter_name, is_active, created_at").eq("store_id", storeId).eq("is_active", true)
        .order("created_at").order("id"), { fresh: true, offlineOnlyFallback: true });
      if (alive) {
        setCounterAllowed(!error && getPermittedCounters(data || [], counterLimit).some(c => c.counter_name === decodedCounterName));
        setCheckingCounter(false);
      }
    })();
    return () => { alive = false; };
  }, [storeId, decodedCounterName, counterLimit]);

  const loadStore = async () => {
    if (!storeId) return;
    const { data: store } = await cq(ck(storeId, "staff:counter_store"), () => supabase
      .from("medico_stores")
      .select("name, logo_url")
      .eq("id", storeId)
      .single(), { fresh: true, offlineOnlyFallback: true });

    if (!store) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }
    setCurrentLocalStoreId(storeId);
    if (isOnlineNow()) await refreshStorageMode(storeId);
    setStoreName(store.name);
    setLogoUrl(store.logo_url);
    setIsLoading(false);
  };

  const checkCounterPassword = async () => {
    if (!storeId) return;
    setCheckingAuth(true);
    if (!isOnlineNow()) {
      // No password configuration/credential is cached. Only a counter already
      // authenticated in this tab may reopen offline.
      setIsAuthenticated(sessionStorage.getItem(`counter_auth_${storeId}_${decodedCounterName}`) === "true");
      setRequiresPassword(true);
      setCheckingAuth(false);
      return;
    }
    const { data } = await supabase
      .from("medico_store_counters")
      .select("password")
      .eq("store_id", storeId)
      .eq("counter_name", decodedCounterName)
      .single();

    if (data && data.password) {
      setRequiresPassword(true);
      // Check if already authenticated in this session
      const sessionKey = `counter_auth_${storeId}_${decodedCounterName}`;
      if (sessionStorage.getItem(sessionKey) === "true" && (isDemoMode() || getOrderStaffToken(storeId, "counter", decodedCounterName))) {
        setIsAuthenticated(true);
      }
    } else {
      // No password set, or counter not found in store_counters — allow access
      setIsAuthenticated(true);
      sessionStorage.setItem(`counter_auth_${storeId}_${decodedCounterName}`, "true");
    }
    setCheckingAuth(false);
  };

  const handlePasswordSubmit = async () => {
    if (!storeId || !counterAllowed || counterLimit === 0) return;
    if (!isOnlineNow()) { setPasswordError("Reconnect to sign in to this counter."); return; }
    if (!passwordInput.trim()) {
      setPasswordError("Please enter the password");
      return;
    }

    const { data } = await supabase
      .from("medico_store_counters")
      .select("password")
      .eq("store_id", storeId)
      .eq("counter_name", decodedCounterName)
      .single();

    if (data && data.password === passwordInput.trim()) {
      try { await issueOrderStaffSession(storeId, "counter", passwordInput.trim(), decodedCounterName); }
      catch { setPasswordError("Sign-in verification unavailable. Please try again."); return; }
      setIsAuthenticated(true);
      setPasswordInput("");
      setPasswordError("");
      const sessionKey = `counter_auth_${storeId}_${decodedCounterName}`;
      sessionStorage.setItem(sessionKey, "true");
      toast({ title: "Access granted!" });
    } else {
      setPasswordError("Incorrect password. Please try again.");
    }
  };

  if (isLoading || checkingAuth || tierLoading || checkingCounter) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (isOnHold) {
    return <StoreHoldOverlay storeName={storeName} holdStartedAt={holdStartedAt} />;
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <p className="text-xl font-bold text-primary">Store not found</p>
            <p className="text-muted-foreground mt-2">This link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!storeId || counterLimit === 0 || !counterAllowed) {
    return <p className="p-6 text-muted-foreground">This counter is not available under the store’s current subscription. Starter includes one active counter; Pro includes multiple counters.</p>;
  }

  // Password gate
  if (requiresPassword && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-sm w-full">
          <CardContent className="pt-6 space-y-6">
            <div className="text-center">
              <img src={COUNTER_ICON_URL} alt="MEDIco Counter" className="w-16 h-16 mx-auto mb-4" />
              <h2 className="text-xl font-bold">{storeName}</h2>
              <p className="text-sm text-muted-foreground mt-1">{decodedCounterName}</p>
              <p className="text-sm text-muted-foreground mt-3">Enter the counter password to continue</p>
            </div>

            <div className="space-y-3">
              <div className="grid gap-2">
                <Label htmlFor="counter-password">Password</Label>
                <Input
                  id="counter-password"
                  type="password"
                  placeholder="Enter counter password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handlePasswordSubmit()}
                  autoFocus
                />
                {passwordError && (
                  <p className="text-sm text-primary">{passwordError}</p>
                )}
              </div>
              <Button className="w-full" onClick={handlePasswordSubmit}>
                <Lock className="w-4 h-4 mr-2" />
                Unlock Counter
              </Button>
            </div>

            <CounterInstallButton />
            <p className="text-[10px] text-muted-foreground text-center">Powered by MEDIco</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const catalogItems = [
    { value: "register", label: "Cash Register", icon: CurrencyIcon },
    { value: "history", label: "History", icon: Calendar },
    { value: "pending", label: "Pending", icon: Clock },
    { value: "pos", label: "POS Billing", icon: ShoppingBag },
    { value: "orders", label: "Bills", icon: ListOrdered },
    { value: "customers", label: "Customers", icon: Users },
    ...(isPro ? [{ value: "analytics", label: "Analytics", icon: BarChart3 }] : []),
  ];

  const navList = (onSelect?: () => void) => (
    <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
      {catalogItems.map(item => {
        const Icon = item.icon;
        const active = activeTab === item.value;
        return (
          <Button key={item.value} variant={active ? "default" : "ghost"} className="w-full justify-start gap-3 h-10"
            onClick={() => { setActiveTab(item.value); onSelect?.(); }}>
            <Icon className="w-4 h-4 shrink-0" />
            <span className="flex-1 text-left truncate">{item.label}</span>
            {item.value === "orders" && newOrderAlertCount > 0 && !active && (
              <span className="rounded-full bg-primary text-primary-foreground px-1.5 text-xs">{newOrderAlertCount}</span>
            )}
          </Button>
        );
      })}
    </nav>
  );
  const sidebarHeader = (
    <div className="p-4 border-b border-border">
      <img src={COUNTER_ICON_URL} alt="MEDIco Counter" className="w-12 h-12 mb-2" />
      <h1 className="text-base font-bold text-primary truncate">{storeName}</h1>
      <p className="text-xs text-muted-foreground mt-0.5 truncate">{decodedCounterName}</p>
      <div className="mt-2"><SyncStatusChip /></div>
    </div>
  );
  const sidebarFooter = (
    <div className="p-3 border-t border-border flex flex-col items-center gap-2">
      <CounterInstallButton compact />
      <p className="text-[10px] text-muted-foreground">Powered by MEDIco</p>
    </div>
  );
  return (
    <div className="min-h-screen flex w-full bg-background">
      <OrderNotification storeId={storeId} onNavigateToOrders={() => setActiveTab("orders")} />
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
            <StoreAssistant storeId={storeId} />
          </div>
        </SheetContent>
      </Sheet>
      <aside className="hidden lg:flex w-[220px] min-w-[220px] bg-card border-r border-border flex-col h-screen sticky top-0">
        {sidebarHeader}
        {navList()}
        {sidebarFooter}
      </aside>
      <main className="flex-1 min-w-0 overflow-x-clip">
        <div className="lg:hidden sticky top-0 z-40 flex items-center gap-2 border-b border-border bg-card px-3 py-2">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild><Button variant="ghost" size="icon" aria-label="Open counter menu"><Menu className="w-5 h-5" /></Button></SheetTrigger>
            <SheetContent side="left" className="w-[260px] p-0 flex flex-col">
              {sidebarHeader}
              {navList(() => setMobileNavOpen(false))}
              {sidebarFooter}
            </SheetContent>
          </Sheet>
          <img src={COUNTER_ICON_URL} alt="MEDIco Counter" className="w-8 h-8 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-primary truncate">{storeName}</p>
            <p className="text-xs text-muted-foreground truncate">{decodedCounterName} · {catalogItems.find(item => item.value === activeTab)?.label}</p>
          </div>
          <SyncStatusChip />
        </div>
        {activeTab === "register" && (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-xl font-bold">Cash Register Report</h2>
              <p className="text-sm text-muted-foreground">Daily closing and payment breakdown</p>
            </div>
            <CounterCashRegister storeId={storeId} counterName={decodedCounterName} storeName={storeName} />
          </div>
        )}
        {activeTab === "history" && (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-xl font-bold">Cash History</h2>
              <p className="text-sm text-muted-foreground">Past cash register records for {decodedCounterName}</p>
            </div>
            <CashHistoryReport storeId={storeId} counterName={decodedCounterName} />
          </div>
        )}
        {activeTab === "pending" && (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-xl font-bold">Pending Payments</h2>
              <p className="text-sm text-muted-foreground">Bills awaiting payment completion</p>
            </div>
            <CounterPendingPayments storeId={storeId} counterName={decodedCounterName} />
          </div>
        )}
        {activeTab === "pos" && (
          <div className="p-4 space-y-4">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-xl font-bold">POS Billing</h2>
                <p className="text-sm text-muted-foreground">Create and manage bills from the counter</p>
              </div>
              <POSKeyboardShortcutsHelp />
            </div>
            <POSBilling storeId={storeId} counterName={decodedCounterName} hideCounterSelector />
          </div>
        )}
        {activeTab === "orders" && (
          <div className="p-4 space-y-4">
            <CounterOrdersTab storeId={storeId} counterName={decodedCounterName} />
          </div>
        )}
        {activeTab === "customers" && (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-xl font-bold">Customers</h2>
              <p className="text-sm text-muted-foreground">Manage customer profiles, dues and loyalty</p>
            </div>
            <CustomerManagement storeId={storeId} />
          </div>
        )}
        {isPro && activeTab === "analytics" && (
          <div className="p-4 space-y-4">
            <div>
              <h2 className="text-xl font-bold">Counter Analytics</h2>
              <p className="text-sm text-muted-foreground">Performance metrics for {decodedCounterName}</p>
            </div>
            <CounterAnalytics storeId={storeId} counterName={decodedCounterName} />
          </div>
        )}
      </main>
    </div>
  );
};

export default EmployeeCashCounter;
