import { useState, useEffect } from "react";
import { CreditCard, Check, Clock, AlertTriangle, Gift, Search, Calendar, Store as StoreIcon, Crown, History, ChevronDown, ChevronUp, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format, addMonths, differenceInDays } from "date-fns";
import { syncStoreById, syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";

interface StoreSubscription {
  id: string;
  store_id: string;
  plan_type: string;
  amount: number;
  start_date: string;
  end_date: string | null;
  payment_status: string;
  upi_transaction_id: string | null;
  store?: {
    name: string;
    owner_name: string;
    email: string;
  };
  source?: "local" | "synced";
  product_slug?: string;
}

interface Store {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  created_at: string;
  source?: "local" | "synced";
  product_slug?: string;
}

import { ALL_PLANS, FREE_TRIAL_MONTHS, getTierFromPlanType } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";

// All plans including free trial for assignment
const SUBSCRIPTION_PLANS = [
  { 
    id: "starter_3", 
    name: "Free Trial (Starter)", 
    duration: FREE_TRIAL_MONTHS, 
    price: 0, 
    perMonth: 0,
    savings: null,
    description: "First 3 months free",
    isTrial: true,
    tier: "starter" as const,
  },
  ...ALL_PLANS.map(p => ({ ...p, description: `${p.name} - ${p.duration}mo`, isTrial: false })),
];

const SubscriptionManagement = () => {
  const { toast } = useToast();
  const { starterPlans, growthPlans, proPlans, allPlans } = useDbPlans();
  const [subscriptions, setSubscriptions] = useState<StoreSubscription[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<string>("");
  const [changePlanConfirm, setChangePlanConfirm] = useState<{ storeId: string; storeName: string; newPlanId: string } | null>(null);
  const [extendConfirm, setExtendConfirm] = useState<{ storeId: string; storeName: string; planId: string; planName: string; planPrice: number; planDuration: number } | null>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setIsLoading(true);

    const [
      { data: storesData },
      { data: subsData },
      { data: syncedStoresData },
      { data: syncedSubsData },
    ] = await Promise.all([
      supabase
        .from("stores")
        .select("id, name, owner_name, email, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("store_subscriptions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_stores" as any)
        .select("external_store_id, name, owner_name, email, created_at, synced_at, product_slug")
        .order("synced_at", { ascending: false }),
      supabase
        .from("synced_subscriptions" as any)
        .select("external_subscription_id, external_store_id, store_name, plan_type, amount, payment_status, start_date, end_date, created_at, synced_at, product_slug")
        .order("synced_at", { ascending: false }),
    ]);

    const localStores: Store[] = (storesData || []).map((store) => ({ ...store, source: "local" }));
    const syncedStores: Store[] = (((syncedStoresData as any[]) || []).map((store) => ({
      id: store.external_store_id || store.id,
      name: store.name || "Synced Store",
      owner_name: store.owner_name || "",
      email: store.email || "",
      created_at: store.synced_at || store.created_at,
      source: "synced" as const,
      product_slug: store.product_slug,
    })) as Store[]);

    setStores([...localStores, ...syncedStores]);

    const localStoreMap = new Map(localStores.map((store) => [store.id, store]));
    const syncedStoreMap = new Map(syncedStores.map((store) => [store.id, store]));

    const localSubscriptions: StoreSubscription[] = (subsData || []).map((sub) => ({
      ...(sub as StoreSubscription),
      source: "local",
      store: localStoreMap.get(sub.store_id),
    }));

    const syncedSubscriptions: StoreSubscription[] = (((syncedSubsData as any[]) || []).map((sub) => {
      const syncedStore = syncedStoreMap.get(sub.external_store_id || "");
      return {
        id: sub.external_subscription_id || sub.id,
        store_id: sub.external_store_id || "",
        plan_type: sub.plan_type || "",
        amount: Number(sub.amount || 0),
        start_date: sub.start_date || sub.synced_at || sub.created_at,
        end_date: sub.end_date || null,
        payment_status: sub.payment_status || "pending",
        upi_transaction_id: null,
        source: "synced" as const,
        product_slug: sub.product_slug,
        store: syncedStore
          ? {
              name: syncedStore.name,
              owner_name: syncedStore.owner_name,
              email: syncedStore.email,
            }
          : {
              name: sub.store_name || "Synced Store",
              owner_name: "",
              email: "",
            },
      };
    })) as StoreSubscription[];

    setSubscriptions([...localSubscriptions, ...syncedSubscriptions]);
    setIsLoading(false);
  };

  const getSubscriptionStatus = (sub: StoreSubscription) => {
    if (sub.payment_status === "cancelled") {
      return { status: "expired", label: "Cancelled", variant: "destructive" as const };
    }
    if (!sub.end_date) return { status: "active", label: "Active", variant: "default" as const };
    
    const endDate = new Date(sub.end_date);
    const today = new Date();
    const daysLeft = differenceInDays(endDate, today);
    
    if (daysLeft < 0) {
      return { status: "expired", label: "Expired", variant: "destructive" as const };
    } else if (daysLeft <= 7) {
      return { status: "expiring", label: `${daysLeft} days left`, variant: "secondary" as const };
    }
    return { status: "active", label: "Active", variant: "default" as const };
  };

  const getStoreSubscription = (storeId: string) => {
    const storeSubs = subscriptions.filter(s => s.store_id === storeId);
    if (storeSubs.length === 0) return null;
    
    // Get the most recent active subscription (must be completed/paid, not cancelled)
    const activeSub = storeSubs.find(s => {
      if (s.payment_status === "cancelled") return false;
      if (s.payment_status !== "completed" && s.payment_status !== "paid") return false;
      if (!s.end_date) return true;
      return new Date(s.end_date) > new Date();
    });
    
    return activeSub || storeSubs[0];
  };

  const handleAssignSubscription = async () => {
    if (!selectedStore || !selectedPlan) return;

    // Parse the combined value (e.g., "3_months-0" for free trial)
    const [planId, priceStr] = selectedPlan.split('-');
    const price = parseInt(priceStr, 10);
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId && p.price === price);
    if (!plan) return;

    const startDate = new Date();
    const endDate = addMonths(startDate, plan.duration);

    const { data: newSubscription, error } = await supabase
      .from("store_subscriptions")
      .insert({
        store_id: selectedStore.id,
        plan_type: plan.id,
        amount: plan.price,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        payment_status: "completed",
      })
      .select("id")
      .single();

    if (error) {
      toast({
        title: "Error assigning subscription",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    // Auto-activate the store when a plan is assigned
    await supabase
      .from("stores")
      .update({ status: "active" })
      .eq("id", selectedStore.id);

    if (newSubscription?.id) {
      void syncSubscriptionAndTransactionById("head-admin", newSubscription.id);
    }
    void syncStoreById("head-admin", selectedStore.id);

    toast({
      title: "Subscription assigned!",
      description: `${plan.name} plan assigned to ${selectedStore.name}. Store is now active.`,
    });

    setAssignDialogOpen(false);
    setSelectedStore(null);
    setSelectedPlan("");
    fetchData();
  };

  const handleChangePlan = async (storeId: string, storeName: string, newPlanId: string) => {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === newPlanId);
    if (!plan) return;

    const currentSub = getStoreSubscription(storeId);
    if (!currentSub) return;

    const { data: updatedSubscription, error } = await supabase
      .from("store_subscriptions")
      .update({ 
        plan_type: plan.id, 
        amount: plan.price,
        updated_at: new Date().toISOString(),
      })
      .eq("id", currentSub.id)
      .select("id")
      .single();

    if (error) {
      toast({ title: "Error changing plan", description: error.message, variant: "destructive" });
      return;
    }

    if (updatedSubscription?.id) {
      void syncSubscriptionAndTransactionById("head-admin", updatedSubscription.id);
    }

    toast({ title: "Plan changed!", description: `${storeName} is now on ${plan.name} (${plan.duration}mo).` });
    fetchData();
  };

  const handleRemoveSubscription = async (storeId: string, storeName: string) => {
    // Cancel ALL active/completed subscriptions for this store
    const { data: cancelledSubscriptions, error: subError } = await supabase
      .from("store_subscriptions")
      .update({ end_date: new Date().toISOString(), payment_status: "cancelled" })
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid", "pending"])
      .select("id");

    if (subError) {
      toast({ title: "Error removing subscription", description: subError.message, variant: "destructive" });
      return;
    }

    // Freeze the store immediately after cancelling subscription
    const { error: storeError } = await supabase
      .from("stores")
      .update({ status: "frozen" })
      .eq("id", storeId);

    if (storeError) {
      toast({ title: "Error freezing store", description: storeError.message, variant: "destructive" });
      return;
    }

    cancelledSubscriptions?.forEach((subscription) => {
      void syncSubscriptionAndTransactionById("head-admin", subscription.id);
    });
    void syncStoreById("head-admin", storeId);

    toast({ title: "Subscription removed", description: `${storeName} has been frozen.` });
    fetchData();
  };

  const handleExtendSubscription = async (storeId: string, planId: string) => {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId);
    if (!plan) return;

    const currentSub = getStoreSubscription(storeId);
    const startDate = currentSub?.end_date ? new Date(currentSub.end_date) : new Date();
    const endDate = addMonths(startDate, plan.duration);

    const { data: newSubscription, error } = await supabase
      .from("store_subscriptions")
      .insert({
        store_id: storeId,
        plan_type: plan.id,
        amount: plan.price,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        payment_status: "paid",
      })
      .select("id")
      .single();

    if (error) {
      toast({
        title: "Error extending subscription",
        description: error.message,
        variant: "destructive",
      });
      return;
    }

    // Auto-activate the store when plan is extended/renewed
    await supabase
      .from("stores")
      .update({ status: "active" })
      .eq("id", storeId);

    if (newSubscription?.id) {
      void syncSubscriptionAndTransactionById("head-admin", newSubscription.id);
    }
    void syncStoreById("head-admin", storeId);

    toast({ title: "Subscription extended!", description: "Store is now active." });
    fetchData();
  };

  const filteredStores = stores.filter(store => {
    const matchesSearch = 
      store.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      store.owner_name.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (statusFilter === "all") return matchesSearch;
    
    const sub = getStoreSubscription(store.id);
    if (statusFilter === "active") return matchesSearch && sub && getSubscriptionStatus(sub).status === "active";
    if (statusFilter === "expired") return matchesSearch && (!sub || getSubscriptionStatus(sub).status === "expired");
    if (statusFilter === "expiring") return matchesSearch && sub && getSubscriptionStatus(sub).status === "expiring";
    
    return matchesSearch;
  });

  // Stats - account for free trial period when no subscription exists
  const getStoreEffectiveStatus = (store: Store) => {
    const sub = getStoreSubscription(store.id);
    if (sub) return getSubscriptionStatus(sub).status;
    // No subscription - check if still within free trial
    const freeTrialEnd = addMonths(new Date(store.created_at), FREE_TRIAL_MONTHS);
    return new Date() < freeTrialEnd ? "active" : "expired";
  };

  const activeCount = stores.filter(s => getStoreEffectiveStatus(s) === "active").length;
  const expiredCount = stores.filter(s => getStoreEffectiveStatus(s) === "expired").length;
  const expiringCount = stores.filter(s => getStoreEffectiveStatus(s) === "expiring").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Subscription Management</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage store subscriptions and renewals
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Total Stores</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stores.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Check className="w-4 h-4 text-green-500" /> Active
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-500">{activeCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-yellow-500" /> Expiring Soon
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-500">{expiringCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-500" /> Expired/None
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-500">{expiredCount}</div>
          </CardContent>
        </Card>
      </div>

      {/* Subscription Plans Overview - Only display 3 paid plans */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5" />
            Subscription Plans
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Starter */}
            <div>
              <h4 className="font-semibold mb-3">🟢 Starter</h4>
              <div className="space-y-2">
                {starterPlans.map(plan => (
                  <div key={plan.id} className="p-3 rounded-lg border bg-muted/50 flex justify-between items-center">
                    <div>
                      <span className="font-medium">{plan.duration} months</span>
                      <span className="text-xs text-muted-foreground ml-2">₹{plan.perMonth}/mo</span>
                    </div>
                    <span className="font-bold">₹{plan.price.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Growth */}
            <div>
              <h4 className="font-semibold mb-3">🟠 Growth</h4>
              <div className="space-y-2">
                {growthPlans.map(plan => (
                  <div key={plan.id} className={`p-3 rounded-lg border flex justify-between items-center ${plan.popular ? 'border-amber-500 bg-amber-500/5' : 'bg-muted/50'}`}>
                    <div>
                      <span className="font-medium">{plan.duration} months</span>
                      <span className="text-xs text-muted-foreground ml-2">₹{plan.perMonth}/mo</span>
                    </div>
                    <span className="font-bold">₹{plan.price.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
            {/* Pro */}
            <div>
              <h4 className="font-semibold mb-3 flex items-center gap-2">🟣 Pro <Badge className="bg-primary text-primary-foreground text-xs">Recommended</Badge></h4>
              <div className="space-y-2">
                {proPlans.map(plan => (
                  <div key={plan.id} className={`p-3 rounded-lg border flex justify-between items-center ${plan.popular ? 'border-primary bg-primary/5' : 'bg-muted/50'}`}>
                    <div>
                      <span className="font-medium">{plan.duration} months</span>
                      <span className="text-xs text-muted-foreground ml-2">₹{plan.perMonth}/mo</span>
                    </div>
                    <span className="font-bold">₹{plan.price.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search stores..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Filter by status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stores</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="expiring">Expiring Soon</SelectItem>
            <SelectItem value="expired">Expired/None</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Stores List */}
      <div className="space-y-3">
        {isLoading ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">Loading...</CardContent>
          </Card>
        ) : filteredStores.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">No stores found</CardContent>
          </Card>
        ) : (
          filteredStores.map(store => {
            const sub = getStoreSubscription(store.id);
            const subStatus = sub ? getSubscriptionStatus(sub) : null;
            const plan = sub ? SUBSCRIPTION_PLANS.find(p => p.id === sub.plan_type) : null;
            const storeCreatedDate = new Date(store.created_at);
            const freeTrialEnd = addMonths(storeCreatedDate, FREE_TRIAL_MONTHS);
            const isWithinFreeTrial = new Date() < freeTrialEnd;
            const storeSubscriptions = subscriptions.filter(s => s.store_id === store.id);
            const isActive = subStatus?.status === "active";

            return (
              <Card key={store.id} className="overflow-hidden transition-shadow hover:shadow-md">
                <CardContent className="p-0">
                  <div className="flex flex-col md:flex-row">
                    {/* Left accent bar */}
                    <div className={`w-full md:w-1.5 h-1.5 md:h-auto shrink-0 ${
                      isActive ? "bg-green-500" : 
                      subStatus?.status === "expiring" ? "bg-yellow-500" : 
                      isWithinFreeTrial && !sub ? "bg-emerald-400" : "bg-destructive"
                    }`} />

                    {/* Main content */}
                    <div className="flex-1 p-4 md:p-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        {/* Store info */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                            <StoreIcon className="w-5 h-5 text-primary" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-semibold text-base truncate">{store.name}</h3>
                              {store.product_slug && <Badge variant="outline" className="text-[10px] px-1.5 py-0">{store.product_slug}</Badge>}
                              {isWithinFreeTrial && !sub && (
                                <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-500 text-[10px] px-1.5 py-0">
                                  <Gift className="w-3 h-3 mr-0.5" /> Trial
                                </Badge>
                              )}
                            </div>
                            <p className="text-sm text-muted-foreground truncate">{store.owner_name} · {store.email}</p>
                          </div>
                        </div>

                        {/* Status badge */}
                        <div className="flex items-center gap-2 shrink-0">
                          {subStatus ? (
                            <Badge variant={subStatus.variant} className={`text-xs ${
                              subStatus.status === "active" ? "bg-green-500/15 text-green-500 border-green-500/30" : ""
                            }`}>{subStatus.label}</Badge>
                          ) : isWithinFreeTrial ? (
                            <Badge variant="secondary" className="bg-emerald-500/15 text-emerald-500 text-xs">In Free Trial</Badge>
                          ) : (
                            <Badge variant="destructive" className="text-xs">Expired</Badge>
                          )}
                        </div>
                      </div>

                      {/* Details row */}
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Created {format(storeCreatedDate, "dd MMM yyyy")}
                        </span>
                        <span>Trial ends {format(freeTrialEnd, "dd MMM yyyy")}</span>
                        {plan && (
                          <span className="flex items-center gap-1">
                            <CreditCard className="w-3 h-3" />
                            {plan.name} Plan
                          </span>
                        )}
                        {!plan && <span>No Plan</span>}
                        {sub?.end_date && (
                          <span>Expires {format(new Date(sub.end_date), "dd MMM yyyy")}</span>
                        )}
                      </div>

                      {/* Actions row */}
                      <div className="mt-3 pt-3 border-t border-border/50 flex items-center gap-2 flex-wrap">
                        {store.source === "synced" ? (
                          <Badge variant="outline" className="text-xs">Read-only synced subscription</Badge>
                        ) : (
                          <>
                            <Select 
                              onValueChange={(value) => {
                                const [planId, priceStr] = value.split('-');
                                const price = parseInt(priceStr, 10);
                                const selPlan = SUBSCRIPTION_PLANS.find(p => p.id === planId && p.price === price);
                                if (!selPlan) return;
                                if (sub) {
                                  setExtendConfirm({
                                    storeId: store.id,
                                    storeName: store.name,
                                    planId: selPlan.id,
                                    planName: selPlan.name,
                                    planPrice: selPlan.price,
                                    planDuration: selPlan.duration,
                                  });
                                } else {
                                  setSelectedStore(store);
                                  setSelectedPlan(`${selPlan.id}-${selPlan.price}`);
                                  setAssignDialogOpen(true);
                                }
                              }}
                            >
                              <SelectTrigger className="w-[160px] h-8 text-xs">
                                <SelectValue placeholder={sub ? `${plan?.name || 'Current'} - ₹${plan?.price || sub.amount}` : "Assign Plan"} />
                              </SelectTrigger>
                              <SelectContent>
                                {SUBSCRIPTION_PLANS.filter(p => !sub || !('isTrial' in p && p.isTrial)).map(selPlan => (
                                  <SelectItem key={`${selPlan.id}-${selPlan.name}`} value={`${selPlan.id}-${selPlan.price}`}>
                                    {selPlan.name} - ₹{selPlan.price}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>

                            {sub && isActive && (
                              <Select 
                                onValueChange={(value) => {
                                  setChangePlanConfirm({ storeId: store.id, storeName: store.name, newPlanId: value });
                                }}
                              >
                                <SelectTrigger className="w-[160px] h-8 text-xs">
                                  <SelectValue placeholder="Change Plan" />
                                </SelectTrigger>
                                <SelectContent>
                                  {ALL_PLANS.filter(p => p.id !== sub.plan_type).map(p => (
                                    <SelectItem key={p.id} value={p.id}>
                                      {p.tier === "pro" ? "🟣" : "🟢"} {p.name} - {p.duration}mo (₹{p.price.toLocaleString()})
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            )}

                            {storeSubscriptions.length > 0 && (
                              <Dialog>
                                <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                                  <DialogTrigger>
                                    <History className="w-3.5 h-3.5 mr-1" /> History
                                  </DialogTrigger>
                                </Button>
                                <DialogContent className="max-w-md">
                                  <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2">
                                      <History className="w-5 h-5" />
                                      Subscription History - {store.name}
                                    </DialogTitle>
                                  </DialogHeader>
                                  <div className="space-y-3 max-h-[400px] overflow-y-auto">
                                    {storeSubscriptions.map((s) => {
                                      const sPlan = SUBSCRIPTION_PLANS.find(p => p.id === s.plan_type);
                                      const sStatus = getSubscriptionStatus(s);
                                      return (
                                        <div key={s.id} className="p-3 border rounded-lg">
                                          <div className="flex justify-between items-center mb-2">
                                            <Badge variant="outline">{sPlan?.name || s.plan_type}</Badge>
                                            <Badge variant={sStatus.variant}>{sStatus.label}</Badge>
                                          </div>
                                          <div className="text-sm text-muted-foreground space-y-1">
                                            <p>Amount: ₹{s.amount.toLocaleString()}</p>
                                            <p>Start: {format(new Date(s.start_date), "dd MMM yyyy")}</p>
                                            {s.end_date && <p>End: {format(new Date(s.end_date), "dd MMM yyyy")}</p>}
                                            <p>Payment: {s.payment_status}</p>
                                            {s.upi_transaction_id && <p>UPI ID: {s.upi_transaction_id}</p>}
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </DialogContent>
                              </Dialog>
                            )}

                            {isActive && (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="destructive" size="sm" className="h-8 text-xs ml-auto">
                                    <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remove Subscription?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will immediately cancel the active subscription for <strong>{store.name}</strong> and freeze the store.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction
                                      className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                      onClick={() => handleRemoveSubscription(store.id, store.name)}
                                    >
                                      Yes, Remove
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Assign Subscription Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Subscription</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {(() => {
              const [planId, priceStr] = (selectedPlan || "").split('-');
              const price = parseInt(priceStr, 10);
              const plan = SUBSCRIPTION_PLANS.find(p => p.id === planId && p.price === price);
              return (
                <p>
                  Assign <strong>{plan?.name}</strong> plan to{" "}
                  <strong>{selectedStore?.name}</strong>?
                </p>
              );
            })()}
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={handleAssignSubscription}>
                Confirm
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Change Plan Confirmation Dialog */}
      <AlertDialog open={!!changePlanConfirm} onOpenChange={(open) => !open && setChangePlanConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Subscription Plan?</AlertDialogTitle>
            <AlertDialogDescription>
              {(() => {
                const newPlan = ALL_PLANS.find(p => p.id === changePlanConfirm?.newPlanId);
                return (
                  <>
                    Are you sure you want to change the plan for <strong>{changePlanConfirm?.storeName}</strong> to{" "}
                    <strong>{newPlan?.name} ({newPlan?.duration} months - ₹{newPlan?.price.toLocaleString()})</strong>?
                  </>
                );
              })()}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (changePlanConfirm) {
                  handleChangePlan(changePlanConfirm.storeId, changePlanConfirm.storeName, changePlanConfirm.newPlanId);
                  setChangePlanConfirm(null);
                }
              }}
            >
              Yes, Change Plan
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Extend/Renew Subscription Confirmation Dialog */}
      <AlertDialog open={!!extendConfirm} onOpenChange={(open) => !open && setExtendConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Extend/Renew Subscription?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to extend/renew the subscription for <strong>{extendConfirm?.storeName}</strong> with{" "}
              <strong>{extendConfirm?.planName} ({extendConfirm?.planDuration} months - ₹{extendConfirm?.planPrice?.toLocaleString()})</strong>?
              <br /><br />
              This will add a new subscription period starting from the current end date.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (extendConfirm) {
                  handleExtendSubscription(extendConfirm.storeId, extendConfirm.planId);
                  setExtendConfirm(null);
                }
              }}
            >
              Yes, Extend Subscription
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default SubscriptionManagement;
