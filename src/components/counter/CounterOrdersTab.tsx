import { openWhatsAppShare } from "@/lib/whatsapp-share";
import { withStoreDrugLicense } from "@/lib/drug-license";
import { cq, ck } from "@/lib/offline/cached-query";
import { updateRow, getUnsyncedRows } from "@/lib/offline/writes";
import { isOnlineNow, useConnectivity } from "@/lib/offline/connectivity";
import { useState, useEffect, useMemo } from "react";
import { receiptPaymentLabel } from "@/lib/receipt-payment-label";
import { fetchReturnsByOrder, type OrderReturnSummary } from "@/lib/customer-returns";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { CheckCircle, XCircle, Clock, Eye, RefreshCw, Store, ShoppingBag, Coffee, Truck, Smartphone, CreditCard, MessageCircle, Gift, Crown, Wallet as WalletIcon, FileText, Search, Globe, CalendarIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { syncBillQrFromDb } from "@/lib/bill-qr-visibility";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { getPresetBusinessRange } from "@/lib/business-day";
import { format, startOfDay, subDays } from "date-fns";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useCurrency } from "@/hooks/useCurrency";
import { generateBillPdfAndSendWhatsApp } from "@/lib/whatsapp-bill";
import { encodeCustomerId } from "@/lib/customer-id";
import { buildWalletUrl, buildWalletWhatsAppMessage } from "@/lib/customer-wallet";
import { displayTaxableValue, getDisplayDiscountAmount, getDiscountBreakdownLines, splitGst } from "@/lib/order-math";
import { printInFormat } from "@/components/store/BillFormatSelector";
import { effectiveBillFormat, shouldShowToken, subscribeKotBillMode } from "@/lib/kot-bill-mode";
import { DeleteOrderDialog, DeleteIcon } from "@/components/store/OrderDeletionUI";

const formatToken = (n: number | null | undefined) =>
  n == null ? "" : `T-${String(n).padStart(3, "0")}`;

interface Order {
  id: string;
  order_number: string;
  customer_name: string | null;
  customer_phone: string | null;
  customer_gst_number?: string | null;
  order_type: string;
  status: string;
  total_amount: number;
  payment_method: string | null;
  payment_status: string;
  created_at: string;
  counter_name: string | null;
  is_online_order: boolean | null;
  online_platform: string | null;
  due_amount?: number | null;
  previous_dues_cleared?: number | null;
  subtotal?: number | null;
  tax_amount?: number | null;
  packing_charge?: number | null;
  milestone_discount?: number | null;
  milestone_percent?: number | null;
  membership_discount?: number | null;
  membership_percent?: number | null;
  membership_label?: string | null;
  promo_discount?: number | null;
  promo_code?: string | null;
  stamp_reward_discount?: number | null;
  stamp_reward_label?: string | null;
  token_number?: number | null;
  special_instructions?: string | null;
}

interface OrderItem {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  special_instructions: string | null;
}

interface CounterOrdersTabProps {
  storeId: string;
  counterName: string;
}

type TabFilter = "all" | "pending" | "accepted" | "rejected" | "completed";

export const CounterOrdersTab = ({ storeId, counterName }: CounterOrdersTabProps) => {
  const cs = useCurrency(storeId);
  const { isOnline } = useConnectivity();
  useEffect(() => { if (storeId) void syncBillQrFromDb(storeId); }, [storeId]);

  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [returnsByOrder, setReturnsByOrder] = useState<Map<string, OrderReturnSummary>>(new Map());
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [deleteOrder, setDeleteOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<TabFilter>("all");
  const [storeSettings, setStoreSettings] = useState<any>(null);
  const [stampModuleEnabled, setStampModuleEnabled] = useState(false);
  const [membershipModuleEnabled, setMembershipModuleEnabled] = useState(false);
  const [walletModuleEnabled, setWalletModuleEnabled] = useState(false);

  const [kotMode, setKotMode] = useState<boolean>(shouldShowToken());
  useEffect(() => subscribeKotBillMode(setKotMode), []);

  // Search / filters / date range (mirrors admin Orders tab)
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<string>("7days");
  const [dateFrom, setDateFrom] = useState<Date>(startOfDay(subDays(new Date(), 7)));
  const [dateTo, setDateTo] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  const { resetTime, businessDate, loaded: businessDayLoaded } = useStoreBusinessDay(storeId);
  const activeRange = useMemo(() => datePreset === "custom"
    ? { start: dateFrom.toISOString(), end: dateTo.toISOString() }
    : getPresetBusinessRange(datePreset, resetTime), [datePreset, dateFrom, dateTo, resetTime, businessDate]);
  const handleDatePreset = (preset: string) => setDatePreset(preset);

  useEffect(() => {
    fetchStoreSettings();
    fetchModuleFlags();
  }, [storeId]);

  const fetchStoreSettings = async () => {
    const { data } = await cq(ck(storeId, "store:counter_settings"), () => withStoreDrugLicense(supabase
      .from("medico_stores")
      .select("name, tagline, address, contact_number, gst_percentage, upi_id, upi_name, logo_url, slug, default_bill_format, kot_bill_print_delay_ms")
      .eq("id", storeId)
      .single(), storeId), { fresh: true });
    if (data) setStoreSettings(data);
  };

  const fetchModuleFlags = async () => {
    const [stampRes, memRes, storeRes] = await Promise.all([
      cq(ck(storeId, "flags:stamp"), () => supabase.from("medico_stamp_settings").select("is_enabled").eq("store_id", storeId).maybeSingle(), { fresh: true }),
      cq(ck(storeId, "flags:membership"), () => (supabase as any).from("medico_membership_settings").select("is_enabled").eq("store_id", storeId).maybeSingle(), { fresh: true }),
      cq(ck(storeId, "flags:wallet"), () => (supabase as any).from("medico_stores").select("wallet_enabled").eq("id", storeId).maybeSingle(), { fresh: true }),
    ]);
    setStampModuleEnabled(!!(stampRes.data as any)?.is_enabled);
    setMembershipModuleEnabled(!!(memRes as any)?.data?.is_enabled);
    setWalletModuleEnabled(!!(storeRes as any)?.data?.wallet_enabled);
  };

  useEffect(() => {
    fetchOrders();
    if (!isOnline) return;
    const channel = supabase
      .channel('counter-orders-realtime')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_orders',
        filter: `store_id=eq.${storeId}`,
      }, () => {
        fetchOrders();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, activeRange.start, activeRange.end, isOnline, businessDayLoaded]);

  const fetchOrders = async () => {
    setIsLoading(true);
    const { data, error } = await cq(ck(storeId, "orders", `${activeRange.start}|${activeRange.end}`), () => supabase
      .from("medico_orders")
      .select("*")
      .eq("store_id", storeId)
      .neq("status", "deleted")
      .gte("created_at", activeRange.start)
      .lte("created_at", activeRange.end)
      .order("created_at", { ascending: false })
      .limit(500), { fresh: true });

    if (error && isOnlineNow()) {
      console.error("[CounterOrdersTab] fetchOrders error:", error);
      setIsLoading(false);
      return;
    }

    const pending = (await getUnsyncedRows(storeId, "orders")).filter(o => o.created_at >= activeRange.start && o.created_at <= activeRange.end);
    const merged = new Map((data || []).map((o: any) => [o.id, o]));
    for (const row of pending) merged.set(row.id, { ...merged.get(row.id), ...row, pending_sync: true });
    const rows = Array.from(merged.values()).filter((o: any) => o.status !== "deleted").sort((a: any,b: any) => String(b.created_at).localeCompare(String(a.created_at)));
    if (rows.length > 0) {
      setOrders(rows.map((o: any) => ({
        ...o,
        is_online_order: o.is_online_order ?? false,
        online_platform: o.online_platform ?? null,
      })));
      if (isOnlineNow()) fetchReturnsByOrder((data || []).map((o: any) => o.id)).then(setReturnsByOrder).catch(() => {});
    } else {
      setOrders([]);
    }
    setIsLoading(false);
  };

  const handleAcceptOrder = async (order: Order) => {
    const prevStatus = order.status;
    if (!isOnlineNow() && order.customer_phone) { toast({ title: "Connection needed for customer loyalty updates", variant: "destructive" }); return; }
    const { error } = await updateRow(storeId, "order_status", order.id, { status: "accepted" });

    if (error) {
      toast({ title: "Error accepting bill", variant: "destructive" });
      return;
    }

    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: "accepted" } : o));
    if (!isOnlineNow()) { toast({ title: "Bill accepted offline" }); return; }

    // Award the loyalty stamp now that the order has been accepted.
    const { creditStampForAcceptedOrder, shouldCreditStampOnTransition, getStoreStampConfig } =
      await import("@/lib/stamp-credit");
    if (
      shouldCreditStampOnTransition({
        prevStatus,
        nextStatus: "accepted",
        customerPhone: order.customer_phone,
        storeId,
      })
    ) {
      const { stampsRequired, minOrderValue } = await getStoreStampConfig(storeId);
      const orderTotal = Number(order.total_amount) || 0;
      if (stampsRequired > 0 && orderTotal >= minOrderValue) {
        await creditStampForAcceptedOrder({
          storeId,
          customerPhone: order.customer_phone!,
          orderId: order.id,
          customerName: order.customer_name,
          stampsRequired,
        });
      }
    }

    toast({ title: `Bill ${order.order_number} accepted` });
  };

  const handleRejectOrder = async (order: Order) => {
    const prevStatus = order.status;
    if (!isOnlineNow() && order.customer_phone) { toast({ title: "Connection needed for customer loyalty updates", variant: "destructive" }); return; }

    const { error } = await updateRow(storeId, "order_status", order.id, { status: "rejected" });

    if (error) {
      toast({ title: "Error rejecting bill", variant: "destructive" });
      return;
    }

    setOrders(prev => prev.map(o => o.id === order.id ? { ...o, status: "rejected" } : o));
    if (!isOnlineNow()) { toast({ title: "Bill rejected offline" }); return; }

    // Revoke the loyalty stamp awarded when the customer placed the order.
    const { revertStampForRejectedOrder, shouldRevertStampOnTransition } =
      await import("@/lib/stamp-revert");
    if (
      shouldRevertStampOnTransition({
        prevStatus,
        nextStatus: "rejected",
        customerPhone: order.customer_phone,
        storeId,
      })
    ) {
      await revertStampForRejectedOrder({
        storeId,
        customerPhone: order.customer_phone!,
        orderId: order.id,
      });
    }

    toast({ title: `Bill ${order.order_number} rejected` });
  };

  const handleSendWhatsApp = async (order: Order) => {
    if (!order.customer_phone || !storeSettings?.slug) {
      toast({ title: "Missing customer phone or store info", variant: "destructive" });
      return;
    }
    const { data: items } = await cq(ck(storeId, "order_items", order.id), () => supabase
      .from("medico_order_items")
      .select("item_name, quantity, total_price")
      .eq("order_id", order.id), { fresh: true });
    await generateBillPdfAndSendWhatsApp({
      storeId,
      storeName: storeSettings.name,
      storeSlug: storeSettings.slug,
      customerName: order.customer_name || "Customer",
      customerPhone: order.customer_phone,
      customerGstNumber: order.customer_gst_number,
      orderNumber: order.order_number,
      orderTotal: order.total_amount,
      paymentMethod: (order as any).payment_breakdown ? receiptPaymentLabel(order as any, cs) : (order.payment_method || undefined),
      items: (items || []).map((i: any) => ({ name: i.item_name, quantity: i.quantity, totalPrice: i.total_price })),
      logoUrl: storeSettings.logo_url || null,
      storeAddress: storeSettings.address || null,
      storePhone: storeSettings.contact_number || null,
      gstAmount: order.tax_amount ?? null,
      packingCharge: Number(order.packing_charge || 0) || null,
      discountAmount: getDisplayDiscountAmount({
        milestoneDiscount: Number(order.milestone_discount || 0),
        membershipDiscount: Number(order.membership_discount || 0),
        promoDiscount: Number(order.promo_discount || 0),
        stampRewardDiscount: Number(order.stamp_reward_discount || 0),
      } as any),
      subtotal: order.subtotal ?? null,
      milestoneDiscount: Number(order.milestone_discount || 0),
      milestonePercent: Number(order.milestone_percent || 0),
      membershipDiscount: Number(order.membership_discount || 0),
      membershipPercent: Number(order.membership_percent || 0),
      membershipLabel: order.membership_label || undefined,
      promoDiscount: Number(order.promo_discount || 0),
      promoCode: order.promo_code || undefined,
      stampRewardDiscount: Number(order.stamp_reward_discount || 0),
      stampRewardLabel: order.stamp_reward_label || undefined,
      orderType: order.order_type,
      currencySymbol: cs,
    });
  };

  const openWhatsAppWithLink = (phone: string, customerName: string | null, title: string, url: string) => {
    const name = customerName || "there";
    const sName = storeSettings?.name || "us";
    const message = `Hi ${name} 💛,\n\nHere's your *${title}* from ${sName}:\n${url}\n\nTap the link to view it anytime. ✨`;
    openWhatsAppShare(phone, message);
  };

  const handleShareLoyaltyCard = (order: Order) => {
    if (!order.customer_phone) { toast({ title: "Customer phone is missing", variant: "destructive" }); return; }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    const url = `${window.location.origin}/loyalty-card/${encodeCustomerId(storeId, phoneDigits)}`;
    openWhatsAppWithLink(order.customer_phone, order.customer_name, "Loyalty Card", url);
  };

  const handleShareMembershipCard = (order: Order) => {
    if (!order.customer_phone) { toast({ title: "Customer phone is missing", variant: "destructive" }); return; }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    const url = `${window.location.origin}/membership-card/${encodeCustomerId(storeId, phoneDigits)}`;
    openWhatsAppWithLink(order.customer_phone, order.customer_name, "Membership Card", url);
  };

  const handleShareWalletLink = async (order: Order) => {
    if (!order.customer_phone) { toast({ title: "Customer phone is missing", variant: "destructive" }); return; }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    try {
      const w = await resolveWalletCustomer(storeId, phoneDigits);
      const data = w ? { id: w.id, name: w.name, wallet_balance: w.balance } : null;
      if (!data?.id) { toast({ title: "Customer not found in wallet records", variant: "destructive" }); return; }
      const url = buildWalletUrl(storeId, data.id);
      const msg = buildWalletWhatsAppMessage(storeSettings?.name || "our store", order.customer_name || data.name || null, Number(data.wallet_balance) || 0, url, cs);
      window.open(`https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`, "_blank");
    } catch (e: any) {
      toast({ title: "Failed to share wallet link", description: e.message, variant: "destructive" });
    }
  };

  const viewOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    const { data } = await cq(ck(storeId, "order_items", order.id), () => supabase
      .from("medico_order_items")
      .select("*")
      .eq("order_id", order.id), { fresh: true });
    setOrderItems([...(data || []), ...(await getUnsyncedRows(storeId, "order_items")).filter(i => i.order_id === order.id && !(data || []).some((r: any) => r.id === i.id))]);
  };

  const getOrderDiscountInput = (order: Order) => ({
    milestoneDiscount: order.milestone_discount,
    milestonePercent: order.milestone_percent,
    membershipDiscount: order.membership_discount,
    membershipPercent: order.membership_percent,
    membershipLabel: order.membership_label,
    promoDiscount: order.promo_discount,
    promoCode: order.promo_code,
    stampRewardDiscount: order.stamp_reward_discount,
    stampRewardLabel: order.stamp_reward_label,
  });

  const handleFormatPrint = async (order: Order) => {
    if (!storeSettings) return;
    const { data: items } = await cq(ck(storeId, "order_items", order.id), () => supabase
      .from("medico_order_items")
      .select("*")
      .eq("order_id", order.id), { fresh: true });
    const itemsArr = [...(items || []), ...(await getUnsyncedRows(storeId, "order_items")).filter(i => i.order_id === order.id && !(items || []).some((r: any) => r.id === i.id))];
    const rawFmt =
      (storeSettings.default_bill_format as
        | "thermal58"
        | "thermal80"
        | "a4"
        | "a5"
        | "kot_thermal58"
        | "kot_thermal80") || "thermal58";
    const fmt = effectiveBillFormat(rawFmt) as typeof rawFmt;
    const isKotCombo = fmt === "kot_thermal58" || fmt === "kot_thermal80";

    // Validate tokenNumber: must be a finite integer in the Order Ticket day range (101-999).
    const rawToken = (order as any).token_number;
    const parsedToken =
      typeof rawToken === "number"
        ? rawToken
        : rawToken != null && rawToken !== "" && !Number.isNaN(Number(rawToken))
          ? Number(rawToken)
          : null;
    const tokenNumber =
      parsedToken != null &&
      Number.isFinite(parsedToken) &&
      Number.isInteger(parsedToken) &&
      parsedToken >= 101 &&
      parsedToken <= 999
        ? parsedToken
        : null;

    // Validate orderNote: trimmed non-empty string, else null.
    const rawNote = (order as any).special_instructions;
    const orderNote =
      typeof rawNote === "string" && rawNote.trim().length > 0
        ? rawNote.trim()
        : null;

    // Order Ticket+Bill needs a token to be useful — warn (but still print) if missing.
    if (isKotCombo && tokenNumber == null) {
      toast({
        title: "Missing operations token",
        description:
          "This bill has no token number; the Order Ticket will print with '—' as the token.",
        variant: "destructive",
      });
    }

    printInFormat(fmt, {
      store: {
        name: storeSettings.name,
        tagline: storeSettings.tagline,
        address: storeSettings.address,
        phone: storeSettings.contact_number,
        upiId: storeSettings.upi_id,
        upiName: storeSettings.upi_name,
        logoUrl: storeSettings.logo_url,
        drugLicenseNumber: storeSettings.drug_license_number,
      },
      receipt: {
        orderNumber: order.order_number,
        orderType: order.order_type,
        date: new Date(order.created_at),
        items: itemsArr.map((i: any) => ({ name: i.item_name, quantity: i.quantity, unitPrice: i.unit_price, totalPrice: i.total_price })),
        subtotal: Number(order.subtotal || 0),
        gstAmount: Number(order.tax_amount || 0),
        gstPercent: storeSettings.gst_percentage,
        packingCharge: Number(order.packing_charge || 0),
        milestoneDiscount: Number(order.milestone_discount || 0),
        milestonePercent: Number(order.milestone_percent || 0),
        membershipDiscount: Number(order.membership_discount || 0),
        membershipPercent: Number(order.membership_percent || 0),
        membershipLabel: order.membership_label || null,
        promoDiscount: Number(order.promo_discount || 0),
        promoCode: order.promo_code || null,
        stampRewardDiscount: Number(order.stamp_reward_discount || 0),
        stampRewardLabel: order.stamp_reward_label || null,
        total: Number(order.total_amount || 0),
        paymentMethod: (order as any).payment_breakdown ? receiptPaymentLabel(order as any, cs) : (order.payment_method || "cash"),
        customerName: order.customer_name || undefined,
        customerPhone: order.customer_phone || undefined,
        customerGstNumber: order.customer_gst_number,
        tokenNumber: shouldShowToken() ? tokenNumber : null,
        orderNote,
      },
    }, cs, typeof storeSettings.kot_bill_print_delay_ms === "number" ? storeSettings.kot_bill_print_delay_ms : 1800);
  };



  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle";
      case "accepted": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "kot_sent": return "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle";
      case "preparing": return "bg-blue-subtle text-blue-subtle-foreground border-blue-subtle";
      case "ready": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "served": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "completed": return "bg-muted text-muted-foreground border-border";
      case "rejected": return "bg-primary/20 text-primary border-primary/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getStatusBadge = (status: string) => (
    <Badge className={getStatusColor(status)}>{status?.toUpperCase()}</Badge>
  );

  const getPaymentMethodIcon = (method: string | null) => {
    switch (method?.toLowerCase()) {
      case "cash": return <WalletIcon className="w-3 h-3" />;
      case "upi": return <Smartphone className="w-3 h-3" />;
      case "card": return <CreditCard className="w-3 h-3" />;
      default: return null;
    }
  };

  const getOrderTypeIcon = (type: string) => {
    switch (type) {
      case "in_store":
      case "dine_in": return <ShoppingBag className="w-4 h-4" />;
      case "takeaway": return <Coffee className="w-4 h-4" />;
      case "delivery": return <Truck className="w-4 h-4" />;
      default: return null;
    }
  };

  // Filter orders (status tab + type + platform + search)
  const acceptedStatuses = ["accepted", "preparing", "ready", "served"];
  const filteredOrders = orders.filter(order => {
    let matchesStatus = activeFilter === "all";
    if (activeFilter === "accepted") matchesStatus = acceptedStatuses.includes(order.status);
    else if (activeFilter !== "all") matchesStatus = order.status === activeFilter;

    const matchesType = typeFilter === "all" || order.order_type === typeFilter;
    const matchesPlatform =
      platformFilter === "all" ||
      (platformFilter === "instore" && !order.is_online_order) ||
      (platformFilter !== "instore" && order.online_platform?.toLowerCase() === platformFilter);
    const q = searchQuery.toLowerCase();
    const matchesSearch =
      !q ||
      order.order_number.toLowerCase().includes(q) ||
      order.customer_name?.toLowerCase().includes(q) ||
      order.customer_phone?.includes(searchQuery);
    return matchesStatus && matchesType && matchesPlatform && matchesSearch;
  });

  const counts = {
    all: orders.length,
    pending: orders.filter(o => o.status === "pending").length,
    accepted: orders.filter(o => acceptedStatuses.includes(o.status)).length,
    rejected: orders.filter(o => o.status === "rejected").length,
    completed: orders.filter(o => o.status === "completed").length,
  };

  const getPlatformBadge = (order: Order) => {
    if (!order.is_online_order || !order.online_platform) {
      return (
        <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
          <Store className="w-3 h-3 mr-1" /> In-Store
        </Badge>
      );
    }
    const platform = order.online_platform.toLowerCase();
    if (platform === "amazon") {
      return (
        <Badge className="text-xs bg-red-500/20 text-red-500 border-red-500/30">
          <Globe className="w-3 h-3 mr-1" /> Amazon
        </Badge>
      );
    }
    if (platform === "flipkart") {
      return (
        <Badge className="text-xs bg-orange-500/20 text-orange-500 border-orange-500/30">
          <Globe className="w-3 h-3 mr-1" /> Flipkart
        </Badge>
      );
    }
    return (
      <Badge className="text-xs bg-blue-500/20 text-blue-500 border-blue-500/30">
        <Globe className="w-3 h-3 mr-1" /> {order.online_platform}
      </Badge>
    );
  };


  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Bills</h2>
          <p className="text-muted-foreground">Track and manage all incoming bills</p>
        </div>
        <Button variant="outline" onClick={fetchOrders} disabled={isLoading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by bill number, customer..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto">
          <Select value={platformFilter} onValueChange={setPlatformFilter}>
            <SelectTrigger className="flex-1 sm:w-40 sm:flex-none">
              <SelectValue placeholder="Platform" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Platforms</SelectItem>
              <SelectItem value="instore">In-Store</SelectItem>
              <SelectItem value="amazon">Amazon</SelectItem>
              <SelectItem value="flipkart">Flipkart</SelectItem>
            </SelectContent>
          </Select>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="flex-1 sm:w-40 sm:flex-none">
              <SelectValue placeholder="Bill Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="dine_in">Without Packaging</SelectItem>
              <SelectItem value="takeaway">With Packaging</SelectItem>
              <SelectItem value="delivery">Delivery</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Date Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm font-medium text-muted-foreground">Quick:</span>
        {[
          { key: "today", label: "Today" },
          { key: "7days", label: "Last 7 Days" },
          { key: "month", label: "This Month" },
          { key: "year", label: "This Year" },
        ].map(p => (
          <Button
            key={p.key}
            variant={datePreset === p.key ? "default" : "outline"}
            size="sm"
            onClick={() => handleDatePreset(p.key)}
          >
            {p.label}
          </Button>
        ))}
        <Popover open={showDatePicker} onOpenChange={setShowDatePicker}>
          <PopoverTrigger asChild>
            <Button variant={datePreset === "custom" ? "default" : "outline"} size="sm" className="gap-1.5">
              <CalendarIcon className="w-3.5 h-3.5" />
              {datePreset === "custom"
                ? `${format(dateFrom, "MMM d")} - ${format(dateTo, "MMM d, yyyy")}`
                : "Custom Range"}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="flex flex-col sm:flex-row">
              <div className="p-3 border-b sm:border-b-0 sm:border-r">
                <p className="text-xs font-medium text-muted-foreground mb-2">From</p>
                <Calendar mode="single" selected={dateFrom} onSelect={(d) => d && setDateFrom(startOfDay(d))} initialFocus />
              </div>
              <div className="p-3">
                <p className="text-xs font-medium text-muted-foreground mb-2">To</p>
                <Calendar
                  mode="single"
                  selected={dateTo}
                  onSelect={(d) => {
                    if (d) {
                      const end = new Date(d);
                      end.setHours(23, 59, 59, 999);
                      setDateTo(end);
                    }
                  }}
                />
              </div>
            </div>
            <div className="p-3 border-t flex justify-end">
              <Button size="sm" onClick={() => { setDatePreset("custom"); setShowDatePicker(false); }}>
                Apply
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      </div>

      {/* Status Tabs — admin styling */}
      <Tabs value={activeFilter} onValueChange={(v) => setActiveFilter(v as TabFilter)}>
        <TabsList className="w-full flex flex-wrap h-auto gap-1 p-1">
          <TabsTrigger value="all" className="flex-1 min-w-[70px] text-xs sm:text-sm">
            ALL ({counts.all})
          </TabsTrigger>
          <TabsTrigger value="pending" className="flex-1 min-w-[70px] text-xs sm:text-sm text-yellow-500">
            PENDING ({counts.pending})
          </TabsTrigger>
          <TabsTrigger value="accepted" className="flex-1 min-w-[70px] text-xs sm:text-sm text-green-500">
            ACCEPTED ({counts.accepted})
          </TabsTrigger>
          <TabsTrigger value="rejected" className="flex-1 min-w-[70px] text-xs sm:text-sm text-primary">
            REJECTED ({counts.rejected})
          </TabsTrigger>
          <TabsTrigger value="completed" className="flex-1 min-w-[70px] text-xs sm:text-sm text-blue-500">
            COMPLETED ({counts.completed})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* Orders Grid */}
      {filteredOrders.length === 0 && !isLoading ? (
        <div className="text-center py-12 text-muted-foreground">
          <p>No bills found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredOrders.map(order => (
            <div
              key={order.id}
              className="min-w-0 bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
            >
              {/* Header */}
              <div className="flex justify-between items-start gap-3 mb-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    {getOrderTypeIcon(order.order_type)}
                    <span className="min-w-0 font-mono font-bold text-sm break-all">{order.order_number}</span>
                    {returnsByOrder.get(order.id) && (
                      <Badge variant="outline" className="border-primary/40 text-primary text-[10px]">
                        Returned · {returnsByOrder.get(order.id)!.qty} item{returnsByOrder.get(order.id)!.qty === 1 ? "" : "s"}
                        {returnsByOrder.get(order.id)!.refund > 0 ? ` · ₹${returnsByOrder.get(order.id)!.refund.toFixed(2)} refunded` : ""}
                      </Badge>
                    )}
                    {kotMode && order.token_number != null && (
                      <span className="inline-flex items-center bg-primary text-primary-foreground font-mono font-semibold text-sm px-2 py-0.5 rounded-none">
                        {formatToken(order.token_number)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <Badge className={getStatusColor(order.status)}>
                    {order.status?.toUpperCase()}
                  </Badge>
                  {order.payment_method && acceptedStatuses.includes(order.status) && (
                    <Badge variant="outline" className="text-xs flex items-center gap-1">
                      {getPaymentMethodIcon(order.payment_method)}
                      {order.payment_method.toUpperCase()}
                    </Badge>
                  )}
                </div>
              </div>

              {/* Platform badge */}
              <div className="mb-3">{getPlatformBadge(order)}</div>

                {/* Customer info */}
                {(order.customer_name || order.customer_phone) && (
                  <div className="text-sm text-muted-foreground mb-3 break-words">
                    {order.customer_name && <p>{order.customer_name}</p>}
                    {order.customer_phone && <p>{maskPhoneNumber(order.customer_phone)}</p>}
                  </div>
                )}

                {/* Time & Amount */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-sm text-muted-foreground flex items-center gap-1 min-w-0">
                    <Clock className="w-3 h-3 shrink-0" />
                    {format(new Date(order.created_at), "dd MMM yyyy, h:mm a")}
                  </span>
                  <span className="text-lg font-bold shrink-0">{cs}{order.total_amount.toLocaleString()}</span>
                </div>

                {/* Khata badges */}
                {((Number(order.due_amount) || 0) > 0 || (Number(order.previous_dues_cleared) || 0) > 0) && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {(Number(order.due_amount) || 0) > 0 && (
                      <Badge variant="secondary" className="bg-destructive/10 text-destructive border border-destructive/20">
                        On Khata: {cs}{Number(order.due_amount).toFixed(2)}
                      </Badge>
                    )}
                    {(Number(order.previous_dues_cleared) || 0) > 0 && (
                      <Badge variant="secondary" className="bg-green-subtle text-green-subtle-foreground border border-green-subtle">
                        Cleared: {cs}{Number(order.previous_dues_cleared).toFixed(2)}
                      </Badge>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="grid grid-cols-[minmax(0,1fr)_auto_2.5rem] gap-2">
                  <Button size="sm" variant="outline" className="min-w-0 h-9" onClick={() => viewOrderDetails(order)}><Eye className="w-4 h-4 mr-1" />View</Button>
                  <Button size="sm" variant="outline" className="min-w-0 h-9" onClick={() => handleFormatPrint(order)}><FileText className="w-4 h-4 mr-1" />Bill</Button>
                  <Button size="icon" variant="outline" className="h-9 w-10 text-destructive border-destructive/40 hover:bg-destructive/10 hover:text-destructive" aria-label={`Request deletion of bill ${order.order_number}`} title="Request bill deletion" disabled={!isOnline || Boolean((order as any).pending_sync)} onClick={() => setDeleteOrder(order)}><DeleteIcon className="h-4 w-4" /></Button>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">

                  {order.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        className="flex-1 min-w-[90px] bg-primary hover:bg-primary/90 text-primary-foreground"
                        onClick={() => handleAcceptOrder(order)}
                      >
                        <CheckCircle className="w-3 h-3 mr-1" /> Accept
                      </Button>
                      <Button
                        size="icon"
                        variant="outline"
                        className="text-primary border-primary/30 hover:bg-primary/10"
                        onClick={() => handleRejectOrder(order)}
                      >
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </>
                  )}


                  {order.customer_phone && ["accepted","preparing","ready","served","completed"].includes(order.status) && order.payment_status === "paid" && (
                    <Button size="sm" variant="outline" className="text-green-600 border-green-500/40 hover:bg-green-500/10" onClick={() => handleSendWhatsApp(order)} title="Share bill on WhatsApp">
                      <MessageCircle className="w-4 h-4" />
                    </Button>
                  )}
                  {order.customer_phone && stampModuleEnabled && (
                    <Button size="sm" variant="outline" className="text-amber-600 border-amber-500/40 hover:bg-amber-500/10" onClick={() => handleShareLoyaltyCard(order)} title="Share loyalty card on WhatsApp">
                      <Gift className="w-4 h-4" />
                    </Button>
                  )}
                  {order.customer_phone && membershipModuleEnabled && (
                    <Button size="sm" variant="outline" className="text-purple-600 border-purple-500/40 hover:bg-purple-500/10" onClick={() => handleShareMembershipCard(order)} title="Share membership card on WhatsApp">
                      <Crown className="w-4 h-4" />
                    </Button>
                  )}
                  {order.customer_phone && walletModuleEnabled && (
                    <Button size="sm" variant="outline" className="text-blue-600 border-blue-500/40 hover:bg-blue-500/10" onClick={() => handleShareWalletLink(order)} title="Share wallet link on WhatsApp">
                      <WalletIcon className="w-4 h-4" />
                    </Button>
                  )}
                </div>

            </div>
          ))}
        </div>
      )}

      {/* Order Detail Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-xl w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-8">
              <span className="truncate">Bill {selectedOrder?.order_number}</span>
              {selectedOrder && getStatusBadge(selectedOrder.status)}
            </DialogTitle>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-4 min-w-0">
              {/* Order Info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Type:</span>
                  <span className="ml-2 capitalize">{selectedOrder.order_type.replace("_", " ")}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Date &amp; Time:</span>
                  <span className="ml-2">{format(new Date(selectedOrder.created_at), "dd MMM yyyy, h:mm a")}</span>
                </div>
                {selectedOrder.customer_name && (
                  <div>
                    <span className="text-muted-foreground">Customer:</span>
                    <span className="ml-2">{selectedOrder.customer_name}</span>
                  </div>
                )}
                {selectedOrder.customer_phone && (
                  <div>
                    <span className="text-muted-foreground">Phone:</span>
                    <span className="ml-2">{maskPhoneNumber(selectedOrder.customer_phone)}</span>
                  </div>
                )}
                <div>
                  <span className="text-muted-foreground">Payment:</span>
                  <span className="ml-2 capitalize">{selectedOrder.payment_method || "N/A"}</span>
                </div>
              </div>

              {/* Items */}
              <div>
                <h4 className="font-medium mb-2">Items</h4>
                <ScrollArea className="max-h-48">
                  <div className="space-y-2">
                    {orderItems.map(item => (
                      <div key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-2 bg-muted/50 rounded">
                        <div className="min-w-0">
                          <span className="font-medium block truncate text-foreground">{item.quantity}x {item.item_name}</span>
                          {item.special_instructions && (
                            <p className="text-xs text-muted-foreground truncate">{item.special_instructions}</p>
                          )}
                        </div>
                        <span className="tabular-nums text-foreground whitespace-nowrap">{cs}{Number(item.total_price || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Totals */}
              {(() => {
                const subtotalVal = Number(selectedOrder.subtotal || 0);
                const packingVal = Number(selectedOrder.packing_charge || 0);
                const taxAmt = Number(selectedOrder.tax_amount || 0);
                const discountVal = getDisplayDiscountAmount(getOrderDiscountInput(selectedOrder));
                const preDiscountTotal = subtotalVal + packingVal;
                const taxableValue = displayTaxableValue(Math.max(0, preDiscountTotal - discountVal), taxAmt, selectedOrder.total_amount);
                const gstSplit = taxAmt > 0 ? splitGst(taxAmt, storeSettings?.gst_percentage || 0) : null;
                return (
                  <div className="border-t pt-3 space-y-1 text-sm">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="tabular-nums text-right whitespace-nowrap">{cs}{subtotalVal.toFixed(2)}</span>
                    </div>
                    {packingVal > 0 && (
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                        <span className="text-muted-foreground">Packing</span>
                        <span className="tabular-nums text-right whitespace-nowrap">{cs}{packingVal.toFixed(2)}</span>
                      </div>
                    )}
                    {discountVal > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-green-500 font-medium">
                          <span>Discount</span>
                          <span className="tabular-nums text-right whitespace-nowrap">-{cs}{discountVal.toFixed(2)}</span>
                        </div>
                        {getDiscountBreakdownLines(getOrderDiscountInput(selectedOrder)).map((line) => (
                          <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-green-500/80 text-xs pl-3">
                            <span>· {line.label}</span>
                            <span className="tabular-nums text-right whitespace-nowrap">-{cs}{line.amount.toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {(discountVal > 0 || taxAmt > 0) && (
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 font-medium pt-1">
                        <span>Taxable Value</span>
                        <span className="tabular-nums text-right whitespace-nowrap">{cs}{taxableValue.toFixed(2)}</span>
                      </div>
                    )}
                    {gstSplit && (
                      <>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                          <span className="text-muted-foreground">CGST{gstSplit.cgstPercent ? ` (${gstSplit.cgstPercent}%)` : ""}</span>
                          <span className="tabular-nums text-right whitespace-nowrap">{cs}{gstSplit.cgstAmount.toFixed(2)}</span>
                        </div>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                          <span className="text-muted-foreground">SGST{gstSplit.sgstPercent ? ` (${gstSplit.sgstPercent}%)` : ""}</span>
                          <span className="tabular-nums text-right whitespace-nowrap">{cs}{gstSplit.sgstAmount.toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 font-bold text-lg pt-2 border-t">
                      <span>Grand Total</span>
                      <span className="tabular-nums text-right whitespace-nowrap">{cs}{Number(selectedOrder.total_amount || 0).toFixed(2)}</span>
                    </div>
                    {(() => {
                      const cleared = Number(selectedOrder.previous_dues_cleared || 0);
                      const newDue = Number(selectedOrder.due_amount || 0);
                      const grand = Number(selectedOrder.total_amount || 0);
                      const amountPaid = Math.max(0, grand + cleared - newDue);
                      if (cleared === 0 && newDue === 0) return null;
                      return (
                        <div className="border-t pt-2 mt-1 space-y-1">
                          {cleared > 0 && (
                            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm">
                              <span className="text-muted-foreground">Previous Dues Cleared</span>
                              <span className="tabular-nums text-right whitespace-nowrap">+{cs}{cleared.toFixed(2)}</span>
                            </div>
                          )}
                          {newDue > 0 && (
                            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm text-amber-600">
                              <span>New Due (added to khata)</span>
                              <span className="tabular-nums text-right whitespace-nowrap">-{cs}{newDue.toFixed(2)}</span>
                            </div>
                          )}
                          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm font-medium">
                            <span>Amount Paid</span>
                            <span className="tabular-nums text-right whitespace-nowrap">{cs}{amountPaid.toFixed(2)}</span>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                );
              })()}

              {/* Actions */}
              <div className="flex flex-wrap gap-2 [&>button]:flex-1 [&>button]:min-w-[140px]">
                {["accepted","preparing","ready","served","completed"].includes(selectedOrder.status) && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      const ord = selectedOrder;
                      setSelectedOrder(null);
                      handleFormatPrint(ord);
                    }}
                  >
                    <FileText className="w-4 h-4 mr-1" /> {(() => { const fmt = effectiveBillFormat(storeSettings?.default_bill_format); return fmt === "kot_thermal58" || fmt === "kot_thermal80" ? "Print Order Ticket + Bill" : "Print Bill"; })()}
                  </Button>
                )}
                {["accepted","preparing","ready","served","completed"].includes(selectedOrder.status) && selectedOrder.payment_status === "paid" && selectedOrder.customer_phone && (
                  <Button variant="outline" className="text-green-600 border-green-500/40 hover:bg-green-500/10" onClick={() => handleSendWhatsApp(selectedOrder)}>
                    <MessageCircle className="w-4 h-4 mr-1" /> WhatsApp Bill
                  </Button>
                )}
                {stampModuleEnabled && selectedOrder.customer_phone && (
                  <Button variant="outline" className="text-amber-600 border-amber-500/40 hover:bg-amber-500/10" onClick={() => handleShareLoyaltyCard(selectedOrder)}>
                    <Gift className="w-4 h-4 mr-1" /> Loyalty Card
                  </Button>
                )}
                {membershipModuleEnabled && selectedOrder.customer_phone && (
                  <Button variant="outline" className="text-purple-600 border-purple-500/40 hover:bg-purple-500/10" onClick={() => handleShareMembershipCard(selectedOrder)}>
                    <Crown className="w-4 h-4 mr-1" /> Membership Card
                  </Button>
                )}
                {walletModuleEnabled && selectedOrder.customer_phone && (
                  <Button variant="outline" className="text-blue-600 border-blue-500/40 hover:bg-blue-500/10" onClick={() => handleShareWalletLink(selectedOrder)}>
                    <WalletIcon className="w-4 h-4 mr-1" /> Wallet Link
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <DeleteOrderDialog order={deleteOrder} storeId={storeId} mode="counter" counterName={counterName} onClose={() => setDeleteOrder(null)} onDone={() => { void fetchOrders(); }} />
    </div>
  );
};
