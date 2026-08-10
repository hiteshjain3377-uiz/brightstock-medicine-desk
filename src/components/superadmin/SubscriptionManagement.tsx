import { useState, useEffect } from "react";
import { Check, Clock, AlertTriangle, Search, Calendar, Store as StoreIcon, Crown, History, ChevronDown, ChevronUp } from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ADDON_CATALOG, type AddonKey } from "@/lib/subscription-plans";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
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
import { supabase } from "@/lib/supabase";
import { format, addMonths, differenceInDays } from "date-fns";
import { syncStoreById, syncSubscriptionAndTransactionById } from "@/lib/superadmin-sync";
import { sendSubscriptionConfirmationEmail, buildPlanLabel, getPlanTierLabel } from "@/lib/subscription-email";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";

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
}

interface Store {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  created_at: string;
}

import {
  ALL_PLANS,
  FREE_TRIAL_MONTHS,
  getEffectivePlanType,
  getStorageSafePlanType,
  getTierFromSubscription,
  toLocalPlanMarker,
} from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";

// All plans including free trial for assignment (order: Local, Starter, Pro)
const FREE_TRIAL_PLAN = {
  id: "starter_3",
  name: "Free Trial (Starter)",
  duration: FREE_TRIAL_MONTHS,
  price: 0,
  perMonth: 0,
  savings: null,
  description: "First 3 months free",
  isTrial: true,
  tier: "starter" as const,
};
const SUBSCRIPTION_PLANS = [
  FREE_TRIAL_PLAN,
  ...ALL_PLANS.filter(p => p.tier === "local").map(p => ({ ...p, description: `${p.name} - ${p.duration}mo`, isTrial: false })),
  ...ALL_PLANS.filter(p => p.tier === "starter").map(p => ({ ...p, description: `${p.name} - ${p.duration}mo`, isTrial: false })),
  ...ALL_PLANS.filter(p => p.tier === "pro").map(p => ({ ...p, description: `${p.name} - ${p.duration}mo`, isTrial: false })),
];

const SubscriptionManagement = () => {
  const { toast } = useToast();
  const { starterPlans, proPlans, localPlans, allPlans } = useDbPlans();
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
  const [addonPlans, setAddonPlans] = useState<Array<{ id: string; addon_key: string; duration_months: number; price: number; is_active: boolean }>>([]);
  const [selectedAddons, setSelectedAddons] = useState<Record<string, string>>({}); // addon_key -> addon_plan_id
  const [assigningAddon, setAssigningAddon] = useState(false);
  const [assigningSubscription, setAssigningSubscription] = useState(false);
  const [activeAddons, setActiveAddons] = useState<Array<{ id: string; addon_key: string; end_date: string }>>([]);
  const [revokingAddonId, setRevokingAddonId] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
    fetchAddonPlans();
  }, []);

  useEffect(() => {
    if (assignDialogOpen && selectedStore) {
      fetchActiveAddons(selectedStore.id);
    } else {
      setActiveAddons([]);
    }
  }, [assignDialogOpen, selectedStore]);

  const fetchActiveAddons = async (storeId: string) => {
    const { data } = await supabase
      .from("SALEzy_store_addon_subscriptions" as any)
      .select("id, addon_key, end_date, payment_status")
      .eq("store_id", storeId)
      .eq("payment_status", "completed")
      .gt("end_date", new Date().toISOString());
    setActiveAddons((data as any) || []);
  };

  const handleRevokeAddon = async (id: string) => {
    setRevokingAddonId(id);
    const { error } = await supabase
      .from("SALEzy_store_addon_subscriptions" as any)
      .update({ end_date: new Date().toISOString(), payment_status: "revoked" })
      .eq("id", id);
    setRevokingAddonId(null);
    if (error) {
      toast({ title: "Error removing add-on", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Add-on removed" });
    if (selectedStore) fetchActiveAddons(selectedStore.id);
  };

  const fetchAddonPlans = async () => {
    // Only 12-month tiers are sold for add-ons. Pull the most recently updated
    // row per addon_key so price edits in HeadAdmin → Add-ons reflect here
    // immediately (and any stale duplicate rows are ignored).
    const { data } = await supabase
      .from("SALEzy_addon_plans" as any)
      .select("id, addon_key, duration_months, price, is_active, updated_at")
      .eq("is_active", true)
      .eq("duration_months", 12)
      .order("updated_at", { ascending: false });
    if (data) {
      const dedup = new Map<string, any>();
      for (const row of data as any[]) {
        if (!dedup.has(row.addon_key)) dedup.set(row.addon_key, row);
      }
      setAddonPlans(Array.from(dedup.values()));
    }
  };

  const handleAssignAddon = async () => {
    if (!selectedStore) return;
    const entries = Object.entries(selectedAddons).filter(([, planId]) => planId);
    if (entries.length === 0) return;
    setAssigningAddon(true);
    const start = new Date();
    const rows = entries.map(([addon_key, addon_plan_id]) => {
      const plan = addonPlans.find((p) => p.id === addon_plan_id)!;
      return {
        store_id: selectedStore.id,
        addon_key,
        addon_plan_id,
        start_date: start.toISOString(),
        end_date: addMonths(start, plan.duration_months).toISOString(),
        amount: plan.price,
        payment_status: "completed",
      };
    });
    const { error } = await supabase.from("SALEzy_store_addon_subscriptions" as any).insert(rows);
    setAssigningAddon(false);
    if (error) {
      toast({ title: "Error assigning add-ons", description: error.message, variant: "destructive" });
      return;
    }
    await enableStoreAddonFeatures(selectedStore.id, entries.map(([addonKey]) => addonKey as AddonKey));
    toast({ title: "Add-ons assigned!", description: `${entries.length} add-on(s) → ${selectedStore.name}` });
    setAssignDialogOpen(false);
    setSelectedAddons({});
  };

  const fetchData = async () => {
    setIsLoading(true);

    const [
      { data: storesData },
      { data: subsData },
    ] = await Promise.all([
      supabase
        .from("SALEzy_stores")
        .select("id, name, owner_name, email, created_at")
        .order("created_at", { ascending: false }),
      supabase
        .from("SALEzy_store_subscriptions")
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    const localStores: Store[] = (storesData || []).map((store) => ({ ...store }));
    setStores(localStores);

    const localStoreMap = new Map(localStores.map((store) => [store.id, store]));

    const localSubscriptions: StoreSubscription[] = (subsData || []).map((sub) => ({
      ...(sub as StoreSubscription),
      store: localStoreMap.get(sub.store_id),
    }));

    setSubscriptions(localSubscriptions);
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
    if (assigningSubscription) return;

    const sepIdx = selectedPlan.lastIndexOf('-');
    const planId = sepIdx >= 0 ? selectedPlan.slice(0, sepIdx) : selectedPlan;
    const priceStr = sepIdx >= 0 ? selectedPlan.slice(sepIdx + 1) : "";
    const price = parseInt(priceStr, 10);

    const plan =
      allPlans.find(p => p.id === planId && p.price === price) ||
      SUBSCRIPTION_PLANS.find(p => p.id === planId && p.price === price) ||
      allPlans.find(p => p.id === planId) ||
      SUBSCRIPTION_PLANS.find(p => p.id === planId);
    if (!plan) {
      toast({
        title: "Plan not found",
        description: `Could not resolve plan ${planId} (₹${priceStr}).`,
        variant: "destructive",
      });
      return;
    }

    setAssigningSubscription(true);
    try {
      const startDate = new Date();
      const endDate = addMonths(startDate, plan.duration);
      const isLocalPlan = plan.id.startsWith("local_");

      const { data: newSubscription, error } = await supabase
        .from("SALEzy_store_subscriptions")
        .insert({
          store_id: selectedStore.id,
          plan_type: getStorageSafePlanType(plan.id),
          amount: plan.price,
          start_date: startDate.toISOString(),
          end_date: endDate.toISOString(),
          payment_status: "completed",
          upi_transaction_id: isLocalPlan ? toLocalPlanMarker(plan.id) : null,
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

      await supabase
        .from("SALEzy_stores")
        .update({ status: "active" })
        .eq("id", selectedStore.id);

      if (newSubscription?.id) {
        void syncSubscriptionAndTransactionById("head-admin", newSubscription.id);
        sendSubscriptionConfirmationEmail({
          subscriptionId: newSubscription.id,
          recipientEmail: selectedStore.email,
          ownerName: selectedStore.owner_name,
          storeName: selectedStore.name,
          planLabel: buildPlanLabel(plan.id, plan.name),
          tierLabel: getPlanTierLabel(plan.id),
          durationMonths: plan.duration,
          startDate,
          endDate,
          amount: plan.price,
          paymentMethod: "Admin Assigned",
          loginUrl: `${window.location.origin}/admin/login`,
        });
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
    } finally {
      setAssigningSubscription(false);
    }
  };


  const handleChangePlan = async (storeId: string, storeName: string, newPlanId: string) => {
    const plan = SUBSCRIPTION_PLANS.find(p => p.id === newPlanId);
    if (!plan) return;

    const currentSub = getStoreSubscription(storeId);
    if (!currentSub) return;

    const { data: updatedSubscription, error } = await supabase
      .from("SALEzy_store_subscriptions")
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
    const { data: cancelledSubscriptions, error: subError } = await supabase
      .from("SALEzy_store_subscriptions")
      .update({ end_date: new Date().toISOString(), payment_status: "cancelled" })
      .eq("store_id", storeId)
      .in("payment_status", ["completed", "paid", "pending"])
      .select("id");

    if (subError) {
      toast({ title: "Error removing subscription", description: subError.message, variant: "destructive" });
      return;
    }

    const { error: storeError } = await supabase
      .from("SALEzy_stores")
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
      .from("SALEzy_store_subscriptions")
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

    await supabase
      .from("SALEzy_stores")
      .update({ status: "active" })
      .eq("id", storeId);

    if (newSubscription?.id) {
      void syncSubscriptionAndTransactionById("head-admin", newSubscription.id);
      const store = stores.find((s) => s.id === storeId);
      if (store?.email) {
        sendSubscriptionConfirmationEmail({
          subscriptionId: newSubscription.id,
          recipientEmail: store.email,
          ownerName: store.owner_name,
          storeName: store.name,
          planLabel: buildPlanLabel(plan.id, plan.name),
          tierLabel: getPlanTierLabel(plan.id),
          durationMonths: plan.duration,
          startDate,
          endDate,
          amount: plan.price,
          paymentMethod: "Renewal",
          loginUrl: `${window.location.origin}/admin/login`,
        });
      }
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

  const getStoreEffectiveStatus = (store: Store) => {
    const sub = getStoreSubscription(store.id);
    if (sub) return getSubscriptionStatus(sub).status;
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

      {/* Subscription Plans Overview */}
      <Card>
        <CardHeader>
          <CardTitle>Subscription Plans</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Local */}
            <div>
              <h4 className="font-semibold mb-3">Local</h4>
              <div className="space-y-2">
                {localPlans.map(plan => (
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
            {/* Starter */}
            <div>
              <h4 className="font-semibold mb-3">Starter</h4>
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
            {/* Pro */}
            <div>
              <h4 className="font-semibold mb-3">Pro</h4>
              <div className="space-y-2">
                {proPlans.map(plan => (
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
          </div>
        </CardContent>
      </Card>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search stores..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-48">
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

      {/* Store Subscription List */}
      {isLoading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      ) : (
        <div className="space-y-3">
          {filteredStores.map((store) => {
            const sub = getStoreSubscription(store.id);
            const status = sub ? getSubscriptionStatus(sub) : null;
            const effectiveStatus = getStoreEffectiveStatus(store);
            const tier = sub ? getTierFromSubscription(sub.plan_type, sub.upi_transaction_id) : null;
            const effectivePlanType = sub ? getEffectivePlanType(sub.plan_type, sub.upi_transaction_id) : null;

            return (
              <Card key={store.id} className="hover:border-primary/30 transition-colors">
                <CardContent className="p-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground truncate">{store.name}</h3>
                        {status && <Badge variant={status.variant}>{status.label}</Badge>}
                        {!sub && effectiveStatus === "active" && (
                          <Badge className="bg-blue-500/20 text-blue-500 border-blue-500/30">Free Trial</Badge>
                        )}
                        {tier && (
                          <Badge variant="outline" className="text-[10px]">
                            {tier === "local" ? "💾" : tier === "starter" ? "🟢" : "🟣"} {tier}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        {store.owner_name} • {store.email}
                      </p>
                      {sub && (
                        <p className="text-xs text-muted-foreground mt-0.5">
                          {effectivePlanType} • ₹{sub.amount.toLocaleString()} • 
                          {sub.end_date ? ` Expires ${format(new Date(sub.end_date), "dd MMM yyyy")}` : " No expiry"}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Assign plan */}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                        onClick={() => {
                          setSelectedStore(store);
                          setSelectedPlan("");
                          setAssignDialogOpen(true);
                        }}
                      >
                        {sub ? "Change" : "Assign"}
                      </Button>
                      {/* Remove subscription */}
                      {sub && sub.payment_status !== "cancelled" && (
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="sm" variant="ghost" className="h-8 text-xs text-destructive">
                              Remove
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Remove Subscription</AlertDialogTitle>
                              <AlertDialogDescription>
                                This will cancel all active subscriptions for {store.name} and freeze the store. Continue?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleRemoveSubscription(store.id, store.name)}>
                                Remove & Freeze
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Assign Subscription Dialog */}
      <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {selectedStore ? `Assign Plan to ${selectedStore.name}` : "Assign Subscription"}
            </DialogTitle>
          </DialogHeader>
          <Tabs defaultValue="plan" className="w-full">
            <TabsList className="grid grid-cols-2 w-full mb-4">
              <TabsTrigger value="plan" className="text-xs">Subscription Plan</TabsTrigger>
              <TabsTrigger value="addon" className="text-xs">Add-on</TabsTrigger>
            </TabsList>

            <TabsContent value="plan" className="space-y-4">
              <Select value={selectedPlan} onValueChange={setSelectedPlan}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a plan" />
                </SelectTrigger>
                <SelectContent>
                  {allPlans.map(plan => (
                    <SelectItem key={`${plan.id}-${plan.price}`} value={`${plan.id}-${plan.price}`}>
                      {plan.name} — {plan.duration}mo — ₹{plan.price.toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button onClick={handleAssignSubscription} disabled={!selectedPlan || assigningSubscription} className="w-full">
                {assigningSubscription ? "Assigning..." : "Assign Plan"}
              </Button>

            </TabsContent>

            <TabsContent value="addon" className="space-y-3">
              {activeAddons.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-foreground">Active Add-ons</p>
                  <div className="space-y-1.5">
                    {activeAddons.map((row) => {
                      const meta = ADDON_CATALOG.find((a) => a.key === row.addon_key);
                      return (
                        <div key={row.id} className="flex items-center justify-between border rounded-md px-3 py-2">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium">{meta?.name || row.addon_key}</span>
                            <span className="text-xs text-muted-foreground">
                              Until {format(new Date(row.end_date), "dd MMM yyyy")}
                            </span>
                          </div>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={revokingAddonId === row.id}
                              >
                                {revokingAddonId === row.id ? "Removing..." : "Remove"}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Remove Add-on</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to remove "{meta?.name || row.addon_key}" from {selectedStore?.name}? This will revoke access immediately.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction onClick={() => handleRevokeAddon(row.id)}>
                                  Remove
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t my-2" />
                </div>
              )}
              <p className="text-xs text-muted-foreground">Select one or more add-ons to assign (12-month duration).</p>
              <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                {ADDON_CATALOG.map((a) => {
                  const checked = a.key in selectedAddons;
                  const plan = addonPlans.find((p) => p.addon_key === a.key);
                  const isActive = activeAddons.some(
                    (row) =>
                      row.addon_key === a.key &&
                      (!row.end_date || new Date(row.end_date) > new Date())
                  );
                  return (
                    <div
                      key={a.key}
                      className={`border rounded-md p-3 ${isActive ? "opacity-60 bg-muted/40" : ""}`}
                    >
                      <label className={`flex items-center justify-between gap-2 ${isActive ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={checked && !isActive}
                            onCheckedChange={(v) => {
                              if (isActive) return;
                              setSelectedAddons((prev) => {
                                const next = { ...prev };
                                if (v && plan) next[a.key] = plan.id;
                                else delete next[a.key];
                                return next;
                              });
                            }}
                            disabled={!plan || isActive}
                          />
                          <span className="text-sm font-medium">{a.name}</span>
                          {isActive && (
                            <span className="text-[10px] font-medium text-primary border border-primary/40 rounded px-1.5 py-0.5">
                              Already active
                            </span>
                          )}
                        </div>
                        {plan && !isActive && (
                          <span className="text-xs text-muted-foreground">
                            12 Months — ₹{plan.price.toLocaleString()}
                          </span>
                        )}
                      </label>
                    </div>
                  );
                })}
              </div>
              <Button
                onClick={handleAssignAddon}
                disabled={
                  assigningAddon ||
                  Object.keys(selectedAddons).length === 0 ||
                  Object.values(selectedAddons).some((v) => !v)
                }
                className="w-full"
              >
                {assigningAddon ? "Assigning..." : `Assign ${Object.keys(selectedAddons).length || ""} Add-on${Object.keys(selectedAddons).length === 1 ? "" : "s"}`}
              </Button>
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default SubscriptionManagement;
