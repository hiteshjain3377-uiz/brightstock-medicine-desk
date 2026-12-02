import { openWhatsAppShare } from "@/lib/whatsapp-share";
import { withStoreDrugLicense } from "@/lib/drug-license";
import { cq, ck } from "@/lib/offline/cached-query";
import { updateRow, getUnsyncedRows } from "@/lib/offline/writes";
import { isOnlineNow, useConnectivity } from "@/lib/offline/connectivity";
import { fetchReturnsByOrder, type OrderReturnSummary } from "@/lib/customer-returns";
import { useState, useEffect, useRef } from "react";
import { receiptPaymentLabel } from "@/lib/receipt-payment-label";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { ChevronDown, Check } from "lucide-react";
import { Search, Filter, Clock, ShoppingBag, CheckCircle, XCircle, Truck, Utensils, Coffee, Eye, Printer, RefreshCw, Wallet, Smartphone, CreditCard, Globe, Store, MessageCircle, CalendarIcon, FileText, FileSpreadsheet } from "lucide-react";
import { exportGstReturn } from "@/lib/gst-export";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { syncBillQrFromDb } from "@/lib/bill-qr-visibility";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format, startOfDay, startOfMonth, startOfYear, subDays } from "date-fns";
import { PrintableReceipt, printReceipt } from "./PrintableReceipt";
import { printInFormat } from "./BillFormatSelector";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { useCurrency } from "@/hooks/useCurrency";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { revertStampForRejectedOrder, shouldRevertStampOnTransition } from "@/lib/stamp-revert";
import { creditStampForAcceptedOrder, shouldCreditStampOnTransition, getStoreStampConfig } from "@/lib/stamp-credit";
import { generateBillPdfAndSendWhatsApp } from "@/lib/whatsapp-bill";
import { fireAddonEvent } from "@/lib/addon-webhooks";
import { encodeCustomerId } from "@/lib/customer-id";
import { Gift, Crown, Wallet as WalletIcon } from "lucide-react";
import { buildWalletUrl, buildWalletWhatsAppMessage } from "@/lib/customer-wallet";
import { displayRoundOff, displayTaxableValue, getDiscountBreakdownLines, getDisplayDiscountAmount, splitGst } from "@/lib/order-math";
import { EditOrderDialog } from "./EditOrderDialog";
import { Pencil } from "lucide-react";
import { effectiveBillFormat, shouldShowToken, subscribeKotBillMode } from "@/lib/kot-bill-mode";
import { DeleteOrderDialog, DeletedOrdersHistory, DeleteIcon } from "./OrderDeletionUI";
import { canChangeOrderPaymentMode, changeOrderPaymentMode, ORDER_PAYMENT_MODES, type OrderPaymentMode } from "@/lib/order-payment-mode";


interface Order {
  id: string;
  order_number: string;
  table_id: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  customer_gst_number?: string | null;
  order_type: string;
  status: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  payment_method: string | null;
  payment_status: string;
  special_instructions: string | null;
  delivery_address: string | null;
  created_at: string;
  is_online_order: boolean | null;
  online_platform: string | null;
  milestone_discount?: number | null;
  milestone_percent?: number | null;
  membership_discount?: number | null;
  membership_percent?: number | null;
  membership_label?: string | null;
  promo_discount?: number | null;
  promo_code?: string | null;
  packing_charge?: number | null;
  stamp_reward_discount?: number | null;
  stamp_reward_label?: string | null;
  due_amount?: number | null;
  previous_dues_cleared?: number | null;
  amount_paid?: number | null;
  token_number?: number | null;
  kot_printed?: boolean | null;
  bill_printed?: boolean | null;
  bargain_original_total?: number | null;
}

export const formatToken = (n: number | null | undefined) =>
  n == null ? "" : `T-${String(n).padStart(3, "0")}`;

interface OrderItem {
  id: string;
  item_name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
  modifiers: any;
  special_instructions: string | null;
  status: string;
  original_unit_price?: number | null;
}

interface StoreSettings {
  name: string;
  tagline: string | null;
  address: string | null;
  contact_number: string | null;
  gst_percentage: number;
  gst_number: string | null;
  drug_license_number: string | null;
  upi_id: string | null;
  upi_name: string | null;
  logo_url: string | null;
  slug: string | null;
  default_bill_format: string | null;
  kot_bill_print_delay_ms: number;
}

interface OrderManagementProps {
  storeId: string;
}

export const OrderManagement = ({ storeId }: OrderManagementProps) => {
  const cs = useCurrency(storeId);
  const { isOnline } = useConnectivity();
  useEffect(() => { if (storeId) void syncBillQrFromDb(storeId); }, [storeId]);
  const { isLocal } = useSubscriptionTier(storeId);

  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  const [datePreset, setDatePreset] = useState<string>("7days");
  const [dateFrom, setDateFrom] = useState<Date>(startOfDay(subDays(new Date(), 7)));
  const [dateTo, setDateTo] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showMobileDates, setShowMobileDates] = useState(false);
  const [showMobileCustom, setShowMobileCustom] = useState(false);
  const MOBILE_DATE_OPTIONS = [
    { key: "today", label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "7days", label: "Last 7 Days" },
    { key: "month", label: "This Month" },
    { key: "year", label: "This Year" },
  ];

  // Receipt state
  const [showReceiptDialog, setShowReceiptDialog] = useState(false);
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [receiptItems, setReceiptItems] = useState<OrderItem[]>([]);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Module enable flags (for sharing loyalty / membership card links)
  const [stampModuleEnabled, setStampModuleEnabled] = useState(false);
  const [membershipModuleEnabled, setMembershipModuleEnabled] = useState(false);
  const [walletModuleEnabled, setWalletModuleEnabled] = useState(false);

  // Edit Order (add-only)
  const [editOrder, setEditOrder] = useState<Order | null>(null);
  const [deleteOrder, setDeleteOrder] = useState<Order | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [nextPaymentMode, setNextPaymentMode] = useState<OrderPaymentMode>("cash");
  const [savingPaymentMode, setSavingPaymentMode] = useState(false);
  const savePaymentMode = async () => {
    if (!paymentOrder || savingPaymentMode) return;
    setSavingPaymentMode(true);
    try {
      const mode = await changeOrderPaymentMode(storeId, paymentOrder, nextPaymentMode);
      const apply = (o: Order | null) => o?.id === paymentOrder.id ? { ...o, payment_method: mode } : o;
      setOrders(current => current.map(o => o.id === paymentOrder.id ? { ...o, payment_method: mode } : o));
      setSelectedOrder(apply);
      setReceiptOrder(apply);
      setPaymentOrder(null);
      toast({ title: "Payment mode updated", description: `${paymentOrder.order_number} · ${mode.toUpperCase()}` });
    } catch (error) {
      toast({ title: "Could not change payment mode", description: error instanceof Error ? error.message : "Please try again.", variant: "destructive" });
    } finally {
      setSavingPaymentMode(false);
    }
  };
  const [kotMode, setKotMode] = useState<boolean>(shouldShowToken());
  useEffect(() => subscribeKotBillMode(setKotMode), []);




  useEffect(() => {
    fetchOrders();
    fetchStoreSettings();
    fetchModuleFlags();
    
    // Realtime subscription
    const channel = supabase
      .channel('orders-realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'medico_orders',
        filter: `store_id=eq.${storeId}`
      }, () => {
        fetchOrders();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [storeId, dateFrom, dateTo, isOnline]);

  const handleDatePreset = (preset: string) => {
    setDatePreset(preset);
    const now = new Date();
    switch (preset) {
      case "today":
        setDateFrom(startOfDay(now));
        setDateTo(now);
        break;
      case "yesterday": {
        const y = subDays(now, 1);
        setDateFrom(startOfDay(y));
        const endY = new Date(y);
        endY.setHours(23, 59, 59, 999);
        setDateTo(endY);
        break;
      }
      case "7days":
        setDateFrom(startOfDay(subDays(now, 7)));
        setDateTo(now);
        break;
      case "month":
        setDateFrom(startOfMonth(now));
        setDateTo(now);
        break;
      case "year":
        setDateFrom(startOfYear(now));
        setDateTo(now);
        break;
    }
  };

  const fetchStoreSettings = async () => {
    const { data } = await cq(ck(storeId, "store:order_settings"), () => withStoreDrugLicense(supabase
      .from("medico_stores")
      .select("name, tagline, address, contact_number, gst_percentage, gst_number, upi_id, upi_name, logo_url, slug, default_bill_format, kot_bill_print_delay_ms")
      .eq("id", storeId)
      .single(), storeId), { fresh: true });
    
    if (data) {
      setStoreSettings({
        name: data.name,
        tagline: data.tagline,
        address: data.address,
        contact_number: data.contact_number,
        gst_percentage: data.gst_percentage || 0,
        gst_number: (data as any).gst_number || null,
        drug_license_number: data.drug_license_number || null,
        upi_id: data.upi_id,
        upi_name: data.upi_name,
        logo_url: (data as any).logo_url,
        slug: (data as any).slug || null,
        default_bill_format: (data as any).default_bill_format || "thermal58",
        kot_bill_print_delay_ms:
          typeof (data as any).kot_bill_print_delay_ms === "number"
            ? (data as any).kot_bill_print_delay_ms
            : 1800,
      });
    }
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

  const [returnsByOrder, setReturnsByOrder] = useState<Map<string, OrderReturnSummary>>(new Map());

  const [gstExporting, setGstExporting] = useState(false);
  const exportGstBills = async () => {
    if (gstExporting) return;
    setGstExporting(true);
    try {
      const start = dateFrom.toISOString();
      const end = new Date(dateTo.getTime() + 1).toISOString();
      const toLabelDate = new Date(Math.min(dateTo.getTime(), Date.now()));
      const count = await exportGstReturn({
        storeId, storeName: (storeSettings as any)?.name, fromIso: start, toIso: end,
        fromLabel: format(dateFrom, "dd-MM-yyyy"), toLabel: format(toLabelDate, "dd-MM-yyyy"), currency: cs,
      });
      if (count === 0) toast({ title: "No bills found for the selected dates", variant: "destructive" });
      else toast({ title: "GST bills exported", description: `${count} bills downloaded` });
    } catch {
      toast({ title: "Could not export bills", description: "Please try again.", variant: "destructive" });
    } finally {
      setGstExporting(false);
    }
  };

  const fetchOrders = async () => {
    setIsLoading(true);

    const { data, error } = await cq(ck(storeId, "orders", `${dateFrom.toISOString()}|${dateTo.toISOString()}`), () => supabase
      .from("medico_orders")
      .select("*")
      .eq("store_id", storeId)
      .neq("status", "deleted")
      .gte("created_at", dateFrom.toISOString())
      .lte("created_at", dateTo.toISOString())
      .order("created_at", { ascending: false })
      .limit(500), { fresh: true });

    if (error && isOnlineNow()) {
      console.error("fetchOrders error", error);
      setIsLoading(false);
      return;
    }

    const pending = (await getUnsyncedRows(storeId, "orders")).filter(o => o.created_at >= dateFrom.toISOString() && o.created_at <= dateTo.toISOString());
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
    }
    setIsLoading(false);
  };

  const fetchOrderItems = async (orderId: string) => {
    const { data } = await cq(ck(storeId, "order_items", orderId), () => supabase
      .from("medico_order_items")
      .select("*")
      .eq("order_id", orderId), { fresh: true });
    
    const pending = (await getUnsyncedRows(storeId, "order_items")).filter(i => i.order_id === orderId);
    const merged = new Map((data || []).map((i: any) => [i.id, i]));
    for (const item of pending) merged.set(item.id, item);
    return Array.from(merged.values());
  };

  // Handle accept button - just accept the order without payment
  const handleAcceptOrder = async (order: Order) => {
    const prevStatus = order.status;
    if (!isOnlineNow() && order.customer_phone) { toast({ title: "Connection needed for customer loyalty updates", variant: "destructive" }); return; }
    const { error } = await updateRow(storeId, "order_status", order.id, { 
        status: "accepted",
        payment_status: "pending"
      });
    
    if (error) {
      toast({ title: "Error accepting bill", variant: "destructive" });
      return;
    }

    // Award the loyalty stamp now that the order has been accepted.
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

    setOrders(orders.map(o => o.id === order.id ? { ...o, status: "accepted", payment_status: "pending" } : o));
    toast({ title: "Bill accepted - Payment pending" });
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const updates: any = { status: newStatus };
    if (newStatus === "completed") {
      updates.completed_at = new Date().toISOString();
    }

    // Capture the previous status BEFORE updating so we can detect a real
    // pending/accepted -> rejected transition and avoid double-reverting stamps.
    const order = orders.find(o => o.id === orderId);
    const prevStatus = order?.status;
    if (!isOnlineNow() && order?.customer_phone) { toast({ title: "Connection needed for customer loyalty updates", variant: "destructive" }); return; }

    const { error } = await updateRow(storeId, "order_status", orderId, updates);
    
    if (error) {
      toast({ title: "Error updating bill", variant: "destructive" });
      return;
    }
    

    // If this is a fresh rejection (not already rejected), pull back the
    // loyalty stamp that was awarded to the customer when they placed it.
    if (
      shouldRevertStampOnTransition({
        prevStatus,
        nextStatus: newStatus,
        customerPhone: order?.customer_phone,
        storeId,
      })
    ) {
      await revertStampForRejectedOrder({
        storeId,
        customerPhone: order!.customer_phone!,
        orderId,
      });
    }

    // If this is a fresh acceptance, award the loyalty stamp.
    if (
      shouldCreditStampOnTransition({
        prevStatus,
        nextStatus: newStatus,
        customerPhone: order?.customer_phone,
        storeId,
      })
    ) {
      const { stampsRequired, minOrderValue } = await getStoreStampConfig(storeId);
      const orderTotal = Number(order!.total_amount) || 0;
      if (stampsRequired > 0 && orderTotal >= minOrderValue) {
        await creditStampForAcceptedOrder({
          storeId,
          customerPhone: order!.customer_phone!,
          orderId,
          customerName: order!.customer_name,
          stampsRequired,
        });
      }
    }

    setOrders(orders.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
    if (selectedOrder?.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: newStatus });
    }

    // Push to connected add-ons when order is completed (full payload).
    if (newStatus === "completed" && order) {
      void fireAddonEvent(storeId, "order.completed", {
        order_id: order.id,
        order_number: order.order_number,
        order_type: order.order_type,
        status: "completed",
        payment_status: order.payment_status,
        payment_method: order.payment_method,
        subtotal: order.subtotal,
        tax_amount: order.tax_amount,
        discount_amount: order.discount_amount,
        total_amount: order.total_amount,
        is_online_order: order.is_online_order ?? false,
        online_platform: order.online_platform ?? null,
        customer_name: order.customer_name,
        customer_phone: order.customer_phone,
        delivery_address: order.delivery_address,
        created_at: order.created_at,
        completed_at: new Date().toISOString(),
      });
    }

    toast({ title: `Bill ${newStatus}` });
  };

  const viewOrderDetails = async (order: Order) => {
    setSelectedOrder(order);
    const items = await fetchOrderItems(order.id);
    setOrderItems(items);
  };

  // Print receipt for accepted order
  const handlePrintReceipt = async (order: Order) => {
    const items = await fetchOrderItems(order.id);
    setReceiptItems(items);
    setReceiptOrder(order);
    setShowReceiptDialog(true);
  };

  const handlePrintAndClose = () => {
    printReceipt(receiptRef.current);
    setTimeout(() => {
      setShowReceiptDialog(false);
      setReceiptOrder(null);
      setReceiptItems([]);
    }, 500);
  };

  const handleSkipPrint = () => {
    setShowReceiptDialog(false);
    setReceiptOrder(null);
    setReceiptItems([]);
  };


  // Format print handler - auto-print using default format from settings
  const handleFormatPrint = async (order: Order) => {
    if (!storeSettings) return;
    const items = await fetchOrderItems(order.id);
    const rawFormat = (storeSettings.default_bill_format as "thermal58" | "thermal80" | "a4" | "a5" | "kot_thermal58" | "kot_thermal80") || "thermal58";
    const format = effectiveBillFormat(rawFormat) as typeof rawFormat;
    printInFormat(format, {
      store: {
        name: storeSettings.name,
        tagline: storeSettings.tagline,
        address: storeSettings.address,
        phone: storeSettings.contact_number,
        upiId: storeSettings.upi_id,
        upiName: storeSettings.upi_name,
        logoUrl: storeSettings.logo_url,
        gstNumber: storeSettings.gst_number,
                    drugLicenseNumber: storeSettings.drug_license_number,
      },
      receipt: {
        orderNumber: order.order_number,
        orderType: order.order_type,
        date: new Date(order.created_at),
        items: items.map(i => ({ name: i.item_name, quantity: i.quantity, unitPrice: i.unit_price, totalPrice: i.total_price })),
        subtotal: order.subtotal,
        gstAmount: order.tax_amount,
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
        total: order.total_amount,
        paymentMethod: (order as any).payment_breakdown ? receiptPaymentLabel(order as any, cs) : (order.payment_method || "cash"),
        customerName: order.customer_name || undefined,
        customerPhone: order.customer_phone || undefined,
        customerGstNumber: order.customer_gst_number,
        tokenNumber: kotMode ? (order.token_number ?? null) : null,
      },
    }, cs, storeSettings.kot_bill_print_delay_ms);
    // Mark bill_printed = true (best-effort; never block the print on this)
    supabase
      .from("medico_orders")
      .update({ bill_printed: true })
      .eq("id", order.id)
      .then(() => {});
  };

  // Print Order Ticket (Operations Order Ticket) — no prices, big token, pushes to operations.
  const handlePrintKOT = async (order: Order) => {
    const items = await fetchOrderItems(order.id);
    const token = formatToken(order.token_number);
    const slip = document.createElement("div");
    slip.style.position = "fixed";
    slip.style.left = "-99999px";
    slip.innerHTML = `<div style="font-family:'Courier New',monospace;font-size:11px;width:58mm;padding:2mm;color:#000;background:#fff">
      <div style="text-align:center;font-weight:bold;font-size:12px">${storeSettings?.name || ""}</div>
      <div style="text-align:center;font-size:9px;margin-bottom:2px">*** KITCHEN COPY ***</div>
      <div style="border:2px solid #000;padding:4px;text-align:center;margin:4px 0">
        <div style="font-size:9px;letter-spacing:1px">TOKEN</div>
        <div style="font-size:30px;font-weight:bold;line-height:1">${token || "—"}</div>
      </div>
      <div style="font-size:10px;margin-bottom:2px">
        <div style="display:flex;justify-content:space-between"><span>Bill:</span><span style="font-weight:bold">${order.order_number}</span></div>
        <div style="display:flex;justify-content:space-between"><span>Time:</span><span>${new Date(order.created_at).toLocaleString("en-IN",{day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"})}</span></div>
        <div style="display:flex;justify-content:space-between"><span>Type:</span><span style="text-transform:uppercase">${order.order_type.replace("_"," ")}</span></div>
      </div>
      <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:2px 0;font-weight:bold;font-size:10px;display:flex">
        <span style="width:26px">QTY</span><span style="flex:1">ITEM</span>
      </div>
      <div style="padding:2px 0;font-size:11px">
        ${items.map((it: any) => {
          const mods = it.modifiers && typeof it.modifiers === "object"
            ? (Array.isArray(it.modifiers)
              ? it.modifiers.map((m: any) => m?.name).filter(Boolean).join(", ")
              : Object.values(it.modifiers).map((v: any) => (v as any)?.name || v).filter(Boolean).join(", "))
            : "";
          return `<div style="margin-bottom:3px">
            <div style="display:flex"><span style="width:26px;font-weight:bold">${it.quantity}x</span><span style="flex:1;font-weight:bold">${it.item_name}</span></div>
            ${mods ? `<div style="padding-left:26px;font-size:9px">+ ${mods}</div>` : ""}
            ${it.special_instructions ? `<div style="padding-left:26px;font-size:10px;font-style:italic">Note: ${it.special_instructions}</div>` : ""}
          </div>`;
        }).join("")}
      </div>
      ${order.special_instructions ? `<div style="border-top:1px dashed #000;padding:3px 0;font-size:10px;font-weight:bold">Bill Note:${order.special_instructions}</div>` : ""}
      <div style="border-top:1px dashed #000;text-align:center;padding-top:3px;margin-top:2px;font-size:9px">--- END OF Order Ticket ---</div>
    </div>`;
    document.body.appendChild(slip);

    const win = window.open("", "_blank");
    if (win) {
      win.document.write(`<!DOCTYPE html><html><head><title>Order Ticket ${token}</title>
<style>*{margin:0;padding:0;box-sizing:border-box}@page{size:58mm auto;margin:0}body{font-family:'Courier New',monospace;width:58mm;background:#fff;color:#000}@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>
</head><body>${slip.innerHTML}
<script>window.onload=function(){setTimeout(function(){window.print();window.onafterprint=function(){window.close()}},100)}</script>
</body></html>`);
      win.document.close();
    }
    document.body.removeChild(slip);

    // Mark Order Ticket printed; if currently 'accepted', advance to 'kot_sent'.
    const patch: Record<string, unknown> = { kot_printed: true };
    if (order.status === "accepted") patch.status = "kot_sent";
    await updateRow(storeId, "order_status", order.id, patch);
    if (order.status === "accepted") {
      setOrders((prev) =>
        prev.map((o) => (o.id === order.id ? { ...o, status: "kot_sent", kot_printed: true } : o))
      );
    } else {
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, kot_printed: true } : o)));
    }
    toast({ title: `Order Ticket ${token} sent to operations` });
  };



  const handleSendWhatsApp = async (order: Order) => {
    if (!order.customer_phone || !storeSettings?.slug) {
      toast({ title: "Missing customer phone or store info", variant: "destructive" });
      return;
    }

    // Fetch order items for the bill record
    const { data: orderItems } = await cq(ck(storeId, "order_items", order.id), () => supabase
      .from("medico_order_items")
      .select("item_name, quantity, total_price, variant_id")
      .eq("order_id", order.id), { fresh: true });

    const items = orderItems?.map(item => ({
      name: item.item_name,
      quantity: item.quantity,
      totalPrice: item.total_price,
    })) || [];

    await generateBillPdfAndSendWhatsApp({
      storeId: storeId || undefined,
      storeName: storeSettings.name,
      storeSlug: storeSettings.slug,
      customerName: order.customer_name || "Customer",
      customerPhone: order.customer_phone,
      customerGstNumber: order.customer_gst_number,
      orderNumber: order.order_number,
      orderTotal: order.total_amount,
      paymentMethod: (order as any).payment_breakdown ? receiptPaymentLabel(order as any, cs) : (order.payment_method || undefined),
      items,
      logoUrl: storeSettings.logo_url || null,
      storeAddress: storeSettings.address || null,
      storePhone: storeSettings.contact_number || null,
      gstAmount: order.tax_amount ?? null,
      packingCharge: Number(order.packing_charge || 0) || null,
      discountAmount: getDisplayDiscountAmount(getOrderDiscountInput(order)),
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

  const openWhatsAppWithLink = (
    phone: string,
    customerName: string | null,
    title: string,
    url: string,
  ) => {
    const name = customerName || "there";
    const storeName = storeSettings?.name || "us";
    const message =
      `Hi ${name} 💛,\n\n` +
      `Here's your *${title}* from ${storeName}:\n${url}\n\n` +
      `Tap the link to view it anytime. ✨`;
    openWhatsAppShare(phone, message);
  };

  const handleShareLoyaltyCard = (order: Order) => {
    if (!order.customer_phone) {
      toast({ title: "Customer phone is missing", variant: "destructive" });
      return;
    }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    const url = `${window.location.origin}/loyalty-card/${encodeCustomerId(storeId, phoneDigits)}`;
    openWhatsAppWithLink(order.customer_phone, order.customer_name, "Loyalty Card", url);
  };

  const handleShareMembershipCard = (order: Order) => {
    if (!order.customer_phone) {
      toast({ title: "Customer phone is missing", variant: "destructive" });
      return;
    }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    const url = `${window.location.origin}/membership-card/${encodeCustomerId(storeId, phoneDigits)}`;
    openWhatsAppWithLink(order.customer_phone, order.customer_name, "Membership Card", url);
  };

  const handleShareWalletLink = async (order: Order) => {
    if (!order.customer_phone) {
      toast({ title: "Customer phone is missing", variant: "destructive" });
      return;
    }
    const phoneDigits = order.customer_phone.replace(/[^0-9]/g, "");
    try {
      const w = await resolveWalletCustomer(storeId, phoneDigits);
      const data = w ? { id: w.id, name: w.name, wallet_balance: w.balance } : null;
      if (!data?.id) {
        toast({ title: "Customer not found in wallet records", variant: "destructive" });
        return;
      }
      const url = buildWalletUrl(storeId, data.id);
      const msg = buildWalletWhatsAppMessage(
        storeSettings?.name || "our store",
        order.customer_name || data.name || null,
        Number(data.wallet_balance) || 0,
        url,
        cs,
      );
      window.open(`https://wa.me/${phoneDigits}?text=${encodeURIComponent(msg)}`, "_blank");
    } catch (e: any) {
      toast({ title: "Failed to share wallet link", description: e.message, variant: "destructive" });
    }
  };

  // Accepted statuses include all processing states
  const acceptedStatuses = ["accepted", "kot_sent", "preparing", "ready", "served"];
  
  const filteredOrders = orders.filter(order => {
    let matchesStatus = statusFilter === "all";
    if (statusFilter === "accepted") {
      matchesStatus = acceptedStatuses.includes(order.status);
    } else if (statusFilter === "completed") {
      matchesStatus = order.status === "completed";
    } else if (statusFilter !== "all") {
      matchesStatus = order.status === statusFilter;
    }
    const matchesType = typeFilter === "all" || order.order_type === typeFilter;
    const matchesPlatform = platformFilter === "all" || 
      (platformFilter === "instore" && !order.is_online_order) ||
      (platformFilter !== "instore" && order.online_platform?.toLowerCase() === platformFilter);
    const matchesSearch = order.order_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          order.customer_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          order.customer_phone?.includes(searchQuery);
    return matchesStatus && matchesType && matchesPlatform && matchesSearch;
  });

  // Eligibility for Edit Order: QR catalog origin + not yet settled in cash register.
  const isQrCatalogOrder = (o: Order) =>
    o.order_number?.startsWith("DM") ||
    (o.special_instructions || "").startsWith("Digital Catalog Order");
  const isEditableOrder = (o: Order) =>
    isQrCatalogOrder(o) &&
    !o.payment_method &&
    o.payment_status !== "paid" &&
    o.status !== "completed" &&
    o.status !== "rejected";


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
    discountAmount: order.discount_amount,
  });

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle";
      case "accepted": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "kot_sent": return "bg-orange-subtle text-orange-subtle-foreground border-orange-subtle";
      case "preparing": return "bg-blue-subtle text-blue-subtle-foreground border-blue-subtle";
      case "ready": return "bg-green-subtle text-green-subtle-foreground border-green-subtle";
      case "completed": return "bg-muted text-muted-foreground border-border";
      case "rejected": return "bg-primary/20 text-primary border-primary/30";
      default: return "bg-muted text-muted-foreground";
    }
  };

  const getPaymentMethodIcon = (method: string | null) => {
    switch (method?.toLowerCase()) {
      case "cash": return <Wallet className="w-3 h-3" />;
      case "upi": return <Smartphone className="w-3 h-3" />;
      case "card": return <CreditCard className="w-3 h-3" />;
      default: return null;
    }
  };

  const getOrderTypeIcon = (type: string) => {
    switch (type) {
      case "dine_in": return <ShoppingBag className="w-4 h-4" />;
      case "takeaway": return <Coffee className="w-4 h-4" />;
      case "delivery": return <Truck className="w-4 h-4" />;
      default: return null;
    }
  };

  const getPlatformBadge = (order: Order) => {
    if (!order.is_online_order || !order.online_platform) {
      return (
        <Badge variant="outline" className="text-xs bg-primary/10 text-primary border-primary/30">
          <Store className="w-3 h-3 mr-1" />
          In-Store
        </Badge>
      );
    }
    
    const platform = order.online_platform.toLowerCase();
    switch (platform) {
      case "amazon":
        return (
          <Badge className="text-xs bg-red-500/20 text-red-500 border-red-500/30">
            <Globe className="w-3 h-3 mr-1" />
            Amazon
          </Badge>
        );
      case "flipkart":
        return (
          <Badge className="text-xs bg-orange-500/20 text-orange-500 border-orange-500/30">
            <Globe className="w-3 h-3 mr-1" />
            Flipkart
          </Badge>
        );
      default:
        return (
          <Badge className="text-xs bg-blue-500/20 text-blue-500 border-blue-500/30">
            <Globe className="w-3 h-3 mr-1" />
            {order.online_platform}
          </Badge>
        );
    }
  };

  const orderCounts = {
    all: orders.length,
    pending: orders.filter(o => o.status === "pending").length,
    accepted: orders.filter(o => acceptedStatuses.includes(o.status)).length,
    rejected: orders.filter(o => o.status === "rejected").length,
    completed: orders.filter(o => o.status === "completed").length,
  };

  // Prepare receipt data
  const getReceiptData = () => {
    if (!receiptOrder || !storeSettings) return null;
    
    return {
      orderNumber: receiptOrder.order_number,
      orderType: receiptOrder.order_type,
      date: new Date(receiptOrder.created_at),
      items: receiptItems.map(item => ({
        name: item.item_name,
        quantity: item.quantity,
        unitPrice: item.unit_price,
        totalPrice: item.total_price,
      })),
      subtotal: receiptOrder.subtotal,
      gstAmount: receiptOrder.tax_amount,
      gstPercent: storeSettings.gst_percentage,
      packingCharge: Number(receiptOrder.packing_charge || 0),
      milestoneDiscount: Number(receiptOrder.milestone_discount || 0),
      milestonePercent: Number(receiptOrder.milestone_percent || 0),
      membershipDiscount: Number(receiptOrder.membership_discount || 0),
      membershipPercent: Number(receiptOrder.membership_percent || 0),
      membershipLabel: receiptOrder.membership_label || null,
      promoDiscount: Number(receiptOrder.promo_discount || 0),
      promoCode: receiptOrder.promo_code || null,
      stampRewardDiscount: Number(receiptOrder.stamp_reward_discount || 0),
      stampRewardLabel: receiptOrder.stamp_reward_label || null,
      total: receiptOrder.total_amount,
      paymentMethod: receiptOrder.payment_method || "cash",
      customerName: receiptOrder.customer_name || undefined,
      customerPhone: receiptOrder.customer_phone || undefined,
      customerGstNumber: receiptOrder.customer_gst_number,
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div data-admin-page-header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold">Bills</h2>
          <p className="text-muted-foreground">Track and manage all bills</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:w-auto sm:flex-1 sm:min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <Input
            placeholder="Search by bill number, customer..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="pl-10 text-base rounded-xl bg-background h-11"
          />
        </div>
        <div className="flex gap-2 w-full sm:w-auto sm:ml-auto">
          <Select value={platformFilter} onValueChange={setPlatformFilter}>
            <SelectTrigger className="flex-1 min-w-0 sm:w-40 sm:flex-none h-11 rounded-xl text-base sm:text-sm">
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
            <SelectTrigger className="flex-1 min-w-0 sm:w-40 sm:flex-none h-11 rounded-xl text-base sm:text-sm">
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

      {/* Date Filters + actions in same line */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="lg:hidden w-full">
          <Popover open={showMobileDates} onOpenChange={setShowMobileDates}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full h-11 justify-between rounded-xl px-3 text-base font-normal">
                <span className="flex items-center gap-2 min-w-0">
                  <CalendarIcon className="w-4 h-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">
                    {datePreset === "custom"
                      ? `${format(dateFrom, "MMM d")} - ${format(dateTo, "MMM d, yyyy")}`
                      : (MOBILE_DATE_OPTIONS.find(o => o.key === datePreset)?.label ?? "Today")}
                  </span>
                </span>
                <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] max-h-[70dvh] overflow-y-auto p-2 rounded-xl">
              <p className="px-3 pt-1 pb-2 text-xs font-medium text-muted-foreground">Date range</p>
              <div className="flex flex-col gap-0.5">
                {MOBILE_DATE_OPTIONS.map(opt => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => { handleDatePreset(opt.key); setShowMobileDates(false); }}
                    className={`flex items-center justify-between h-10 px-3 rounded-lg text-sm text-left transition-colors ${datePreset === opt.key ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
                  >
                    {opt.label}
                    {datePreset === opt.key && <Check className="w-4 h-4" />}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowMobileCustom(v => !v)}
                  className={`flex items-center justify-between h-10 px-3 rounded-lg text-sm text-left transition-colors ${datePreset === "custom" ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
                >
                  Custom Range
                  <ChevronDown className={`w-4 h-4 transition-transform ${showMobileCustom ? "rotate-180" : ""}`} />
                </button>
              </div>
              {showMobileCustom && (
                <div className="mt-2 pt-2 border-t flex flex-col items-center">
                  <p className="self-start px-3 text-xs font-medium text-muted-foreground mb-1">From</p>
                  <Calendar
                    mode="single"
                    selected={dateFrom}
                    onSelect={(d) => d && setDateFrom(startOfDay(d))}
                  />
                  <p className="self-start px-3 text-xs font-medium text-muted-foreground mb-1 mt-2">To</p>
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
                  <Button
                    className="w-full mt-2"
                    onClick={() => {
                      setDatePreset("custom");
                      setShowMobileDates(false);
                      setShowMobileCustom(false);
                    }}
                  >
                    Apply
                  </Button>
                </div>
              )}
            </PopoverContent>
          </Popover>
        </div>
        <div className="hidden lg:flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <span className="text-sm font-medium text-muted-foreground shrink-0">Quick:</span>
          {[
            { key: "today", label: "Today" },
            { key: "yesterday", label: "Yesterday" },
            { key: "7days", label: "Last 7 Days" },
            { key: "month", label: "This Month" },
            { key: "year", label: "This Year" },
          ].map(p => (
            <Button
              key={p.key}
              variant={datePreset === p.key ? "default" : "outline"}
              size="sm"
              className="shrink-0"
              onClick={() => handleDatePreset(p.key)}
            >
              {p.label}
            </Button>
          ))}
          <Popover open={showDatePicker} onOpenChange={setShowDatePicker}>
            <PopoverTrigger asChild>
              <Button variant={datePreset === "custom" ? "default" : "outline"} size="sm" className="gap-1.5 shrink-0">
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
                  <Calendar
                    mode="single"
                    selected={dateFrom}
                    onSelect={(d) => d && setDateFrom(startOfDay(d))}
                    initialFocus
                  />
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
                <Button size="sm" onClick={() => {
                  setDatePreset("custom");
                  setShowDatePicker(false);
                }}>
                  Apply
                </Button>
              </div>
            </PopoverContent>
          </Popover>
        </div>
        <div className="flex gap-2 w-full lg:w-auto shrink-0 lg:ml-auto [&>button]:flex-1 lg:[&>button]:flex-none">
          <Button
            onClick={exportGstBills}
            disabled={gstExporting}
            size="sm"
            className="bg-primary text-primary-foreground hover:bg-primary/90 shadow-lg font-semibold"
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            {gstExporting ? "Exporting..." : "Export Orders"}
          </Button>
          <Button variant="outline" size="sm" onClick={fetchOrders} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <Tabs value={statusFilter} onValueChange={setStatusFilter}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 rounded-xl bg-muted p-1.5 text-foreground [&>button]:flex-1 [&>button]:min-w-[100px] [&>button]:rounded-lg [&>button]:data-[state=active]:bg-background [&>button]:data-[state=active]:shadow-sm">
          <TabsTrigger value="all" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap">
            ALL ({orderCounts.all})
          </TabsTrigger>
          <TabsTrigger value="pending" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap text-yellow-500">
            PENDING ({orderCounts.pending})
          </TabsTrigger>
          <TabsTrigger value="accepted" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap text-green-500">
            ACCEPTED ({orderCounts.accepted})
          </TabsTrigger>
          <TabsTrigger value="rejected" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap text-primary">
            REJECTED ({orderCounts.rejected})
          </TabsTrigger>
          <TabsTrigger value="completed" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap text-blue-500">
            COMPLETED ({orderCounts.completed})
          </TabsTrigger>
          <TabsTrigger value="deleted" className="w-full px-1 text-[11px] sm:text-sm whitespace-nowrap text-destructive data-[state=active]:text-destructive">DELETED ORDERS</TabsTrigger>
        </TabsList>
      </Tabs>
      {statusFilter === "deleted" && <DeletedOrdersHistory storeId={storeId} onChanged={() => { void fetchOrders(); }} />}
      <DeleteOrderDialog order={deleteOrder} storeId={storeId} mode="admin" onClose={() => setDeleteOrder(null)} onDone={() => { void fetchOrders(); }} />

      {/* Orders Grid */}
      <div className={statusFilter === "deleted" ? "hidden" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"}>
        {filteredOrders.length === 0 ? (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            No bills found
          </div>
        ) : (
          filteredOrders.map(order => (
              <div 
                key={order.id}
                className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
              >
                {/* Order Header */}
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {getOrderTypeIcon(order.order_type)}
                      <span className="font-mono font-bold">{order.order_number}</span>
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
                  <div className="flex flex-col items-end gap-1">
                    <Badge className={getStatusColor(order.status)}>
                      {order.status?.toUpperCase()}
                    </Badge>
                    {order.payment_method && !canChangeOrderPaymentMode(order) && (
                      <Badge variant="outline" className="text-xs flex items-center gap-1">
                        {getPaymentMethodIcon(order.payment_method)}
                        {order.payment_method.toUpperCase()}
                      </Badge>
                    )}
                    {canChangeOrderPaymentMode(order) && (
                      <Button variant="outline" size="sm" className="h-7 gap-1 px-2 text-xs"
                        aria-label={`Change payment mode for ${order.order_number}`}
                        title="Change payment mode"
                        onClick={() => { setPaymentOrder(order); setNextPaymentMode(order.payment_method?.toLowerCase() as OrderPaymentMode); }}>
                        {getPaymentMethodIcon(order.payment_method)}
                        {order.payment_method?.toUpperCase()}
                        <Pencil className="h-3 w-3" />
                      </Button>
                    )}
                    {isEditableOrder(order) && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setEditOrder(order)}
                        className="h-7 px-2 text-xs border-primary text-primary hover:bg-primary/10 animate-pulse"
                        title="Edit Bill (add items / increase quantity)"
                      >
                        <Pencil className="w-3 h-3 mr-1" />
                        Edit
                      </Button>
                    )}
                  </div>
                </div>


                {/* Platform Badge */}
                <div className="mb-3">
                  {getPlatformBadge(order)}
                </div>

                {/* Customer Info */}
                {(order.customer_name || order.customer_phone) && (
                  <div className="text-sm text-muted-foreground mb-3">
                    {order.customer_name && <div>{order.customer_name}</div>}
                    {order.customer_phone && <div>{maskPhoneNumber(order.customer_phone)}</div>}
                  </div>
                )}

                {/* Order Details */}
                <div className="flex justify-between items-center mb-3">
                  <div className="text-sm text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {format(new Date(order.created_at), 'dd MMM yyyy, h:mm a')}
                  </div>
                  <div className="text-right">
                    {order.bargain_original_total != null && Number(order.bargain_original_total) !== Number(order.total_amount) && (
                      <div className="text-xs text-muted-foreground line-through tabular-nums">{cs}{Number(order.bargain_original_total).toFixed(2)}</div>
                    )}
                    <div className="font-bold text-lg">{cs}{order.total_amount}</div>
                  </div>
                </div>

                {/* Khata badges */}
                {((Number(order.due_amount) || 0) > 0 || (Number(order.previous_dues_cleared) || 0) > 0) && (
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {(Number(order.due_amount) || 0) > 0 && (
                      <Badge variant="secondary" className="bg-red-100 text-red-700 border border-red-200">
                        On Khata: {cs}{Number(order.due_amount).toFixed(2)}
                      </Badge>
                    )}
                    {(Number(order.previous_dues_cleared) || 0) > 0 && (
                      <Badge variant="secondary" className="bg-green-100 text-green-700 border border-green-200">
                        Cleared: {cs}{Number(order.previous_dues_cleared).toFixed(2)}
                      </Badge>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="flex flex-wrap gap-2">
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="flex-1"
                    onClick={() => viewOrderDetails(order)}
                  >
                    <Eye className="w-4 h-4 mr-1" />
                    View
                  </Button>
                  {order.status === "pending" && (
                    <>
                      <Button 
                        size="sm" 
                        className="flex-1"
                        onClick={() => handleAcceptOrder(order)}
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Accept
                      </Button>
                      <Button 
                        size="sm" 
                        variant="default"
                        onClick={() => updateOrderStatus(order.id, "rejected")}
                      >
                        <XCircle className="w-4 h-4" />
                      </Button>
                    </>
                  )}
                  {acceptedStatuses.includes(order.status) && (() => {
                    const isKotCombo =
                      kotMode && (
                        storeSettings?.default_bill_format === "kot_thermal58" ||
                        storeSettings?.default_bill_format === "kot_thermal80"
                      );
                    return (
                      <>
                        {kotMode && !isKotCombo && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-orange-600 border-orange-500/40 hover:bg-orange-500/10"
                            onClick={() => handlePrintKOT(order)}
                            title="Print Operations Order Ticket (no prices) & send to operations"
                          >
                            <ShoppingBag className="w-4 h-4 mr-1" />
                            Order Ticket
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleFormatPrint(order)}
                          title={isKotCombo ? "Print Order Ticket + customer bill together" : "Print customer bill"}
                        >
                          <FileText className="w-4 h-4 mr-1" />
                          {isKotCombo ? "Order Ticket + Bill" : "Bill"}
                        </Button>
                      </>
                    );
                  })()}

                  {acceptedStatuses.includes(order.status) && order.payment_status === "paid" && order.customer_phone && (
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="text-green-600 border-green-500/40 hover:bg-green-500/10"
                      onClick={() => handleSendWhatsApp(order)}
                      title="Share bill on WhatsApp"
                    >
                      <MessageCircle className="w-4 h-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/40 hover:bg-destructive/10"
                    disabled={!isOnline || Boolean((order as any).pending_sync)}
                    aria-label={`Delete bill ${order.order_number}`}
                    title="Delete bill"
                    onClick={() => setDeleteOrder(order)}
                  >
                    <DeleteIcon className="h-4 w-4" />
                  </Button>
                  {stampModuleEnabled && order.customer_phone && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-amber-600 border-amber-500/40 hover:bg-amber-500/10"
                      onClick={() => handleShareLoyaltyCard(order)}
                      title="Share loyalty card on WhatsApp"
                    >
                      <Gift className="w-4 h-4" />
                    </Button>
                  )}
                  {membershipModuleEnabled && order.customer_phone && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-purple-600 border-purple-500/40 hover:bg-purple-500/10"
                      onClick={() => handleShareMembershipCard(order)}
                      title="Share membership card on WhatsApp"
                    >
                      <Crown className="w-4 h-4" />
                    </Button>
                  )}
                  {walletModuleEnabled && order.customer_phone && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-blue-600 border-blue-500/40 hover:bg-blue-500/10"
                      onClick={() => handleShareWalletLink(order)}
                      title="Share wallet link on WhatsApp"
                    >
                      <WalletIcon className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </div>
            ))
        )}
      </div>

      {/* Order Details Dialog */}
      <Dialog open={!!selectedOrder} onOpenChange={() => setSelectedOrder(null)}>
        <DialogContent className="max-w-xl w-[calc(100vw-2rem)] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-3 pr-8">
              <span className="truncate">Bill {selectedOrder?.order_number}</span>
              <Badge className={`${getStatusColor(selectedOrder?.status || "")} shrink-0`}>
                {selectedOrder?.status?.toUpperCase()}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          
          {selectedOrder && (
            <div className="space-y-4 min-w-0">
              {/* Platform Badge */}
              <div>{getPlatformBadge(selectedOrder)}</div>

              {/* Order Info */}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Type:</span>
                  <span className="ml-2 capitalize">{selectedOrder.order_type.replace("_", " ")}</span>
                </div>
                <div>
                  <span className="text-muted-foreground">Date &amp; Time:</span>
                  <span className="ml-2">{format(new Date(selectedOrder.created_at), 'dd MMM yyyy, h:mm a')}</span>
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
                  <span className="ml-2 capitalize flex items-center gap-1 inline-flex">
                    {getPaymentMethodIcon(selectedOrder.payment_method)}
                    {selectedOrder.payment_method || "N/A"}
                  </span>
                </div>
              </div>

              {/* Delivery Address */}
              {selectedOrder.delivery_address && (
                <div className="p-3 bg-muted rounded-lg">
                  <span className="text-sm font-medium">Delivery Address:</span>
                  <p className="text-sm text-muted-foreground">{selectedOrder.delivery_address}</p>
                </div>
              )}

              {/* Order Items */}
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
                        <div className="text-right">
                          {item.original_unit_price != null && Number(item.original_unit_price) !== Number(item.unit_price) && (
                            <div className="text-xs text-muted-foreground line-through tabular-nums whitespace-nowrap">{cs}{(Number(item.original_unit_price) * item.quantity).toFixed(2)}</div>
                          )}
                          <span className="tabular-nums text-foreground whitespace-nowrap">{cs}{Number(item.total_price || 0).toFixed(2)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>

              {/* Special Instructions */}
              {selectedOrder.special_instructions && (
                <div className="p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                  <span className="text-sm font-medium text-yellow-500">Special Instructions:</span>
                  <p className="text-sm">{selectedOrder.special_instructions}</p>
                </div>
              )}

              {/* Totals */}
              {(() => {
                const subtotalVal = Number(selectedOrder.subtotal || 0);
                const packingVal = Number(selectedOrder.packing_charge || 0);
                const taxAmt = Number(selectedOrder.tax_amount || 0);
                const discountVal = getDisplayDiscountAmount(getOrderDiscountInput(selectedOrder));
                const preDiscountTotal = subtotalVal + packingVal;
                const taxableValue = displayTaxableValue(Math.max(0, preDiscountTotal - discountVal), taxAmt, selectedOrder.total_amount);
                const rounding = displayRoundOff(Math.max(0, preDiscountTotal - discountVal), taxAmt, selectedOrder.total_amount);
                const gstSplit = taxAmt > 0 ? splitGst(taxAmt, storeSettings.gst_percentage || 0) : null;
                return (
                  <div className="border-t pt-3 space-y-1 text-sm">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="tabular-nums text-right whitespace-nowrap">{cs}{subtotalVal.toFixed(2)}</span>
                    </div>
                    {packingVal > 0 && (
                      <>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3">
                          <span className="text-muted-foreground">Packing</span>
                          <span className="tabular-nums text-right whitespace-nowrap">{cs}{packingVal.toFixed(2)}</span>
                        </div>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 font-medium">
                          <span>Total</span>
                          <span className="tabular-nums text-right whitespace-nowrap">{cs}{preDiscountTotal.toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    {discountVal > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-green-500 font-medium">
                          <span className="min-w-0 break-words leading-snug">Discount</span>
                          <span className="tabular-nums text-right whitespace-nowrap">-{cs}{discountVal.toFixed(2)}</span>
                        </div>
                        {getDiscountBreakdownLines(getOrderDiscountInput(selectedOrder)).map((line) => (
                          <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-green-500/80 text-xs pl-3 leading-snug">
                            <span className="min-w-0 break-words">· {line.label}</span>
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
                    {rounding !== 0 && <div className="flex justify-between text-muted-foreground"><span>Round-off</span><span>{rounding > 0 ? "+" : "-"}{cs}{Math.abs(rounding).toFixed(2)}</span></div>}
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
                {selectedOrder.status === "pending" && (
                  <>
                    <Button 
                      className="flex-1"
                      onClick={() => {
                        handleAcceptOrder(selectedOrder);
                        setSelectedOrder(null);
                      }}
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Accept
                    </Button>
                    <Button 
                      variant="default"
                      onClick={() => updateOrderStatus(selectedOrder.id, "rejected")}
                    >
                      <XCircle className="w-4 h-4 mr-1" />
                      Reject
                    </Button>
                  </>
                )}
                {acceptedStatuses.includes(selectedOrder.status) && (
                  <>
                    <Button
                      className="flex-1"
                      variant="outline"
                      onClick={() => {
                        const ord = selectedOrder;
                        setSelectedOrder(null);
                        handlePrintKOT(ord);
                      }}
                    >
                      <ShoppingBag className="w-4 h-4 mr-1" />
                      Print Order Ticket
                    </Button>
                    <Button
                      className="flex-1"
                      variant="outline"
                      onClick={() => {
                        setSelectedOrder(null);
                        handleFormatPrint(selectedOrder);
                      }}
                    >
                      <FileText className="w-4 h-4 mr-1" />
                      Print Bill
                    </Button>
                  </>
                )}
                {!isLocal && acceptedStatuses.includes(selectedOrder.status) && selectedOrder.payment_status === "paid" && selectedOrder.customer_phone && (
                  <Button 
                    variant="outline"
                    className="text-green-600 border-green-500/40 hover:bg-green-500/10"
                    onClick={() => handleSendWhatsApp(selectedOrder)}
                  >
                    <MessageCircle className="w-4 h-4 mr-1" />
                    WhatsApp Bill
                  </Button>
                )}
                {stampModuleEnabled && selectedOrder.customer_phone && (
                  <Button
                    variant="outline"
                    className="text-amber-600 border-amber-500/40 hover:bg-amber-500/10"
                    onClick={() => handleShareLoyaltyCard(selectedOrder)}
                  >
                    <Gift className="w-4 h-4 mr-1" />
                    Loyalty Card
                  </Button>
                )}
                {membershipModuleEnabled && selectedOrder.customer_phone && (
                  <Button
                    variant="outline"
                    className="text-purple-600 border-purple-500/40 hover:bg-purple-500/10"
                    onClick={() => handleShareMembershipCard(selectedOrder)}
                  >
                    <Crown className="w-4 h-4 mr-1" />
                    Membership Card
                  </Button>
                )}
                {walletModuleEnabled && selectedOrder.customer_phone && (
                  <Button
                    variant="outline"
                    className="text-blue-600 border-blue-500/40 hover:bg-blue-500/10"
                    onClick={() => handleShareWalletLink(selectedOrder)}
                  >
                    <WalletIcon className="w-4 h-4 mr-1" />
                    Wallet Link
                  </Button>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={showReceiptDialog} onOpenChange={setShowReceiptDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Print Receipt</DialogTitle>
          </DialogHeader>
          
          {receiptOrder && storeSettings && getReceiptData() && (
            <div className="max-h-[60vh] overflow-y-auto">
              <PrintableReceipt
                ref={receiptRef}
                receipt={getReceiptData()!}
                store={{
                  name: storeSettings.name,
                  tagline: storeSettings.tagline,
                  address: storeSettings.address,
                  phone: storeSettings.contact_number,
                  upiId: storeSettings.upi_id,
                  upiName: storeSettings.upi_name,
                  logoUrl: storeSettings.logo_url,
                  gstNumber: storeSettings.gst_number,
                    drugLicenseNumber: storeSettings.drug_license_number,
                }}
              />
            </div>
          )}
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={handleSkipPrint}>
              Skip Print
            </Button>
            <Button onClick={handlePrintAndClose}>
              <Printer className="w-4 h-4 mr-2" />
              Print Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Order (add-only) */}
      <Dialog open={!!paymentOrder} onOpenChange={open => { if (!open && !savingPaymentMode) setPaymentOrder(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Change payment mode</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">{paymentOrder?.order_number}</p>
          <Select value={nextPaymentMode} onValueChange={value => setNextPaymentMode(value as OrderPaymentMode)} disabled={savingPaymentMode}>
            <SelectTrigger aria-label="Payment mode"><SelectValue /></SelectTrigger>
            <SelectContent>{ORDER_PAYMENT_MODES.map(mode => <SelectItem key={mode} value={mode}>{mode === "upi" ? "UPI" : mode === "cash" ? "Cash" : "Card"}</SelectItem>)}</SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" disabled={savingPaymentMode} onClick={() => setPaymentOrder(null)}>Cancel</Button>
            <Button disabled={savingPaymentMode || nextPaymentMode === paymentOrder?.payment_method?.toLowerCase()} onClick={() => void savePaymentMode()}>{savingPaymentMode ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <EditOrderDialog
        open={!!editOrder}
        storeId={storeId}
        order={editOrder as any}
        gstPercent={storeSettings?.gst_percentage || 0}
        storeName={storeSettings?.name || ""}
        currencySymbol={cs}
        onClose={() => setEditOrder(null)}
        onSaved={() => { void fetchOrders(); }}
      />

    </div>

  );
};
