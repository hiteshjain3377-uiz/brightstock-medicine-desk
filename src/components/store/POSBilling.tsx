import { commitBatchBill } from "@/lib/medicine-batch-checkout";
import { priceMedicineCart } from "@/lib/medicine-cart-batches";
import { type MedicineBatch } from "@/lib/medicine-batches";
import { readStoreRoundOff } from "@/lib/store-round-off";
import { roundOffTotal, roundOffAdjustment } from "@/lib/round-off";
import { openWhatsAppShare } from "@/lib/whatsapp-share";
import { meetsMembershipMinimum, type MembershipMinimums } from "@/lib/membership-minimum";
import { readMembershipMinimums } from "@/lib/membership-plan-service";
import { withStoreDrugLicense } from "@/lib/drug-license";
import { canSaveCheckoutOffline } from "@/lib/offline/checkout-policy";
import { billGstPricing, resolveBillGstMode } from "@/lib/pos-bill-gst";
import { readPosGstSettings } from "@/lib/pos-gst-settings";
import { PosBillGstControl } from "./PosBillGstControl";
import { cq, ck } from "@/lib/offline/cached-query";
import { useConnectivity, isOnlineNow } from "@/lib/offline/connectivity";
import { insertRow, insertRows, updateRow, getUnsyncedRows } from "@/lib/offline/writes";
import { newId, getDeviceTag } from "@/lib/offline/db";
import { upiQrDataUrl } from "@/lib/qr";
import { SplitPaymentFields } from "./SplitPaymentFields";
import { emptySplitDraft, validateSplitPayment, separatePriorDues, formatPaymentAllocation } from "@/lib/split-payment";
import { requireSplitPaymentSupport } from "@/lib/split-payment-service";
import { syncStaticUpiQr } from "@/lib/upi-qr-cache";
import { CachedDataNote } from "@/components/offline/CachedDataNote";
import { getStorageModeSync } from "@/lib/storage-mode";
import { resolveDuesKey, customerKeyForOrder, customerSuggestionsFromOrders, matchingCustomerNames } from "@/lib/customer-name-key";
import { activePromoCodes, matchingPromoCodes, meetsPromoMinimum } from "@/lib/promo-code-suggestions";
import { POSCouponBrowser } from "./POSCouponBrowser";
import { POSMedicineSubstitutes } from "./POSMedicineSubstitutes";
import { POSMedicineInfo } from "./POSMedicineInfo";
import { packagingFromRow, hasPackaging, linePrice, baseUnitsForSale, unitLabel, packOptionsFromRow, resolveSellChoice, sellChoices, type SellMode } from "@/lib/medicine-packaging";
import { shouldRedirectPosTyping } from "@/lib/pos-search-keyboard";
import { remainingMedicineStock, type MedicineStockItem, type MedicineStockVariant } from "@/lib/medicine-substitutes";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { blockAppRefresh } from "@/lib/app-update";
import { Search, Plus, Minus, Trash2, ShoppingCart, CreditCard, Wallet, Banknote, Receipt, User, MapPin, Phone, ChefHat, Clock, Leaf, Star, Printer, Globe, MessageCircle, Award, Coins, ChevronUp, ScanBarcode, Camera, Undo2, TicketPercent, Split } from "lucide-react";
import { CameraBarcodeScanner } from "./CameraBarcodeScanner";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerTrigger } from "@/components/ui/drawer";
import { ManualPlatformOrder } from "./ManualPlatformOrder";
import { generateBillPdfAndSendWhatsApp } from "@/lib/whatsapp-bill";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { round2, moneyEquals } from "@/lib/money";
import { supabase } from "@/lib/supabase";
import { syncBillQrFromDb } from "@/lib/bill-qr-visibility";
import { isReceiptPopupEnabled, syncReceiptPopupFromDb } from "@/lib/receipt-popup";
import { PrintableReceipt, printReceipt } from "./PrintableReceipt";
import { printInFormat } from "./BillFormatSelector";
import { useCurrency } from "@/hooks/useCurrency";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { fireAddonEvent } from "@/lib/addon-webhooks";
import { encodeCustomerId } from "@/lib/customer-id";
import { WalletRechargeDialog } from "./WalletRechargeDialog";
import { applySALEzyWalletTransaction } from "@/lib/salezy-wallet";
import { getGroupLoyalty, resolveWalletCustomer } from "@/lib/group-loyalty";
import { getDiscountBreakdownLines, getDiscountBreakdownTotal, getDuesBlock, splitGst, splitGstFromTaxable, validateDuesBlock } from "@/lib/order-math";
import { normalizeCustomerGst, getCustomerGstError } from "@/lib/customer-gst";
import { CustomerReturnDialog } from "./CustomerReturnDialog";
import { DEFAULT_PROMOTION_CODE, defaultPromotionDiscount, defaultPromotionLabel, promotionDiscount, type DefaultPromotion } from "@/lib/default-promotion";

interface Category {
  id: string;
  name: string;
}

interface CatalogItem extends MedicineStockItem {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  is_available: boolean;
  is_vegetarian: boolean;
  is_bestseller: boolean;
  tax_percentage: number;
  stock?: number | null;
  display_order?: number | null;
}

interface ItemVariant extends MedicineStockVariant {
  id: string;
  catalog_item_id: string;
  name: string;
  price: number;
}

interface ItemModifier {
  id: string;
  catalog_item_id: string;
  name: string;
  price: number;
  is_available?: boolean | null;
}

interface CartItem {
  id: string;
  catalogItem: CatalogItem | null;
  variant?: ItemVariant;
  quantity: number;
  modifiers: { name: string; price: number }[];
  specialInstructions?: string;
  totalPrice: number;
  customName?: string;
  isMembership?: boolean;
  membershipTier?: string;
  membershipId?: string;
  /** Negotiated per-unit price (Bargain Price feature). Undefined = regular price. */
  bargainUnitPrice?: number;
  /** Strip/pack vs loose units for medicines with packing details (base item only). */
  sellMode?: SellMode;
  batchSnapshot?: MedicineBatch;
  batchRegularPrice?: number;
  batchShortfall?: boolean;
}

/** Packing for a cart line; variants and unpacked medicines sell 1 unit per quantity. */
const linePacking = (item: Pick<CartItem, "catalogItem" | "variant">) =>
  item.catalogItem && !item.variant && hasPackaging(item.catalogItem as any) ? packagingFromRow(item.catalogItem as any) : null;
/** Base stock units used by a cart line (1 strip of 10 = 10). */
/** Selected pack size (main pack, extra size or loose) for a packed line. */
const lineChoice = (item: Pick<CartItem, "catalogItem" | "variant" | "sellMode">) => {
  const pk = linePacking(item);
  return pk ? resolveSellChoice(item.sellMode, item.catalogItem?.price || 0, pk, packOptionsFromRow(item.catalogItem as any)) : null;
};
const cartLineUnits = (item: CartItem) => {
  const c = lineChoice(item);
  return c ? c.units * item.quantity : item.quantity;
};
const stockRows = (cart: CartItem[]) => cart.filter(row => row.catalogItem).map(row => ({ itemId: row.catalogItem?.id || "", variantId: row.variant?.id, quantity: cartLineUnits(row) }));

/** Regular (list) unit price of a cart line, including modifiers. */
const regularUnitPrice = (item: CartItem) => {
  if (item.isMembership) return item.totalPrice / Math.max(1, item.quantity);
  if (item.batchRegularPrice != null) return item.batchRegularPrice;
  const pk = linePacking(item);
  const base = item.variant ? item.variant.price : pk ? lineChoice(item)!.price : (item.catalogItem?.price || 0);
  const mods = (item.modifiers || []).reduce((s, m) => s + (Number(m.price) || 0), 0);
  return base + mods;
};
/** Effective unit price actually charged (bargain price if set). */
const effectiveUnitPrice = (item: CartItem) =>
  item.bargainUnitPrice != null ? item.bargainUnitPrice : regularUnitPrice(item);

interface DiscountMilestone {
  id: string;
  threshold: number;
  discount_percentage: number;
}

interface LoyaltyDiscount {
  id: string;
  visit_threshold: number;
  discount_percentage: number;
}

interface PromoCode {
  id: string;
  code: string;
  description?: string | null;
  discount_type: string;
  discount_value: number;
  min_order_value: number | null;
  is_active: boolean | null;
}

interface StoreSettings {
  name: string;
  tagline: string | null;
  address: string | null;
  contact_number: string | null;
  gst_percentage: number;
  gst_number: string | null;
  drug_license_number: string | null;
  takeaway_packing_charge: number;
  upi_id: string | null;
  upi_name: string | null;
  logo_url: string | null;
  require_customer_details: boolean;
  whatsapp_bill_enabled: boolean;
  business_whatsapp_number: string | null;
  slug: string | null;
  default_bill_format: string | null;
  kot_bill_print_delay_ms: number;
}

interface POSBillingProps {
  storeId: string;
  counterName?: string;
  hideCounterSelector?: boolean;
}

export const POSBilling = ({ storeId, counterName, hideCounterSelector }: POSBillingProps) => {
  const [returnOpen, setReturnOpen] = useState(false);
  const cs = useCurrency(storeId);
  const { isOnline } = useConnectivity();
  const canReadLive = () => isOnlineNow() || getStorageModeSync(storeId) === "local";
  const { hasAddon } = useStoreAddons(storeId);
  const hasWhatsAppAddon = hasAddon("whatsapp_bill");
  const hasLoyaltyAddon = hasAddon("loyalty_card");
  const hasMembershipAddon = hasAddon("membership");
  const hasWalletAddon = hasAddon("virtual_wallet");
  // Customer name + phone are only mandatory when at least one add-on that
  // depends on customer identity is active (WhatsApp Bill, Loyalty, Membership, Wallet).
  // Otherwise they remain fully optional, regardless of the store setting.
  const requireCustomerDetails = hasWhatsAppAddon || hasLoyaltyAddon || hasMembershipAddon || hasWalletAddon;

  const { toast } = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  useEffect(() => { if (storeId) { void syncBillQrFromDb(storeId); void syncReceiptPopupFromDb(storeId); } }, [storeId]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [rawMedicineItems, setRawMedicineItems] = useState<CatalogItem[]>([]);
  const [rawMedicineVariants, setRawMedicineVariants] = useState<ItemVariant[]>([]);
  const activeStoreRef = useRef(storeId);
  activeStoreRef.current = storeId;
  const [variants, setVariants] = useState<ItemVariant[]>([]);
  const [modifiers, setModifiers] = useState<ItemModifier[]>([]);
  const [modifierDialog, setModifierDialog] = useState<{
    item: CatalogItem;
    variant?: ItemVariant;
    selected: ItemModifier[];
  } | null>(null);
  const [discountMilestones, setDiscountMilestones] = useState<DiscountMilestone[]>([]);
  const [loyaltyDiscounts, setLoyaltyDiscounts] = useState<LoyaltyDiscount[]>([]);
  const [loyaltyDiscountPercent, setLoyaltyDiscountPercent] = useState(0);
  const [customerVisitCount, setCustomerVisitCount] = useState(0);
  // Stamp Card Reward auto-application
  const [stampReward, setStampReward] = useState<{
    isEnabled: boolean;
    stampsRequired: number;
    minOrderValue: number;
    rewardType: "flat" | "percentage" | "free_item" | null;
    rewardValue: number;
    rewardMaxDiscount: number | null;
    rewardItemId: string | null;
    rewardLabel: string | null;
  } | null>(null);
  const [customerStamps, setCustomerStamps] = useState(0);
  const [promoCodes, setPromoCodes] = useState<PromoCode[]>([]);
  const [defaultPromotion, setDefaultPromotion] = useState<DefaultPromotion | null>(null);
  const [storeSettings, setStoreSettings] = useState<StoreSettings | null>(null);
  
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [scanValue, setScanValue] = useState("");
  const scanInputRef = useRef<HTMLInputElement>(null);
  const medicineSearchRef = useRef<HTMLInputElement>(null);
  const focusMedicineSearch = () => requestAnimationFrame(() => {
    const openDialog = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')).some(dialog => dialog.getClientRects().length > 0 && dialog.dataset.state !== "closed");
    if (openDialog) return;
    medicineSearchRef.current?.focus({ preventScroll: true });
  });
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cart, setCartState] = useState<CartItem[]>([]);
  const setCart = (update: CartItem[] | ((previous: CartItem[]) => CartItem[])) => {
    setCartState(previous => priceMedicineCart(typeof update === "function" ? update(previous) : update) as CartItem[]);
  };
  useLayoutEffect(() => {
    if (cart.length === 0) return;
    return blockAppRefresh();
  }, [cart.length]);
  const [roundOffEnabled, setRoundOffEnabled] = useState(false);
  const [roundOffReady, setRoundOffReady] = useState(false);
  useEffect(() => {
    let active = true;
    setRoundOffEnabled(false); setRoundOffReady(false);
    readStoreRoundOff(storeId).then(value => {
      if (active) { setRoundOffEnabled(value); setRoundOffReady(true); }
    }).catch(() => { if (active) toast({ title: "Billing settings unavailable", description: "Connect and reopen POS before billing.", variant: "destructive" }); });
    return () => { active = false; };
  }, [storeId]);
  const [bargainEnabled, setBargainEnabled] = useState(false);
  const [defaultPricesIncludeGst, setDefaultPricesIncludeGst] = useState(false);
  const [billGstOverride, setBillGstOverride] = useState<boolean | null>(null);
  const pricesIncludeGst = resolveBillGstMode(defaultPricesIncludeGst, billGstOverride);
  const [gstPricingOpen, setGstPricingOpen] = useState(false);
  const gstPricingReadRef = useRef(0);
  const [bargainDrafts, setBargainDrafts] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    const request = ++gstPricingReadRef.current;
    setBillGstOverride(null);
    cq(ck(storeId, "store:bargain"), () => (supabase as any).from("medico_stores").select("bargain_price_enabled").eq("id", storeId).maybeSingle(), { fresh: true })
      .then(({ data }: any) => { if (active) setBargainEnabled(!!data?.bargain_price_enabled); });
    readPosGstSettings(storeId).then((settings) => {
      if (active && request === gstPricingReadRef.current) {
        setDefaultPricesIncludeGst(settings.prices_include_gst);
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [storeId]);
  const applyBargain = (cartId: string, raw: string) => {
    setCart(prev => prev.map(item => {
      if (item.id !== cartId) return item;
      const regular = regularUnitPrice(item);
      const v = raw.trim() === "" ? NaN : Number(raw);
      const bargain = Number.isFinite(v) && v >= 0 && Math.abs(v - regular) > 0.004 ? round2(v) : undefined;
      return { ...item, bargainUnitPrice: bargain, totalPrice: round2(item.quantity * (bargain ?? regular)) };
    }));
  };
  const cartCountRef = useRef(0);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [focusedItemIdx, setFocusedItemIdx] = useState(0);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const checkoutDialogRef = useRef<HTMLDivElement>(null);
  // Resizable cart panel width (lg+ only). Persists per session.
  const [cartWidth, setCartWidth] = useState<number>(() => {
    if (typeof window === "undefined") return 384;
    const saved = Number(window.localStorage.getItem("pos_cart_width"));
    return Number.isFinite(saved) && saved >= 280 && saved <= 720 ? saved : 384;
  });
  const isDraggingRef = useRef(false);
  const handleResizeStart = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    isDraggingRef.current = true;
    const onMove = (ev: MouseEvent | TouchEvent) => {
      if (!isDraggingRef.current) return;
      const clientX = "touches" in ev ? ev.touches[0].clientX : (ev as MouseEvent).clientX;
      const next = Math.min(720, Math.max(280, window.innerWidth - clientX - 24));
      setCartWidth(next);
    };
    const onEnd = () => {
      isDraggingRef.current = false;
      try { window.localStorage.setItem("pos_cart_width", String(cartWidth)); } catch {}
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
  };
  
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [selectedTable, setSelectedTable] = useState<string>("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerGstNumber, setCustomerGstNumber] = useState("");
  const [customerGstTouched, setCustomerGstTouched] = useState(false);
  const { isPro: canUseCustomerContact } = useSubscriptionTier(storeId);
  useEffect(() => {
    if (!canUseCustomerContact) { setCustomerPhone(""); setCustomerGstNumber(""); setCustomerGstTouched(false); }
  }, [canUseCustomerContact, customerPhone, customerGstNumber]);
  // Starter/Local: no phone, so dues are tied to a name that already exists in Customers.
  const [knownNameKeys, setKnownNameKeys] = useState<Set<string>>(new Set());
  const duesKey = resolveDuesKey({ isPro: canUseCustomerContact, phone: customerPhone, name: customerName, knownNameKeys });
  const duesReady = !!duesKey;
  const customerGstError = canUseCustomerContact ? getCustomerGstError(customerGstNumber) : null;
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState("");
  
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  // Refresh suggestions when checkout opens, including recently saved name-only customers.
  useEffect(() => {
    if (!isCheckoutOpen || !storeId) return;
    let alive = true;
    cq(ck(storeId, "past_customers"), () => (supabase as any).from("medico_orders").select("customer_name, customer_phone")
      .eq("store_id", storeId).not("customer_name", "is", null).neq("customer_name", ""), { fresh: true })
      .then(async ({ data }: any) => {
        if (!alive) return;
        setPastCustomers(customerSuggestionsFromOrders([...(data || []), ...(await getUnsyncedRows(storeId, "orders"))]));
        const keys = new Set<string>();
        (data || []).forEach((o: any) => { if (!o.customer_phone) { const k = customerKeyForOrder(null, o.customer_name); if (k) keys.add(k); } });
        setKnownNameKeys(keys);
      });
    return () => { alive = false; };
  }, [isCheckoutOpen, canUseCustomerContact, storeId]);
  // Fetch the name-based khata balance as the name changes (Starter/Local).
  useEffect(() => {
    if (canUseCustomerContact) return;
    if (duesKey) void checkPreviousDues(duesKey);
    else { setPreviousDueBalance(0); setClearDuesAmount(0); if (paymentMethod === "due") setPaymentMethod("cash"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [duesKey, canUseCustomerContact]);
  const [paymentMethod, setPaymentMethod] = useState<string>("cash");
  const [splitDraft, setSplitDraft] = useState(emptySplitDraft);
  const [promoCode, setPromoCode] = useState("");
  const [couponBrowserOpen, setCouponBrowserOpen] = useState(false);
  const [showPromoSuggestions, setShowPromoSuggestions] = useState(false);
  const [promoSuggestionIdx, setPromoSuggestionIdx] = useState(-1);
  const promoSuggestions = matchingPromoCodes(promoCodes, promoCode);
  const selectPromoSuggestion = (promo: PromoCode) => {
    setPromoCode(promo.code);
    setShowPromoSuggestions(false);
    setPromoSuggestionIdx(-1);
  };
  const [appliedPromo, setAppliedPromo] = useState<PromoCode | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const checkoutInFlightRef = useRef(false);
  const [lastOrderData, setLastOrderData] = useState<{
    orderNumber: string;
    tableNumber?: string;
    tokenNumber?: number | null;
    snapshot?: {
      items: Array<{ name: string; variant?: string; quantity: number; unitPrice: number; totalPrice: number }>;
      subtotal: number;
      gstAmount: number;
      gstPercent: number;
      packingCharge: number;
      milestoneDiscount: number;
      milestonePercent: number;
      membershipDiscount: number;
      membershipPercent: number;
      membershipLabel: string;
      promoDiscount: number;
      promoCode?: string;
      stampRewardDiscount: number;
      stampRewardLabel?: string;
      total: number;
      paymentMethod: string;
      customerName?: string;
      customerPhone?: string;
      customerGstNumber?: string | null;
      previousDuesCleared?: number;
      newDueAmount?: number;
      amountPaid?: number;
      remainingDuesAfter?: number;
    };
  } | null>(null);

  const [showReceipt, setShowReceipt] = useState(false);
  const receiptRef = useRef<HTMLDivElement>(null);
  const [showManualOrder, setShowManualOrder] = useState(false);
  const [pastCustomers, setPastCustomers] = useState<{ name: string; phone: string }[]>([]);
  const [customerSuggestions, setCustomerSuggestions] = useState<{ name: string; phone: string }[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestionIdx, setSuggestionIdx] = useState(-1);
  const [availableCounters, setAvailableCounters] = useState<string[]>([]);
  const [selectedCounter, setSelectedCounter] = useState(counterName || "");
  const [membershipPlans, setMembershipPlans] = useState<Array<{ tier: "bronze" | "silver" | "gold"; price: number; duration_months: number; special_discount_percentage: number | null; birthday_discount_percentage: number | null }>>([]);
  const [membershipMinimums, setMembershipMinimums] = useState<MembershipMinimums | null>(null);
  const [showMembershipDialog, setShowMembershipDialog] = useState(false);
  const [membershipTier, setMembershipTier] = useState<"bronze" | "silver" | "gold">("bronze");
  const [membershipCustomerName, setMembershipCustomerName] = useState("");
  const [membershipCustomerPhone, setMembershipCustomerPhone] = useState("");
  const [membershipProcessing, setMembershipProcessing] = useState(false);
  const [existingMembership, setExistingMembership] = useState<{ tier: "bronze" | "silver" | "gold"; end_date: string | null; customer_name: string | null; birth_date?: string | null } | null>(null);
  const [membershipBirthDate, setMembershipBirthDate] = useState("");
  const [checkoutMembership, setCheckoutMembership] = useState<{ tier: "bronze" | "silver" | "gold"; end_date: string | null; birth_date?: string | null } | null | "loading">(null);
  const [membershipMode, setMembershipMode] = useState<"new" | "extend" | "overwrite">("new");

  // Customer dues (khata): balance for the currently entered phone (10-digit) at this store.
  const [previousDueBalance, setPreviousDueBalance] = useState<number>(0);
  const [clearDuesAmount, setClearDuesAmount] = useState<number>(0); // amount of OLD dues being settled with this bill
  const [clearDuesInput, setClearDuesInput] = useState<string>(""); // partial-clear text input
  const [markDueInput, setMarkDueInput] = useState<string>(""); // user-entered portion of THIS bill to mark as due
  const [partialPayMethod, setPartialPayMethod] = useState<"cash" | "upi" | "card" | "wallet" | "split">("cash"); // payment mode for the non-due portion when marking partial due
  const [walletRemainderMethod, setWalletRemainderMethod] = useState<"cash" | "upi" | "card" | "due" | "split">("cash");
  const [confirmDueOpen, setConfirmDueOpen] = useState(false);

  // Virtual Wallet (add-on): per-customer prepaid balance held by the store.
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [walletCustomerId, setWalletCustomerId] = useState<string | null>(null);
  const [walletRechargeOpen, setWalletRechargeOpen] = useState(false);
  // Wallet split-pay: amount the customer wants to deduct from wallet while paying
  // the remainder with cash/upi/card/due. Only shown when Wallet is selected.
  const [walletApplyInput, setWalletApplyInput] = useState<string>("");

  useEffect(() => {
    cartCountRef.current = cart.length;
  }, [cart.length]);

  useEffect(() => {
    fetchData();
    fetchPastCustomers();
    fetchCounters();
  }, [storeId]);

  // Live-refresh catalog when availability/stock/items change in Inventory or Catalog
  useEffect(() => {
    if (!storeId || !isOnline) return;
    const channel = supabase
      .channel(`pos-catalog-${storeId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_catalog_items", filter: `store_id=eq.${storeId}` }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_item_variants", filter: `store_id=eq.${storeId}` }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_item_modifiers", filter: `store_id=eq.${storeId}` }, () => fetchData())
      .subscribe();
    const onFocus = () => fetchData();
    const refreshTimer = window.setInterval(fetchData, 5000);
    window.addEventListener("focus", onFocus);
    window.addEventListener("salezy-promotions-updated", onFocus);
    window.addEventListener("salezy-offline-synced", onFocus);
    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(refreshTimer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("salezy-promotions-updated", onFocus);
      window.removeEventListener("salezy-offline-synced", onFocus);
    };
  }, [storeId, isOnline]);

  const [counterCanSellMembership, setCounterCanSellMembership] = useState(true);
  useEffect(() => {
    let active = true;
    (async () => {
      if (!selectedCounter) { setCounterCanSellMembership(true); return; }
      const { data } = await (supabase as any)
        .from("medico_store_counters")
        .select("can_sell_membership")
        .eq("store_id", storeId)
        .eq("counter_name", selectedCounter)
        .maybeSingle();
      if (!active) return;
      setCounterCanSellMembership(data ? (data.can_sell_membership !== false) : true);
    })();
    return () => { active = false; };
  }, [storeId, selectedCounter]);

  useEffect(() => {
    if (counterName) setSelectedCounter(counterName);
  }, [counterName]);

  useEffect(() => {
    const redirectTyping = (event: KeyboardEvent) => {
      const target = event.target instanceof HTMLElement ? event.target : null;
      const editing = !!target?.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]');
      const modalOpen = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')).some(dialog => dialog.getClientRects().length > 0 && dialog.dataset.state !== "closed");
      const search = medicineSearchRef.current;
      if (!search || !shouldRedirectPosTyping(event, editing, modalOpen)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      search.focus({ preventScroll: true });
      setSearchQuery(previous => previous + event.key);
      requestAnimationFrame(() => search.setSelectionRange(search.value.length, search.value.length));
    };
    window.addEventListener("keydown", redirectTyping, true);
    return () => window.removeEventListener("keydown", redirectTyping, true);
  }, []);

  // Global Space shortcut → open "Add Order" (Complete Order) dialog.
  // Capture phase is intentional: focused buttons fire their own keyboard click
  // later, so Space must be intercepted before any variant/add-on chip sees it.
  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      const tag = el?.tagName;
      return !!el?.isContentEditable || tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    };

    const stopSpaceActivation = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      const active = document.activeElement as HTMLElement | null;
      if (active && active.tagName !== "BODY") active.blur();
    };

    const isSpaceShortcut = (e: KeyboardEvent) => e.key === " " || e.key === "Space" || e.key === "Spacebar" || e.code === "Space";

    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSpaceShortcut(e)) return;
      if (isTypingTarget(e.target)) return;
      if (isCheckoutOpen || couponBrowserOpen) return;
      if (cartCountRef.current === 0) return;
      stopSpaceActivation(e);
      setIsCheckoutOpen(true);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (!isSpaceShortcut(e)) return;
      if (isTypingTarget(e.target)) return;
      stopSpaceActivation(e);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
    };
  }, [isCheckoutOpen, couponBrowserOpen]);


  const fetchCounters = async () => {
    const today = new Date().toISOString().split("T")[0];
    const { data } = await cq(ck(storeId, "pos:counters", today), () => supabase
      .from("medico_cash_register")
      .select("counter_name")
      .eq("store_id", storeId)
      .eq("date", today), { fresh: true });
    
    const names = data?.map(d => (d as any).counter_name) || [];
    if (names.length === 0) names.push("Counter 1");
    setAvailableCounters([...new Set(names)]);
    // Only auto-assign a counter when this POS instance was opened from a
    // counter's external link (counterName prop). Admin-side POS must leave
    // counter_name empty so per-counter reports only reflect sales taken
    // through that counter's own external link.
    if (counterName && !selectedCounter && names.length > 0) {
      setSelectedCounter(names[0]);
    }
  };

  const normalizeCatalogItemText = (value: string | null | undefined) => (value || "").trim().replace(/\s+/g, " ").toLowerCase();

  const getCatalogItemDedupeKey = (item: CatalogItem) => [
    normalizeCatalogItemText(item.name),
    normalizeCatalogItemText(item.description),
    Number(item.price || 0).toFixed(2),
  ].join("|");

  const getCatalogItemModifierLinkKey = (item: Pick<CatalogItem, "name">) => normalizeCatalogItemText(item.name);

  const getDisplayableCatalogItems = (items: CatalogItem[]) => {
    const groups = new Map<string, CatalogItem[]>();
    items.forEach((item) => {
      const key = getCatalogItemDedupeKey(item);
      groups.set(key, [...(groups.get(key) || []), item]);
    });

    return Array.from(groups.values())
      .map((group) => {
        // If an item is inventory-tracked anywhere, POS should follow the
        // inventory-tracked row and ignore older/untracked duplicate catalog rows.
        const inventoryTrackedRows = group.filter((item) => item.stock !== null && item.stock !== undefined);
        const candidates = inventoryTrackedRows.length > 0 ? inventoryTrackedRows : group;
        const availableCandidates = candidates.filter(
          (item) => item.is_available !== false && (item.stock === null || item.stock === undefined || item.stock > 0)
        );
        if (availableCandidates.length === 0) return null;
        return [...availableCandidates].sort((a, b) => {
          const orderA = a.display_order ?? Number.MAX_SAFE_INTEGER;
          const orderB = b.display_order ?? Number.MAX_SAFE_INTEGER;
          if (orderA !== orderB) return orderA - orderB;
          return a.id.localeCompare(b.id);
        })[0];
      })
      .filter((item): item is CatalogItem => Boolean(item))
      .sort((a, b) => {
        const orderA = a.display_order ?? Number.MAX_SAFE_INTEGER;
        const orderB = b.display_order ?? Number.MAX_SAFE_INTEGER;
        if (orderA !== orderB) return orderA - orderB;
        return a.name.localeCompare(b.name);
      });
  };

  const fetchData = async () => {
    const [catRes, itemRes, varRes, modRes, milestoneRes, promoRes, storeRes, loyaltyRes] = await Promise.all([
      cq(ck(storeId, "catalog:categories:active"), () => supabase.from("medico_catalog_categories").select("id, name").eq("store_id", storeId).eq("is_active", true).order("display_order"), { fresh: true }),
      cq(ck(storeId, "catalog:items"), () => supabase.from("medico_catalog_items").select("*").eq("store_id", storeId).order("display_order"), { fresh: true }),
      cq(ck(storeId, "catalog:variants:all"), () => supabase.from("medico_item_variants").select("*").eq("store_id", storeId), { fresh: true }),
      cq(ck(storeId, "catalog:modifiers"), () => supabase.from("medico_item_modifiers").select("*").eq("store_id", storeId), { fresh: true }),
      cq(ck(storeId, "discount_milestones"), () => supabase.from("medico_discount_milestones").select("*").eq("store_id", storeId).order("threshold", { ascending: true }), { fresh: true }),
      cq(ck(storeId, "promo_codes"), () => supabase.from("medico_promo_codes").select("*").eq("store_id", storeId).eq("is_active", true), { fresh: true }),
      cq(ck(storeId, "store:pos_settings"), () => withStoreDrugLicense(supabase.from("medico_stores").select("name, tagline, address, contact_number, gst_percentage, gst_number, takeaway_packing_charge, upi_id, upi_name, logo_url, require_customer_details, whatsapp_bill_enabled, business_whatsapp_number, slug, default_bill_format, kot_bill_print_delay_ms").eq("id", storeId).maybeSingle(), storeId), { fresh: true }),
      cq(ck(storeId, "loyalty_discounts"), () => supabase.from("medico_loyalty_discounts").select("*").eq("store_id", storeId).order("visit_threshold", { ascending: true }), { fresh: true }),
    ]);
    
    const pendingStock = await getUnsyncedRows(storeId, "catalog_items");
    if (activeStoreRef.current !== storeId) return;
    const rawItems = (itemRes.data || []).map(item => ({ ...item, ...(pendingStock.find(r => r.id === item.id) || {}) })) as CatalogItem[];
    const displayableItems = getDisplayableCatalogItems(rawItems);
    const displayableItemIds = new Set(displayableItems.map((item) => item.id));
    const displayableIdByDedupeKey = new Map(displayableItems.map((item) => [getCatalogItemDedupeKey(item), item.id]));
    const displayableIdByModifierLinkKey = new Map(displayableItems.map((item) => [getCatalogItemModifierLinkKey(item), item.id]));
    const displayableIdBySourceId = new Map<string, string>();
    rawItems.forEach((item) => {
      const displayableId =
        displayableIdByDedupeKey.get(getCatalogItemDedupeKey(item)) ||
        displayableIdByModifierLinkKey.get(getCatalogItemModifierLinkKey(item));
      if (displayableId) displayableIdBySourceId.set(item.id, displayableId);
    });
    const displayableModifiers = ((modRes.data || []) as ItemModifier[])
      .filter((modifier) => modifier.is_available !== false)
      .map((modifier) => {
        const displayableId = displayableIdBySourceId.get(modifier.catalog_item_id);
        return displayableId ? { ...modifier, catalog_item_id: displayableId } : null;
      })
      .filter((modifier): modifier is ItemModifier => Boolean(modifier));
    const uniqueDisplayableModifiers = Array.from(
      new Map(
        displayableModifiers.map((modifier) => [
          `${modifier.catalog_item_id}|${modifier.name.trim().toLowerCase()}|${Number(modifier.price || 0).toFixed(2)}`,
          modifier,
        ])
      ).values()
    );

    setCategories(catRes.data || []);
    setRawMedicineItems(rawItems);
    setRawMedicineVariants((varRes.data || []) as ItemVariant[]);
    setCatalogItems(displayableItems);
    setVariants((varRes.data || []).filter((variant) => displayableItemIds.has(variant.catalog_item_id) && variant.is_available !== false));
    setModifiers(uniqueDisplayableModifiers);
    setDiscountMilestones(milestoneRes.data || []);
    setDefaultPromotion((promoRes.data || []).find(p => p.code === DEFAULT_PROMOTION_CODE) || null);
    setPromoCodes((promoRes.data || []).filter(p => p.code !== DEFAULT_PROMOTION_CODE));
    setLoyaltyDiscounts((loyaltyRes.data || []).map(d => ({
      id: d.id,
      visit_threshold: d.visit_threshold,
      discount_percentage: Number(d.discount_percentage),
    })));
    if (storeRes.data) {
      void syncStaticUpiQr(storeId, storeRes.data.upi_id, storeRes.data.upi_name || storeRes.data.name);
      setStoreSettings({
        name: storeRes.data.name,
        tagline: storeRes.data.tagline,
        address: storeRes.data.address,
        contact_number: storeRes.data.contact_number,
        gst_percentage: storeRes.data.gst_percentage || 0,
        gst_number: (storeRes.data as any).gst_number || null,
        drug_license_number: storeRes.data.drug_license_number || null,
        takeaway_packing_charge: storeRes.data.takeaway_packing_charge || 0,
        upi_id: storeRes.data.upi_id,
        upi_name: storeRes.data.upi_name,
        logo_url: (storeRes.data as any).logo_url,
        require_customer_details: (storeRes.data as any).require_customer_details || false,
        whatsapp_bill_enabled: (storeRes.data as any).whatsapp_bill_enabled || false,
        business_whatsapp_number: (storeRes.data as any).business_whatsapp_number || null,
        slug: (storeRes.data as any).slug || null,
        default_bill_format: (storeRes.data as any).default_bill_format || "thermal58",
        kot_bill_print_delay_ms:
          typeof (storeRes.data as any).kot_bill_print_delay_ms === "number"
            ? (storeRes.data as any).kot_bill_print_delay_ms
            : 1800,
      });
    }

    const { data: plansData } = await cq(ck(storeId, "membership_plans"), () => (supabase as any)
      .from("medico_membership_plans")
      .select("tier, price, duration_months, special_discount_percentage, birthday_discount_percentage, is_enabled")
      .eq("store_id", storeId)
      .eq("is_enabled", true), { fresh: true });
    setMembershipPlans((plansData || []) as any);
    try { setMembershipMinimums(await readMembershipMinimums(storeId)); }
    catch { setMembershipMinimums(null); }
  };

  const fetchPastCustomers = async () => {
    const { data } = await cq(ck(storeId, "past_customers"), () => supabase
      .from("medico_orders")
      .select("customer_name, customer_phone")
      .eq("store_id", storeId)
      .not("customer_name", "is", null)
      .neq("customer_name", ""), { fresh: true });
    if (data) {
      setPastCustomers(customerSuggestionsFromOrders(data));
    }
  };

  const handleCustomerNameChange = (val: string) => {
    setCustomerName(val);
    const matches = matchingCustomerNames(pastCustomers, val);
    setCustomerSuggestions(matches);
    setShowSuggestions(matches.length > 0);
  };

  const handleCustomerPhoneChange = (val: string) => {
    const clean = val.replace(/[^0-9]/g, '').slice(0, 10);
    setCustomerPhone(clean);
    if (clean.length >= 3) {
      const matches = pastCustomers.filter(c =>
        c.phone.includes(clean)
      );
      setCustomerSuggestions(matches.slice(0, 5));
      setShowSuggestions(matches.length > 0);
    } else {
      setShowSuggestions(false);
    }
    // Check loyalty discount + auto stamp reward when full phone entered
    if (clean.length === 10) {
      checkLoyaltyDiscount(clean);
      checkStampReward(clean);
      checkPreviousDues(clean);
      if (hasWalletAddon) loadWalletForPhone(clean);
    } else {
      setLoyaltyDiscountPercent(0);
      setCustomerVisitCount(0);
      setStampReward(null);
      setCustomerStamps(0);
      setPreviousDueBalance(0);
      setClearDuesAmount(0);
      setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft());
      setWalletBalance(0);
      setWalletCustomerId(null);
      setWalletApplyInput("");
    }
  };

  const loadWalletForPhone = async (phone: string) => {
    if (!canReadLive()) return;
    try {
      const w = await resolveWalletCustomer(storeId, phone);
      setWalletCustomerId(w?.id ?? null);
      setWalletBalance(w?.balance ?? 0);
    } catch {
      setWalletBalance(0);
      setWalletCustomerId(null);
    }
  };

  const checkPreviousDues = async (phone: string) => {
    try {
      const { data } = await supabase
        .from("medico_customer_dues")
        .select("balance")
        .eq("store_id", storeId)
        .eq("customer_phone", phone)
        .maybeSingle();
      const bal = Number((data as any)?.balance ?? 0) || 0;
      setPreviousDueBalance(bal);
      setClearDuesAmount(0);
      setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft());
    } catch {
      setPreviousDueBalance(0);
    }
  };

  const checkLoyaltyDiscount = async (phone: string) => {
    if (!canReadLive()) return;
    if (loyaltyDiscounts.length === 0) {
      setLoyaltyDiscountPercent(0);
      setCustomerVisitCount(0);
      return;
    }
    // Count past orders for this phone number at this store
    const { count } = await supabase.from("medico_orders").select("*", { count: "exact", head: true }).eq("store_id", storeId).eq("customer_phone", phone);

    const visitCount = count || 0;
    setCustomerVisitCount(visitCount);

    // Find the highest applicable loyalty discount
    let applicableDiscount = 0;
    for (const ld of loyaltyDiscounts) {
      if (visitCount >= ld.visit_threshold) {
        applicableDiscount = ld.discount_percentage;
      }
    }
    setLoyaltyDiscountPercent(applicableDiscount);
  };

  // Auto stamp-reward detection: if this customer's NEXT stamp completes the
  // card (currentStamps + 1 >= stamps_required), apply the configured reward
  // (flat / percentage / free item) to the bill automatically.
  const checkStampReward = async (phone: string) => {
    if (!canReadLive()) return;
    try {
      const { data: settings } = await (supabase as any)
        .from("medico_stamp_settings")
        .select("is_enabled, stamps_required, min_order_value, reward_type, reward_value, reward_max_discount, reward_item_id, reward_label")
        .eq("store_id", storeId)
        .maybeSingle();
      if (!settings || !settings.is_enabled) {
        setStampReward(null);
        setCustomerStamps(0);
        return;
      }
      const group = await getGroupLoyalty(storeId, phone);
      setCustomerStamps(group.stamps);
      setStampReward({
        isEnabled: true,
        stampsRequired: Number(settings.stamps_required) || 10,
        minOrderValue: Number(settings.min_order_value) || 0,
        rewardType: (settings.reward_type as any) || null,
        rewardValue: Number(settings.reward_value) || 0,
        rewardMaxDiscount: settings.reward_max_discount != null ? Number(settings.reward_max_discount) : null,
        rewardItemId: settings.reward_item_id || null,
        rewardLabel: settings.reward_label || null,
      });
    } catch (err) {
      console.error("checkStampReward failed:", err);
      setStampReward(null);
    }
  };

  const selectCustomerSuggestion = (c: { name: string; phone: string }) => {
    setCustomerName(c.name);
    if (canUseCustomerContact) handleCustomerPhoneChange(c.phone);
    setShowSuggestions(false);
    setSuggestionIdx(-1);
  };

  const filteredItems = catalogItems.filter(item => {
    const matchesCategory = selectedCategory === "all" || item.category_id === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });
  const matchingMedicineItems = catalogItems.filter(item => {
    if (item.store_id !== storeId || !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    const quantities = stockRows(cart);
    const skus = rawMedicineVariants.filter(row => row.catalog_item_id === item.id && row.store_id === storeId);
    return skus.length ? skus.some(sku => sku.is_available !== false && remainingMedicineStock(item, sku, quantities) >= 1) : remainingMedicineStock(item, undefined, quantities) >= 1;
  });

  useEffect(() => {
    setFocusedItemIdx(0);
  }, [searchQuery, selectedCategory, catalogItems.length]);

  const getGridCols = () => {
    const els = itemRefs.current.filter(Boolean) as HTMLDivElement[];
    if (els.length < 2) return 1;
    const firstTop = els[0].offsetTop;
    let cols = 0;
    for (const el of els) {
      if (el.offsetTop === firstTop) cols++;
      else break;
    }
    return Math.max(1, cols);
  };

  const handleCatalogGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const n = filteredItems.length;
    if (!n) return;
    const key = e.key;
    const isSpaceKey = key === " " || key === "Space" || key === "Spacebar" || e.code === "Space";
    let next = focusedItemIdx;
    if (key === "ArrowRight") next = Math.min(n - 1, focusedItemIdx + 1);
    else if (key === "ArrowLeft") next = Math.max(0, focusedItemIdx - 1);
    else if (key === "ArrowDown") next = Math.min(n - 1, focusedItemIdx + getGridCols());
    else if (key === "ArrowUp") next = Math.max(0, focusedItemIdx - getGridCols());
    else if (key === "Enter") {
      // If focus is on a variant button (via Tab), let its native click handle Enter
      const target = e.target as HTMLElement;
      if (target && target.tagName === "BUTTON" && target !== e.currentTarget) {
        return;
      }
      const item = filteredItems[focusedItemIdx];
      if (item) {
        const variants = getItemVariants(item.id);
        if (variants.length === 0) handleAddItemClick(item);
        else handleAddItemClick(item, variants[0]);
      }
      e.preventDefault();
      return;
    } else if (isSpaceKey) {
      // Space is reserved for Add Order and must never activate nested add-on chips.
      e.preventDefault();
      e.stopPropagation();
      return;
    } else return;
    e.preventDefault();
    setFocusedItemIdx(next);
    itemRefs.current[next]?.focus();
  };

  // Field-to-field navigation is handled by native Tab / Shift+Tab.
  // ArrowDown / ArrowUp open / navigate dropdowns (Table, Customer suggestions).
  // Space anywhere in the Complete Order dialog triggers the Pay button —
  // it must NOT activate the currently focused button (Table, Payment Method, etc.).
  // Typing inside text/number inputs is unaffected.
  const handleCheckoutDialogKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== " " && e.key !== "Space" && e.key !== "Spacebar" && e.code !== "Space") return;
    const target = e.target as HTMLElement;
    const tag = target.tagName;
    const inputType = ((target as HTMLInputElement).type || "").toLowerCase();
    const isTextInput =
      (tag === "INPUT" &&
        !["button", "checkbox", "radio", "submit", "reset"].includes(inputType)) ||
      tag === "TEXTAREA" ||
      target.isContentEditable;
    if (isTextInput) return;
    e.preventDefault();
    e.stopPropagation();
    const payBtn = (e.currentTarget as HTMLDivElement).querySelector<HTMLButtonElement>(
      'button[data-pay-button]:not([disabled])'
    );
    payBtn?.click();
  };

  // Total quantity of a catalog item already in cart (across all variants)
  const getCartQtyForItem = (itemId: string) =>
    cart.reduce((sum, c) => sum + (c.catalogItem?.id === itemId ? cartLineUnits(c) : 0), 0);

  const addToCart = (
    item: CatalogItem,
    variant?: ItemVariant,
    selectedModifiers: { name: string; price: number }[] = [],
  ) => {
    const stockCart = stockRows(cart);
    const pk = !variant && hasPackaging(item as any) ? packagingFromRow(item as any) : null;
    const leftUnits = remainingMedicineStock(item, variant, stockCart);
    // Sell a full pack when possible; fall back to loose units if only part of a pack remains.
    const sellMode: "pack" | "loose" = pk && pk.units_per_pack > 1 && pk.allow_loose_sale && leftUnits < pk.units_per_pack ? "loose" : "pack";
    const unitsNeeded = pk ? baseUnitsForSale(1, sellMode, pk) : 1;
    if ((variant && (variant.catalog_item_id !== item.id || variant.is_available === false)) || leftUnits < unitsNeeded) {
      toast({ title: "Out of stock", description: "The selected medicine or variant has no remaining stock.", variant: "destructive" });
      return;
    }
    if (!variant && rawMedicineVariants.some(row => row.catalog_item_id === item.id && row.store_id === storeId)) {
      toast({ title: "Select a variant", description: "Choose a stocked variant for this medicine.", variant: "destructive" });
      return;
    }
    const basePrice = variant ? variant.price : pk ? linePrice(item.price, sellMode, pk) : item.price;
    const modsTotal = selectedModifiers.reduce((s, m) => s + (Number(m.price) || 0), 0);
    const price = basePrice + modsTotal;
    // Stock enforcement — block if adding 1 more would exceed available stock.
    // null stock = unlimited (untracked).
    if (item.stock !== null && item.stock !== undefined) {
      const alreadyInCart = getCartQtyForItem(item.id);
      if (alreadyInCart + unitsNeeded > item.stock) {
        toast({
          title: "Out of stock",
          description: `Only ${item.stock} ${item.name} available in stock.`,
          variant: "destructive",
        });
        return;
      }
    }
    // Only stack identical lines (same item, same variant, same modifier set)
    const modKey = selectedModifiers
      .map(m => `${m.name.trim().toLowerCase()}:${Number(m.price || 0).toFixed(2)}`)
      .sort()
      .join("|");
    const existingIndex = cart.findIndex(c => {
      if (c.catalogItem?.id !== item.id) return false;
      if (c.variant?.id !== variant?.id) return false;
      if ((c.sellMode ?? "pack") !== sellMode) return false;
      const cKey = (c.modifiers || [])
        .map(m => `${m.name.trim().toLowerCase()}:${Number(m.price || 0).toFixed(2)}`)
        .sort()
        .join("|");
      return cKey === modKey;
    });

    if (existingIndex >= 0) {
      const updated = [...cart];
      updated[existingIndex].quantity += 1;
      updated[existingIndex].totalPrice = round2(updated[existingIndex].quantity * (updated[existingIndex].bargainUnitPrice ?? price));
      cartCountRef.current = updated.length;
      setCart(updated);
    } else {
      const updated = [...cart, {
        id: `${item.id}-${variant?.id || 'base'}-${Date.now()}`,
        catalogItem: item,
        variant,
        quantity: 1,
        modifiers: selectedModifiers,
        totalPrice: price,
        ...(pk ? { sellMode } : {}),
      }];
      cartCountRef.current = updated.length;
      setCart(updated);
    }
  };

  // Barcode scanner: each scan adds the product; repeat scans increase quantity.
  const handleBarcodeScan = (raw?: string) => {
    const code = (raw ?? scanValue).trim();
    setScanValue("");
    if (!code) return;
    // Tolerant match: ignore case/spaces/dashes and leading zeros (UPC-A vs EAN-13 forms of the same code).
    const norm = (v: unknown) => String(v ?? "").replace(/[\s-]/g, "").toLowerCase().replace(/^0+(?=\d)/, "");
    const key = norm(code);
    const sameCode = (v: unknown) => { const n = norm(v); return n !== "" && n === key; };
    const variantHit = variants.find(v => sameCode((v as any).barcode));
    if (variantHit) {
      const parent = catalogItems.find(i => i.id === variantHit.catalog_item_id);
      const vStock = (variantHit as any).stock;
      if (!parent) toast({ title: "Product not found", description: `No product with barcode ${code}`, variant: "destructive" });
      else if (vStock != null && Number(vStock) <= 0) toast({ title: "Out of stock", description: `${parent.name} – ${variantHit.name} is sold out`, variant: "destructive" });
      else handleAddItemClick(parent, variantHit);
      focusMedicineSearch();
      return;
    }
    const item = catalogItems.find(i => sameCode((i as any).barcode));
    if (!item) {
      toast({ title: "Product not found", description: `No product with barcode ${code}`, variant: "destructive" });
    } else if (!item.is_available) {
      toast({ title: "Unavailable", description: `${item.name} is marked unavailable`, variant: "destructive" });
    } else {
      addToCart(item);
    }
    focusMedicineSearch();
  };

  useEffect(() => {
    const t = setTimeout(focusMedicineSearch, 300);
    return () => clearTimeout(t);
  }, []);

  // Entry point — opens modifier picker if item has add-ons, else adds directly.
  const handleAddItemClick = (item: CatalogItem, variant?: ItemVariant) => {
    if (!variant) {
      addToCart(item);
      return;
    }
    const mods = getItemModifiers(item.id);
    if (mods.length > 0) {
      setModifierDialog({ item, variant, selected: [] });
      return;
    }
    addToCart(item, variant);
  };

  const addMembershipToCart = (
    tier: "bronze" | "silver" | "gold",
    price: number,
    membershipId?: string,
  ) => {
    const tierLbl = tier.charAt(0).toUpperCase() + tier.slice(1);
    // Upsert: replace any existing membership line so repeated Activate clicks
    // never stack multiple membership charges and the line stays in sync with
    // the most recently selected tier / price / record.
    setCart((prev) => {
      const filtered = prev.filter((c) => !c.isMembership);
      return [
        ...filtered,
        {
          id: `membership-${tier}`,
          catalogItem: null,
          quantity: 1,
          modifiers: [],
          totalPrice: price,
          customName: `${tierLbl} Membership`,
          isMembership: true,
          membershipTier: tier,
          membershipId,
        },
      ];
    });
  };

  const updateQuantity = (cartId: string, delta: number) => {
    setCart(cart.map(item => {
      if (item.id === cartId) {
        if (item.isMembership) return item; // membership qty fixed at 1
        let newQty = Math.max(1, item.quantity + delta);
        if (delta > 0 && item.catalogItem) {
          const remaining = remainingMedicineStock(item.catalogItem, item.variant, stockRows(cart));
          const pkq = linePacking(item);
          if (remaining < (pkq ? lineChoice(item)!.units * delta : delta)) {
            toast({ title: "Out of stock", description: "No additional stock remains for this medicine or variant.", variant: "destructive" });
            return item;
          }
        }
        // Stock cap — total across cart lines for this catalog item must not exceed stock
        const mi = item.catalogItem;
        if (delta > 0 && mi && mi.stock !== null && mi.stock !== undefined) {
          const otherLinesQty = cart.reduce(
            (s, c) => s + (c.id !== cartId && c.catalogItem?.id === mi.id ? cartLineUnits(c) : 0),
            0,
          );
          const per = cartLineUnits({ ...item, quantity: 1 });
          if (otherLinesQty + newQty * per > mi.stock) {
            toast({
              title: "Out of stock",
              description: `Only ${mi.stock} ${mi.name} available in stock.`,
              variant: "destructive",
            });
            newQty = Math.max(1, Math.floor((mi.stock - otherLinesQty) / per));
          }
        }
        const unitPrice = effectiveUnitPrice(item);
        return { ...item, quantity: newQty, totalPrice: round2(newQty * unitPrice) };
      }
      return item;
    }));
  };

  const setLineSellMode = (cartId: string, mode: SellMode) => {
    const line = cart.find(c => c.id === cartId);
    const pk = line && linePacking(line);
    if (!line || !pk || (line.sellMode ?? "pack") === mode) return;
    const next = { ...line, sellMode: mode, quantity: 1, bargainUnitPrice: undefined };
    const others = stockRows(cart.filter(c => c.id !== cartId));
    if (remainingMedicineStock(line.catalogItem!, undefined, others) < cartLineUnits(next)) {
      toast({ title: "Out of stock", description: `Not enough loose stock for ${lineChoice(next)?.label ?? `a full ${pk.pack_unit}`}.`, variant: "destructive" });
      return;
    }
    setCart(cart.map(c => c.id === cartId ? { ...next, totalPrice: round2(regularUnitPrice(next)) } : c));
  };

  const removeFromCart = (cartId: string) => {
    setCart(cart.filter(item => item.id !== cartId));
  };

  const getSubtotal = () => round2(cart.reduce((sum, item) => sum + item.totalPrice, 0));

  // Packing charge for takeaway orders — added to the taxable base BEFORE discounts/GST.
  const getPackingCharge = () => {
    if (orderType !== "takeaway") return 0;
    return round2(storeSettings?.takeaway_packing_charge || 0);
  };

  // Per-item tax: an item's own tax % (set in Inventory) wins; otherwise the
  // store default GST. Mixed carts use a value-weighted effective rate.
  const getLineGstPercent = (item: CartItem) => {
    if (item.isMembership || !item.catalogItem) return storeSettings?.gst_percentage || 0;
    const ci = item.catalogItem as any;
    // Price already includes tax (Expenses software "inclusive") → add nothing.
    if (!(Number(ci.tax_percentage) > 0) && String(ci.tax_mode || "").toLowerCase() === "inclusive") return 0;
    for (const v of [ci.tax_percentage, ci.gst_rate]) {
      if (v === null || v === undefined || v === "") continue;
      const n = Number(v);
      if (Number.isFinite(n) && (n > 0 || v === ci.gst_rate)) return n;
    }
    return storeSettings?.gst_percentage || 0;
  };
  const getEffectiveGstPercent = () => {
    const storePct = storeSettings?.gst_percentage || 0;
    const packing = getPackingCharge();
    let base = packing, weighted = packing * storePct;
    for (const it of cart) { base += it.totalPrice; weighted += it.totalPrice * getLineGstPercent(it); }
    if (base <= 0) return storePct;
    return Math.round((weighted / base) * 100) / 100;
  };

  // Pre-discount taxable base = subtotal + packing.
  const getPreDiscountTaxableBase = () => round2(getSubtotal() + getPackingCharge());

  // Get milestone discount tier (percent) based on subtotal threshold.
  const getMilestoneDiscount = () => {
    const subtotal = getSubtotal();
    let applicableDiscount = 0;
    for (const milestone of discountMilestones) {
      if (subtotal >= milestone.threshold) {
        applicableDiscount = milestone.discount_percentage;
      }
    }
    return applicableDiscount;
  };

  // ── Cascading discount order: milestone → membership/birthday → loyalty → stamp → promo
  const getMilestoneDiscountAmount = () => {
    const pct = getMilestoneDiscount();
    if (pct <= 0) return 0;
    return round2((getPreDiscountTaxableBase() * pct) / 100);
  };

  // Get loyalty discount amount — applied after milestone+membership.
  const getLoyaltyDiscountAmount = () => {
    if (loyaltyDiscountPercent <= 0) return 0;
    const base = Math.max(0, round2(getPreDiscountTaxableBase() - getMilestoneDiscountAmount() - getMembershipDiscountAmount()));
    return round2((base * loyaltyDiscountPercent) / 100);
  };

  // Get membership discount (birthday discount on the customer's birthday, otherwise special discount)
  // Birthday comparison uses the store's local calendar day so it triggers on the right
  // day regardless of UTC drift (the birth_date column is stored as a plain DATE).
  const getMembershipDiscountInfo = () => {
    if (!checkoutMembership || checkoutMembership === "loading") return { percent: 0, isBirthday: false, expired: false };
    const m = checkoutMembership as { tier: "bronze" | "silver" | "gold"; end_date: string | null; birth_date?: string | null };
    if (m.end_date && new Date(m.end_date).getTime() < Date.now()) {
      return { percent: 0, isBirthday: false, expired: true };
    }
    const plan = membershipPlans.find((p) => p.tier === m.tier);
    if (!plan || !membershipMinimums || !meetsMembershipMinimum(getSubtotal(), membershipMinimums[m.tier])) return { percent: 0, isBirthday: false, expired: false };
    let isBirthday = false;
    if (m.birth_date) {
      // birth_date is "YYYY-MM-DD" — parse manually to avoid UTC interpretation
      const [, mm, dd] = m.birth_date.split("-").map((n) => parseInt(n, 10));
      const today = new Date();
      isBirthday = !isNaN(mm) && !isNaN(dd) && mm === today.getMonth() + 1 && dd === today.getDate();
    }
    const percent = isBirthday
      ? Number(plan.birthday_discount_percentage || 0)
      : Number(plan.special_discount_percentage || 0);
    return { percent, isBirthday, expired: false };
  };

  const getMembershipDiscountAmount = () => {
    const { percent } = getMembershipDiscountInfo();
    if (percent <= 0) return 0;
    const base = Math.max(0, round2(getPreDiscountTaxableBase() - getMilestoneDiscountAmount()));
    return round2((base * percent) / 100);
  };

  // Stamp Card Reward — auto-applied when next stamp completes the card
  const isStampRewardEligible = () => {
    if (!stampReward || !stampReward.isEnabled) return false;
    if (!stampReward.rewardType) return false;
    const nextStamps = customerStamps + 1;
    if (nextStamps < stampReward.stampsRequired) return false;
    if (stampReward.minOrderValue > 0 && getSubtotal() < stampReward.minOrderValue) return false;
    return true;
  };

  const getStampRewardDiscountAmount = () => {
    if (!isStampRewardEligible() || !stampReward) return 0;
    const base = Math.max(0, round2(
      getPreDiscountTaxableBase() - getMilestoneDiscountAmount() - getMembershipDiscountAmount() - getLoyaltyDiscountAmount()
    ));
    if (stampReward.rewardType === "flat") {
      return round2(Math.min(stampReward.rewardValue, base));
    }
    if (stampReward.rewardType === "percentage") {
      let amt = round2((base * stampReward.rewardValue) / 100);
      if (stampReward.rewardMaxDiscount != null && amt > stampReward.rewardMaxDiscount) {
        amt = round2(stampReward.rewardMaxDiscount);
      }
      return Math.min(amt, base);
    }
    if (stampReward.rewardType === "free_item") {
      const targetId = stampReward.rewardItemId;
      if (!targetId) return 0;
      // Free one unit of the rewarded item if present in cart; otherwise use catalog price
      const cartLine = cart.find((c) => c.catalogItem?.id === targetId);
      if (cartLine) {
        const unit = cartLine.variant ? cartLine.variant.price : cartLine.catalogItem!.price;
        return round2(Math.min(unit, base));
      }
      const catalogItem = catalogItems.find((m) => m.id === targetId);
      return catalogItem ? round2(Math.min(catalogItem.price, base)) : 0;
    }
    return 0;
  };

  // Promo applies LAST on the already-cascaded base.
  const getPromoDiscountAmount = () => {
    const base = Math.max(0, round2(
      getPreDiscountTaxableBase()
        - getMilestoneDiscountAmount()
        - getMembershipDiscountAmount()
        - getLoyaltyDiscountAmount()
        - getStampRewardDiscountAmount()
    ));
    const automatic = defaultPromotionDiscount(base, defaultPromotion);
    return round2(automatic + (appliedPromo ? promotionDiscount(base - automatic, appliedPromo.discount_type, Number(appliedPromo.discount_value)) : 0));
  };

  const getPromotionLabel = () => [defaultPromotionLabel(defaultPromotion, cs), appliedPromo?.code].filter(Boolean).join(" + ") || undefined;

  const getStampRewardLabel = () => {
    if (!stampReward) return "Stamp Reward";
    const base = stampReward.rewardLabel?.trim() || "Stamp Reward";
    if (stampReward.rewardType === "flat") return `${base} (Flat ${cs}${stampReward.rewardValue})`;
    if (stampReward.rewardType === "percentage") return `${base} (${stampReward.rewardValue}% off)`;
    if (stampReward.rewardType === "free_item") {
      const item = catalogItems.find((m) => m.id === stampReward.rewardItemId);
      return `${base}${item ? ` (Free ${item.name})` : ""}`;
    }
    return base;
  };

  const getTotalDiscount = () => round2(
    getMilestoneDiscountAmount() + getLoyaltyDiscountAmount() + getMembershipDiscountAmount() + getPromoDiscountAmount() + getStampRewardDiscountAmount()
  );

  // Amount after cascaded discounts (prices as entered).
  const getAfterDiscount = () => Math.max(0, round2(getPreDiscountTaxableBase() - getTotalDiscount()));

  // GST enablement and inclusive/exclusive price treatment are independent.
  const getGSTAmount = () => billGstPricing(getAfterDiscount(), getEffectiveGstPercent(), pricesIncludeGst).gstAmount;

  // Net taxable value (excluding GST).
  const getNetTaxable = () => billGstPricing(getAfterDiscount(), getEffectiveGstPercent(), pricesIncludeGst).netTaxable;

  // Round only the final payable amount, after the unchanged pharmacy GST calculation.
  const getActualTotal = () => billGstPricing(getAfterDiscount(), getEffectiveGstPercent(), pricesIncludeGst).total;
  const getTotal = () => roundOffTotal(getActualTotal(), roundOffEnabled);

  const getMilestoneMembershipPromoInput = () => {
    const info = getMembershipDiscountInfo();
    return {
      milestoneDiscount: getMilestoneDiscountAmount(),
      milestonePercent: getMilestoneDiscount(),
      membershipDiscount: getMembershipDiscountAmount(),
      membershipPercent: info.percent,
      membershipLabel: info.isBirthday ? "Birthday Discount" : "Member Discount",
      promoDiscount: getPromoDiscountAmount(),
      promoCode: getPromotionLabel(),
      stampRewardDiscount: getStampRewardDiscountAmount(),
      stampRewardLabel: getStampRewardLabel(),
    };
  };

  const getMilestoneMembershipPromoLines = () => getDiscountBreakdownLines(getMilestoneMembershipPromoInput());

  // Get next milestone info
  const getNextMilestone = () => {
    const subtotal = getSubtotal();
    for (const milestone of discountMilestones) {
      if (subtotal < milestone.threshold) {
        return milestone;
      }
    }
    return null;
  };

  const applyPromoCode = (selectedCode = promoCode) => {
    const code = selectedCode.trim().toUpperCase();
    if (!code) {
      toast({ title: "Please enter a promo code", variant: "destructive" });
      return;
    }

    const foundPromo = promoCodes.find(p => p.code.toUpperCase() === code && p.is_active === true && code !== DEFAULT_PROMOTION_CODE);
    if (!foundPromo) {
      toast({ title: "Invalid or inactive promo code", variant: "destructive" });
      return;
    }

    if (!meetsPromoMinimum(foundPromo, getSubtotal())) {
      toast({ 
        title: `Minimum bill ${cs}${foundPromo.min_order_value} required`, 
        variant: "destructive" 
      });
      return;
    }

    setAppliedPromo(foundPromo);
    setPromoCode(foundPromo.code);
    setCouponBrowserOpen(false);
    setShowPromoSuggestions(false);
    toast({ title: `Promo ${foundPromo.code} applied! ${foundPromo.discount_type === "percentage" ? `${foundPromo.discount_value}%` : `${cs}${Number(foundPromo.discount_value).toFixed(2)}`} off` });
  };

  const removePromo = () => {
    setAppliedPromo(null);
    setPromoCode("");
  };

  const generateOrderNumber = () => {
    const date = new Date();
    const prefix = orderType === "dine_in" ? "D" : "T";
    return `${prefix}${date.getFullYear()}${(date.getMonth() + 1).toString().padStart(2, '0')}${date.getDate().toString().padStart(2, '0')}-${Math.floor(Math.random() * 9999).toString().padStart(4, '0')}`;
  };

  const getWalletSplitPlan = () => {
    const total = getTotal();
    const previousDuesCleared = duesReady
      ? round2(Math.min(Math.max(0, clearDuesAmount), previousDueBalance))
      : 0;
    const payableBeforeNewDue = round2(total + previousDuesCleared);
    const maxWallet = round2(Math.min(walletBalance, payableBeforeNewDue));
    const rawInput = parseFloat(walletApplyInput);
    const requestedWallet = !isNaN(rawInput) ? rawInput : 0;
    const walletAmount = paymentMethod === "wallet"
      ? round2(Math.min(Math.max(0, requestedWallet), maxWallet))
      : 0;
    const walletAgainstBill = round2(Math.min(walletAmount, total));
    const dueAmount = paymentMethod === "wallet" && walletRemainderMethod === "due"
      ? round2(Math.max(0, total - walletAgainstBill))
      : 0;
    const amountPaid = round2(Math.max(0, payableBeforeNewDue - dueAmount));
    const otherAmount = round2(Math.max(0, amountPaid - walletAmount));
    return { maxWallet, walletAmount, dueAmount, amountPaid, otherAmount };
  };

  // Amount to be split between Cash/UPI/Card: whatever is collected now,
  // after wallet and any part of this bill put on khata.
  const splitPayable = () => {
    if (paymentMethod === "wallet") return getWalletSplitPlan().otherAmount;
    const total = getTotal();
    const cleared = duesReady ? round2(Math.min(Math.max(0, clearDuesAmount), previousDueBalance)) : 0;
    const requested = round2(Math.max(0, parseFloat(markDueInput) || 0));
    const due = paymentMethod === "due" ? round2(Math.min(requested > 0 ? requested : total, total)) : 0;
    return round2(Math.max(0, total + cleared - due));
  };
  const isSplitSelected = () => {
    if (paymentMethod === "split") return true;
    if (paymentMethod === "wallet") return walletRemainderMethod === "split" && getWalletSplitPlan().otherAmount > 0;
    if (paymentMethod === "due") return partialPayMethod === "split" && splitPayable() > 0;
    return false;
  };

  const handleCheckout = async () => {
    if (cart.some(line => line.batchShortfall)) { toast({ title: "Insufficient compatible batch stock", description: "Choose loose units or reduce the quantity; sealed packs cannot combine different batches.", variant: "destructive" }); return; }
    if (!roundOffReady) { toast({ title: "Billing settings are not ready", description: "Connect and reopen POS before billing.", variant: "destructive" }); return; }
    const unavailable = cart.find(line => line.catalogItem && remainingMedicineStock(line.catalogItem, line.variant, stockRows(cart.filter(other => other.id !== line.id))) < cartLineUnits(line));
    if (unavailable) { toast({ title: "Medicine unavailable", description: "Expired batches cannot be sold. Check the remaining unexpired stock before billing.", variant: "destructive" }); return; }
    if (customerGstError) {
      setCustomerGstTouched(true);
      toast({ title: "Invalid Customer GST", description: customerGstError, variant: "destructive" });
      document.getElementById("pos-customer-gst")?.focus();
      return;
    }
    // Hard guard against rapid double-clicks: the React state `isProcessing`
    // only flips after an `await` below, so a fast second click could enter
    // this function before the button disables. The ref blocks that window.
    if (checkoutInFlightRef.current || isProcessing) return;
    checkoutInFlightRef.current = true;
    setIsProcessing(true);
    try {
      if (isSplitSelected()) { validateSplitPayment(splitPayable(), splitDraft); await requireSplitPaymentSupport(storeId); }
      await runCheckout();
    } catch (e) {
      toast({ title: "Payment not recorded", description: e instanceof Error ? e.message : "Check the payment amounts.", variant: "destructive" });
    } finally {
      checkoutInFlightRef.current = false;
      setIsProcessing(false);
    }
  };

  const runCheckout = async () => {
    if (cart.length === 0) {
      toast({ title: "Cart is empty", variant: "destructive" });
      return;
    }

    // Validate customer details only when an add-on requires them
    {
      // Name and phone are optional; a phone, if entered, must be 10 digits
      const phoneDigits = customerPhone.replace(/[^0-9]/g, '');
      if (phoneDigits && phoneDigits.length !== 10) {
        toast({ title: "Valid 10-digit phone number is required", variant: "destructive" });
        return;
      }
    }

    if (!canReadLive() && !canSaveCheckoutOffline({ paymentMethod, clearsDues: clearDuesAmount, membershipSale: cart.some(c => c.isMembership), membershipDiscount: getMembershipDiscountAmount(), stampDiscount: getStampRewardDiscountAmount() })) {
      toast({ title: "Connection needed", description: "Wallet, dues, membership and loyalty transactions need a connection. Cash, UPI and card billing can be saved offline.", variant: "destructive" });
      return;
    }

    // Re-verify membership validity right before placing the order so an
    // expired/cancelled membership can never grant a discount on this bill.
    const phoneDigits = customerPhone.replace(/[^0-9]/g, '');
    if (canReadLive() && phoneDigits.length === 10) {
      const freshMembership = await getGroupLoyalty(storeId, phoneDigits)
        .then((g) => g.membership)
        .catch(() => null);
      const stillValid = freshMembership && (!freshMembership.end_date || new Date(freshMembership.end_date).getTime() >= Date.now());
      if (!stillValid && getMembershipDiscountAmount() > 0) {
        setCheckoutMembership(freshMembership || null);
        toast({ title: "Membership expired", description: "The member discount was removed before checkout.", variant: "destructive" });
        return;
      }
      setCheckoutMembership(freshMembership || null);
    }

    setIsProcessing(true);

    const offlineOrder = !canReadLive();
    const orderNumber = offlineOrder ? `${generateOrderNumber()}-${getDeviceTag()}-${Date.now().toString(36).toUpperCase()}` : generateOrderNumber();

    // ── Dues math ────────────────────────────────────────────────────────────
    // - dueAmount: this bill's grand total carried forward (when payment method is "due")
    // - previousDuesCleared: old khata being settled with this bill (capped at balance)
    // - amountPaid: actually collected in cash/upi/card today
    const phoneForDues = duesKey || "";
    const grandTotalNow = getTotal();
    const previousDuesCleared = phoneForDues
      ? round2(Math.min(Math.max(0, clearDuesAmount), previousDueBalance))
      : 0;
    const requestedDue = round2(Math.max(0, parseFloat(markDueInput) || 0));
    const walletPlan = getWalletSplitPlan();
    const dueAmount = paymentMethod === "wallet"
      ? walletPlan.dueAmount
      : paymentMethod === "due"
        ? round2(Math.min(requestedDue > 0 ? requestedDue : grandTotalNow, grandTotalNow))
        : 0;
    const amountPaid = paymentMethod === "wallet"
      ? walletPlan.amountPaid
      : round2(Math.max(0, grandTotalNow + previousDuesCleared - dueAmount));
    // Wallet split: portion of amountPaid that comes from the customer's wallet.
    // - Full wallet pay (paymentMethod === "wallet") debits the entire amountPaid.
    // - "Mark Due" with partialPayMethod === "wallet" sends the partial portion to wallet.
    // - Otherwise the user-entered split amount is capped at min(walletBalance, amountPaid).
    const walletPaidAmount = paymentMethod === "wallet"
      ? walletPlan.walletAmount
      : (paymentMethod === "due" && amountPaid > 0 && partialPayMethod === "wallet"
          ? round2(Math.min(amountPaid, walletBalance))
          : (hasWalletAddon && phoneForDues.length === 10
              ? 0
              : 0));
    // Split tender: the bill share is saved on the order, the old-dues share on the dues audit row.
    const splitCollection = isSplitSelected() ? validateSplitPayment(round2(amountPaid - walletPaidAmount), splitDraft) : null;
    const separatedSplit = splitCollection ? separatePriorDues(splitCollection, round2(Math.max(0, grandTotalNow - dueAmount - Math.min(walletPaidAmount, grandTotalNow)))) : null;
    const paymentStatus = dueAmount > 0
      ? (amountPaid > 0 ? "partial" : "due")
      : "paid";

    // ── Validate dues math BEFORE we touch the DB ──────────────────────────
    const duesCheck = validateDuesBlock({
      billTotal: grandTotalNow,
      previousDueBalance,
      previousDuesCleared,
      newDueAmount: dueAmount,
      amountPaid,
    });
    if (!duesCheck.ok) {
      console.error("Dues validator failed", duesCheck.errors, duesCheck.normalized);
      toast({
        title: "Dues math error — bill not placed",
        description: duesCheck.errors[0],
        variant: "destructive",
      });
      setIsProcessing(false);
      return;
    }

    // Create order - directly mark as accepted and paid for POS orders
    const membershipLine = cart.find((c) => c.isMembership);
    const usesBatchPricing = cart.some(line => line.batchSnapshot);
    const orderPayload = {
        id: newId(),
        created_at: new Date().toISOString(),
        store_id: storeId,
        order_number: orderNumber,
        table_id: selectedTable || null,
        customer_name: customerName || null,
        customer_phone: customerPhone || null,
        ...(normalizeCustomerGst(customerGstNumber) ? { customer_gst_number: normalizeCustomerGst(customerGstNumber) } : {}),
        order_type: orderType,
        status: "accepted",
        subtotal: getSubtotal(),
        tax_amount: getGSTAmount(),
        discount_amount: getTotalDiscount(),
        total_amount: getTotal(),
        ...(separatedSplit ? { payment_breakdown: separatedSplit.bill } : {}),
        payment_method: separatedSplit ? "split" : paymentMethod === "wallet"
          ? (walletPlan.otherAmount > 0 && walletRemainderMethod !== "due" ? walletRemainderMethod : "wallet")
          : (paymentMethod === "due" && amountPaid > 0 ? partialPayMethod : paymentMethod),
        payment_status: paymentStatus,
        special_instructions: specialInstructions || null,
        delivery_address: null,
        completed_at: new Date().toISOString(),
        counter_name: hideCounterSelector ? (selectedCounter || null) : null,
        membership_tier: membershipLine?.membershipTier || null,
        membership_id: membershipLine?.membershipId || null,
        packing_charge: getPackingCharge(),
        milestone_discount: getMilestoneDiscountAmount(),
        milestone_percent: getMilestoneDiscount(),
        membership_discount: getMembershipDiscountAmount(),
        membership_percent: getMembershipDiscountInfo().percent,
        membership_label: (() => { const m = getMembershipDiscountInfo(); return m.isBirthday ? "Birthday Discount" : (getMembershipDiscountAmount() > 0 ? "Member Discount" : null); })(),
        promo_discount: getPromoDiscountAmount(),
        promo_code: getPromotionLabel() || null,
        stamp_reward_discount: getStampRewardDiscountAmount(),
        stamp_reward_label: getStampRewardDiscountAmount() > 0 ? getStampRewardLabel() : null,
        due_amount: dueAmount,
        previous_dues_cleared: previousDuesCleared,
        amount_paid: amountPaid,
        wallet_paid_amount: walletPaidAmount,
      } as any;
    const orderResult = usesBatchPricing ? { data: orderPayload, error: null, queued: false } : await insertRow(storeId, "orders", orderPayload, `Bill ${orderNumber}`);
    const order = orderResult.data;
    if (orderResult.error || !order) {
      toast({ title: "Error creating bill", description: orderResult.error || "Bill could not be saved", variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    // Tag the order with counter-origin flag (best-effort: silently ignored if
    // the column hasn't been migrated yet). Only counter-link orders are tagged
    // so admin POS never appears in per-counter analytics.
    // Bargain Price: remember what the bill would have been at regular prices
    // (best-effort — ignored if the column hasn't been migrated yet).
    if (!usesBatchPricing && cart.some(c => c.bargainUnitPrice != null)) {
      const regularSubtotal = round2(cart.reduce((s, c) => s + regularUnitPrice(c) * c.quantity, 0));
      const originalTotal = round2(getTotal() + (regularSubtotal - getSubtotal()));
      try {
        await updateRow(storeId, "order_status", order.id, { bargain_original_total: originalTotal });
      } catch (e) {
        console.warn("bargain_original_total skipped:", e);
      }
    }

    if (!usesBatchPricing && hideCounterSelector) {
      try {
        await updateRow(storeId, "order_status", order.id, { is_counter_origin: true });
      } catch (e) {
        console.warn("is_counter_origin tag skipped:", e);
      }
    }

    // Create order items
    const orderItems = cart.map(item => ({
      id: newId(),
      order_id: order.id,
      catalog_item_id: item.catalogItem?.id || null,
      variant_id: item.variant?.id || null,
      item_name: item.isMembership
        ? (item.customName || "Membership")
        : item.variant
          ? `${item.catalogItem!.name} (${item.variant.name})`
          : linePacking(item) && (linePacking(item)!.units_per_pack > 1 || (item.sellMode ?? "pack").startsWith("alt:"))
            ? `${item.catalogItem!.name} (${(item.sellMode ?? "pack").startsWith("alt:") ? lineChoice(item)!.label : unitLabel((item.sellMode ?? "pack") === "loose" ? linePacking(item)!.base_unit : linePacking(item)!.pack_unit, item.quantity)})`
            : item.catalogItem!.name,
      quantity: item.quantity,
      ...(linePacking(item) && cartLineUnits(item) !== item.quantity ? { stock_units: cartLineUnits(item), sell_unit: item.sellMode ?? "pack" } : {}),
      unit_price: item.batchSnapshot ? effectiveUnitPrice(item) : item.isMembership
        ? item.totalPrice
        : item.bargainUnitPrice != null
          ? item.bargainUnitPrice
          : item.variant ? item.variant.price : lineChoice(item) ? lineChoice(item)!.price : item.catalogItem!.price,
      ...(item.batchSnapshot ? { batch_allocations: [{ batch_id: item.batchSnapshot.id, batch_number: item.batchSnapshot.batch_number, expiry_date: item.batchSnapshot.expiry_date, qty: cartLineUnits(item), mrp: item.batchSnapshot.mrp, price_units: item.batchSnapshot.price_units }] } : {}),
      total_price: item.totalPrice,
      // Exact GST % and amount charged on this line, so returns can reverse it precisely.
      gst_rate: round2(getLineGstPercent(item)),
      tax_amount: billGstPricing(item.totalPrice, getLineGstPercent(item), pricesIncludeGst).gstAmount,
      modifiers: item.modifiers.length > 0 ? item.modifiers : null,
      special_instructions: item.specialInstructions || null,
      ...(item.bargainUnitPrice != null
        ? { original_unit_price: round2(regularUnitPrice(item)) }
        : {}),
    })).map((line, index) => ({ ...line, item_name: `${line.item_name}${cart[index]?.batchSnapshot ? ` · Batch ${cart[index].batchSnapshot?.batch_number} · Exp ${cart[index].batchSnapshot?.expiry_date}` : ""}` }));
    
    let itemsError: string | null = null;
    if (usesBatchPricing) {
      try { await commitBatchBill(storeId, orderPayload, orderItems, hideCounterSelector ? selectedCounter : null); }
      catch (e) { itemsError = e instanceof Error ? e.message : "Batch checkout could not be confirmed."; }
    } else { ({ error: itemsError } = await insertRows(storeId, "order_items", orderItems, `Items for ${orderNumber}`)); }
    if (!usesBatchPricing && itemsError && /gst_rate|tax_amount/i.test(String(itemsError))) {
      // Line-tax columns not migrated yet — save without them.
      const noTax = orderItems.map(({ gst_rate, tax_amount, ...rest }: any) => rest);
      ({ error: itemsError } = await insertRows(storeId, "order_items", noTax));
    }
    if (!usesBatchPricing && itemsError && /original_unit_price/i.test(String(itemsError))) {
      // Column not migrated yet — save without the regular-price reference.
      const stripped = orderItems.map(({ original_unit_price, gst_rate, tax_amount, ...rest }: any) => rest);
      ({ error: itemsError } = await insertRows(storeId, "order_items", stripped));
    }
    
    if (itemsError) {
      toast({ title: "Error creating bill items", description: itemsError, variant: "destructive" });
      setIsProcessing(false);
      return;
    }

    // Apply customer dues atomically (server-side RPC handles ledger + balance)
    let remainingDuesAfter = previousDueBalance;
    if (phoneForDues && (dueAmount > 0 || previousDuesCleared > 0)) {
      const { data: duesRes, error: duesErr } = await (supabase as any).rpc("medico_apply_customer_due", {
        _store_id: storeId,
        _customer_phone: phoneForDues,
        _customer_name: customerName || null,
        _order_id: order.id,
        _order_number: orderNumber,
        _add: dueAmount,
        _clear: previousDuesCleared,
      });
      if (duesErr) {
        console.error("medico_apply_customer_due failed:", duesErr);
        toast({ title: "Dues sync failed", description: duesErr.message, variant: "destructive" });
      } else if (duesRes && typeof duesRes === "object") {
        remainingDuesAfter = Number((duesRes as any).balance ?? remainingDuesAfter) || 0;
      }

      // Audit trail (best-effort): every clear-all / partial / mark-due action.
      // Requires docs/host-migrations/002_dues_audit_log.sql to be applied.
      try {
        const action = dueAmount > 0 && previousDuesCleared > 0
          ? "due_and_clear"
          : dueAmount > 0 ? "mark_due"
          : previousDuesCleared >= previousDueBalance && previousDueBalance > 0 ? "clear_all"
          : "partial_clear";
        await (supabase as any).from("medico_dues_audit_log").insert({
          store_id: storeId,
          order_id: order.id,
          order_number: orderNumber,
          customer_phone: phoneForDues,
          customer_name: customerName || null,
          actor_counter: selectedCounter || null,
          action,
          ...(separatedSplit && previousDuesCleared > 0 ? { payment_breakdown: separatedSplit.previousDues } : {}),
          bill_total: grandTotalNow,
          previous_due_balance: previousDueBalance,
          previous_dues_cleared: previousDuesCleared,
          new_due_amount: dueAmount,
          amount_paid: amountPaid,
          remaining_dues_after: remainingDuesAfter,
        });
      } catch (logErr) {
        console.warn("dues audit log skipped:", logErr);
      }
    } else {
      // No mutation: balance stays unchanged (= previousDueBalance)
      remainingDuesAfter = previousDueBalance;
    }

    // Wallet deduction: debits whatever portion of this bill was paid from the
    // customer's wallet — full wallet payments, the wallet share of a "due"
    // partial-pay, or a wallet split alongside cash/UPI/card. Uses the
    // walletPaidAmount we already computed for the order row.
    const walletDeductAmount = walletPaidAmount;
    if (walletDeductAmount > 0 && customerPhone.length === 10) {
      try {
        const wRes = await applySALEzyWalletTransaction({
          storeId,
          customerPhone,
          customerName: customerName || null,
          type: "deduct",
          amount: walletDeductAmount,
          paymentMethod: "wallet",
          note: `Bill ${orderNumber}`,
          counterName: selectedCounter || null,
          orderId: order.id,
          orderNumber,
        });
        setWalletBalance(Number(wRes.balance ?? 0) || 0);
      } catch (wErr: any) {
        toast({ title: "Wallet debit failed", description: wErr?.message || "Try again", variant: "destructive" });
      }
    }

    if (!orderResult.queued) void fireAddonEvent(storeId, "order.completed", {
      order_id: order.id,
      order_number: orderNumber,
      order_type: orderType,
      status: "accepted",
      payment_status: "paid",
      payment_method: paymentMethod,
      subtotal: getSubtotal(),
      tax_amount: getGSTAmount() + getPackingCharge(),
      discount_amount: getTotalDiscount(),
      total_amount: getTotal(),
      is_online_order: false,
      online_platform: null,
      counter_name: hideCounterSelector ? (selectedCounter || null) : null,
      customer_name: customerName || null,
      customer_phone: customerPhone || null,
      created_at: order.created_at,
      completed_at: new Date().toISOString(),
      items: orderItems.map((it) => ({
        item_name: it.item_name,
        quantity: it.quantity,
        unit_price: it.unit_price,
        total_price: it.total_price,
        catalog_item_id: it.catalog_item_id,
        gst_rate: (it as any).gst_rate,
        tax_amount: (it as any).tax_amount,
      })),
    });

    // Credit a loyalty stamp for this POS order (in-store sales must also earn stamps)
    try {
      const stampPhone = (customerPhone || "").replace(/[^0-9]/g, "");
      if (!orderResult.queued && stampPhone.length === 10) {
        const { data: stampSettings } = await supabase
          .from("medico_stamp_settings")
          .select("is_enabled, stamps_required, min_order_value")
          .eq("store_id", storeId)
          .maybeSingle();
        const minOrderValue = Number((stampSettings as any)?.min_order_value || 0);
        if (
          stampSettings?.is_enabled &&
          (minOrderValue <= 0 || getTotal() >= minOrderValue)
        ) {
          const stampsRequired = Number(stampSettings.stamps_required) || 10;
          await (supabase as any).rpc("credit_medico_group_stamp", {
            _store_id: storeId,
            _customer_phone: stampPhone,
            _order_id: order.id,
            _customer_name: customerName || null,
            _stamps_required: stampsRequired,
          });
        }
      }
    } catch (stampErr) {
      console.error("POS stamp credit failed:", stampErr);
    }

    // Store last order data for receipt — snapshot every value rounded to 2dp
    const memInfo = getMembershipDiscountInfo();
    const snapSubtotal = getSubtotal();
    const snapGst = getGSTAmount();
    const snapPacking = getPackingCharge();
    const snapMilestone = getMilestoneDiscountAmount();
    const snapLoyalty = getLoyaltyDiscountAmount();
    const snapMembership = getMembershipDiscountAmount();
    const snapPromo = getPromoDiscountAmount();
    const snapStampReward = getStampRewardDiscountAmount();
    const snapStampRewardLabel = snapStampReward > 0 ? getStampRewardLabel() : undefined;
    // Authoritative total = recomputed from the already-rounded snapshot parts.
    // This is what we charge, print, and persist — preventing any further drift
    // between POS dialog, receipt PDF, and WhatsApp e-bill.
    const recomputedTotal = roundOffTotal(
      Math.max(0, snapSubtotal + snapPacking - snapMilestone - snapLoyalty - snapMembership - snapPromo - snapStampReward) + (pricesIncludeGst ? 0 : snapGst), roundOffEnabled
    );
    const liveTotal = getTotal();
    if (!moneyEquals(recomputedTotal, liveTotal)) {
      console.error("[POSBilling] Total mismatch on payment", {
        orderNumber,
        snapSubtotal, snapGst, snapPacking,
        snapMilestone, snapLoyalty, snapMembership, snapPromo,
        liveTotal, recomputedTotal,
        diff: round2(liveTotal - recomputedTotal),
      });
      toast({
        title: "Bill total mismatch",
        description: `Computed ${cs}${recomputedTotal.toFixed(2)} but live total was ${cs}${liveTotal.toFixed(2)}. Charging the recomputed total.`,
        variant: "destructive",
      });
    }
    const snapTotal = recomputedTotal;

    setLastOrderData({
      orderNumber,
      tokenNumber: (typeof window !== "undefined" && localStorage.getItem("MEDIco:kot_bill_mode_enabled") === "1") ? ((order as any)?.token_number ?? null) : null,
      snapshot: {

        items: cart.map(item => ({
          name: item.isMembership ? (item.customName || "Membership") : `${item.catalogItem?.name}${item.batchSnapshot ? ` · Batch ${item.batchSnapshot.batch_number} · Exp ${item.batchSnapshot.expiry_date}` : ""}`,
          variant: item.variant?.name,
          quantity: item.quantity,
          unitPrice: round2(item.isMembership ? item.totalPrice : effectiveUnitPrice(item)),
          totalPrice: round2(item.totalPrice),
        })),
        subtotal: snapSubtotal,
        gstAmount: snapGst,
        gstPercent: getEffectiveGstPercent(),
        packingCharge: snapPacking,
        milestoneDiscount: snapMilestone,
        milestonePercent: getMilestoneDiscount(),
        membershipDiscount: snapMembership,
        membershipPercent: memInfo.percent,
        membershipLabel: memInfo.isBirthday ? "Birthday Discount" : "Member Discount",
        promoDiscount: snapPromo,
        promoCode: getPromotionLabel(),
        stampRewardDiscount: snapStampReward,
        stampRewardLabel: snapStampRewardLabel,
        total: snapTotal,
        paymentMethod: splitCollection
          ? formatPaymentAllocation(splitCollection, cs) + (walletPaidAmount > 0 ? ` + Wallet ${cs}${walletPaidAmount.toFixed(2)}` : "")
          : paymentMethod === "wallet"
          ? (walletPlan.otherAmount > 0 && walletRemainderMethod !== "due" ? `wallet + ${walletRemainderMethod}` : "wallet")
          : paymentMethod,
        customerName: customerName || undefined,
        customerPhone: customerPhone || undefined,
        customerGstNumber: normalizeCustomerGst(customerGstNumber),
        previousDuesCleared,
        newDueAmount: dueAmount,
        amountPaid,
        remainingDuesAfter,
      },
    });

    // Build a dues-aware confirmation line shown in both due and paid toasts.
    const duesToastLines: string[] = [`Bill #${orderNumber} • Amount ${cs}${snapTotal.toFixed(2)}`];
    if (previousDuesCleared > 0) duesToastLines.push(`Previous Dues Cleared: ${cs}${previousDuesCleared.toFixed(2)}`);
    if (dueAmount > 0) duesToastLines.push(`New Due: ${cs}${dueAmount.toFixed(2)}`);
    duesToastLines.push(`Amount Paid Now: ${cs}${amountPaid.toFixed(2)}`);
    if (remainingDuesAfter > 0) duesToastLines.push(`Outstanding After This Bill: ${cs}${remainingDuesAfter.toFixed(2)}`);
    const duesToastDescription = duesToastLines.join("\n");

    if (paymentMethod === "due") {
      toast({
        title: "Bill marked as due",
        description: duesToastDescription,
      });
      setIsCheckoutOpen(false);
      setIsProcessing(false);
      // No receipt/bill for due sales — reset and refetch like skip-print.
      setCart([]);
      setBillGstOverride(null);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerGstNumber("");
      setDeliveryAddress("");
      setSpecialInstructions("");
      setSelectedTable("");
      setAppliedPromo(null);
      setPromoCode("");
      setLoyaltyDiscountPercent(0);
      setCustomerVisitCount(0);
      setStampReward(null);
      setCustomerStamps(0);
      setPreviousDueBalance(0);
      setClearDuesAmount(0);
      setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft()); setWalletApplyInput("");
      setShowReceipt(false);
      setLastOrderData(null);
      fetchData();
      return;
    }

    toast({
      title: orderResult.queued ? "Bill saved offline" : "Bill placed successfully!",
      description: duesToastDescription,
    });

    // Show receipt dialog (unless the store turned the receipt pop-up off)
    setIsCheckoutOpen(false);
    setIsProcessing(false);
    if (isReceiptPopupEnabled(storeId)) {
      setShowReceipt(true);
    } else {
      handleSkipPrint();
    }
  };

  const handlePrintAndReset = () => {
    const rawFmt = storeSettings?.default_bill_format || "thermal58";
    const kotOn = typeof window !== "undefined" && localStorage.getItem("MEDIco:kot_bill_mode_enabled") === "1";
    const fmt = !kotOn && (rawFmt === "kot_thermal58" || rawFmt === "kot_thermal80")
      ? (rawFmt === "kot_thermal80" ? "thermal80" : "thermal58")
      : rawFmt;
    // Any non-58mm format (80mm, A4, A5, Order Ticket combos) uses the format
    // builder so the chosen paper size is respected. Plain 58mm keeps the classic receipt.
    if (fmt !== "thermal58" && lastOrderData && storeSettings) {
      const snap = lastOrderData.snapshot;
      printInFormat(fmt as any, {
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
          orderNumber: lastOrderData.orderNumber,
          orderType: orderType,
          date: new Date(),
          items: snap?.items ?? [],
          subtotal: snap?.subtotal ?? 0,
          gstAmount: snap?.gstAmount ?? 0,
          gstPercent: snap?.gstPercent ?? storeSettings.gst_percentage,
          packingCharge: snap?.packingCharge ?? 0,
          milestoneDiscount: snap?.milestoneDiscount ?? 0,
          milestonePercent: snap?.milestonePercent ?? 0,
          membershipDiscount: snap?.membershipDiscount ?? 0,
          membershipPercent: snap?.membershipPercent ?? 0,
          membershipLabel: snap?.membershipLabel ?? null,
          promoDiscount: snap?.promoDiscount ?? 0,
          promoCode: snap?.promoCode ?? null,
          stampRewardDiscount: snap?.stampRewardDiscount ?? 0,
          stampRewardLabel: snap?.stampRewardLabel ?? null,
          total: snap?.total ?? 0,
          paymentMethod: snap?.paymentMethod ?? "cash",
          customerName: snap?.customerName,
          customerPhone: snap?.customerPhone,
          customerGstNumber: snap?.customerGstNumber,
          tableNumber: lastOrderData.tableNumber,
          tokenNumber: lastOrderData.tokenNumber ?? null,
          orderNote: specialInstructions || null,
        },
      }, cs, (storeSettings as any).kot_bill_print_delay_ms);

    } else {
      printReceipt(receiptRef.current);
    }
    // Reset after printing
    setTimeout(() => {
      setCart([]);
      setBillGstOverride(null);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerGstNumber("");
      setDeliveryAddress("");
      setSpecialInstructions("");
      setSelectedTable("");
      setAppliedPromo(null);
      setPromoCode("");
      setLoyaltyDiscountPercent(0);
      setCustomerVisitCount(0);
      setStampReward(null);
      setCustomerStamps(0);
      setPromoCode("");
      setPreviousDueBalance(0);
      setClearDuesAmount(0);
      setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft()); setWalletApplyInput("");
      setShowReceipt(false);
      setLastOrderData(null);
      fetchData();
    }, 500);
  };

  const handleSkipPrint = () => {
    setCart([]);
    setBillGstOverride(null);
    setCustomerName("");
    setCustomerPhone("");
    setCustomerGstNumber("");
    setDeliveryAddress("");
    setSpecialInstructions("");
    setSelectedTable("");
    setAppliedPromo(null);
    setPromoCode("");
    setLoyaltyDiscountPercent(0);
    setCustomerVisitCount(0);
    setStampReward(null);
    setCustomerStamps(0);
    setPromoCode("");
    setShowReceipt(false);
    setLastOrderData(null);
    fetchData();
  };

  const getItemVariants = (itemId: string) => variants.filter(v => v.catalog_item_id === itemId);
  const getItemModifiers = (itemId: string) => modifiers.filter(m => m.catalog_item_id === itemId);

  const openMembershipDialog = () => {
    if (!counterCanSellMembership) {
      toast({ title: "Permission denied", description: "This counter is not allowed to sell memberships. Ask the admin to enable it.", variant: "destructive" });
      return;
    }
    setMembershipCustomerName(customerName || "");
    setMembershipCustomerPhone(customerPhone || "");
    setMembershipBirthDate("");
    const firstEnabled = membershipPlans[0]?.tier || "bronze";
    setMembershipTier(firstEnabled);
    setExistingMembership(null);
    setMembershipMode("new");
    setShowMembershipDialog(true);
  };

  // Look up existing membership when phone in dialog changes
  useEffect(() => {
    if (!showMembershipDialog) return;
    const phoneDigits = membershipCustomerPhone.replace(/[^0-9]/g, "");
    if (phoneDigits.length !== 10) {
      setExistingMembership(null);
      setMembershipMode("new");
      return;
    }
    let active = true;
    (async () => {
      const { data } = await (supabase as any)
        .from("medico_customer_memberships")
        .select("tier, end_date, customer_name, birth_date")
        .eq("store_id", storeId)
        .eq("customer_phone", phoneDigits)
        .maybeSingle();
      if (!active) return;
      if (data) {
        const stillActive = data.end_date ? new Date(data.end_date) > new Date() : true;
        setExistingMembership(data);
        if (data.birth_date && !membershipBirthDate) setMembershipBirthDate(data.birth_date);
        if (stillActive && data.tier === membershipTier) {
          setMembershipMode("extend");
        } else {
          setMembershipMode("overwrite");
        }
      } else {
        setExistingMembership(null);
        setMembershipMode("new");
      }
    })();
    return () => { active = false; };
  }, [membershipCustomerPhone, membershipTier, showMembershipDialog, storeId]);

  // Look up membership for the checkout customer (shown inside Complete Order dialog)
  useEffect(() => {
    if (!isCheckoutOpen || !canReadLive()) { setCheckoutMembership(null); return; }
    const phoneDigits = customerPhone.replace(/[^0-9]/g, "");
    if (phoneDigits.length !== 10) { setCheckoutMembership(null); return; }
    let active = true;
    setCheckoutMembership("loading");
    (async () => {
      const data = await getGroupLoyalty(storeId, phoneDigits)
        .then((g) => g.membership)
        .catch(() => null);
      if (!active) return;
      setCheckoutMembership(data || null);
    })();
    return () => { active = false; };
  }, [isCheckoutOpen, customerPhone, storeId, showMembershipDialog]);

  const handleSellMembership = async (shareWhatsApp: boolean) => {
    const phoneDigits = membershipCustomerPhone.replace(/[^0-9]/g, "");
    if (!membershipCustomerName.trim()) {
      toast({ title: "Customer name is required", variant: "destructive" });
      return;
    }
    if (phoneDigits.length !== 10) {
      toast({ title: "Valid 10-digit phone number is required", variant: "destructive" });
      return;
    }
    const plan = membershipPlans.find((p) => p.tier === membershipTier);
    if (!plan) {
      toast({ title: "Selected plan is not available", variant: "destructive" });
      return;
    }
    setMembershipProcessing(true);
    // Determine start: if extending an active membership of the same tier, start from existing end_date
    const now = new Date();
    let start = now;
    if (membershipMode === "extend" && existingMembership?.end_date) {
      const existingEnd = new Date(existingMembership.end_date);
      if (existingEnd > now) start = existingEnd;
    }
    const end = new Date(start);
    end.setMonth(end.getMonth() + (plan.duration_months || 12));
    const { data: upserted, error } = await (supabase as any)
      .from("medico_customer_memberships")
      .upsert(
        {
          store_id: storeId,
          customer_phone: phoneDigits,
          customer_name: membershipCustomerName.trim(),
          tier: membershipTier,
          start_date: start.toISOString(),
          end_date: end.toISOString(),
          amount_paid: plan.price,
          payment_status: "completed",
          birth_date: membershipBirthDate || null,
        },
        { onConflict: "store_id,customer_phone" }
      )
      .select("id")
      .single();
    setMembershipProcessing(false);
    if (error) {
      toast({ title: "Failed to assign membership", description: error.message, variant: "destructive" });
      return;
    }
    const cardUrl = `${window.location.origin}/membership-card/${encodeCustomerId(storeId, phoneDigits)}`;
    toast({ title: "Membership activated", description: `${membershipTier.toUpperCase()} for ${membershipCustomerName}` });

    // Add (or update) the membership line on the bill so it's collected at checkout.
    addMembershipToCart(membershipTier, plan.price, upserted?.id);
    // Also push the customer name/phone into the POS so the bill is tied to them.
    if (!customerName) setCustomerName(membershipCustomerName.trim());
    if (!customerPhone) setCustomerPhone(phoneDigits);

    if (shareWhatsApp) {
      const tierLbl = membershipTier.charAt(0).toUpperCase() + membershipTier.slice(1);
      const storeName = storeSettings?.name || "our store";
      const msg = `Hi ${membershipCustomerName} 👋 Your *${tierLbl}* membership at *${storeName}* is now active!\n\nView your e-membership card: ${cardUrl}`;
      openWhatsAppShare(phoneDigits, msg);
    } else {
      try {
        await navigator.clipboard.writeText(cardUrl);
        toast({ title: "Link copied", description: "Membership card link copied to clipboard" });
      } catch {
        window.open(cardUrl, "_blank");
      }
    }
    setShowMembershipDialog(false);
  };

  const cartPanelInner = (
    <>
      {/* Phone Order Button — desktop only (mobile/tablet has it above the catalog) */}
      <div className="hidden lg:grid grid-cols-2 gap-2 p-4 border-b border-border">
        <Button
          variant="outline"
          className="w-full h-auto min-h-10 py-2 px-2 whitespace-normal text-center leading-tight text-sm"
          onClick={() => setShowManualOrder(true)}
        >
          <Globe className="w-4 h-4 mr-2 shrink-0" />
          Platform Phone Order
        </Button>
        <Button variant="outline" className="w-full h-auto min-h-10 py-2 px-2 text-sm" onClick={() => setReturnOpen(true)}>
          <Undo2 className="w-4 h-4 mr-2" />
          New Return
        </Button>
      </div>
      {/* Barcode Scanner */}
      <div className="p-4 border-b border-border">
        <div className="flex gap-2">
          <div className="relative flex-1">
          <ScanBarcode className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            ref={scanInputRef}
            value={scanValue}
            onChange={(e) => setScanValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); handleBarcodeScan(); } }}
            placeholder="Scan barcode to add product"
            className="pl-9"
            autoComplete="off"
            aria-label="Scan barcode"
          />
          </div>
          <Button type="button" variant="outline" size="icon" onClick={() => setCameraOpen(true)} aria-label="Scan with camera" title="Scan with camera">
            <Camera className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Cart Items */}
      <div role="region" aria-label="Cart items" data-vaul-no-drag className="pos-cart-items flex-1 min-h-0 overflow-y-auto overscroll-y-contain touch-pan-y p-4">
        {cart.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ShoppingCart className="w-12 h-12 mx-auto mb-2 opacity-50" />
            <p>Cart is empty</p>
            <p className="text-sm">Add items to start a bill</p>
          </div>
        ) : (
          <div className="space-y-3">
            {cart.map(item => (
              <div key={item.id} className={`rounded-lg p-3 ${item.isMembership ? "bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900" : "bg-muted/50"}`}>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-sm break-words">
                      {item.isMembership ? item.customName : item.catalogItem?.name}
                      {item.batchSnapshot && <span className="block text-xs text-muted-foreground">Batch {item.batchSnapshot.batch_number} · Exp {item.batchSnapshot.expiry_date}</span>}
                      {item.variant && <span className="text-muted-foreground"> ({item.variant.name})</span>}
                    </h4>
                    {(() => { const pk = linePacking(item); if (!pk) return null; const mode = item.sellMode ?? "pack";
                      const choices = sellChoices(item.catalogItem?.price || 0, pk, packOptionsFromRow(item.catalogItem as any));
                      if (choices.length < 2) return pk.units_per_pack > 1 ? <p className="text-[11px] text-muted-foreground mt-0.5">{pk.pack_unit} of {pk.units_per_pack} {unitLabel(pk.base_unit, pk.units_per_pack)}</p> : null;
                      return (
                        <div className="mt-1 inline-flex flex-wrap rounded-md border border-border overflow-hidden text-[11px]" role="group" aria-label="Sell as">
                          {choices.map(c => (
                            <button key={c.mode} type="button" aria-pressed={mode === c.mode} onClick={() => setLineSellMode(item.id, c.mode)}
                              className={`px-2 py-0.5 ${mode === c.mode ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground hover:bg-muted"}`}>
                              {c.label}
                            </button>
                          ))}
                        </div>
                      ); })()}
                    {!item.isMembership && item.modifiers.length > 0 && (
                      <div className="mt-1 space-y-0.5">
                        {item.modifiers.map((mod) => (
                          <div key={`${mod.name}-${mod.price}`} className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                            <span>+ {mod.name}</span>
                            <span>{cs}{Number(mod.price || 0).toFixed(2)}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {item.isMembership && (
                      <p className="text-[11px] text-muted-foreground mt-0.5">Membership added — remove to skip charging it on this bill.</p>
                    )}
                  </div>
                  <div className="flex items-center shrink-0 gap-1">
                  {!item.isMembership && item.catalogItem && <POSMedicineInfo name={item.catalogItem.name} onReturnToSearch={focusMedicineSearch} />}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => {
                      removeFromCart(item.id);
                      if (item.isMembership) {
                        toast({ title: "Membership removed from bill", description: "The membership charge will not be billed." });
                      }
                    }}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateQuantity(item.id, -1)}
                    >
                      <Minus className="w-3 h-3" />
                    </Button>
                    {item.isMembership ? (
                      <span className="w-8 text-center font-medium">{item.quantity}</span>
                    ) : (
                      <input
                        key={`${item.id}-${item.quantity}`}
                        type="text"
                        inputMode="numeric"
                        aria-label={`Quantity for ${item.catalogItem?.name ?? "item"}`}
                        defaultValue={item.quantity}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => { e.currentTarget.value = e.currentTarget.value.replace(/\D/g, "").slice(0, 5); }}
                        onBlur={(e) => {
                          const n = parseInt(e.currentTarget.value, 10);
                          if (!Number.isFinite(n) || n < 1) { e.currentTarget.value = String(item.quantity); return; }
                          if (n !== item.quantity) updateQuantity(item.id, n - item.quantity);
                        }}
                        onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
                        className="w-12 h-7 rounded-md border border-input bg-background text-center font-medium text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                      />
                    )}
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => updateQuantity(item.id, 1)}
                    >
                      <Plus className="w-3 h-3" />
                    </Button>
                  </div>
                  <div className="text-right">
                    {item.bargainUnitPrice != null && (
                      <div className="text-xs text-muted-foreground line-through tabular-nums">
                        {cs}{round2(regularUnitPrice(item) * item.quantity).toFixed(2)}
                      </div>
                    )}
                    <span className="font-bold">{cs}{item.totalPrice.toFixed(2)}</span>
                  </div>
                </div>
                {bargainEnabled && !item.isMembership && (
                  <div className="mt-2 flex items-center gap-2">
                    <Label htmlFor={`bargain-${item.id}`} className="text-xs text-muted-foreground whitespace-nowrap">Bargain price / unit</Label>
                    <Input
                      id={`bargain-${item.id}`}
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      placeholder={regularUnitPrice(item).toFixed(2)}
                      value={bargainDrafts[item.id] ?? (item.bargainUnitPrice != null ? String(item.bargainUnitPrice) : "")}
                      onChange={(e) => setBargainDrafts(d => ({ ...d, [item.id]: e.target.value }))}
                      onBlur={(e) => {
                        applyBargain(item.id, e.target.value);
                        setBargainDrafts(d => { const n = { ...d }; delete n[item.id]; return n; });
                      }}
                      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                      className="h-7 w-full min-w-0 rounded-md px-2 text-xs tabular-nums"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Promo Code & Discounts - Pinned to Bottom */}
      {cart.length > 0 && (
        <div className="p-4 border-t border-border space-y-3 mt-auto bg-card">
          {/* Progress to next milestone */}
          {discountMilestones.length > 0 && getNextMilestone() && (
            <div className="bg-primary/10 rounded-lg p-3">
              <div className="flex justify-between text-sm mb-1">
                <span>Add {cs}{round2(getNextMilestone()!.threshold - getSubtotal()).toFixed(2)} more for {getNextMilestone()!.discount_percentage}% off</span>
              </div>
              <div className="w-full bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all"
                  style={{ width: `${Math.min(100, (getSubtotal() / getNextMilestone()!.threshold) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Loyalty Discount Banner */}
          {loyaltyDiscountPercent > 0 && (
            <div className="bg-orange-subtle rounded-lg p-3 border border-amber-200 dark:border-amber-800">
              <div className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-300">
                <Award className="w-4 h-4" />
                <span>Loyalty: {loyaltyDiscountPercent}% off ({customerVisitCount} visits)</span>
              </div>
            </div>
          )}

          {/* Auto Stamp Card Reward Banner */}
          {customerPhone.length === 10 && stampReward?.isEnabled && (
            <div className={`rounded-lg p-3 border ${isStampRewardEligible() ? "bg-green-50 dark:bg-green-950/30 border-green-300 dark:border-green-800" : "bg-muted/40 border-border"}`}>
              <div className="flex items-center gap-2 text-sm font-medium">
                <Award className={`w-4 h-4 ${isStampRewardEligible() ? "text-green-600" : "text-muted-foreground"}`} />
                {isStampRewardEligible() ? (
                  <span className="text-green-700 dark:text-green-300">
                    🎉 Stamp card complete! {getStampRewardLabel()} auto-applied (-{cs}{getStampRewardDiscountAmount().toFixed(2)})
                  </span>
                ) : (
                  <span className="text-muted-foreground">
                    Stamps: {customerStamps}/{stampReward.stampsRequired} — {Math.max(0, stampReward.stampsRequired - customerStamps - 1)} more bill(s) for the reward
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Promo Code Input */}
          <Button type="button" variant="ghost" size="sm" className="w-full justify-between px-0 text-primary" onClick={() => { setCartDrawerOpen(false); setCouponBrowserOpen(true); }}>
            <span className="flex items-center gap-2"><TicketPercent className="h-4 w-4" />View coupons</span>
            <span className="text-xs text-muted-foreground">{activePromoCodes(promoCodes).length} active</span>
          </Button>
          {!appliedPromo && (
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Input
                  role="combobox"
                  aria-label="Promo code"
                  aria-autocomplete="list"
                  aria-expanded={showPromoSuggestions && promoSuggestions.length > 0}
                  aria-controls={showPromoSuggestions && promoSuggestions.length > 0 ? "pos-promo-suggestions" : undefined}
                  aria-activedescendant={showPromoSuggestions && promoSuggestions[promoSuggestionIdx] ? `pos-promo-suggestion-${promoSuggestionIdx}` : undefined}
                  placeholder="Enter promo code"
                  value={promoCode}
                  autoComplete="off"
                  onChange={e => { setPromoCode(e.target.value.toUpperCase()); setShowPromoSuggestions(true); setPromoSuggestionIdx(-1); }}
                  onFocus={() => { setShowPromoSuggestions(true); setPromoSuggestionIdx(-1); }}
                  onBlur={() => { setShowPromoSuggestions(false); setPromoSuggestionIdx(-1); }}
                  onKeyDown={e => {
                    if (!showPromoSuggestions || promoSuggestions.length === 0) return;
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      e.stopPropagation();
                      setPromoSuggestionIdx(i => e.key === "ArrowDown" ? (i + 1) % promoSuggestions.length : (i <= 0 ? promoSuggestions.length - 1 : i - 1));
                    } else if (e.key === "Enter" && promoSuggestions[promoSuggestionIdx]) {
                      e.preventDefault();
                      e.stopPropagation();
                      selectPromoSuggestion(promoSuggestions[promoSuggestionIdx]);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowPromoSuggestions(false);
                      setPromoSuggestionIdx(-1);
                    }
                  }}
                />
                {showPromoSuggestions && promoSuggestions.length > 0 && (
                  <div id="pos-promo-suggestions" role="listbox" aria-label="Active promo-code suggestions" className="absolute bottom-full mb-1 z-50 w-full bg-card border border-border rounded-md shadow-lg max-h-40 overflow-auto">
                    {promoSuggestions.map((promo, i) => (
                      <Button
                        key={promo.id}
                        id={`pos-promo-suggestion-${i}`}
                        role="option"
                        aria-selected={i === promoSuggestionIdx}
                        variant="ghost"
                        type="button"
                        className={`w-full h-auto rounded-none px-3 py-2 text-left justify-between gap-2 ${i === promoSuggestionIdx ? "bg-muted" : "hover:bg-muted"}`}
                        onMouseDown={e => e.preventDefault()}
                        onMouseEnter={() => setPromoSuggestionIdx(i)}
                        onClick={() => selectPromoSuggestion(promo)}
                      >
                        <span className="font-medium whitespace-normal break-all">{promo.code}</span>
                        <span className="text-muted-foreground text-xs shrink-0">{promo.discount_type === "percentage" ? `${promo.discount_value}%` : `${cs}${Number(promo.discount_value).toFixed(2)}`} off</span>
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <Button onClick={() => applyPromoCode()} variant="outline">Apply</Button>
            </div>
          )}

          {appliedPromo && (
            <div className="flex items-center justify-between bg-green-50 dark:bg-green-950/30 p-2 rounded-lg border border-green-200 dark:border-green-800">
              <span className="text-sm text-green-700 dark:text-green-300">
                <Badge variant="default" className="mr-2">{appliedPromo.code}</Badge>
                {appliedPromo.discount_type === "percentage" ? `${appliedPromo.discount_value}%` : `${cs}${Number(appliedPromo.discount_value).toFixed(2)}`} off applied!
              </span>
              <Button variant="ghost" size="sm" onClick={removePromo} className="text-red-500 h-6">
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          )}

          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span>{cs}{getSubtotal().toFixed(2)}</span>
            </div>
            {getPackingCharge() > 0 && (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Packing Charge</span>
                  <span>{cs}{getPackingCharge().toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-medium border-t pt-1">
                  <span>Total</span>
                  <span>{cs}{(getSubtotal() + getPackingCharge()).toFixed(2)}</span>
                </div>
              </>
            )}
            {getMilestoneMembershipPromoLines().filter(line => line.kind !== "promo").map((line) => (
              <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-green-600">
                <span className="min-w-0 break-words leading-snug">{line.label}</span>
                <span className="shrink-0 tabular-nums whitespace-nowrap">-{cs}{line.amount.toFixed(2)}</span>
              </div>
            ))}
            {getLoyaltyDiscountAmount() > 0 && (
              <div className="flex justify-between text-green-600">
                <span>Loyalty Discount ({loyaltyDiscountPercent}% · {customerVisitCount} visits)</span>
                <span>-{cs}{getLoyaltyDiscountAmount().toFixed(2)}</span>
              </div>
            )}
            {getMilestoneMembershipPromoLines().filter(line => line.kind === "promo").map((line) => (
              <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-green-600">
                <span className="min-w-0 break-words leading-snug">{line.label}</span>
                <span className="shrink-0 tabular-nums whitespace-nowrap">-{cs}{line.amount.toFixed(2)}</span>
              </div>
            ))}
            {(getMilestoneMembershipPromoLines().length > 0 || getLoyaltyDiscountAmount() > 0) && (
              <div className="flex justify-between font-medium border-t pt-1">
                <span>Taxable Value</span>
                <span>{cs}{getNetTaxable().toFixed(2)}</span>
              </div>
            )}
            {getEffectiveGstPercent() > 0 && getGSTAmount() > 0 ? (() => {
              const g = pricesIncludeGst ? splitGst(getGSTAmount(), getEffectiveGstPercent()) : splitGstFromTaxable(getNetTaxable(), getEffectiveGstPercent());
              const fp = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
              return (
                <>
      <CachedDataNote />
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">CGST ({fp(g.cgstPercent)}%)</span>
                    <span>{cs}{g.cgstAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">SGST ({fp(g.sgstPercent)}%)</span>
                    <span>{cs}{g.sgstAmount.toFixed(2)}</span>
                  </div>
                </>
              );
            })() : null}
            {roundOffAdjustment(getActualTotal(), roundOffEnabled) !== 0 && <div className="flex justify-between text-muted-foreground"><span>Round-off</span><span>{roundOffAdjustment(getActualTotal(), roundOffEnabled) > 0 ? "+" : "-"}{cs}{Math.abs(roundOffAdjustment(getActualTotal(), roundOffEnabled)).toFixed(2)}</span></div>}
            <div className="flex justify-between font-bold text-lg pt-2 border-t">
              <span>Grand Total{roundOffAdjustment(getActualTotal(), roundOffEnabled) !== 0 ? " (rounded)" : ""}</span>
              <span className="text-primary">{cs}{getTotal().toFixed(2)}</span>
            </div>
          </div>

          <Button className="w-full" size="lg" onClick={() => { setIsCheckoutOpen(true); setCartDrawerOpen(false); }}>
            <Plus className="w-4 h-4 mr-2" />
            Add Bill
          </Button>
        </div>
      )}
    </>
  );

  return (
    <div className="pos-billing-root flex flex-col lg:flex-row lg:items-stretch gap-4 w-full max-w-full min-w-0 overflow-x-clip pb-24 lg:pb-0 lg:h-[calc(100dvh-7rem)] lg:overflow-hidden">

      {/* Counter selector removed as requested */}
      {/* Catalog Section */}
      <div data-pos-catalog-scroll className="pos-cart-items flex-1 min-w-0 w-full flex flex-col min-h-0 lg:h-full lg:overflow-y-auto lg:overscroll-contain lg:pr-1">
        {/* Platform Phone Order — visible above catalog on mobile/tablet only */}
        <div className="lg:hidden mb-3 grid grid-cols-2 gap-2">
          <Button
            variant="outline"
            className="w-full h-auto min-h-10 py-2 px-2 whitespace-normal text-center leading-tight"
            onClick={() => setShowManualOrder(true)}
          >
            <Globe className="w-4 h-4 mr-2 shrink-0" />
            Platform Phone Bill
          </Button>
          <Button
            variant="outline"
            className="w-full h-auto min-h-10 py-2 px-2"
            onClick={() => setReturnOpen(true)}
          >
            <Undo2 className="w-4 h-4 mr-2 shrink-0" />
            New Return
          </Button>
        </div>
        {/* Counter selector removed as requested */}
        {/* Search and Categories */}
        <div className="space-y-4 mb-4 px-3 pt-2 pb-2 max-w-full min-w-0 overflow-visible">

          <div className="flex flex-wrap items-center gap-2 min-w-0 w-full max-w-full overflow-visible py-1">
          <div className="relative min-w-0 flex-1 basis-40 overflow-visible">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              ref={medicineSearchRef}
              aria-label="Search medicines"
              placeholder="Search medicines..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onKeyDown={e => {
                if (e.key === "ArrowDown" || (e.key === "Enter" && filteredItems.length > 0)) {
                  e.preventDefault();
                  setFocusedItemIdx(0);
                  itemRefs.current[0]?.focus();
                  if (e.key === "Enter") {
                    const first = filteredItems[0];
                    const variants = getItemVariants(first.id);
                    if (variants.length === 0) handleAddItemClick(first);
                    else handleAddItemClick(first, variants[0]);
                  }
                }
              }}
              className="pl-10 w-full min-w-0 text-base rounded-xl bg-background focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:border-teal-600 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            />
          </div>
          <Button variant="outline" size="sm" className="shrink-0 max-w-full whitespace-nowrap" onClick={() => setGstPricingOpen(true)} disabled={isProcessing}>
            <Receipt className="w-4 h-4 mr-2" /> GST Pricing
          </Button>
          </div>
          <Dialog open={gstPricingOpen} onOpenChange={setGstPricingOpen}>
            <DialogContent className="max-w-xl p-0 max-h-[85dvh] overflow-y-auto" aria-describedby={undefined}>
              <DialogHeader className="sr-only"><DialogTitle>GST Pricing</DialogTitle></DialogHeader>
              <PosBillGstControl inclusive={pricesIncludeGst} onChange={setBillGstOverride} defaultInclusive={defaultPricesIncludeGst} />
            </DialogContent>
          </Dialog>
          
          <div className="w-full max-w-full min-w-0 overflow-x-auto overflow-y-hidden scrollbar-thin [touch-action:pan-x] overscroll-x-contain">
            <div className="flex w-max gap-2 pb-2 pr-2">
              <Button 
                variant={selectedCategory === "all" ? "default" : "outline"}
                size="sm"
                onClick={() => setSelectedCategory("all")}
              >
                All
              </Button>
              {categories.map(cat => (
                <Button 
                  key={cat.id}
                  variant={selectedCategory === cat.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  {cat.name}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Catalog Items Grid */}
        <div className="min-w-0">
          <POSMedicineSubstitutes key={storeId} storeId={storeId} query={searchQuery}
            items={rawMedicineItems} rawItems={rawMedicineItems} variants={rawMedicineVariants}
            cart={stockRows(cart)}
            currency={cs} isOnline={isOnline} hasAvailableMatch={matchingMedicineItems.length > 0}
            categoryHidden={matchingMedicineItems.length > 0 && filteredItems.length === 0}
            showAll={() => setSelectedCategory("all")}
            onReturnToSearch={focusMedicineSearch}
            onAdd={(selected, selectedVariant) => {
              const item = rawMedicineItems.find(item => item.id === selected.id && item.store_id === storeId);
              const variant = selectedVariant ? variants.find(variant => variant.id === selectedVariant.id && variant.catalog_item_id === item?.id) : undefined;
              if (!item || (selectedVariant && !variant)) return;
              handleAddItemClick(item, variant);
            }} />
          <div
            className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 w-full min-w-0 pt-2 pb-4 outline-none"
            tabIndex={-1}
            onKeyDown={handleCatalogGridKeyDown}
            role="grid"
            aria-label="Catalog items"
          >
            {filteredItems.map((item, idx) => {
              const itemVariants = getItemVariants(item.id);
              const itemModifiers = getItemModifiers(item.id);
              const isFocused = idx === focusedItemIdx;
              return (
                <div 
                  key={item.id}
                  ref={el => { itemRefs.current[idx] = el; }}
                  tabIndex={isFocused ? 0 : -1}
                  role="gridcell"
                  aria-selected={isFocused}
                  onFocus={() => setFocusedItemIdx(idx)}
                  className={`bg-card border rounded-lg p-3 hover:border-primary/50 transition-colors cursor-pointer outline-none ${isFocused ? "border-primary ring-2 ring-primary/40" : "border-border"}`}
                  onClick={() => {
                    setFocusedItemIdx(idx);
                    if (itemVariants.length === 0) {
                      addToCart(item);
                    }
                  }}
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex items-center gap-1">
                      {item.is_vegetarian && <span className="inline-block w-2 h-2 rounded-full bg-green-500" aria-label="Veg" />}
                      {item.is_bestseller && <Star className="w-3 h-3 text-yellow-500 fill-yellow-500" />}
                    </div>
                    <span className="font-bold text-primary text-sm sm:text-base">{cs}{item.price}</span>
                  </div>
                  <h4 className="font-medium text-xs sm:text-sm mb-1 line-clamp-2">{item.name}</h4>
                  {item.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 hidden sm:block">{item.description}</p>
                  )}
                  {itemModifiers.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {itemModifiers.map(mod => (
                        <span
                          key={mod.id}
                          role="button"
                          tabIndex={0}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.stopPropagation();
                            (document.activeElement as HTMLElement | null)?.blur();
                            addToCart(item, undefined, [{ name: mod.name, price: Number(mod.price) || 0 }]);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Space" || e.key === "Spacebar" || e.code === "Space") {
                              e.preventDefault();
                              e.stopPropagation();
                              if (cart.length > 0) setIsCheckoutOpen(true);
                              return;
                            }
                            if (e.key !== "Enter") return;
                            e.preventDefault();
                            e.stopPropagation();
                            addToCart(item, undefined, [{ name: mod.name, price: Number(mod.price) || 0 }]);
                          }}
                          onKeyUp={(e) => {
                            if (e.key === " " || e.key === "Space" || e.key === "Spacebar" || e.code === "Space") {
                              e.preventDefault();
                              e.stopPropagation();
                              if (cart.length > 0) setIsCheckoutOpen(true);
                            }
                          }}
                          className="inline-flex items-center rounded-md border border-border bg-muted/40 px-2 py-0.5 text-[11px] text-foreground hover:border-primary hover:bg-primary/10 focus:outline-none focus:ring-2 focus:ring-primary/40"
                        >
                          {mod.name} {cs}{mod.price}
                        </span>
                      ))}
                    </div>
                  )}
                  
                  {itemVariants.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {itemVariants.map(v => (
                        <Button 
                          key={v.id}
                          variant="outline"
                          size="sm"
                          className="h-6 text-xs px-2"
                          disabled={(v as any).stock != null && Number((v as any).stock) <= 0}
                          title={(v as any).stock != null ? `${(v as any).stock} left` : undefined}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={(e) => {
                            e.stopPropagation();
                            (document.activeElement as HTMLElement | null)?.blur();
                            handleAddItemClick(item, v);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === " " || e.key === "Space" || e.key === "Spacebar" || e.code === "Space") {
                              e.preventDefault();
                              e.stopPropagation();
                              if (cart.length > 0) setIsCheckoutOpen(true);
                            }
                          }}
                          onKeyUp={(e) => {
                            if (e.key === " " || e.key === "Space" || e.key === "Spacebar" || e.code === "Space") {
                              e.preventDefault();
                              e.stopPropagation();
                              if (cart.length > 0) setIsCheckoutOpen(true);
                            }
                          }}
                        >
                          {v.name} {cs}{v.price}
                          {(v as any).stock != null && <span className="ml-1 text-muted-foreground">({(v as any).stock})</span>}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Drag handle to resize cart panel (lg+) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize cart panel"
        onMouseDown={handleResizeStart}
        onTouchStart={handleResizeStart}
        className="hidden lg:flex items-center justify-center w-1.5 cursor-col-resize group shrink-0"
      >
        <div className="h-16 w-1 rounded-full bg-border group-hover:bg-primary transition-colors" />
      </div>
      {/* Cart Section — Desktop only (mobile/tablet uses swipe-up Drawer below) */}
      <div
        style={{ ["--cart-w" as any]: `${cartWidth}px` }}
        className="hidden lg:flex w-full lg:w-[var(--cart-w)] lg:shrink-0 bg-card border border-border rounded-lg flex-col lg:h-full lg:max-h-full lg:overflow-y-auto"
      >
        {cartPanelInner}
      </div>

      {/* Mobile/Tablet swipe-up Cart Drawer */}
      <Drawer open={cartDrawerOpen} onOpenChange={setCartDrawerOpen} handleOnly dismissible shouldScaleBackground={false}>
        <DrawerTrigger asChild>
          <button
            type="button"
            aria-label="Open cart"
            className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-card border-t border-border shadow-[0_-4px_12px_rgba(0,0,0,0.08)] flex flex-col items-center pt-1.5 pb-3 px-4"
          >
            <div className="w-12 h-1.5 rounded-full bg-muted-foreground/40 mb-2" />
            <div className="flex items-center justify-between w-full">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-primary" />
                <span className="font-medium text-sm">
                  {cart.length === 0
                    ? "Cart is empty"
                    : `${cart.reduce((s, i) => s + i.quantity, 0)} item${cart.reduce((s, i) => s + i.quantity, 0) > 1 ? "s" : ""}`}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {cart.length > 0 && (
                  <span className="font-bold text-primary text-sm">{cs}{getTotal().toFixed(2)}</span>
                )}
                <ChevronUp className="w-4 h-4 text-muted-foreground" />
              </div>
            </div>
            <span className="text-[10px] text-muted-foreground mt-1">Swipe up to view cart</span>
          </button>
        </DrawerTrigger>
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader className="pb-2 text-left">
            <DrawerTitle>Your Cart</DrawerTitle>
          </DrawerHeader>
          <div data-vaul-no-drag className="flex flex-col flex-1 min-h-0 overflow-hidden [contain:layout_paint]">
            {cartPanelInner}
          </div>
        </DrawerContent>
      </Drawer>


      {/* One camera session shared by desktop and mobile cart layouts. */}
      <CameraBarcodeScanner
        open={cameraOpen}
        onOpenChange={(o) => { setCameraOpen(o); if (!o) focusMedicineSearch(); }}
        onDetected={(code) => handleBarcodeScan(code)}
      />

      {/* Checkout Dialog */}
      <POSCouponBrowser coupons={promoCodes} subtotal={getSubtotal()} currency={cs} appliedCode={appliedPromo?.code}
        open={couponBrowserOpen} onOpenChange={setCouponBrowserOpen} onApply={applyPromoCode} />
      <Dialog open={isCheckoutOpen} onOpenChange={setIsCheckoutOpen}>
        <DialogContent className="max-w-5xl w-[95vw] max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Complete Bill</DialogTitle>
          </DialogHeader>
          <div
            ref={checkoutDialogRef}
            onKeyDown={handleCheckoutDialogKeyDown}
            className="grid grid-cols-1 md:grid-cols-2 gap-6"
          >
            <div className="space-y-4">
            {/* Order Type */}
            <div className="space-y-2">
              <Tabs value={orderType} onValueChange={(v) => setOrderType(v as "dine_in" | "takeaway")}>
                <TabsList className="grid grid-cols-2 w-full">
                  <TabsTrigger value="dine_in">Without Packaging</TabsTrigger>
                  <TabsTrigger value="takeaway">With Packaging</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {/* Customer Details */}
            <div className="space-y-3">
              <div className="relative">
                <Label htmlFor="pos-customer-name">Customer Name </Label>
                <Input 
                  id="pos-customer-name"
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={showSuggestions && customerSuggestions.length > 0}
                  aria-controls={showSuggestions ? "pos-customer-suggestions" : undefined}
                  aria-activedescendant={showSuggestions && suggestionIdx >= 0 ? `pos-customer-suggestion-${suggestionIdx}` : undefined}
                  data-pos-field
                  placeholder="Optional"
                  value={customerName}
                  onChange={e => { handleCustomerNameChange(e.target.value); setSuggestionIdx(-1); }}
                  onFocus={() => {
                    const matches = matchingCustomerNames(pastCustomers, customerName);
                    setCustomerSuggestions(matches);
                    setShowSuggestions(matches.length > 0);
                    setSuggestionIdx(-1);
                  }}
                  onBlur={() => setTimeout(() => { setShowSuggestions(false); setSuggestionIdx(-1); }, 200)}
                  onKeyDown={(e) => {
                    if (!showSuggestions || customerSuggestions.length === 0) return;
                    const n = customerSuggestions.length;
                    if (e.key === "ArrowDown") {
                      e.preventDefault();
                      e.stopPropagation();
                      setSuggestionIdx(i => (i + 1) % n);
                    } else if (e.key === "ArrowUp") {
                      e.preventDefault();
                      e.stopPropagation();
                      setSuggestionIdx(i => (i <= 0 ? n - 1 : i - 1));
                    } else if (e.key === "Enter" && suggestionIdx >= 0) {
                      e.preventDefault();
                      e.stopPropagation();
                      selectCustomerSuggestion(customerSuggestions[suggestionIdx]);
                      setSuggestionIdx(-1);
                    } else if (e.key === "Escape") {
                      e.preventDefault();
                      e.stopPropagation();
                      setShowSuggestions(false);
                      setSuggestionIdx(-1);
                    }
                    // Tab is left to the browser so focus moves to the next field (Phone Number)
                  }}
                  autoComplete="off"
                />
                {showSuggestions && customerSuggestions.length > 0 && (
                  <div id="pos-customer-suggestions" role="listbox" aria-label="Customer name suggestions" className="absolute z-50 w-full mt-1 bg-card border border-border rounded-md shadow-lg max-h-40 overflow-auto">
                    {customerSuggestions.map((c, i) => (
                      <Button
                        key={i}
                        id={`pos-customer-suggestion-${i}`}
                        role="option"
                        aria-selected={i === suggestionIdx}
                        variant="ghost"
                        type="button"
                        className={`w-full h-auto rounded-none text-left px-3 py-2 text-sm flex justify-between items-center ${i === suggestionIdx ? "bg-muted" : "hover:bg-muted"}`}
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => selectCustomerSuggestion(c)}
                        onMouseEnter={() => setSuggestionIdx(i)}
                      >
                        <span className="font-medium whitespace-normal break-words">{c.name}</span>
                        {canUseCustomerContact && c.phone && <span className="text-muted-foreground text-xs shrink-0">+91 {maskPhoneNumber(c.phone)}</span>}
                      </Button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label>Phone Number </Label>
                <div className="flex gap-2">
                  <span className="flex items-center px-3 border border-input rounded-md bg-muted text-sm text-muted-foreground">+91</span>
                  <Input 
                    data-pos-field
                    placeholder={canUseCustomerContact ? "Optional" : "Unable to use (Pro plan only)"}
                    disabled={!canUseCustomerContact}
                    value={customerPhone}
                    onChange={e => handleCustomerPhoneChange(e.target.value)}
                    maxLength={10}
                    inputMode="numeric"
                    autoComplete="off"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="pos-customer-gst">Customer GST</Label>
              <Input
                id="pos-customer-gst"
                data-pos-field
                placeholder={canUseCustomerContact ? "Optional" : "Unable to use (Pro plan only)"}
                disabled={!canUseCustomerContact}
                value={customerGstNumber}
                onChange={e => setCustomerGstNumber(e.target.value.toUpperCase())}
                onBlur={() => setCustomerGstTouched(true)}
                maxLength={15}
                aria-invalid={customerGstTouched && !!customerGstError}
                aria-describedby={customerGstTouched && customerGstError ? "pos-customer-gst-error" : undefined}
                className={customerGstTouched && customerGstError ? "border-destructive focus-visible:ring-destructive" : undefined}
                autoComplete="off"
              />
              {customerGstTouched && customerGstError && (
                <p id="pos-customer-gst-error" role="alert" className="text-xs text-destructive">{customerGstError}</p>
              )}
            </div>


            {/* Membership status / quick-sell */}
            {customerPhone.replace(/[^0-9]/g, "").length === 10 && (
              <div className="rounded-lg border border-border p-3 space-y-2">
                {checkoutMembership === "loading" ? (
                  <div className="text-xs text-muted-foreground">Checking membership…</div>
                ) : checkoutMembership ? (
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm">
                      <Award className="w-4 h-4 text-primary" />
                      <span className="font-medium capitalize">{(checkoutMembership as any).tier} Member</span>
                      {(() => {
                        const endDate = (checkoutMembership as any).end_date;
                        const expired = endDate && new Date(endDate).getTime() < Date.now();
                        return endDate ? (
                          <span className={`text-xs ${expired ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                            · {expired ? "EXPIRED on" : "valid till"} {new Date(endDate).toLocaleDateString()}
                          </span>
                        ) : null;
                      })()}
                    </div>
                    {counterCanSellMembership && (
                      <Button size="sm" variant="ghost" onClick={openMembershipDialog}>Manage</Button>
                    )}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm">
                        <Award className="w-4 h-4 text-muted-foreground" />
                        <span className="text-muted-foreground">No membership · Sell one now</span>
                      </div>
                    </div>
                    {counterCanSellMembership ? (
                      <div className="grid grid-cols-3 gap-2">
                        {(["bronze", "silver", "gold"] as const).map((tier) => {
                          const plan = membershipPlans.find((p) => p.tier === tier);
                          if (!plan) return (
                            <Button key={tier} size="sm" variant="outline" disabled className="flex flex-col h-auto py-2">
                              <span className="capitalize text-xs font-semibold">{tier}</span>
                              <span className="text-[10px] opacity-60">Not set</span>
                            </Button>
                          );
                          return (
                            <Button
                              key={tier}
                              size="sm"
                              variant="outline"
                              className="flex flex-col h-auto py-2"
                              onClick={() => {
                                setMembershipTier(tier);
                                openMembershipDialog();
                              }}
                            >
                              <span className="capitalize text-xs font-semibold">{tier}</span>
                              <span className="text-[10px] opacity-80">{cs}{plan.price}</span>
                            </Button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="text-[11px] text-muted-foreground">Membership selling disabled for this counter</div>
                    )}
                    {membershipPlans.length === 0 && (
                      <div className="text-[11px] text-muted-foreground">No membership plans configured. Set them up in Promotions → Membership Plans.</div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Payment Method */}
            <div>
              <Label className="mb-2 block">Payment Method</Label>
              <div
                className="grid grid-cols-3 gap-2"
                onKeyDown={(e) => {
                  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                  const btns = Array.from(
                    (e.currentTarget as HTMLDivElement).querySelectorAll<HTMLButtonElement>('button:not([disabled])')
                  );
                  const idx = btns.indexOf(document.activeElement as HTMLButtonElement);
                  if (idx === -1) return;
                  const next = btns[idx + (e.key === "ArrowRight" ? 1 : -1)];
                  if (next) { e.preventDefault(); next.focus(); }
                }}
              >
                {[
                  { value: "cash", label: "Cash", icon: Banknote },
                  { value: "upi", label: "UPI", icon: Wallet },
                  { value: "card", label: "Card", icon: CreditCard },
                  { value: "split", label: "Split Payment", icon: Split },
                  { value: "due", label: "Mark Due", icon: Clock },
                  ...(hasWalletAddon ? [{ value: "wallet", label: "Wallet", icon: Wallet }] : []),
                ].map((method, mi) => {
                  const phone10 = customerPhone.replace(/[^0-9]/g, "").length === 10;
                  const disabled =
                    (method.value === "due" && !duesReady) ||
                    (method.value === "wallet" && !phone10);
                  return (
                    <Button
                      key={method.value}
                      data-pos-field={mi === 0 ? "" : undefined}
                      variant={paymentMethod === method.value ? "default" : "outline"}
                      className="flex flex-col gap-1 h-auto py-3 px-1 min-w-0 text-center"
                      onClick={() => {
                        setPaymentMethod(method.value);
                        if (method.value === "wallet") {
                          const phone10 = customerPhone.replace(/[^0-9]/g, "").length === 10;
                          const cleared = phone10 ? round2(Math.min(Math.max(0, clearDuesAmount), previousDueBalance)) : 0;
                          setWalletApplyInput(round2(Math.min(walletBalance, getTotal() + cleared)).toFixed(2));
                          setWalletRemainderMethod("cash");
                        }
                      }}
                      disabled={disabled}
                      title={
                        method.value === "due" && !duesReady
                          ? (canUseCustomerContact ? "Enter 10-digit phone to mark as due" : "Enter the name of an existing customer to mark as due")
                          : method.value === "wallet" && !phone10
                            ? "Enter 10-digit phone to pay from wallet"
                            : ""
                      }
                    >
                      <method.icon className="w-5 h-5" />
                      <span className="text-xs leading-tight break-words">{method.label}</span>
                    </Button>
                  );
                })}
              </div>
              {isSplitSelected() && (
                <div className="mt-3">
                  <SplitPaymentFields total={splitPayable()} value={splitDraft} onChange={setSplitDraft} currencySymbol={cs} disabled={isProcessing} />
                </div>
              )}
              {paymentMethod === "due" && (() => {
                const total = getTotal();
                const rawInput = parseFloat(markDueInput);
                const requested = Math.max(0, isNaN(rawInput) ? 0 : rawInput);
                const exceeds = !isNaN(rawInput) && rawInput > total;
                const isNegative = !isNaN(rawInput) && rawInput < 0;
                const effectiveDue = round2(Math.min(requested > 0 ? requested : total, total));
                const payNow = round2(Math.max(0, total - effectiveDue));
                return (
                  <div className="mt-2 space-y-2 p-2 rounded bg-amber-500/10 border border-amber-500/30">
                    <div className="space-y-1">
                      <Label className="text-xs text-amber-700 dark:text-amber-400">
                        Due Amount (ask the customer how much to put on khata)
                      </Label>
                      <div className="flex gap-2 min-w-0">
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder={`Max ${cs}${total.toFixed(2)}`}
                          value={markDueInput}
                          onChange={(e) => setMarkDueInput(e.target.value.replace(/[^0-9.]/g, ""))}
                          onWheel={(e) => (e.target as HTMLInputElement).blur()}
                          className={`h-9 min-w-0 flex-1 ${exceeds || isNegative ? "border-destructive focus-visible:ring-destructive" : ""}`}
                          aria-invalid={exceeds || isNegative}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 shrink-0 whitespace-nowrap"
                          onClick={() => setMarkDueInput(total.toFixed(2))}
                        >
                          Full bill
                        </Button>
                      </div>
                    </div>
                    {exceeds && (
                      <div className="text-xs font-medium text-destructive">
                        Due amount cannot exceed bill total of {cs}{total.toFixed(2)}.
                      </div>
                    )}
                    {isNegative && (
                      <div className="text-xs font-medium text-destructive">
                        Due amount must be zero or more.
                      </div>
                    )}
                    {!exceeds && !isNegative && (
                      <div className="text-xs text-amber-700 dark:text-amber-400">
                        {cs}{effectiveDue.toFixed(2)} will be added to khata · Pay now {cs}{payNow.toFixed(2)}
                      </div>
                    )}
                    {!exceeds && !isNegative && payNow > 0 && (
                      <div className="space-y-1 pt-1 border-t border-amber-500/30">
                        <Label className="text-xs text-amber-800 dark:text-amber-300">
                          Payment method for {cs}{payNow.toFixed(2)}
                        </Label>
                        <div className={`grid ${hasWalletAddon ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-4"} gap-1.5`}>
                          {([
                            { value: "cash", label: "Cash" },
                            { value: "upi", label: "UPI" },
                            { value: "card", label: "Card" },
                            { value: "split", label: "Split" },
                            ...(hasWalletAddon ? [{ value: "wallet" as const, label: "Wallet" }] : []),
                          ] as const).map((m) => (
                            <Button
                              key={m.value}
                              type="button"
                              size="sm"
                              variant={partialPayMethod === m.value ? "default" : "outline"}
                              className="h-8 text-xs"
                              onClick={() => setPartialPayMethod(m.value)}
                            >
                              {m.label}
                            </Button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {hasWalletAddon && customerPhone.replace(/[^0-9]/g, "").length === 10 && (
                <div className="mt-2 flex items-center justify-between text-xs bg-primary/5 border border-primary/20 rounded px-2 py-1.5">
                  <span className="flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-primary" />
                    Wallet balance: <span className="font-semibold">{cs}{walletBalance.toFixed(2)}</span>
                  </span>
                  <Button size="sm" variant="ghost" className="h-6 px-2 text-xs" onClick={() => setWalletRechargeOpen(true)}>
                    Recharge
                  </Button>
                </div>
              )}
              {/* Wallet split-pay: shown only after selecting Wallet */}
              {hasWalletAddon
                && customerPhone.replace(/[^0-9]/g, "").length === 10
                && paymentMethod === "wallet"
                && (() => {
                  const { maxWallet, walletAmount, otherAmount } = getWalletSplitPlan();
                  const rawInput = parseFloat(walletApplyInput);
                  const exceeds = !isNaN(rawInput) && rawInput > maxWallet;
                  return (
                    <div className="mt-2 p-2 rounded bg-amber-500/10 border border-amber-500/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <Label className="text-xs text-amber-800 dark:text-amber-300 flex items-center gap-1">
                          <Coins className="w-3.5 h-3.5" />
                          Split pay from Wallet
                        </Label>
                        <span className="text-[11px] text-muted-foreground">
                          Max {cs}{maxWallet.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2 min-w-0">
                        <Input
                          type="text"
                          inputMode="decimal"
                          placeholder="0.00"
                          value={walletApplyInput}
                          onChange={(e) => setWalletApplyInput(e.target.value.replace(/[^0-9.]/g, ""))}
                          onWheel={(e) => (e.currentTarget as HTMLInputElement).blur()}
                          className={`h-9 min-w-0 flex-1 basis-32 ${exceeds ? "border-destructive focus-visible:ring-destructive" : ""}`}
                          aria-invalid={exceeds}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-9 shrink-0 whitespace-nowrap"
                          onClick={() => setWalletApplyInput(maxWallet.toFixed(2))}
                        >
                          Use all
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-9"
                          onClick={() => setWalletApplyInput("")}
                          disabled={!walletApplyInput}
                        >
                          Clear
                        </Button>
                      </div>
                      {otherAmount > 0 && (
                        <div className="space-y-1 pt-1 border-t border-amber-500/30">
                          <Label className="text-xs text-amber-800 dark:text-amber-300">
                            Remaining {cs}{otherAmount.toFixed(2)} pay by
                          </Label>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                            {([
                              { value: "cash", label: "Cash" },
                              { value: "upi", label: "UPI" },
                              { value: "card", label: "Card" },
                              { value: "split", label: "Split" },
                              { value: "due", label: "Due" },
                            ] as const).map((m) => (
                              <Button
                                key={m.value}
                                type="button"
                                size="sm"
                                variant={walletRemainderMethod === m.value ? "default" : "outline"}
                                className="h-8 text-xs"
                                onClick={() => setWalletRemainderMethod(m.value)}
                              >
                                {m.label}
                              </Button>
                            ))}
                          </div>
                        </div>
                      )}
                      {exceeds && (
                        <div className="text-xs font-medium text-destructive">
                          Cannot exceed {cs}{maxWallet.toFixed(2)} (wallet balance / payable amount).
                        </div>
                      )}
                      {!exceeds && walletAmount > 0 && (
                        <div className="text-xs text-amber-800 dark:text-amber-300">
                          {cs}{walletAmount.toFixed(2)} from Wallet
                          {otherAmount > 0 ? ` · ${cs}${otherAmount.toFixed(2)} via ${walletRemainderMethod.toUpperCase()}` : ""}
                        </div>
                      )}
                    </div>
                  );
                })()}
            </div>

            {/* Previous Dues (Khata) panel */}
            {duesReady && previousDueBalance > 0 && (
              <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="text-sm font-medium text-amber-700 dark:text-amber-400">
                    Previous Dues: {cs}{previousDueBalance.toFixed(2)}
                  </div>
                  {clearDuesAmount > 0 && (
                    <Badge variant="outline" className="text-xs">
                      Settling {cs}{clearDuesAmount.toFixed(2)}
                    </Badge>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <Button
                    size="sm"
                    variant={clearDuesAmount === 0 && clearDuesInput === "" ? "default" : "outline"}
                    onClick={() => { setClearDuesAmount(0); setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft()); }}
                  >
                    Skip
                  </Button>
                  <Button
                    size="sm"
                    variant={clearDuesAmount === previousDueBalance ? "default" : "outline"}
                    onClick={() => { setClearDuesAmount(previousDueBalance); setClearDuesInput(""); setMarkDueInput(""); setSplitDraft(emptySplitDraft()); }}
                  >
                    Clear All
                  </Button>
                  <Input
                    type="text"
                    inputMode="decimal"
                    placeholder="Partial"
                    value={clearDuesInput}
                    onChange={(e) => {
                      const v = e.target.value.replace(/[^0-9.]/g, "");
                      setClearDuesInput(v);
                      const n = Math.max(0, Math.min(previousDueBalance, parseFloat(v) || 0));
                      setClearDuesAmount(n);
                    }}
                    onWheel={(e) => (e.target as HTMLInputElement).blur()}
                    className="h-9"
                  />
                </div>
                <div className="text-xs text-muted-foreground">
                  Outstanding after this bill: {cs}{Math.max(0, round2(previousDueBalance - clearDuesAmount + (paymentMethod === "due" ? round2(Math.min(Math.max(0, parseFloat(markDueInput) || 0) > 0 ? Math.max(0, parseFloat(markDueInput) || 0) : getTotal(), getTotal())) : 0))).toFixed(2)}
                </div>
              </div>
            )}
            </div>

            <div className="space-y-4">
            {/* Order Summary */}
            <div className="bg-muted rounded-lg p-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span>Items ({cart.length})</span>
                <span>{cs}{getSubtotal().toFixed(2)}</span>
              </div>
              {getPackingCharge() > 0 && (
                <>
                  <div className="flex justify-between text-sm">
                    <span>Packing Charge</span>
                    <span>{cs}{getPackingCharge().toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-medium border-t pt-1">
                    <span>Total</span>
                    <span>{cs}{(getSubtotal() + getPackingCharge()).toFixed(2)}</span>
                  </div>
                </>
              )}
              {getMilestoneMembershipPromoLines().filter(line => line.kind !== "promo").map((line) => (
                <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-sm text-green-600">
                  <span className="min-w-0 break-words leading-snug">{line.label}</span>
                  <span className="shrink-0 tabular-nums whitespace-nowrap">-{cs}{line.amount.toFixed(2)}</span>
                </div>
              ))}
              {getLoyaltyDiscountAmount() > 0 && (
                <div className="flex justify-between text-sm text-green-600">
                  <span>Loyalty ({loyaltyDiscountPercent}% · {customerVisitCount} visits)</span>
                  <span>-{cs}{getLoyaltyDiscountAmount().toFixed(2)}</span>
                </div>
              )}
              {getMilestoneMembershipPromoLines().filter(line => line.kind === "promo").map((line) => (
                <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-sm text-green-600">
                  <span className="min-w-0 break-words leading-snug">{line.label}</span>
                  <span className="shrink-0 tabular-nums whitespace-nowrap">-{cs}{line.amount.toFixed(2)}</span>
                </div>
              ))}
              {(getMilestoneMembershipPromoLines().length > 0 || getLoyaltyDiscountAmount() > 0) && (
                <div className="flex justify-between text-sm font-medium border-t pt-1">
                  <span>Taxable Value</span>
                  <span>{cs}{getNetTaxable().toFixed(2)}</span>
                </div>
              )}
              {getEffectiveGstPercent() > 0 && getGSTAmount() > 0 ? (() => {
                const g = pricesIncludeGst ? splitGst(getGSTAmount(), getEffectiveGstPercent()) : splitGstFromTaxable(getNetTaxable(), getEffectiveGstPercent());
                const fp = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
                return (
                  <>
                    <div className="flex justify-between text-sm">
                      <span>CGST ({fp(g.cgstPercent)}%)</span>
                      <span>{cs}{g.cgstAmount.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span>SGST ({fp(g.sgstPercent)}%)</span>
                      <span>{cs}{g.sgstAmount.toFixed(2)}</span>
                    </div>
                  </>
                );
              })() : null}
              {roundOffAdjustment(getActualTotal(), roundOffEnabled) !== 0 && <div className="flex justify-between text-sm text-muted-foreground"><span>Round-off</span><span>{roundOffAdjustment(getActualTotal(), roundOffEnabled) > 0 ? "+" : "-"}{cs}{Math.abs(roundOffAdjustment(getActualTotal(), roundOffEnabled)).toFixed(2)}</span></div>}
              <div className="flex justify-between font-bold pt-2 border-t">
                <span>Grand Total{roundOffAdjustment(getActualTotal(), roundOffEnabled) !== 0 ? " (rounded)" : ""}</span>
                <span>{cs}{getTotal().toFixed(2)}</span>
              </div>
              {(() => {
                const isDue = paymentMethod === "due" || (paymentMethod === "wallet" && walletRemainderMethod === "due");
                const total = getTotal();
                const requestedDue = Math.max(0, parseFloat(markDueInput) || 0);
                const newDue = paymentMethod === "wallet"
                  ? getWalletSplitPlan().dueAmount
                  : isDue ? round2(Math.min(requestedDue > 0 ? requestedDue : total, total)) : 0;
                const cleared = clearDuesAmount > 0 ? clearDuesAmount : 0;
                const amountPaid = round2(Math.max(0, total + cleared - newDue));
                const outstanding = Math.max(0, round2(previousDueBalance - cleared + newDue));
                if (cleared === 0 && newDue === 0 && previousDueBalance === 0) return null;
                return (
                  <div className="border-t pt-2 mt-1 space-y-1">
                    {cleared > 0 && (
                      <div className="flex justify-between text-sm">
                        <span>Previous Dues Cleared</span>
                        <span className="tabular-nums">+{cs}{cleared.toFixed(2)}</span>
                      </div>
                    )}
                    {newDue > 0 && (
                      <div className="flex justify-between text-sm text-amber-700 dark:text-amber-400">
                        <span>New Due (added to khata)</span>
                        <span className="tabular-nums">-{cs}{newDue.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm font-medium">
                      <span>Amount Paid Now</span>
                      <span className="tabular-nums">{cs}{amountPaid.toFixed(2)}</span>
                    </div>
                    {outstanding > 0 && (
                      <div className="flex justify-between text-sm text-amber-700 dark:text-amber-400 font-medium">
                        <span>Outstanding After This Bill</span>
                        <span className="tabular-nums">{cs}{outstanding.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* UPI QR Code with exact amount */}
            {storeSettings?.upi_id && (paymentMethod === "upi" || (isSplitSelected() && Number(splitDraft.upi) > 0) || (paymentMethod === "wallet" && walletRemainderMethod === "upi" && getWalletSplitPlan().otherAmount > 0)) && (
              <div className="bg-white p-4 rounded-lg text-center border">
                <p className="text-sm font-medium mb-2">Scan to pay {cs}{(isSplitSelected() ? Number(splitDraft.upi) : paymentMethod === "wallet" ? getWalletSplitPlan().otherAmount : getTotal()).toFixed(2)}</p>
                <img
                  src={upiQrDataUrl({ upiId: storeSettings.upi_id, payeeName: storeSettings.upi_name || storeSettings.name, amount: isSplitSelected() ? Number(splitDraft.upi) : paymentMethod === "wallet" ? getWalletSplitPlan().otherAmount : getTotal() }, 200)}
                  alt="UPI QR Code"
                  className="w-48 h-48 mx-auto"
                />
                <p className="text-xs text-muted-foreground mt-2">{storeSettings.upi_name || storeSettings.name}</p>
                <p className="text-xs text-muted-foreground break-all">{storeSettings.upi_id}</p>
              </div>
            )}

            {(() => {
              const total = getTotal();
              const rawInput = parseFloat(markDueInput);
              const dueExceeds = paymentMethod === "due" && !isNaN(rawInput) && rawInput > total;
              const dueNegative = paymentMethod === "due" && !isNaN(rawInput) && rawInput < 0;
              const walletPlan = getWalletSplitPlan();
              const walletRaw = parseFloat(walletApplyInput);
              const walletInvalid = paymentMethod === "wallet" && (!isNaN(walletRaw) && (walletRaw < 0 || walletRaw > walletPlan.maxWallet));
              let splitInvalid = false;
              if (isSplitSelected()) { try { validateSplitPayment(splitPayable(), splitDraft); } catch { splitInvalid = true; } }
              const dueInvalid = dueExceeds || dueNegative || walletInvalid || splitInvalid;
              return (
                <Button
                  data-pos-field
                  data-pay-button
                  className="w-full h-auto min-h-11 py-3 whitespace-normal text-center leading-snug break-words"
                  size="lg"
                  onClick={() => {
                    if (dueInvalid) {
                      toast({
                        title: walletInvalid ? "Invalid wallet amount" : "Invalid due amount",
                        description: walletInvalid
                          ? `Wallet amount cannot exceed ${cs}${walletPlan.maxWallet.toFixed(2)}.`
                          : dueExceeds
                          ? `Due amount cannot exceed bill total of ${cs}${total.toFixed(2)}.`
                          : "Due amount must be zero or more.",
                        variant: "destructive",
                      });
                      return;
                    }
                    if (paymentMethod === "due" || (paymentMethod === "wallet" && walletRemainderMethod === "due" && walletPlan.dueAmount > 0)) {
                      setConfirmDueOpen(true);
                      return;
                    }
                    handleCheckout();
                  }}
                  disabled={isProcessing || dueInvalid}
                >
              {(() => {
                if (isProcessing) return "Processing...";
                const total = getTotal();
                if (paymentMethod === "due") {
                  const requested = Math.max(0, parseFloat(markDueInput) || 0);
                  const dueNow = round2(Math.min(requested > 0 ? requested : total, total));
                  const payNow = round2(Math.max(0, total + (clearDuesAmount > 0 ? clearDuesAmount : 0) - dueNow));
                  return payNow > 0
                    ? `Pay ${cs}${payNow.toFixed(2)} ${partialPayMethod.toUpperCase()} · Due ${cs}${dueNow.toFixed(2)}`
                    : `Due ${cs}${dueNow.toFixed(2)}`;
                }
                if (paymentMethod === "wallet") {
                  const plan = getWalletSplitPlan();
                  if (plan.otherAmount > 0) {
                    return walletRemainderMethod === "due"
                      ? `Pay ${cs}${plan.walletAmount.toFixed(2)} Wallet · Due ${cs}${plan.dueAmount.toFixed(2)}`
                      : `Pay ${cs}${plan.walletAmount.toFixed(2)} Wallet + ${cs}${plan.otherAmount.toFixed(2)} ${walletRemainderMethod.toUpperCase()}`;
                  }
                  return `Pay ${cs}${plan.walletAmount.toFixed(2)} Wallet`;
                }
                return `Pay ${cs}${(total + (clearDuesAmount > 0 ? clearDuesAmount : 0)).toFixed(2)}`;
              })()}
            </Button>
              );
            })()}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirm Due Amount Dialog */}
      <AlertDialog open={confirmDueOpen} onOpenChange={setConfirmDueOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm due amount</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2 text-sm">
                {(() => {
                  const total = getTotal();
                  const requested = Math.max(0, parseFloat(markDueInput) || 0);
                  const walletPlan = getWalletSplitPlan();
                  const dueNow = paymentMethod === "wallet"
                    ? walletPlan.dueAmount
                    : round2(Math.min(requested > 0 ? requested : total, total));
                  const payNow = paymentMethod === "wallet"
                    ? walletPlan.amountPaid
                    : round2(Math.max(0, total - dueNow));
                  return (
                    <>
                      <div>You are about to register the following on the customer's khata:</div>
                      <div className="rounded border p-3 space-y-1 bg-muted/40">
                        <div className="flex justify-between"><span>Bill total</span><span>{cs}{total.toFixed(2)}</span></div>
                        <div className="flex justify-between font-semibold text-amber-700 dark:text-amber-400"><span>Due (added to khata)</span><span>{cs}{dueNow.toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Paying now</span><span>{cs}{payNow.toFixed(2)}</span></div>
                      </div>
                      <div className="text-xs text-muted-foreground">Only this due amount will be recorded against the customer.</div>
                    </>
                  );
                })()}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                setConfirmDueOpen(false);
                handleCheckout();
              }}
            >
              Confirm &amp; Place Bill
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>


      {/* Receipt Dialog */}
      <Dialog open={showReceipt} onOpenChange={setShowReceipt}>
        <DialogContent className="max-w-md max-h-[90vh] overflow-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Bill Receipt
            </DialogTitle>
          </DialogHeader>
          
          {lastOrderData && storeSettings && (
            <>
              <div className="border rounded-lg overflow-hidden">
                <PrintableReceipt
                  ref={receiptRef}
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
                  receipt={{
                    orderNumber: lastOrderData.orderNumber,
                    orderType: orderType,
                    date: new Date(),
                    items: lastOrderData.snapshot?.items ?? [],
                    subtotal: lastOrderData.snapshot?.subtotal ?? 0,
                    gstAmount: lastOrderData.snapshot?.gstAmount ?? 0,
                    gstPercent: lastOrderData.snapshot?.gstPercent ?? storeSettings.gst_percentage,
                    packingCharge: lastOrderData.snapshot?.packingCharge ?? 0,
                    milestoneDiscount: lastOrderData.snapshot?.milestoneDiscount ?? 0,
                    milestonePercent: lastOrderData.snapshot?.milestonePercent ?? 0,
                    membershipDiscount: lastOrderData.snapshot?.membershipDiscount ?? 0,
                    membershipPercent: lastOrderData.snapshot?.membershipPercent ?? 0,
                    membershipLabel: lastOrderData.snapshot?.membershipLabel ?? "Member Discount",
                    promoDiscount: lastOrderData.snapshot?.promoDiscount ?? 0,
                    promoCode: lastOrderData.snapshot?.promoCode,
                    stampRewardDiscount: lastOrderData.snapshot?.stampRewardDiscount ?? 0,
                    stampRewardLabel: lastOrderData.snapshot?.stampRewardLabel,
                    total: lastOrderData.snapshot?.total ?? 0,
                    paymentMethod: lastOrderData.snapshot?.paymentMethod ?? paymentMethod,
                    customerName: lastOrderData.snapshot?.customerName,
                    customerPhone: lastOrderData.snapshot?.customerPhone,
                    customerGstNumber: lastOrderData.snapshot?.customerGstNumber,
                    tableNumber: lastOrderData.tableNumber,
                    tokenNumber: lastOrderData.tokenNumber ?? null,

                    previousDuesCleared: lastOrderData.snapshot?.previousDuesCleared ?? 0,
                    newDueAmount: lastOrderData.snapshot?.newDueAmount ?? 0,
                    amountPaid: lastOrderData.snapshot?.amountPaid ?? 0,
                    remainingDuesAfter: lastOrderData.snapshot?.remainingDuesAfter ?? 0,
                  }}
                />
              </div>
              
              <div className="flex flex-col gap-2">
                {/* WhatsApp Send Bill Button */}
                {storeSettings.whatsapp_bill_enabled && hasWhatsAppAddon && customerPhone && (
                  <Button
                    variant="outline"
                    className="w-full border-green-500 text-green-600 hover:bg-green-50 dark:hover:bg-green-950"
                    onClick={() => {
                      const snap = lastOrderData?.snapshot;
                      generateBillPdfAndSendWhatsApp({
                        storeName: storeSettings.name,
                        storeSlug: storeSettings.slug || storeSettings.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
                        storeId: storeId,
                        customerName: customerName || 'Customer',
                        customerPhone: customerPhone,
                        customerGstNumber: snap?.customerGstNumber,
                        orderNumber: lastOrderData?.orderNumber || '',
                        orderTotal: snap?.total ?? getTotal(),
                        paymentMethod: snap?.paymentMethod ?? paymentMethod,
                        items: snap?.items ?? [],
                        logoUrl: storeSettings.logo_url,
                        storeAddress: storeSettings.address,
                        storePhone: storeSettings.contact_number,
                        gstAmount: snap?.gstAmount ?? getGSTAmount(),
                        packingCharge: snap?.packingCharge ?? getPackingCharge(),
                        discountAmount: snap
                          ? getDiscountBreakdownTotal(snap)
                          : getDiscountBreakdownTotal(getMilestoneMembershipPromoInput()),
                        subtotal: snap?.subtotal ?? getSubtotal(),
                        milestoneDiscount: snap?.milestoneDiscount ?? getMilestoneDiscountAmount(),
                        milestonePercent: snap?.milestonePercent ?? getMilestoneDiscount(),
                        membershipDiscount: snap?.membershipDiscount ?? getMembershipDiscountAmount(),
                        membershipPercent: snap?.membershipPercent ?? getMembershipDiscountInfo().percent,
                        membershipLabel: snap?.membershipLabel,
                        promoDiscount: snap?.promoDiscount ?? getPromoDiscountAmount(),
                        promoCode: snap?.promoCode ?? getPromotionLabel(),
                        stampRewardDiscount: snap?.stampRewardDiscount ?? getStampRewardDiscountAmount(),
                        stampRewardLabel: snap?.stampRewardLabel ?? (getStampRewardDiscountAmount() > 0 ? getStampRewardLabel() : undefined),
                        orderType: orderType,
                        previousDuesCleared: snap?.previousDuesCleared ?? 0,
                        newDueAmount: snap?.newDueAmount ?? 0,
                        amountPaid: snap?.amountPaid ?? 0,
                        remainingDuesAfter: snap?.remainingDuesAfter ?? 0,
                      });
                    }}
                  >
                    <MessageCircle className="w-4 h-4 mr-2" />
                    Send Bill to WhatsApp
                  </Button>
                )}
                <div className="flex gap-2">
                  <Button variant="outline" className="flex-1" onClick={handleSkipPrint}>
                    Skip
                  </Button>
                  <Button className="flex-1" onClick={handlePrintAndReset}>
                    <Printer className="w-4 h-4 mr-2" />
                    Print Receipt
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Sell / Share Membership Dialog */}
      <Dialog open={showMembershipDialog} onOpenChange={setShowMembershipDialog}>
        <DialogContent className="max-w-md p-0 gap-0 max-h-[90vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Award className="w-5 h-5 text-primary" /> Sell / Share Membership
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 py-4 space-y-4 overflow-y-auto flex-1">
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Customer Name</Label>
              <Input
                value={membershipCustomerName}
                onChange={(e) => setMembershipCustomerName(e.target.value)}
                placeholder="Enter customer name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Phone Number</Label>
              <div className="flex gap-2">
                <span className="flex items-center px-3 border border-input rounded-md bg-muted text-sm text-muted-foreground">+91</span>
                <Input
                  value={membershipCustomerPhone}
                  onChange={(e) => setMembershipCustomerPhone(e.target.value.replace(/[^0-9]/g, "").slice(0, 10))}
                  placeholder="10 digit number"
                  maxLength={10}
                  inputMode="numeric"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs font-medium">Birth Date (for birthday discount)</Label>
              <Input
                type="date"
                value={membershipBirthDate}
                onChange={(e) => setMembershipBirthDate(e.target.value)}
                max={new Date().toISOString().split("T")[0]}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium">Membership Tier</Label>
              <div className="grid grid-cols-3 gap-2">
                {(["bronze", "silver", "gold"] as const).map((tier) => {
                  const plan = membershipPlans.find((p) => p.tier === tier);
                  const disabled = !plan;
                  return (
                    <Button
                      key={tier}
                      type="button"
                      variant={membershipTier === tier ? "default" : "outline"}
                      disabled={disabled}
                      className="flex flex-col h-auto py-2.5 gap-0.5"
                      onClick={() => setMembershipTier(tier)}
                    >
                      <span className="capitalize text-sm font-semibold">{tier}</span>
                      {plan ? (
                        <span className="text-[11px] opacity-80">{cs}{plan.price} / {plan.duration_months}m</span>
                      ) : (
                        <span className="text-[11px] opacity-60">Not set</span>
                      )}
                    </Button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const plan = membershipPlans.find((p) => p.tier === membershipTier);
              if (!plan) return null;
              return (
                <div className="rounded-lg border border-border p-3 bg-muted/40 text-sm space-y-1">
                  {plan.special_discount_percentage ? (
                    <div>• {plan.special_discount_percentage}% special discount</div>
                  ) : null}
                  {plan.birthday_discount_percentage ? (
                    <div>• {plan.birthday_discount_percentage}% birthday discount</div>
                  ) : null}
                  <div className="pt-1 font-medium">Price: {cs}{plan.price} · Valid {plan.duration_months} months</div>
                </div>
              );
            })()}

            {existingMembership && (
              <div className={`rounded-lg border p-3 text-sm ${membershipMode === "overwrite" ? "border-destructive/40 bg-destructive/10" : "border-amber-500/40 bg-amber-500/10"}`}>
                {membershipMode === "extend" ? (
                  <>
                    <div className="font-medium">Active {existingMembership.tier.toUpperCase()} membership found</div>
                    <div className="text-xs mt-1 opacity-80">
                      Current expiry: {existingMembership.end_date ? new Date(existingMembership.end_date).toLocaleDateString() : "—"}. This will <strong>extend</strong> by {membershipPlans.find(p => p.tier === membershipTier)?.duration_months || 0} months from the current expiry.
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-medium">Existing {existingMembership.tier.toUpperCase()} membership will be replaced</div>
                    <div className="text-xs mt-1 opacity-80">
                      Current expiry: {existingMembership.end_date ? new Date(existingMembership.end_date).toLocaleDateString() : "—"}. Switching to <strong>{membershipTier.toUpperCase()}</strong> will overwrite the existing tier and reset validity.
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2 px-5 py-3 border-t bg-muted/30">
            <Button
              variant="outline"
              className="flex-1"
              disabled={membershipProcessing}
              onClick={() => handleSellMembership(false)}
            >
              {membershipMode === "extend" ? "Extend" : membershipMode === "overwrite" ? "Overwrite" : "Activate"} & Copy Link
            </Button>
            <Button
              className="flex-1"
              disabled={membershipProcessing}
              onClick={() => handleSellMembership(true)}
            >
              <MessageCircle className="w-4 h-4 mr-2" />
              {membershipMode === "extend" ? "Extend" : membershipMode === "overwrite" ? "Overwrite" : "Activate"} & Send WhatsApp
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Manual Platform Order Dialog */}
      <ManualPlatformOrder
        storeId={storeId}
        open={showManualOrder}
        onOpenChange={setShowManualOrder}
        onOrderCreated={fetchData}
      />

      {/* Wallet Recharge Dialog */}
      {hasWalletAddon && (
        <WalletRechargeDialog
          open={walletRechargeOpen}
          onOpenChange={setWalletRechargeOpen}
          storeId={storeId}
          customerName={customerName}
          customerPhone={customerPhone.replace(/[^0-9]/g, "")}
          currencySymbol={cs}
          counterName={selectedCounter}
          onSuccess={(newBalance, customerId) => {
            setWalletBalance(newBalance);
            if (customerId) setWalletCustomerId(customerId);
          }}
        />
      )}

      {/* Customization / Add-ons picker */}
      <Dialog open={!!modifierDialog} onOpenChange={(o) => { if (!o) setModifierDialog(null); }}>
        <DialogContent className="max-w-sm" onCloseAutoFocus={event => { event.preventDefault(); focusMedicineSearch(); }}>
          <DialogHeader>
            <DialogTitle>
              {modifierDialog?.item.name}
              {modifierDialog?.variant ? ` — ${modifierDialog.variant.name}` : ""}
            </DialogTitle>
          </DialogHeader>
          {modifierDialog && (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">Select add-ons (optional)</p>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {getItemModifiers(modifierDialog.item.id).map(mod => {
                  const checked = modifierDialog.selected.some(s => s.id === mod.id);
                  return (
                    <label
                      key={mod.id}
                      className="flex items-center justify-between gap-2 p-2 border rounded cursor-pointer hover:bg-muted"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setModifierDialog(prev => {
                              if (!prev) return prev;
                              const sel = checked
                                ? prev.selected.filter(s => s.id !== mod.id)
                                : [...prev.selected, mod];
                              return { ...prev, selected: sel };
                            });
                          }}
                        />
                        <span className="text-sm">{mod.name}</span>
                      </div>
                      <span className="text-sm font-medium">+{cs}{Number(mod.price) || 0}</span>
                    </label>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => {
                    if (!modifierDialog) return;
                    addToCart(modifierDialog.item, modifierDialog.variant, []);
                    setModifierDialog(null);
                  }}
                >
                  Skip
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    if (!modifierDialog) return;
                    addToCart(
                      modifierDialog.item,
                      modifierDialog.variant,
                      modifierDialog.selected.map(m => ({ name: m.name, price: Number(m.price) || 0 })),
                    );
                    setModifierDialog(null);
                  }}
                >
                  Add to cart
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <CustomerReturnDialog storeId={storeId} open={returnOpen} onOpenChange={setReturnOpen} onSaved={() => { fetchData(); }} />
    </div>
  );
};
