import { useState, useEffect, useRef } from "react";
import { summarizeCashRegisterSales } from "@/lib/report-calculations";
import { 
  Wallet, CreditCard, Smartphone, FileText, 
  Calendar, Printer, Download, RefreshCw, Clock, Save, AlertTriangle, MessageCircle,
  Plus, Users, Trash2, Share2, Copy, ExternalLink, Receipt, Lock, Eye, EyeOff, Crown, TrendingUp, Coins, BookMarked, Inbox, AlertCircle
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format, subDays, startOfDay, endOfDay, startOfMonth, endOfMonth, startOfYear, endOfYear, subMonths } from "date-fns";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getBusinessDayRange, fetchStoreOperatingHours, shiftBusinessDate } from "@/lib/business-day";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { CashHistoryReport } from "./CashHistoryReport";
import { CounterAnalytics } from "./CounterAnalytics";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { getPermittedCounters } from "@/lib/plan-entitlements";
import { CounterExpense, fetchCounterExpenses } from "@/lib/counter-expenses";
import { generateBillPdfAndSendWhatsApp } from "@/lib/whatsapp-bill";
import { fireAddonEvent } from "@/lib/addon-webhooks";
import { applySALEzyWalletTransaction } from "@/lib/salezy-wallet";
import { WalletRechargeDialog } from "./WalletRechargeDialog";
import { MarkAsDueDialog } from "./MarkAsDueDialog";
import { SplitPaymentDialog } from "./SplitPaymentDialog";
import { duesPaymentAllocation } from "@/lib/split-payment";
import { receiptPaymentLabel } from "@/lib/receipt-payment-label";
import { Split } from "lucide-react";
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import * as XLSX from "xlsx";
import { FileSpreadsheet } from "lucide-react";

const tabTriggerClass =
  "flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm";

interface CashRegisterReportProps {
  storeId: string;
  onOpenPOSForCounter?: (counterName: string) => void;
  defaultTab?: string;
  hideTabs?: string[];
  isPro?: boolean;
}

interface DailySummary {
  totalSales: number;
  totalOrders: number;
  cashSales: number;
  upiSales: number;
  cardSales: number;
  walletSales: number;
  otherSales: number;
  cashOrderCount: number;
  upiOrderCount: number;
  cardOrderCount: number;
  walletOrderCount: number;
  dineInSales: number;
  takeawaySales: number;
  deliverySales: number;
  taxCollected: number;
  discountsGiven: number;
  refundTotal: number;
  refundCount: number;
  duesTotal: number;
  duesCount: number;
  rechargeTotal: number;
  rechargeCount: number;
  rechargeCash: number;
  rechargeUpi: number;
  rechargeCard: number;
  rechargeOther: number;
  rechargeCashCount: number;
  rechargeUpiCount: number;
  rechargeCardCount: number;
  rechargeOtherCount: number;
  membershipBronze: number;
  membershipSilver: number;
  membershipGold: number;
  membershipTotal: number;
  membershipBronzeCount: number;
  membershipSilverCount: number;
  membershipGoldCount: number;
  membershipTotalCount: number;
}

interface CounterSummary {
  totalSales: number;
  totalOrders: number;
  cashSales: number;
  upiSales: number;
  cardSales: number;
  walletSales: number;
  cashOrderCount: number;
  upiOrderCount: number;
  cardOrderCount: number;
  walletOrderCount: number;
}

interface PendingOrder {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  total_amount: number;
  created_at: string;
  order_type: string;
}

interface StoreInfo {
  name: string;
  address: string | null;
  slug: string | null;
  whatsapp_bill_enabled: boolean;
  logo_url: string | null;
  contact_number: string | null;
}

interface CounterData {
  counter_name: string;
  cashier_name: string;
  opening_balance: number;
  actual_cash: string;
  id?: string;
  closed_at?: string | null;
}

export const CashRegisterReport = ({ storeId, onOpenPOSForCounter, defaultTab, hideTabs: requestedHiddenTabs = [] }: CashRegisterReportProps) => {
  const { isPro, counterLimit, isLoading: tierLoading } = useSubscriptionTier(storeId);
  const hideTabs = [...requestedHiddenTabs, ...(!isPro ? ["analytics"] : []), ...(counterLimit === 0 ? ["counters"] : [])];
  const cs = useCurrency(storeId);
  const { hasAddon } = useStoreAddons(storeId);
  const hasWhatsAppAddon = hasAddon("whatsapp_bill");
  const hasWalletAddon = hasAddon("virtual_wallet");
  const hasMembershipAddon = hasAddon("membership");
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [membershipEnabled, setMembershipEnabled] = useState(false);
  const [membershipError, setMembershipError] = useState<string | null>(null);
  const walletActive = walletEnabled && hasWalletAddon;
  const membershipActive = membershipEnabled && hasMembershipAddon;
  const CurrencyIcon = getCurrencyIcon(cs);

  const { toast } = useToast();
  // The page opens on the store's current business day (Daily Refresh Time),
  // not the calendar day, and follows it across a rollover until the user
  // picks a different date themselves.
  const { businessDate: storeBusinessDate } = useStoreBusinessDay(storeId);
  const [dateTouched, setDateTouched] = useState(false);
  const [selectedDate, setSelectedDate] = useState(storeBusinessDate);
  useEffect(() => {
    if (!dateTouched && storeBusinessDate) setSelectedDate(storeBusinessDate);
  }, [storeBusinessDate, dateTouched]);
  const [analyticsPreset, setAnalyticsPreset] = useState<string>("none");
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [storeInfo, setStoreInfo] = useState<StoreInfo | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [pendingOrders, setPendingOrders] = useState<PendingOrder[]>([]);
  const [processingPayment, setProcessingPayment] = useState<string | null>(null);
  const [paidOrders, setPaidOrders] = useState<Map<string, { order: PendingOrder; paymentMethod: string }>>(new Map());
  const [rechargeOrder, setRechargeOrder] = useState<PendingOrder | null>(null);
  const [splitOrder, setSplitOrder] = useState<PendingOrder | null>(null);
  const [dueOrder, setDueOrder] = useState<PendingOrder | null>(null);
  const [showSaveConfirmation, setShowSaveConfirmation] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const [dayExpenses, setDayExpenses] = useState<CounterExpense[]>([]);

  useEffect(() => {
    if (!storeId || !selectedDate) return;
    let cancelled = false;
    fetchCounterExpenses({ storeId, fromDate: selectedDate, toDate: selectedDate }).then(rows => {
      if (!cancelled) setDayExpenses(rows);
    });
    return () => { cancelled = true; };
  }, [storeId, selectedDate]);

  // Multi-counter state
  const [counters, setCounters] = useState<CounterData[]>([
    { counter_name: "Counter 1", cashier_name: "", opening_balance: 0, actual_cash: "" }
  ]);
  const [activeCounter, setActiveCounter] = useState("Counter 1");
  const [showAddCounter, setShowAddCounter] = useState(false);
  const [newCounterName, setNewCounterName] = useState("");
  const [newCashierName, setNewCashierName] = useState("");
  const [newCounterPassword, setNewCounterPassword] = useState("");
  const [activeTab, setActiveTab] = useState(defaultTab || "register");

  useEffect(() => {
    if (defaultTab) setActiveTab(defaultTab);
  }, [defaultTab]);
  const [counterSummaries, setCounterSummaries] = useState<Map<string, CounterSummary>>(new Map());
  const [showDeleteConfirmation, setShowDeleteConfirmation] = useState(false);
  const [counterToDelete, setCounterToDelete] = useState<string | null>(null);

  // Store counters (persistent config from store_counters table)
  const [storeCounters, setStoreCounters] = useState<any[]>([]);
  const [showEditCounter, setShowEditCounter] = useState(false);
  const [editingCounter, setEditingCounter] = useState<any>(null);
  const [editCounterPassword, setEditCounterPassword] = useState("");
  const [editCounterCashier, setEditCounterCashier] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showEditPassword, setShowEditPassword] = useState(false);

  const [storeHours, setStoreHours] = useState<{ catalogOpenTime: string | null; catalogCloseTime: string | null; resetTime: string | null }>({ catalogOpenTime: null, catalogCloseTime: null, resetTime: null });

  useEffect(() => {
    fetchStoreOperatingHours(supabase, storeId).then(setStoreHours);
  }, [storeId]);

  useEffect(() => {
    fetchReport();
    fetchStoreInfo();
    fetchPendingOrders();
    fetchExistingCounters();
    fetchStoreCounters();
  }, [selectedDate, storeId, storeHours, membershipActive]);

  // Realtime: refresh pending payments + report whenever any order in this store changes
  useEffect(() => {
    if (!storeId) return;
    const channel = supabase
      .channel(`cash-register-orders-${storeId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'medico_orders', filter: `store_id=eq.${storeId}` },
        () => {
          fetchPendingOrders();
          fetchReport();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'medico_order_items' },
        () => fetchReport()
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, selectedDate, storeHours, membershipActive]);

  const fetchExistingCounters = async () => {
    const { data } = await supabase
      .from("medico_cash_register")
      .select("id, counter_name, cashier_name, opening_balance, actual_cash, closed_at")
      .eq("store_id", storeId)
      .eq("date", selectedDate)
      .order("counter_name");

    if (data && data.length > 0) {
      const loadedCounters: CounterData[] = data.map(d => ({
        counter_name: (d as any).counter_name || "Counter 1",
        cashier_name: (d as any).cashier_name || "",
        opening_balance: d.opening_balance || 0,
        actual_cash: d.actual_cash?.toString() || "",
        id: d.id,
        closed_at: d.closed_at,
      }));
      setCounters(loadedCounters);
      setActiveCounter(loadedCounters[0].counter_name);
    } else {
      setCounters([{ counter_name: "Counter 1", cashier_name: "", opening_balance: 0, actual_cash: "" }]);
      setActiveCounter("Counter 1");
    }
  };

  const fetchStoreInfo = async () => {
    const { data } = await supabase
      .from("medico_stores")
      .select("name, address, slug, whatsapp_bill_enabled, wallet_enabled, logo_url, contact_number")
      .eq("id", storeId)
      .single();
    
    if (data) {
      setStoreInfo({
        name: data.name,
        address: data.address,
        slug: (data as any).slug || null,
        whatsapp_bill_enabled: (data as any).whatsapp_bill_enabled || false,
        logo_url: (data as any).logo_url || null,
        contact_number: data.contact_number || null,
      });
      setWalletEnabled(!!(data as any).wallet_enabled);
    }
    const { data: memSettings } = await (supabase as any)
      .from("medico_membership_settings")
      .select("is_enabled")
      .eq("store_id", storeId)
      .maybeSingle();
    setMembershipEnabled(!!memSettings?.is_enabled);
  };

  const fetchPendingOrders = async () => {
    const { start: bdStart, end: bdEnd } = getBusinessDayRange(selectedDate, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const { data: orders } = await supabase
      .from("medico_orders")
      .select("id, order_number, customer_name, customer_phone, total_amount, created_at, order_type")
      .eq("store_id", storeId)
      .gte("created_at", bdStart)
      .lt("created_at", bdEnd)
      .in("status", ["accepted", "completed", "preparing", "ready", "served"])
      .not("payment_status", "in", "(paid,due,partial)")
      .order("created_at", { ascending: false });
    
    if (orders) {
      setPendingOrders(orders);
    }
  };

  const fetchReport = async () => {
    setIsLoading(true);
    
    const { start: bdStart2, end: bdEnd2 } = getBusinessDayRange(selectedDate, storeHours.catalogOpenTime, storeHours.catalogCloseTime, storeHours.resetTime);
    const { data: orders, error } = await supabase
      .from("medico_orders")
      .select("*")
      .eq("store_id", storeId)
      .gte("created_at", bdStart2)
      .lt("created_at", bdEnd2)
      .in("status", ["accepted", "completed", "preparing", "ready", "served", "deleted"])
      .in("payment_status", ["paid", "partial", "due"]);

    if (error) {
      toast({ title: "Error fetching report", variant: "destructive" });
      setIsLoading(false);
      return;
    }

    const { summary: salesSummary, perCounter } = summarizeCashRegisterSales(orders || []);
    const calcSummary: DailySummary = {
      ...salesSummary,
      duesTotal: 0, duesCount: 0,
      rechargeTotal: 0, rechargeCount: 0,
      rechargeCash: 0, rechargeUpi: 0, rechargeCard: 0, rechargeOther: 0,
      rechargeCashCount: 0, rechargeUpiCount: 0, rechargeCardCount: 0, rechargeOtherCount: 0,
      membershipBronze: 0, membershipSilver: 0, membershipGold: 0, membershipTotal: 0,
      membershipBronzeCount: 0, membershipSilverCount: 0, membershipGoldCount: 0, membershipTotalCount: 0,
    };

    // Old dues repaid with a split checkout: their Cash/UPI/Card portions live on
    // the dues audit rows, separate from the bill allocation, so they count once.
    const { data: splitDues } = await (supabase as any).from("medico_dues_audit_log").select("*").eq("store_id", storeId).gt("previous_dues_cleared", 0).gte("created_at", bdStart2).lt("created_at", bdEnd2);
    for (const repayment of (splitDues || []) as any[]) {
      if (!repayment.payment_breakdown) continue;
      const { cash, upi, card } = duesPaymentAllocation(repayment);
      calcSummary.cashSales += cash; calcSummary.upiSales += upi; calcSummary.cardSales += card;
      const counter = repayment.actor_counter ? perCounter.get(repayment.actor_counter) : null;
      if (counter) { counter.cashSales += cash; counter.upiSales += upi; counter.cardSales += card; }
    }

    // Dues aggregation: any order in window with due_amount > 0
    const { data: dueOrders } = await supabase
      .from("medico_orders")
      .select("due_amount")
      .eq("store_id", storeId)
      .gte("created_at", bdStart2)
      .lt("created_at", bdEnd2)
      .gt("due_amount", 0)
      .neq("status", "deleted");
    dueOrders?.forEach((o: any) => {
      calcSummary.duesTotal += Number(o.due_amount || 0);
      calcSummary.duesCount += 1;
    });

    // Wallet recharges in window, grouped by payment method
    const { data: recharges } = await (supabase as any)
      .from("medico_customer_wallet_transactions")
      .select("amount, payment_method")
      .eq("store_id", storeId)
      .eq("type", "recharge")
      .gte("created_at", bdStart2)
      .lt("created_at", bdEnd2);
    (recharges || []).forEach((r: any) => {
      const amt = Number(r.amount || 0);
      calcSummary.rechargeTotal += amt;
      calcSummary.rechargeCount += 1;
      switch (String(r.payment_method || "").toLowerCase()) {
        case "cash": calcSummary.rechargeCash += amt; calcSummary.rechargeCashCount++; break;
        case "upi": calcSummary.rechargeUpi += amt; calcSummary.rechargeUpiCount++; break;
        case "card": calcSummary.rechargeCard += amt; calcSummary.rechargeCardCount++; break;
        default: calcSummary.rechargeOther += amt; calcSummary.rechargeOtherCount++;
      }
    });

    if (membershipActive) {
      try {
        // POS adds membership fees as bill line-items, so the cash register
        // must count paid orders that contain a Membership item. Customer
        // membership rows are only the active card record and can be renewed
        // or removed before checkout, so they are not reliable sales receipts.
        const paidOrderIds = (orders || [])
          .filter((o: any) => o.status !== "deleted" && ["paid", "partial"].includes(String(o.payment_status || "").toLowerCase()))
          .map((o: any) => o.id)
          .filter(Boolean);
        const membershipOrderItems: any[] = [];
        for (let i = 0; i < paidOrderIds.length; i += 100) {
          const { data: items, error: itemErr } = await (supabase as any)
            .from("medico_order_items")
            .select("order_id, item_name, total_price")
            .in("order_id", paidOrderIds.slice(i, i + 100))
            .ilike("item_name", "%membership%");
          if (itemErr) throw itemErr;
          membershipOrderItems.push(...(items || []));
        }
        membershipOrderItems.forEach((m: any) => {
          const name = String(m.item_name || "").toLowerCase();
          const amt = Number(m.total_price || 0);
          calcSummary.membershipTotal += amt;
          calcSummary.membershipTotalCount += 1;
          switch (true) {
            case name.includes("bronze"): calcSummary.membershipBronze += amt; calcSummary.membershipBronzeCount++; break;
            case name.includes("silver"): calcSummary.membershipSilver += amt; calcSummary.membershipSilverCount++; break;
            case name.includes("gold"): calcSummary.membershipGold += amt; calcSummary.membershipGoldCount++; break;
          }
        });
        if (membershipOrderItems.length === 0) {
          const { data: memberships, error: mErr } = await (supabase as any)
            .from("medico_customer_memberships")
            .select("tier, amount_paid, payment_status, start_date, created_at, updated_at")
            .eq("store_id", storeId)
            .in("payment_status", ["completed", "paid"]);
          if (mErr) throw mErr;
          (memberships || []).filter((m: any) => [m.start_date, m.created_at, m.updated_at].some((d) => d && d >= bdStart2 && d < bdEnd2)).forEach((m: any) => {
            const amt = Number(m.amount_paid || 0);
            calcSummary.membershipTotal += amt;
            calcSummary.membershipTotalCount += 1;
            switch (String(m.tier || "").toLowerCase()) {
            case "bronze": calcSummary.membershipBronze += amt; calcSummary.membershipBronzeCount++; break;
            case "silver": calcSummary.membershipSilver += amt; calcSummary.membershipSilverCount++; break;
            case "gold": calcSummary.membershipGold += amt; calcSummary.membershipGoldCount++; break;
            }
          });
        }
        setMembershipError(null);
      } catch (e: any) {
        setMembershipError(e?.message || "Failed to load membership sales");
      }
    }


    setSummary(calcSummary);
    setCounterSummaries(perCounter);
    setIsLoading(false);
  };

  const markAsPaid = async (orderId: string, paymentMethod: string) => {
    setProcessingPayment(orderId);
    
    const { data: orderData } = await supabase
      .from("medico_orders")
      .select("*")
      .eq("id", orderId)
      .single();

    if (paymentMethod === "wallet") {
      const phone = (orderData as any)?.customer_phone?.toString().trim();
      if (!phone) {
        toast({ title: "Customer phone required for wallet payment", variant: "destructive" });
        setProcessingPayment(null);
        return;
      }
      try {
        await applySALEzyWalletTransaction({
          storeId: storeId!,
          customerPhone: phone,
          customerName: (orderData as any)?.customer_name || null,
          type: "deduct",
          amount: Number((orderData as any)?.total_amount || 0),
          paymentMethod: "wallet",
          note: `Bill ${(orderData as any)?.order_number || ""}`.trim(),
          orderId,
          orderNumber: (orderData as any)?.order_number || null,
        });
      } catch (e: any) {
        toast({ title: e?.message || "Wallet deduction failed", variant: "destructive" });
        setProcessingPayment(null);
        return;
      }
    }

    const updatePayload: any = { payment_status: "paid", payment_method: paymentMethod };
    // Admin-side settlements must not appear under any counter bucket.
    updatePayload.counter_name = null;
    const { error } = await supabase
      .from("medico_orders")
      .update(updatePayload)
      .eq("id", orderId);

    if (error) {
      toast({ title: "Error updating payment", variant: "destructive" });
      setProcessingPayment(null);
      return;
    }

    // Clear counter-origin flag too (best-effort if column not migrated yet).
    try {
      await (supabase as any)
        .from("medico_orders")
        .update({ is_counter_origin: false })
        .eq("id", orderId);
    } catch (e) {
      console.warn("is_counter_origin clear skipped:", e);
    }
    
    
    const paidOrder = pendingOrders.find(o => o.id === orderId);
    if (paidOrder) {
      setPaidOrders(prev => {
        const next = new Map(prev);
        next.set(orderId, { order: paidOrder, paymentMethod });
        return next;
      });
    }
    
    toast({ title: `Payment marked as ${paymentMethod.toUpperCase()}` });
    setProcessingPayment(null);

    // Fire add-on webhook (non-blocking) with full order details
    if (storeId && orderData) {
      void fireAddonEvent(storeId, "order.completed", {
        order_id: orderId,
        order_number: (orderData as any).order_number,
        order_type: (orderData as any).order_type,
        status: (orderData as any).status,
        payment_status: "paid",
        payment_method: paymentMethod,
        subtotal: (orderData as any).subtotal,
        tax_amount: (orderData as any).tax_amount,
        discount_amount: (orderData as any).discount_amount,
        total_amount: (orderData as any).total_amount,
        is_online_order: (orderData as any).is_online_order ?? false,
        online_platform: (orderData as any).online_platform ?? null,
        customer_name: (orderData as any).customer_name,
        customer_phone: (orderData as any).customer_phone,
        delivery_address: (orderData as any).delivery_address,
        created_at: (orderData as any).created_at,
        completed_at: new Date().toISOString(),
      });
    }

    fetchReport();
    fetchPendingOrders();
  };

  const handleSendWhatsApp = async (order: PendingOrder, paymentMethod: string) => {
    if (!order.customer_phone || !storeInfo?.slug) {
      toast({ title: "Missing customer phone or store info", variant: "destructive" });
      return;
    }

    const { data: fetchedItems } = await supabase
      .from("medico_order_items")
      .select("item_name, quantity, total_price")
      .eq("order_id", order.id);

    const items = fetchedItems?.map(item => ({
      name: item.item_name, quantity: item.quantity, totalPrice: item.total_price,
    })) || [];

    const { data: fullOrder } = await supabase
      .from("medico_orders")
      .select("subtotal, tax_amount, discount_amount, customer_gst_number")
      .eq("id", order.id)
      .maybeSingle();

    await generateBillPdfAndSendWhatsApp({
      storeId: storeId || undefined,
      storeName: storeInfo.name,
      storeSlug: storeInfo.slug,
      customerName: order.customer_name || "Customer",
      customerPhone: order.customer_phone,
      customerGstNumber: fullOrder?.customer_gst_number,
      orderNumber: order.order_number,
      orderTotal: order.total_amount,
      paymentMethod,
      items,
      logoUrl: storeInfo.logo_url || null,
      storeAddress: storeInfo.address || null,
      storePhone: storeInfo.contact_number || null,
      gstAmount: fullOrder?.tax_amount ?? null,
      packingCharge: null,
      discountAmount: fullOrder?.discount_amount ?? null,
      subtotal: fullOrder?.subtotal ?? null,
      currencySymbol: cs,
    });
    
    setPaidOrders(prev => {
      const next = new Map(prev);
      next.delete(order.id);
      return next;
    });
  };

  // Store counters management (persistent config)
  const fetchStoreCounters = async () => {
    const { data } = await supabase
      .from("medico_store_counters")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at").order("id");
    if (data) setStoreCounters(data);
  };

  const STARTER_COUNTER_LIMIT = 1;
  const permittedCounterIds = new Set(getPermittedCounters(storeCounters, counterLimit).map(sc => sc.id));

  const addCounter = async () => {
    if (tierLoading || counterLimit === 0) {
      toast({ title: "Cash counters are not included in this plan", variant: "destructive" });
      return;
    }
    // Check starter plan limit
    if (!isPro && storeCounters.length >= STARTER_COUNTER_LIMIT) {
      toast({ 
        title: "Upgrade Required", 
        description: "Starter plan allows only 1 counter. Upgrade to Pro to add more counters.", 
        variant: "destructive" 
      });
      return;
    }
    if (!newCounterName.trim()) {
      toast({ title: "Please enter a counter name", variant: "destructive" });
      return;
    }
    if (storeCounters.find((c: any) => c.counter_name === newCounterName.trim())) {
      toast({ title: "Counter name already exists", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("medico_store_counters").insert({
      store_id: storeId,
      counter_name: newCounterName.trim(),
      cashier_name: newCashierName.trim() || null,
      password: newCounterPassword.trim() || null,
    });
    if (error) {
      toast({ title: "Error adding counter", variant: "destructive" });
      return;
    }
    // Also add to local counters for cash register
    const newCounter: CounterData = {
      counter_name: newCounterName.trim(),
      cashier_name: newCashierName.trim(),
      opening_balance: 0,
      actual_cash: "",
    };
    setCounters(prev => [...prev, newCounter]);
    setActiveCounter(newCounter.counter_name);
    setShowAddCounter(false);
    setNewCounterName("");
    setNewCashierName("");
    setNewCounterPassword("");
    toast({ title: `${newCounter.counter_name} added` });
    fetchStoreCounters();
  };

  const updateStoreCounter = async () => {
    if (!editingCounter || !permittedCounterIds.has(editingCounter.id)) return;
    const { error } = await supabase
      .from("medico_store_counters")
      .update({
        cashier_name: editCounterCashier.trim() || null,
        password: editCounterPassword.trim() || null,
      })
      .eq("id", editingCounter.id);
    if (error) {
      toast({ title: "Error updating counter", variant: "destructive" });
      return;
    }
    toast({ title: `${editingCounter.counter_name} updated` });
    setShowEditCounter(false);
    setEditingCounter(null);
    fetchStoreCounters();
  };

  const confirmRemoveCounter = (counterName: string) => {
    if (counters.length <= 1) {
      toast({ title: "You need at least one counter", variant: "destructive" });
      return;
    }
    setCounterToDelete(counterName);
    setShowDeleteConfirmation(true);
  };

  const removeCounter = async () => {
    if (!counterToDelete) return;
    // Delete from store_counters table
    await supabase
      .from("medico_store_counters")
      .delete()
      .eq("id", counterToDelete);
    // Also clean up cash_register entries
    const deletedCounter = storeCounters.find((c: any) => c.id === counterToDelete);
    if (deletedCounter) {
      await supabase
        .from("medico_cash_register")
        .delete()
        .eq("store_id", storeId)
        .eq("date", selectedDate)
        .eq("counter_name", deletedCounter.counter_name);
      setCounters(prev => prev.filter(c => c.counter_name !== deletedCounter.counter_name));
      if (activeCounter === deletedCounter.counter_name) {
        setActiveCounter(counters.find(c => c.counter_name !== deletedCounter.counter_name)?.counter_name || "Counter 1");
      }
    }
    toast({ title: "Counter removed" });
    setShowDeleteConfirmation(false);
    setCounterToDelete(null);
    fetchStoreCounters();
  };

  const updateCounterField = (counterName: string, field: keyof CounterData, value: any) => {
    setCounters(prev => prev.map(c => 
      c.counter_name === counterName ? { ...c, [field]: value } : c
    ));
  };

  const currentCounter = counters.find(c => c.counter_name === activeCounter) || counters[0];
  const getCounterSales = (counterName: string) => counterSummaries.get(counterName) || { totalSales: 0, totalOrders: 0, cashSales: 0, upiSales: 0, cardSales: 0, walletSales: 0, cashOrderCount: 0, upiOrderCount: 0, cardOrderCount: 0, walletOrderCount: 0 };
  const currentCounterSales = getCounterSales(currentCounter?.counter_name || "");
  const currentCounterExpenses = dayExpenses
    .filter(e => String(e.counter_name || "").trim().toLowerCase()
      === String(currentCounter?.counter_name || "").trim().toLowerCase())
    .reduce((s, e) => s + Number(e.amount || 0), 0);
  const expectedCash = (currentCounter?.opening_balance || 0) + currentCounterSales.cashSales - currentCounterExpenses;
  const difference = (parseFloat(currentCounter?.actual_cash || "0") || 0) - expectedCash;

  const handleSaveClick = () => {
    if (!currentCounter?.actual_cash) {
      toast({ title: "Please enter actual cash in hand", variant: "destructive" });
      return;
    }
    setShowSaveConfirmation(true);
  };

  const saveCashRegister = async () => {
    if (!summary || !currentCounter) return;

    setIsSaving(true);
    const cs = getCounterSales(currentCounter.counter_name);
    const expCash = currentCounter.opening_balance + cs.cashSales - currentCounterExpenses;
    const actualCashNum = parseFloat(currentCounter.actual_cash) || 0;
    const diff = actualCashNum - expCash;

    const { error } = await supabase
      .from("medico_cash_register")
      .upsert({
        store_id: storeId,
        date: selectedDate,
        counter_name: currentCounter.counter_name,
        cashier_name: currentCounter.cashier_name || null,
        opening_balance: currentCounter.opening_balance,
        cash_sales: cs.cashSales,
        upi_sales: cs.upiSales,
        card_sales: cs.cardSales,
        online_sales: cs.upiSales + cs.cardSales,
        actual_cash: actualCashNum,
        closing_balance: actualCashNum,
        cash_expenses: currentCounterExpenses,
        difference: diff,
        closed_at: new Date().toISOString(),
      }, {
        onConflict: 'store_id,date,counter_name'
      });

    setIsSaving(false);
    setShowSaveConfirmation(false);

    if (error) {
      toast({ title: "Error saving report", description: error.message, variant: "destructive" });
      return;
    }

    toast({ title: `${currentCounter.counter_name} report saved!` });

    if (storeId) {
      void fireAddonEvent(storeId, "cash_register.closed", {
        date: selectedDate,
        counter_name: currentCounter.counter_name,
        cashier_name: currentCounter.cashier_name || null,
        opening_balance: currentCounter.opening_balance,
        cash_sales: cs.cashSales,
        upi_sales: cs.upiSales,
        card_sales: cs.cardSales,
        actual_cash: actualCashNum,
        difference: diff,
        closed_at: new Date().toISOString(),
      });
    }

    fetchExistingCounters();
  };

  const exportToExcel = () => {
    if (!summary) {
      toast({ title: "Nothing to export", variant: "destructive" });
      return;
    }
    const dateLabel = format(new Date(selectedDate), 'dd MMM yyyy');
    const cc = currentCounter;
    const ccSales = cc ? getCounterSales(cc.counter_name) : null;
    const expCash = cc ? (cc.opening_balance || 0) + (ccSales?.cashSales || 0) - currentCounterExpenses : 0;
    const actualCashNum = cc ? (parseFloat(cc.actual_cash || "0") || 0) : 0;
    const diff = actualCashNum - expCash;

    const meta = [
      { Field: "Store", Value: storeInfo?.name || "" },
      { Field: "Date", Value: dateLabel },
      { Field: "Counter", Value: cc?.counter_name || "" },
      { Field: "Cashier", Value: cc?.cashier_name || "" },
      { Field: "Generated", Value: format(new Date(), 'dd/MM/yyyy hh:mm a') },
    ];

    const salesSummary = [
      { Metric: "Total Bills", Value: summary.totalOrders },
      { Metric: "Total Sales", Value: Number(summary.totalSales.toFixed(2)) },
      { Metric: "Refund Owed", Value: Number(summary.refundTotal.toFixed(2)) },
      { Metric: "Refund Bills", Value: summary.refundCount },
      { Metric: "Tax Collected", Value: Number(summary.taxCollected.toFixed(2)) },
      { Metric: "Discounts Given", Value: Number(summary.discountsGiven.toFixed(2)) },
      { Metric: "Dine-In Sales", Value: Number(summary.dineInSales.toFixed(2)) },
      { Metric: "Takeaway Sales", Value: Number(summary.takeawaySales.toFixed(2)) },
      { Metric: "Delivery Sales", Value: Number(summary.deliverySales.toFixed(2)) },
    ];

    const paymentBreakdown = [
      { Method: "Cash", Orders: summary.cashOrderCount, Amount: Number(summary.cashSales.toFixed(2)) },
      { Method: "UPI", Orders: summary.upiOrderCount, Amount: Number(summary.upiSales.toFixed(2)) },
      { Method: "Card", Orders: summary.cardOrderCount, Amount: Number(summary.cardSales.toFixed(2)) },
      ...(walletActive ? [{ Method: "Wallet", Orders: summary.walletOrderCount, Amount: Number(summary.walletSales.toFixed(2)) }] : []),
      { Method: "Other", Orders: 0, Amount: Number(summary.otherSales.toFixed(2)) },
    ];

    const dues = [
      { Metric: "Dues Bills", Value: summary.duesCount },
      { Metric: "Dues Total", Value: Number(summary.duesTotal.toFixed(2)) },
    ];

    // Cash Register tab only (no counters): export one sheet with everything the tab shows.
    if (hideTabs.includes("counters")) {
      const n2 = (v: number) => Number((v || 0).toFixed(2));
      const aoa: (string | number)[][] = [
        ["Cash Register Report"],
        ["Store", storeInfo?.name || ""],
        ["Date", dateLabel],
        ["Generated", format(new Date(), 'dd/MM/yyyy hh:mm a')],
        [],
        ["Sales Summary", "Orders", "Amount"],
        ["Total Sales", summary.totalOrders, n2(summary.totalSales)],
        ["Cash Sales", summary.cashOrderCount, n2(summary.cashSales)],
        ["UPI Sales", summary.upiOrderCount, n2(summary.upiSales)],
        ["Card Sales", summary.cardOrderCount, n2(summary.cardSales)],
        ...(walletActive ? [["Wallet Sales", summary.walletOrderCount, n2(summary.walletSales)] as (string | number)[]] : []),
        ["Other Sales", 0, n2(summary.otherSales)],
        ["Dues (Khata)", summary.duesCount, n2(summary.duesTotal)],
        [],
        ["Sales by Bill Type", "Amount"],
        ["Dine-In", n2(summary.dineInSales)],
        ["Takeaway", n2(summary.takeawaySales)],
        ["Delivery", n2(summary.deliverySales)],
        [],
        ["Adjustments", "Bills", "Amount"],
        ["Refund Owed", summary.refundCount, n2(summary.refundTotal)],
        ["Tax Collected", "", n2(summary.taxCollected)],
        ["Discounts Given", "", n2(summary.discountsGiven)],
      ];
      if (walletActive) {
        aoa.push([], ["Wallet Recharges", "Count", "Amount"],
          ["Cash", summary.rechargeCashCount, n2(summary.rechargeCash)],
          ["UPI", summary.rechargeUpiCount, n2(summary.rechargeUpi)],
          ["Card", summary.rechargeCardCount, n2(summary.rechargeCard)],
          ["Other", summary.rechargeOtherCount, n2(summary.rechargeOther)],
          ["TOTAL", summary.rechargeCount, n2(summary.rechargeTotal)]);
      }
      if (membershipActive) {
        aoa.push([], ["Membership Cards", "Sold", "Amount"],
          ["Bronze", summary.membershipBronzeCount, n2(summary.membershipBronze)],
          ["Silver", summary.membershipSilverCount, n2(summary.membershipSilver)],
          ["Gold", summary.membershipGoldCount, n2(summary.membershipGold)],
          ["TOTAL", summary.membershipTotalCount, n2(summary.membershipTotal)]);
      }
      const wsReg = XLSX.utils.aoa_to_sheet(aoa);
      wsReg['!cols'] = [{ wch: 24 }, { wch: 14 }, { wch: 16 }];
      const wbReg = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wbReg, wsReg, "Cash Register");
      const regFile = `Cash_Register_${format(new Date(selectedDate), 'ddMMyyyy')}.xlsx`;
      XLSX.writeFile(wbReg, regFile);
      toast({ title: "Export Successful", description: `Downloaded ${regFile}` });
      return;
    }

    const sheets: { name: string; data: any[]; cols?: { wch: number }[] }[] = [
      { name: "Report Info", data: meta, cols: [{ wch: 18 }, { wch: 30 }] },
      { name: "Sales Summary", data: salesSummary, cols: [{ wch: 22 }, { wch: 18 }] },
      { name: "Payment Methods", data: paymentBreakdown, cols: [{ wch: 14 }, { wch: 10 }, { wch: 14 }] },
      { name: "Dues (Khata)", data: dues, cols: [{ wch: 18 }, { wch: 18 }] },
    ];

    if (walletActive) {
      sheets.push({
        name: "Wallet Recharges",
        data: [
          { Method: "Cash", Recharges: summary.rechargeCashCount, Amount: Number(summary.rechargeCash.toFixed(2)) },
          { Method: "UPI", Recharges: summary.rechargeUpiCount, Amount: Number(summary.rechargeUpi.toFixed(2)) },
          { Method: "Card", Recharges: summary.rechargeCardCount, Amount: Number(summary.rechargeCard.toFixed(2)) },
          { Method: "Other", Recharges: summary.rechargeOtherCount, Amount: Number(summary.rechargeOther.toFixed(2)) },
          { Method: "TOTAL", Recharges: summary.rechargeCount, Amount: Number(summary.rechargeTotal.toFixed(2)) },
        ],
        cols: [{ wch: 14 }, { wch: 12 }, { wch: 14 }],
      });
    }

    if (membershipActive) {
      sheets.push({
        name: "Membership Cards",
        data: [
          { Tier: "Bronze", Sold: summary.membershipBronzeCount, Amount: Number(summary.membershipBronze.toFixed(2)) },
          { Tier: "Silver", Sold: summary.membershipSilverCount, Amount: Number(summary.membershipSilver.toFixed(2)) },
          { Tier: "Gold", Sold: summary.membershipGoldCount, Amount: Number(summary.membershipGold.toFixed(2)) },
          { Tier: "TOTAL", Sold: summary.membershipTotalCount, Amount: Number(summary.membershipTotal.toFixed(2)) },
        ],
        cols: [{ wch: 12 }, { wch: 10 }, { wch: 14 }],
      });
    }

    if (cc) {
      sheets.push({
        name: "Cash Reconciliation",
        data: [
          { Metric: "Counter", Value: cc.counter_name },
          { Metric: "Cashier", Value: cc.cashier_name || "" },
          { Metric: "Opening Balance", Value: Number((cc.opening_balance || 0).toFixed(2)) },
          { Metric: "Cash Sales", Value: Number((ccSales?.cashSales || 0).toFixed(2)) },
          { Metric: "Cash Expenses", Value: Number(currentCounterExpenses.toFixed(2)) },
          { Metric: "Expected Cash", Value: Number(expCash.toFixed(2)) },
          { Metric: "Actual Cash", Value: Number(actualCashNum.toFixed(2)) },
          { Metric: "Difference", Value: Number(diff.toFixed(2)) },
          { Metric: "Status", Value: diff === 0 ? "Balanced" : diff > 0 ? "Surplus" : "Shortage" },
        ],
        cols: [{ wch: 20 }, { wch: 22 }],
      });
    }

    if (counterSummaries.size > 0) {
      const perCounterRows: any[] = [];
      counterSummaries.forEach((v, k) => {
        perCounterRows.push({
          Counter: k,
          Orders: v.totalOrders,
          "Total Sales": Number(v.totalSales.toFixed(2)),
          Cash: Number(v.cashSales.toFixed(2)),
          UPI: Number(v.upiSales.toFixed(2)),
          Card: Number(v.cardSales.toFixed(2)),
          ...(walletActive ? { Wallet: Number(v.walletSales.toFixed(2)) } : {}),
        });
      });
      sheets.push({
        name: "Per Counter",
        data: perCounterRows,
        cols: [{ wch: 16 }, { wch: 8 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }],
      });
    }

    const wb = XLSX.utils.book_new();
    sheets.forEach(s => {
      const ws = XLSX.utils.json_to_sheet(s.data);
      if (s.cols) ws['!cols'] = s.cols;
      XLSX.utils.book_append_sheet(wb, ws, s.name);
    });
    const fileName = `Cash_Register_${format(new Date(selectedDate), 'ddMMyyyy')}${cc ? `_${cc.counter_name.replace(/\s+/g, '')}` : ''}.xlsx`;
    XLSX.writeFile(wb, fileName);
    toast({ title: "Export Successful", description: `Downloaded ${fileName}` });
  };

  const printReport = () => {
    if (!reportRef.current || !currentCounter) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) return;

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Cash Register Report - ${currentCounter.counter_name} - ${selectedDate}</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: 'Courier New', Courier, monospace; font-size: 11px; padding: 10mm; color: #000; }
            .header { text-align: center; margin-bottom: 10px; border-bottom: 2px solid #000; padding-bottom: 10px; }
            .header h1 { font-size: 16px; }
            .header h2 { font-size: 12px; margin-top: 5px; }
            .section { margin: 10px 0; }
            .section-title { font-weight: bold; font-size: 12px; border-bottom: 1px dashed #000; margin-bottom: 5px; padding-bottom: 3px; }
            .row { display: flex; justify-content: space-between; padding: 2px 0; }
            .row.total { font-weight: bold; border-top: 1px solid #000; margin-top: 5px; padding-top: 5px; }
            .row.grand-total { font-weight: bold; font-size: 14px; border-top: 2px solid #000; margin-top: 10px; padding-top: 10px; }
            .signature { margin-top: 30px; }
            .signature-line { border-top: 1px solid #000; width: 150px; margin-top: 40px; padding-top: 5px; }
            @media print { body { padding: 5mm; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${storeInfo?.name || 'Store'}</h1>
            <h2>DAILY CASH REGISTER REPORT</h2>
            <p><strong>${currentCounter.counter_name}</strong>${currentCounter.cashier_name ? ` — Cashier: ${currentCounter.cashier_name}` : ''}</p>
            <p>Date: ${format(new Date(selectedDate), 'dd MMMM yyyy')}</p>
            <p>Generated: ${format(new Date(), 'dd/MM/yyyy hh:mm a')}</p>
          </div>

          <div class="section">
            <div class="section-title">SALES SUMMARY</div>
            <div class="row"><span>Total Bills:</span><span>${summary?.totalOrders || 0}</span></div>
            <div class="row"><span>Total Sales:</span><span>${cs}${summary?.totalSales.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>Refund Owed (${summary?.refundCount || 0} bills):</span><span>${cs}${summary?.refundTotal.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>Tax Collected:</span><span>${cs}${summary?.taxCollected.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>Discounts Given:</span><span>${cs}${summary?.discountsGiven.toFixed(2) || '0.00'}</span></div>
          </div>

          <div class="section">
            <div class="section-title">PAYMENT METHOD BREAKDOWN</div>
            <div class="row"><span>Cash (${summary?.cashOrderCount || 0} bills):</span><span>${cs}${summary?.cashSales.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>UPI (${summary?.upiOrderCount || 0} bills):</span><span>${cs}${summary?.upiSales.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>Card (${summary?.cardOrderCount || 0} bills):</span><span>${cs}${summary?.cardSales.toFixed(2) || '0.00'}</span></div>
          </div>

          <div class="section">
            <div class="section-title">DUES (KHATA)</div>
            <div class="row"><span>Total Dues (${summary?.duesCount || 0} bills):</span><span>${cs}${summary?.duesTotal.toFixed(2) || '0.00'}</span></div>
          </div>

          ${walletActive ? `
          <div class="section">
            <div class="section-title">WALLET RECHARGES BY PAYMENT METHOD</div>
            <div class="row"><span>Cash (${summary?.rechargeCashCount || 0} recharges):</span><span>${cs}${(summary?.rechargeCash || 0).toFixed(2)}</span></div>
            <div class="row"><span>UPI (${summary?.rechargeUpiCount || 0} recharges):</span><span>${cs}${(summary?.rechargeUpi || 0).toFixed(2)}</span></div>
            <div class="row"><span>Card (${summary?.rechargeCardCount || 0} recharges):</span><span>${cs}${(summary?.rechargeCard || 0).toFixed(2)}</span></div>
            ${(summary?.rechargeOther || 0) > 0 ? `<div class="row"><span>Other (${summary?.rechargeOtherCount || 0} recharges):</span><span>${cs}${(summary?.rechargeOther || 0).toFixed(2)}</span></div>` : ''}
            <div class="row total"><span>Total Recharged (${summary?.rechargeCount || 0}):</span><span>${cs}${(summary?.rechargeTotal || 0).toFixed(2)}</span></div>
          </div>
          ` : ''}

          <div class="section">
            <div class="section-title">CASH RECONCILIATION — ${currentCounter.counter_name}</div>
            <div class="row"><span>Opening Balance:</span><span>${cs}${currentCounter.opening_balance.toFixed(2)}</span></div>
            <div class="row"><span>Cash Sales:</span><span>${cs}${summary?.cashSales.toFixed(2) || '0.00'}</span></div>
            <div class="row"><span>Cash Expenses:</span><span>-${cs}${currentCounterExpenses.toFixed(2)}</span></div>
            <div class="row total"><span>Expected Cash:</span><span>${cs}${expectedCash.toFixed(2)}</span></div>
            <div class="row"><span>Actual Cash:</span><span>${cs}${parseFloat(currentCounter.actual_cash || '0').toFixed(2)}</span></div>
            <div class="row grand-total"><span>Difference:</span><span>${cs}${difference.toFixed(2)}</span></div>
          </div>

          <div class="signature">
            <div class="signature-line">${currentCounter.cashier_name || 'Cashier'} Signature</div>
            <div class="signature-line" style="margin-left: auto;">Manager Signature</div>
          </div>
        </body>
      </html>
    `);

    printWindow.document.close();
    printWindow.onload = () => { printWindow.print(); };
  };

  return (
    <div className="space-y-6" ref={reportRef}>
      {/* Header */}
      <div data-admin-page-header className="flex flex-col items-start gap-4">
        <div>
          <h2 className="text-2xl font-bold">
            {activeTab === "counters" ? "Cash Counters" : activeTab === "history" ? "Cash History" : activeTab === "analytics" ? "Cash Counters Report" : "Cash Register Report"}
          </h2>
          <p className="text-muted-foreground">
            {activeTab === "counters" ? "Manage billing counters and cashier reconciliation" : activeTab === "history" ? "View past cash register records" : "Daily closing and payment breakdown"}
          </p>
        </div>
        {activeTab !== "counters" && activeTab !== "history" && activeTab !== "analytics" && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">Quick:</span>
            {(() => {
              // "Today" is the store's current business day (Daily Refresh
              // Time), so it matches the counter dashboard exactly.
              const todayStr = storeBusinessDate;
              const yesterdayStr = shiftBusinessDate(storeBusinessDate, -1);
              return (
                <>
                  <Button 
                    variant={analyticsPreset === "none" && selectedDate === todayStr ? "default" : "outline"} 
                    size="sm"
                    className="h-8"
                    onClick={() => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(todayStr); }}
                  >
                    Today
                  </Button>
                  <Button 
                    variant={analyticsPreset === "none" && selectedDate === yesterdayStr ? "default" : "outline"} 
                    size="sm"
                    className="h-8"
                    onClick={() => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(yesterdayStr); }}
                  >
                    Yesterday
                  </Button>
                </>
              );
            })()}
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(e.target.value); }}
              className="w-40 h-8"
            />
            {activeTab === "analytics" && (
              <Select value={analyticsPreset} onValueChange={setAnalyticsPreset}>
                <SelectTrigger className="w-[150px] h-8">
                  <SelectValue placeholder="Range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Single day</SelectItem>
                  <SelectItem value="last7">Last 7 days</SelectItem>
                  <SelectItem value="thisMonth">This month</SelectItem>
                  <SelectItem value="lastMonth">Last month</SelectItem>
                  <SelectItem value="thisYear">This year</SelectItem>
                </SelectContent>
              </Select>
            )}
            {activeTab === "register" && (
              <Button variant="outline" size="sm" className="h-8" onClick={exportToExcel} disabled={isLoading || !summary}>
                <FileSpreadsheet className="w-4 h-4 mr-2" />
                Export Excel
              </Button>
            )}
            <Button variant="outline" size="icon" className="h-8 w-8" onClick={() => { fetchReport(); fetchExistingCounters(); }} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        )}
      </div>

      {/* Main Tabs: Register, Counters, History */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
        {/* Only show TabsList if more than one tab is visible */}
        {[!hideTabs.includes("register"), !hideTabs.includes("counters"), !hideTabs.includes("history"), !hideTabs.includes("analytics")].filter(Boolean).length > 1 && (
          <TabsList className="h-auto w-full sm:w-auto flex-wrap justify-start gap-1 rounded-xl bg-muted p-1.5 text-foreground">
            {!hideTabs.includes("register") && (
              <TabsTrigger value="register" className={tabTriggerClass}>
                <CurrencyIcon className="w-4 h-4" />
                Cash Register
              </TabsTrigger>
            )}
            {!hideTabs.includes("counters") && (
              <TabsTrigger value="counters" className={tabTriggerClass}>
                <Users className="w-4 h-4" />
                Cash Counters
              </TabsTrigger>
            )}
            {!hideTabs.includes("history") && (
              <TabsTrigger value="history" className={tabTriggerClass}>
                <Calendar className="w-4 h-4" />
                History
              </TabsTrigger>
            )}
            {isPro && !hideTabs.includes("analytics") && (
              <TabsTrigger value="analytics" className={tabTriggerClass}>
                <TrendingUp className="w-4 h-4" />
                Analytics
              </TabsTrigger>
            )}
          </TabsList>
        )}

        {/* Analytics toolbar (right side) */}
        {activeTab === "analytics" && (
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:ml-auto sm:justify-end">
            <span className="text-sm text-muted-foreground">Quick:</span>
            <Button
              variant={analyticsPreset === "none" && selectedDate === storeBusinessDate ? "default" : "outline"}
              size="sm" className="h-8 rounded-[10px]"
              onClick={() => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(storeBusinessDate); }}
            >Today</Button>
            <Button
              variant={analyticsPreset === "none" && selectedDate === shiftBusinessDate(storeBusinessDate, -1) ? "default" : "outline"}
              size="sm" className="h-8 rounded-[10px]"
              onClick={() => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(shiftBusinessDate(storeBusinessDate, -1)); }}
            >Yesterday</Button>
            <Input
              type="date" value={selectedDate}
              onChange={(e) => { setAnalyticsPreset("none"); setDateTouched(true); setSelectedDate(e.target.value); }}
              className="w-40 max-w-full h-8 rounded-[10px]" aria-label="Report date"
            />
            <Select value={analyticsPreset} onValueChange={setAnalyticsPreset}>
              <SelectTrigger className="w-[150px] h-8"><SelectValue placeholder="Range" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Single day</SelectItem>
                <SelectItem value="last7">Last 7 days</SelectItem>
                <SelectItem value="thisMonth">This month</SelectItem>
                <SelectItem value="lastMonth">Last month</SelectItem>
                <SelectItem value="thisYear">This year</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" className="h-8 w-8 rounded-xl" aria-label="Refresh cash register"
              onClick={() => { fetchReport(); fetchExistingCounters(); }} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
            </Button>
            <Button variant="default" size="sm" className="h-9 gap-2 rounded-xl px-4 font-medium shadow-[0_4px_14px_-4px_hsl(var(--primary)/0.45)]"
              onClick={() => window.dispatchEvent(new CustomEvent("counter-analytics-export"))}>
              <FileSpreadsheet className="w-4 h-4" />
              Export Excel
            </Button>
          </div>
        )}
        </div>

        {/* Cash Register Tab - Sales Summary */}
        <TabsContent value="register" className="space-y-6">
          {/* Recently Paid - Show WhatsApp button */}
          {paidOrders.size > 0 && storeInfo?.whatsapp_bill_enabled && hasWhatsAppAddon && (
            <Card className="border-green-500/30 bg-green-500/5">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessageCircle className="w-5 h-5 text-green-500" />
                  Send Bill via WhatsApp
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {Array.from(paidOrders.entries()).map(([orderId, { order, paymentMethod }]) => (
                    <div key={orderId} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-3 bg-background rounded-lg border">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">{order.order_number}</span>
                          <Badge variant="outline" className="text-xs capitalize">{paymentMethod}</Badge>
                        </div>
                        {order.customer_name && <p className="text-sm text-muted-foreground">{order.customer_name}</p>}
                      </div>
                      <div className="font-bold text-lg">{cs}{order.total_amount}</div>
                      <div className="flex gap-2">
                        {order.customer_phone ? (
                          <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white" onClick={() => handleSendWhatsApp(order, paymentMethod)}>
                            <MessageCircle className="w-3 h-3 mr-1" />Send WhatsApp
                          </Button>
                        ) : <span className="text-xs text-muted-foreground">No phone number</span>}
                        <Button size="sm" variant="ghost" onClick={() => { setPaidOrders(prev => { const next = new Map(prev); next.delete(orderId); return next; }); }}>Dismiss</Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pending Payments */}
          {pendingOrders.length > 0 && (
            <Card className="border-yellow-500/30 bg-yellow-500/5">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Clock className="w-5 h-5 text-yellow-500" />
                  Pending Payments
                  <Badge className="bg-yellow-500/20 text-yellow-500 border-yellow-500/30">{pendingOrders.length} orders</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground mb-4">
                  These orders are accepted but payment is not recorded. Total pending: {cs}{pendingOrders.reduce((sum, o) => sum + o.total_amount, 0).toLocaleString()}
                </p>
                <div className="space-y-3">
                  {pendingOrders.map(order => (
                    <div key={order.id} className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-3 bg-background rounded-lg border">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold">{order.order_number}</span>
                          <Badge variant="outline" className="text-xs">{order.order_type.replace('_', ' ')}</Badge>
                        </div>
                        {order.customer_name && <p className="text-sm text-muted-foreground">{order.customer_name}</p>}
                        <p className="text-xs text-muted-foreground">{format(new Date(order.created_at), 'h:mm a')}</p>
                      </div>
                      <div className="font-bold text-lg">{cs}{order.total_amount}</div>
                      <div className="flex gap-2 flex-wrap">
                        <Button size="sm" variant="outline" className="bg-green-500/10 border-green-500/30 hover:bg-green-500/20" onClick={() => markAsPaid(order.id, "cash")} disabled={processingPayment === order.id}>
                          <Wallet className="w-3 h-3 mr-1" />Cash
                        </Button>
                        <Button size="sm" variant="outline" className="bg-blue-500/10 border-blue-500/30 hover:bg-blue-500/20" onClick={() => markAsPaid(order.id, "upi")} disabled={processingPayment === order.id}>
                          <Smartphone className="w-3 h-3 mr-1" />UPI
                        </Button>
                        <Button size="sm" variant="outline" className="bg-purple-500/10 border-purple-500/30 hover:bg-purple-500/20" onClick={() => markAsPaid(order.id, "card")} disabled={processingPayment === order.id}>
                          <CreditCard className="w-3 h-3 mr-1" />Card
                        </Button>
                        <Button size="sm" variant="outline" className="bg-primary/10 border-primary/30 hover:bg-primary/20" onClick={() => setSplitOrder(order)} disabled={processingPayment === order.id}>
                          <Split className="w-3 h-3 mr-1" />Split Payment
                        </Button>
                        {walletActive && (
                          <Button size="sm" variant="outline" className="bg-amber-500/10 border-amber-500/30 hover:bg-amber-500/20" onClick={() => markAsPaid(order.id, "wallet")} disabled={processingPayment === order.id || !order.customer_phone} title={!order.customer_phone ? "Customer phone required" : "Pay from wallet"}>
                            <Coins className="w-3 h-3 mr-1" />Wallet
                          </Button>
                        )}
                        {walletActive && order.customer_phone && (
                          <Button size="sm" variant="outline" className="bg-amber-500/10 border-amber-500/40 text-amber-700 hover:bg-amber-500/20" onClick={() => setRechargeOrder(order)} title="Recharge customer wallet">
                            <Plus className="w-3 h-3 mr-1" />Recharge
                          </Button>
                        )}
                        <Button size="sm" variant="outline" className="bg-red-500/10 border-red-500/30 text-red-700 hover:bg-red-500/20" onClick={() => setDueOrder(order)} title="Mark as due (Khata)">
                          <BookMarked className="w-3 h-3 mr-1" />Due
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {summary && (
            <>
              {/* Summary Cards */}
              <div className={`grid grid-cols-1 md:grid-cols-2 ${walletActive ? "lg:grid-cols-6" : "lg:grid-cols-5"} gap-4`}>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <CurrencyIcon className="w-4 h-4" />Total Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{cs}{summary.totalSales.toLocaleString()}</div>
                    <p className="text-sm text-muted-foreground">{summary.totalOrders} orders</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <Wallet className="w-4 h-4" />Cash Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-green-600">{cs}{summary.cashSales.toLocaleString()}</div>
                    <p className="text-sm text-muted-foreground">{summary.cashOrderCount} orders</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <Smartphone className="w-4 h-4" />UPI Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-blue-600">{cs}{summary.upiSales.toLocaleString()}</div>
                    <p className="text-sm text-muted-foreground">{summary.upiOrderCount} orders</p>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <CreditCard className="w-4 h-4" />Card Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-purple-600">{cs}{summary.cardSales.toLocaleString()}</div>
                    <p className="text-sm text-muted-foreground">{summary.cardOrderCount} orders</p>
                  </CardContent>
                </Card>
                {walletActive && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                        <Coins className="w-4 h-4" />Wallet Sales
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-amber-600">{cs}{summary.walletSales.toLocaleString()}</div>
                      <p className="text-sm text-muted-foreground">{summary.walletOrderCount} orders</p>
                    </CardContent>
                  </Card>
                )}
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                      <BookMarked className="w-4 h-4" />Dues (Khata)
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold text-rose-600">{cs}{summary.duesTotal.toLocaleString()}</div>
                    <p className="text-sm text-muted-foreground">{summary.duesCount} orders</p>
                  </CardContent>
                </Card>
              </div>

              {/* Payment & Order Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Payment Method Breakdown</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex justify-between items-center p-3 bg-green-500/10 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Wallet className="w-5 h-5 text-green-600" />
                          <div><p className="font-medium">Cash</p><p className="text-sm text-muted-foreground">{summary.cashOrderCount} orders</p></div>
                        </div>
                        <span className="text-xl font-bold">{cs}{summary.cashSales.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-blue-500/10 rounded-lg">
                        <div className="flex items-center gap-3">
                          <Smartphone className="w-5 h-5 text-blue-600" />
                          <div><p className="font-medium">UPI</p><p className="text-sm text-muted-foreground">{summary.upiOrderCount} orders</p></div>
                        </div>
                        <span className="text-xl font-bold">{cs}{summary.upiSales.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between items-center p-3 bg-purple-500/10 rounded-lg">
                        <div className="flex items-center gap-3">
                          <CreditCard className="w-5 h-5 text-purple-600" />
                          <div><p className="font-medium">Card</p><p className="text-sm text-muted-foreground">{summary.cardOrderCount} orders</p></div>
                        </div>
                        <span className="text-xl font-bold">{cs}{summary.cardSales.toLocaleString()}</span>
                      </div>
                      {walletActive && (
                        <div className="flex justify-between items-center p-3 bg-amber-500/10 rounded-lg">
                          <div className="flex items-center gap-3">
                            <Coins className="w-5 h-5 text-amber-600" />
                            <div><p className="font-medium">Wallet</p><p className="text-sm text-muted-foreground">{summary.walletOrderCount} orders</p></div>
                          </div>
                          <span className="text-xl font-bold">{cs}{summary.walletSales.toLocaleString()}</span>
                        </div>
                      )}
                    </div>
                    <Separator />
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Refund Owed ({summary.refundCount} orders)</span>
                        <span>{cs}{summary.refundTotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Tax Collected</span>
                        <span>{cs}{summary.taxCollected.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Discounts Given</span>
                        <span className="text-red-500">-{cs}{summary.discountsGiven.toFixed(2)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Sales by Bill Type</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="p-3 bg-muted rounded-lg text-center">
                        <p className="text-sm text-muted-foreground">Dine-In</p>
                        <p className="text-2xl font-bold">{cs}{summary.dineInSales.toLocaleString()}</p>
                      </div>
                      <div className="p-3 bg-muted rounded-lg text-center">
                        <p className="text-sm text-muted-foreground">Takeaway</p>
                        <p className="text-2xl font-bold">{cs}{summary.takeawaySales.toLocaleString()}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Wallet Recharges by Payment Method */}
              {walletActive && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Coins className="w-5 h-5 text-amber-600" />
                      Wallet Recharges by Payment Method
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-3 rounded-lg bg-green-500/10 text-center">
                        <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Wallet className="w-3 h-3" />Cash</p>
                        <p className="text-xl font-bold text-green-700">{cs}{summary.rechargeCash.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{summary.rechargeCashCount} recharges</p>
                      </div>
                      <div className="p-3 rounded-lg bg-blue-500/10 text-center">
                        <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Smartphone className="w-3 h-3" />UPI</p>
                        <p className="text-xl font-bold text-blue-700">{cs}{summary.rechargeUpi.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{summary.rechargeUpiCount} recharges</p>
                      </div>
                      <div className="p-3 rounded-lg bg-purple-500/10 text-center">
                        <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><CreditCard className="w-3 h-3" />Card</p>
                        <p className="text-xl font-bold text-purple-700">{cs}{summary.rechargeCard.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{summary.rechargeCardCount} recharges</p>
                      </div>
                      <div className="p-3 rounded-lg bg-amber-500/10 text-center">
                        <p className="text-xs text-muted-foreground">Total Recharged</p>
                        <p className="text-xl font-bold text-amber-700">{cs}{summary.rechargeTotal.toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground">{summary.rechargeCount} total</p>
                      </div>
                    </div>
                    {summary.rechargeOther > 0 && (
                      <p className="text-xs text-muted-foreground mt-2">Other methods: {cs}{summary.rechargeOther.toLocaleString()} ({summary.rechargeOtherCount} recharges)</p>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Membership Card Sales by Tier */}
              {membershipActive && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Crown className="w-5 h-5 text-amber-600" />
                      Membership Card Sales
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {membershipError ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                        <AlertCircle className="w-10 h-10 text-destructive" />
                        <p className="text-sm font-medium text-destructive">Couldn't load membership sales</p>
                        <p className="text-xs text-muted-foreground">{membershipError}</p>
                      </div>
                    ) : summary.membershipTotalCount === 0 ? (
                      <div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
                        <Inbox className="w-10 h-10 text-muted-foreground/60" />
                        <p className="text-sm font-medium">No membership cards sold yet</p>
                        <p className="text-xs text-muted-foreground">Bronze, Silver and Gold sales for this period will appear here.</p>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                        <div className="p-3 rounded-lg bg-orange-500/10 text-center">
                          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-orange-700" />Bronze</p>
                          <p className="text-xl font-bold text-orange-700">{cs}{summary.membershipBronze.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{summary.membershipBronzeCount} sold</p>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-400/10 text-center">
                          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-slate-500" />Silver</p>
                          <p className="text-xl font-bold text-slate-600">{cs}{summary.membershipSilver.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{summary.membershipSilverCount} sold</p>
                        </div>
                        <div className="p-3 rounded-lg bg-yellow-500/10 text-center">
                          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1"><Crown className="w-3 h-3 text-yellow-600" />Gold</p>
                          <p className="text-xl font-bold text-yellow-700">{cs}{summary.membershipGold.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{summary.membershipGoldCount} sold</p>
                        </div>
                        <div className="p-3 rounded-lg bg-primary/10 text-center">
                          <p className="text-xs text-muted-foreground">Total Membership Sales</p>
                          <p className="text-xl font-bold text-primary">{cs}{summary.membershipTotal.toLocaleString()}</p>
                          <p className="text-xs text-muted-foreground">{summary.membershipTotalCount} total</p>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {/* Counter Contribution Breakdown */}
              {counterSummaries.size > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <Users className="w-5 h-5" />
                      Counter-wise Contribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {/* Total Summary Row */}
                      <div className="p-4 border-2 border-primary/30 rounded-lg bg-primary/5">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                          <h4 className="font-bold text-base">📊 Total (All Counters)</h4>
                          <div className="flex items-center gap-2">
                            <Badge variant="default">{summary.totalOrders} orders</Badge>
                            <span className="text-2xl font-bold">{cs}{summary.totalSales.toLocaleString()}</span>
                          </div>
                        </div>
                        <div className={`grid ${walletActive ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"} gap-3`}>
                          <div className="p-2 bg-green-500/10 rounded-lg text-center">
                            <p className="text-xs text-muted-foreground">Cash</p>
                            <p className="font-bold text-green-600">{cs}{summary.cashSales.toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">{summary.cashOrderCount} orders</p>
                          </div>
                          <div className="p-2 bg-blue-500/10 rounded-lg text-center">
                            <p className="text-xs text-muted-foreground">UPI</p>
                            <p className="font-bold text-blue-600">{cs}{summary.upiSales.toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">{summary.upiOrderCount} orders</p>
                          </div>
                          <div className="p-2 bg-purple-500/10 rounded-lg text-center">
                            <p className="text-xs text-muted-foreground">Card</p>
                            <p className="font-bold text-purple-600">{cs}{summary.cardSales.toLocaleString()}</p>
                            <p className="text-xs text-muted-foreground">{summary.cardOrderCount} orders</p>
                          </div>
                          {walletActive && (
                            <div className="p-2 bg-amber-500/10 rounded-lg text-center">
                              <p className="text-xs text-muted-foreground">Wallet</p>
                              <p className="font-bold text-amber-600">{cs}{summary.walletSales.toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">{summary.walletOrderCount} orders</p>
                            </div>
                          )}
                        </div>
                      </div>

                      {Array.from(counterSummaries.entries()).map(([counterName, ctrSum]) => (
                        <div key={counterName} className="p-4 border rounded-lg bg-muted/30">
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                            <h4 className="font-semibold text-base">{counterName}</h4>
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary">{ctrSum.totalOrders} orders</Badge>
                              <span className="text-xl font-bold">{cs}{ctrSum.totalSales.toLocaleString()}</span>
                            </div>
                          </div>
                          <div className={`grid ${walletActive ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"} gap-3`}>
                            <div className="p-2 bg-green-500/10 rounded-lg text-center">
                              <p className="text-xs text-muted-foreground">Cash</p>
                              <p className="font-bold text-green-600">{cs}{ctrSum.cashSales.toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">{ctrSum.cashOrderCount} orders</p>
                            </div>
                            <div className="p-2 bg-blue-500/10 rounded-lg text-center">
                              <p className="text-xs text-muted-foreground">UPI</p>
                              <p className="font-bold text-blue-600">{cs}{ctrSum.upiSales.toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">{ctrSum.upiOrderCount} orders</p>
                            </div>
                            <div className="p-2 bg-purple-500/10 rounded-lg text-center">
                              <p className="text-xs text-muted-foreground">Card</p>
                              <p className="font-bold text-purple-600">{cs}{ctrSum.cardSales.toLocaleString()}</p>
                              <p className="text-xs text-muted-foreground">{ctrSum.cardOrderCount} orders</p>
                            </div>
                            {walletActive && (
                              <div className="p-2 bg-amber-500/10 rounded-lg text-center">
                                <p className="text-xs text-muted-foreground">Wallet</p>
                                <p className="font-bold text-amber-600">{cs}{ctrSum.walletSales.toLocaleString()}</p>
                                <p className="text-xs text-muted-foreground">{ctrSum.walletOrderCount} orders</p>
                              </div>
                            )}
                          </div>
                          {/* Contribution percentage */}
                          {summary && summary.totalSales > 0 && (
                            <div className="mt-3">
                              <div className="flex justify-between text-sm text-muted-foreground mb-1">
                                <span>Contribution</span>
                                <span>{((ctrSum.totalSales / summary.totalSales) * 100).toFixed(1)}%</span>
                              </div>
                              <div className="w-full bg-muted rounded-full h-2">
                                <div 
                                  className="bg-primary rounded-full h-2 transition-all" 
                                  style={{ width: `${(ctrSum.totalSales / summary.totalSales) * 100}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>

        {/* Cash Counters Tab */}
        {counterLimit > 0 && <TabsContent value="counters" className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Cash Counters
                </CardTitle>
                {!isPro && storeCounters.length >= STARTER_COUNTER_LIMIT ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Crown className="w-4 h-4 text-amber-500" />
                    <span>Upgrade to Pro for more counters</span>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setShowAddCounter(true)}>
                    <Plus className="w-4 h-4 mr-1" />
                    Add Counter
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {storeCounters.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Users className="w-12 h-12 text-muted-foreground/40 mb-3" />
                  <p className="text-lg font-medium text-muted-foreground">No counters yet</p>
                  <p className="text-sm text-muted-foreground/70 mb-4">Add your first cash counter to get started</p>
                  <Button size="sm" onClick={() => setShowAddCounter(true)}>
                    <Plus className="w-4 h-4 mr-1" /> Add Counter
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {storeCounters.map((sc) => (
                    <div key={sc.id} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 border rounded-lg bg-muted/30 hover:bg-muted/50 transition-colors">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-base truncate">{sc.counter_name}</h3>
                          {!permittedCounterIds.has(sc.id) && <Badge variant="outline">Unavailable on current plan</Badge>}
                          {sc.password && (
                            <Badge variant="outline" className="text-[10px] px-1.5 py-0 bg-primary/10 text-primary border-primary/30">
                              🔒
                            </Badge>
                          )}
                        </div>
                        {sc.cashier_name && (
                          <p className="text-sm text-muted-foreground mt-0.5">Cashier: {sc.cashier_name}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingCounter(sc);
                            setEditCounterPassword(sc.password || "");
                            setEditCounterCashier(sc.cashier_name || "");
                            setShowEditCounter(true);
                          }}
                          disabled={!permittedCounterIds.has(sc.id)}
                        >
                          <FileText className="w-3.5 h-3.5 mr-1" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const url = `${window.location.origin}/cash-counter/${storeId}/${encodeURIComponent(sc.counter_name)}`;
                            navigator.clipboard.writeText(url);
                            toast({ title: "Link copied!", description: `Share this link with the ${sc.counter_name} cashier.` });
                          }}
                          disabled={!permittedCounterIds.has(sc.id)}
                        >
                          <Share2 className="w-3.5 h-3.5 mr-1" /> Share Link
                        </Button>
                        <Button
                          variant="destructive"
                          size="sm"
                          onClick={() => {
                            setCounterToDelete(sc.id);
                            setShowDeleteConfirmation(true);
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-1" /> Remove
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>}

        <TabsContent value="history">
          <CashHistoryReport storeId={storeId} />
        </TabsContent>

        <TabsContent value="analytics">
          {isPro && (() => {
            const now = new Date();
            let range: { start: string; end: string } | undefined;
            switch (analyticsPreset) {
              case "last7":
                range = { start: startOfDay(subDays(now, 6)).toISOString(), end: endOfDay(now).toISOString() };
                break;
              case "thisMonth":
                range = { start: startOfMonth(now).toISOString(), end: endOfMonth(now).toISOString() };
                break;
              case "lastMonth": {
                const lm = subMonths(now, 1);
                range = { start: startOfMonth(lm).toISOString(), end: endOfMonth(lm).toISOString() };
                break;
              }
              case "thisYear":
                range = { start: startOfYear(now).toISOString(), end: endOfYear(now).toISOString() };
                break;
            }
            return (
              <CounterAnalytics
                storeId={storeId}
                selectedDate={range ? undefined : selectedDate}
                dateRange={range}
              />
            );
          })()}
        </TabsContent>
      </Tabs>

      {/* Add Counter Dialog */}
      <Dialog open={showAddCounter} onOpenChange={setShowAddCounter}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5" />
              Add New Cash Counter
            </DialogTitle>
            <DialogDescription>
              Create a new cash counter for a different cashier or billing station.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label>Counter Name *</Label>
              <Input
                placeholder="e.g. Counter 2, Main Counter, Drive-Through"
                value={newCounterName}
                onChange={(e) => setNewCounterName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Cashier Name</Label>
              <Input
                placeholder="e.g. Rahul, Priya"
                value={newCashierName}
                onChange={(e) => setNewCashierName(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Password (for shared link access)</Label>
              <div className="relative">
                <Input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="Set a password for this counter"
                  value={newCounterPassword}
                  onChange={(e) => setNewCounterPassword(e.target.value)}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                >
                  {showNewPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Employees will need this password to access the counter via shared link.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddCounter(false)}>Cancel</Button>
            <Button onClick={addCounter}>Add Counter</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Counter Dialog */}
      <Dialog open={showEditCounter} onOpenChange={setShowEditCounter}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5" />
              Edit {editingCounter?.counter_name}
            </DialogTitle>
            <DialogDescription>
              Update cashier name and password for this counter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label>Cashier Name</Label>
              <Input
                placeholder="e.g. Rahul, Priya"
                value={editCounterCashier}
                onChange={(e) => setEditCounterCashier(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label>Password</Label>
              <div className="relative">
                <Input
                  type={showEditPassword ? "text" : "password"}
                  placeholder="Set or update password"
                  value={editCounterPassword}
                  onChange={(e) => setEditCounterPassword(e.target.value)}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowEditPassword(!showEditPassword)}
                >
                  {showEditPassword ? <EyeOff className="h-4 w-4 text-muted-foreground" /> : <Eye className="h-4 w-4 text-muted-foreground" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Leave empty to remove password protection.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEditCounter(false)}>Cancel</Button>
            <Button onClick={updateStoreCounter}>Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save Confirmation Dialog */}
      <AlertDialog open={showSaveConfirmation} onOpenChange={setShowSaveConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Save className="w-5 h-5 text-primary" />
              Confirm Save — {currentCounter?.counter_name}
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              <p>Saving cash reconciliation for <strong>{currentCounter?.counter_name}</strong>{currentCounter?.cashier_name ? ` (Cashier: ${currentCounter.cashier_name})` : ''} on <strong>{format(new Date(selectedDate), 'dd MMMM yyyy')}</strong>.</p>
              
              <div className="bg-muted p-3 rounded-lg space-y-2 text-sm">
                <div className="flex justify-between">
                  <span>Opening Balance:</span>
                  <span className="font-medium">{cs}{currentCounter?.opening_balance.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cash Sales:</span>
                  <span className="font-medium text-green-600">{cs}{currentCounterSales.cashSales.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cash Expenses:</span>
                  <span className="font-medium text-orange-600">-{cs}{currentCounterExpenses.toLocaleString()}</span>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <span>Expected Cash:</span>
                  <span className="font-bold">{cs}{expectedCash.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Actual Cash:</span>
                  <span className="font-medium">{cs}{parseFloat(currentCounter?.actual_cash || '0').toLocaleString()}</span>
                </div>
                <div className={`flex justify-between border-t pt-2 ${difference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  <span>Difference:</span>
                  <span className="font-bold">{difference >= 0 ? '+' : ''}{cs}{difference.toFixed(2)}</span>
                </div>
              </div>

              {difference !== 0 && (
                <div className={`flex items-center gap-2 p-2 rounded text-sm ${difference > 0 ? 'bg-yellow-500/10 text-yellow-600' : 'bg-red-500/10 text-red-600'}`}>
                  <AlertTriangle className="w-4 h-4" />
                  <span>{difference > 0 ? 'Cash surplus detected' : 'Cash shortage detected'}</span>
                </div>
              )}

              <p className="text-muted-foreground">Are you sure you want to save this report?</p>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSaving}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={saveCashRegister} disabled={isSaving}>
              {isSaving ? "Saving..." : "Confirm & Save"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Counter Confirmation */}
      <AlertDialog open={showDeleteConfirmation} onOpenChange={setShowDeleteConfirmation}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-destructive" />
              Delete Counter?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove this counter and its saved reconciliation data. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setCounterToDelete(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={removeCounter} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete Counter
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <WalletRechargeDialog
        open={!!rechargeOrder}
        onOpenChange={(o) => { if (!o) setRechargeOrder(null); }}
        storeId={storeId}
        customerName={rechargeOrder?.customer_name || ""}
        customerPhone={String(rechargeOrder?.customer_phone || "").replace(/\D/g, "").slice(-10)}
        currencySymbol={cs}
        counterName={null}
        onSuccess={() => { setRechargeOrder(null); fetchPendingOrders(); }}
      />
      <SplitPaymentDialog
        order={splitOrder}
        storeId={storeId}
        currencySymbol={cs}
        onClose={() => setSplitOrder(null)}
        onSuccess={(saved) => {
          const pending = pendingOrders.find(o => o.id === saved.id);
          setPaidOrders(prev => new Map(prev).set(saved.id, { order: pending || saved, paymentMethod: receiptPaymentLabel(saved, cs) }));
          toast({ title: "Split payment recorded" });
          fetchPendingOrders();
          fetchReport();
        }}
      />
      <MarkAsDueDialog
        open={!!dueOrder}
        onOpenChange={(o) => { if (!o) setDueOrder(null); }}
        storeId={storeId}
        order={dueOrder}
        counterName={null}
        currencySymbol={cs}
        onSuccess={() => { setDueOrder(null); fetchPendingOrders(); }}
      />
    </div>
  );
};
