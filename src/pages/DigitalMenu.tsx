import { readStoreRoundOff } from "@/lib/store-round-off";
import { roundOffTotal, roundOffAdjustment } from "@/lib/round-off";
import { meetsMembershipMinimum, type MembershipMinimums } from "@/lib/membership-minimum";
import { readMembershipMinimums } from "@/lib/membership-plan-service";
import { SOFTWARE_PRIMARY_COLOR, SOFTWARE_SURFACE_COLOR } from "@/lib/brand";
import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { splitGstFromTaxable } from "@/lib/order-math";
import { round2 } from "@/lib/money";
import { DEFAULT_PROMOTION_CODE, defaultPromotionDiscount, defaultPromotionLabel, type DefaultPromotion } from "@/lib/default-promotion";
import { canApplyStampReward, getStampRewardMinimumBase } from "@/lib/stamp-reward-eligibility";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { Search, Plus, Minus, ShoppingCart, Send, X, UtensilsCrossed, ChevronDown, ShoppingBag } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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
import MenuHeader from "@/components/digital-menu/MenuHeader";
import ComicMenuHeader from "@/components/digital-menu/ComicMenuHeader";
import MinimalMenuHeader from "@/components/digital-menu/MinimalMenuHeader";
import ElegantMenuHeader from "@/components/digital-menu/ElegantMenuHeader";
import MenuItemCard from "@/components/digital-menu/MenuItemCard";
import ComicMenuItemCard from "@/components/digital-menu/ComicMenuItemCard";
import MinimalMenuItemCard from "@/components/digital-menu/MinimalMenuItemCard";
import ElegantMenuItemCard from "@/components/digital-menu/ElegantMenuItemCard";
import SearchAndFilters from "@/components/digital-menu/SearchAndFilters";
import ComicSearchAndFilters from "@/components/digital-menu/ComicSearchAndFilters";
import MinimalSearchAndFilters from "@/components/digital-menu/MinimalSearchAndFilters";
import ElegantSearchAndFilters from "@/components/digital-menu/ElegantSearchAndFilters";
import FloatingCart from "@/components/digital-menu/FloatingCart";
import ComicFloatingCart from "@/components/digital-menu/ComicFloatingCart";
import MinimalFloatingCart from "@/components/digital-menu/MinimalFloatingCart";
import ElegantFloatingCart from "@/components/digital-menu/ElegantFloatingCart";
import CoffeeMenuHeader from "@/components/digital-menu/CoffeeMenuHeader";
import CoffeeSearchAndFilters from "@/components/digital-menu/CoffeeSearchAndFilters";
import CoffeeMenuItemCard from "@/components/digital-menu/CoffeeMenuItemCard";
import CoffeeFloatingCart from "@/components/digital-menu/CoffeeFloatingCart";
import FreshMenuHeader from "@/components/digital-menu/FreshMenuHeader";
import FreshSearchAndFilters from "@/components/digital-menu/FreshSearchAndFilters";
import FreshMenuItemCard from "@/components/digital-menu/FreshMenuItemCard";
import FreshFloatingCart from "@/components/digital-menu/FreshFloatingCart";
import CloudMenuHeader from "@/components/digital-menu/CloudMenuHeader";
import CloudSearchAndFilters from "@/components/digital-menu/CloudSearchAndFilters";
import CloudMenuItemCard from "@/components/digital-menu/CloudMenuItemCard";
import CloudFloatingCart from "@/components/digital-menu/CloudFloatingCart";
import FloatingActions from "@/components/digital-menu/FloatingActions";
import MenuChatbot from "@/components/digital-menu/MenuChatbot";
import OrderConfirmation from "@/components/digital-menu/OrderConfirmation";
import BrandFooter from "@/components/BrandFooter";
import MenuAccessGate from "@/components/digital-menu/MenuAccessGate";
import { cleanName } from "@/lib/utils";

interface CatalogItem {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_vegetarian: boolean | null;
  is_available: boolean | null;
  is_bestseller: boolean | null;
  category_id: string;
  recommended_pairing: string[] | null;
  stock?: number | null;
  display_order?: number | null;
}

interface Category {
  id: string;
  name: string;
}

interface ItemModifier {
  id: string;
  catalog_item_id: string;
  name: string;
  price: number;
  is_available: boolean;
}

interface SelectedModifier {
  id: string;
  name: string;
  price: number;
}

interface CartItem extends CatalogItem {
  quantity: number;
  selectedModifiers: SelectedModifier[];
  specialInstructions: string;
  cartItemId: string;
  isStampReward?: boolean;
}

interface Store {
  id: string;
  name: string;
  slug: string | null;
  contact_number: string | null;
  whatsapp_number: string | null;
  tagline: string | null;
  google_location_url: string | null;
  google_review_url: string | null;
  latitude: number | null;
  longitude: number | null;
  catalog_access_type: string;
  catalog_access_radius: number;
  catalog_open_time: string | null;
  catalog_close_time: string | null;
  wifi_network_name: string | null;
  require_customer_details: boolean;
  whatsapp_bill_enabled: boolean;
  catalog_primary_color: string | null;
  catalog_bg_color: string | null;
  catalog_text_color: string | null;
  catalog_card_color: string | null;
  catalog_logo_url: string | null;
  catalog_theme: string;
  catalog_colors_swapped: boolean;
  currency_symbol: string | null;
  gst_percentage: number | null;
  takeaway_packing_charge: number | null;
}

interface StoreTable {
  id: string;
  table_number: string;
  capacity: number | null;
  section: string | null;
  status: string | null;
}

interface DiscountMilestone {
  id: string;
  threshold: number;
  discount_percentage: number;
}

interface AppliedPromoCode {
  code: string;
  discount_value: number;
  description: string | null;
}

const DigitalCatalog = () => {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const tableFromUrl = searchParams.get("table");

  const [store, setStore] = useState<Store | null>(null);
  const [roundOffEnabled, setRoundOffEnabled] = useState(false);
  const [roundOffReady, setRoundOffReady] = useState(false);
  useEffect(() => {
    let active = true;
    setRoundOffEnabled(false); setRoundOffReady(false);
    if (store?.id) readStoreRoundOff(store.id).then(value => {
      if (active) { setRoundOffEnabled(value); setRoundOffReady(true); }
    }).catch(() => { if (active) toast.error("Billing settings unavailable. Reconnect and reload."); });
    return () => { active = false; };
  }, [store?.id]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [modifiers, setModifiers] = useState<ItemModifier[]>([]);
  const [discountMilestones, setDiscountMilestones] = useState<DiscountMilestone[]>([]);
  const [defaultPromotion, setDefaultPromotion] = useState<DefaultPromotion | null>(null);
  const [availableTables, setAvailableTables] = useState<StoreTable[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [vegFilter, setVegFilter] = useState<"all" | "veg" | "nonveg">("all");
  const [customerTableNumber, setCustomerTableNumber] = useState(tableFromUrl || "");
  const [orderType, setOrderType] = useState<"dine_in" | "takeaway">("dine_in");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Customization dialog state
  const [customizeItem, setCustomizeItem] = useState<CatalogItem | null>(null);
  const [selectedModifiers, setSelectedModifiers] = useState<SelectedModifier[]>([]);
  const [specialInstructions, setSpecialInstructions] = useState("");

  // Promo code state
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [appliedPromoCode, setAppliedPromoCode] = useState<AppliedPromoCode | null>(null);
  const [applyingPromo, setApplyingPromo] = useState(false);

  // Order confirmation state
  const [showOrderConfirmation, setShowOrderConfirmation] = useState(false);
  const [lastOrderNumber, setLastOrderNumber] = useState("");
  const [lastOrderTotal, setLastOrderTotal] = useState(0);

  // Customer details state
  const [catalogCustomerName, setCatalogCustomerName] = useState("");
  const [catalogCustomerPhone, setCatalogCustomerPhone] = useState("");
  const [itemToDelete, setItemToDelete] = useState<CartItem | null>(null);

  // Loyalty discount state
  interface LoyaltyDiscount {
    visit_threshold: number;
    discount_percentage: number;
  }
  const [loyaltyDiscounts, setLoyaltyDiscounts] = useState<LoyaltyDiscount[]>([]);
  const [loyaltyVisitCount, setLoyaltyVisitCount] = useState(0);
  const [loyaltyDiscountPercent, setLoyaltyDiscountPercent] = useState(0);
  const [checkingLoyalty, setCheckingLoyalty] = useState(false);

  // Stamp reward auto-apply state
  interface StampRewardInfo {
    stampsRequired: number;
    minOrderValue: number;
    rewardType: "flat" | "percentage" | "free_item";
    rewardValue: number;
    rewardMaxDiscount: number | null;
    rewardLabel: string;
    rewardItemId: string | null;
    rewardItem: CatalogItem | null; // resolved free item
    currentStamps: number; // before this order
    earnsRewardThisOrder: boolean; // current.stamps + 1 >= required
  }
  const [stampReward, setStampReward] = useState<StampRewardInfo | null>(null);

  // Membership discount state
  interface MembershipPlanRow {
    tier: "bronze" | "silver" | "gold";
    special_discount_percentage: number | null;
    birthday_discount_percentage: number | null;
  }
  interface CustomerMembership {
    tier: "bronze" | "silver" | "gold";
    end_date: string | null;
    birth_date: string | null;
  }
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlanRow[]>([]);
  const [membershipMinimums, setMembershipMinimums] = useState<MembershipMinimums | null>(null);
  const [customerMembership, setCustomerMembership] = useState<CustomerMembership | null>(null);

  // Guards against duplicate reward application from rapid realtime/polling resyncs
  // and against double-submission of the same order.
  const rewardToastShownRef = useRef(false);
  const submittingOrderRef = useRef<string | null>(null);

  const cs = store?.currency_symbol || "₹";

  // Auto-add the FREE reward item to the cart on the qualifying order, and remove it
  // automatically if the customer becomes ineligible (cleared phone, less than required, etc.)
  useEffect(() => {
    if (stampReward && stampReward.minOrderValue > 0 && !isStampRewardEligible()) {
      rewardToastShownRef.current = false;
    }

    const shouldHaveFreeItem =
      !!stampReward &&
      isStampRewardEligible() &&
      stampReward.rewardType === "free_item" &&
      !!stampReward.rewardItem;

    setCart((prev) => {
      // Always dedupe reward items first — guards against rapid realtime/polling
      // events that could otherwise add the reward more than once.
      const rewardItems = prev.filter((c) => c.isStampReward);
      const deduped =
        rewardItems.length > 1
          ? [...prev.filter((c) => !c.isStampReward), rewardItems[0]]
          : prev;
      const hasReward = deduped.some((c) => c.isStampReward);

      if (shouldHaveFreeItem && !hasReward) {
        const item = stampReward!.rewardItem!;
        const cartItemId = `stamp-reward-${item.id}`;
        // Extra safety: never add if a row with this exact cartItemId already exists.
        if (deduped.some((c) => c.cartItemId === cartItemId)) return deduped;
        const rewardCartItem: CartItem = {
          ...item,
          quantity: 1,
          selectedModifiers: [],
          specialInstructions: "🎁 Stamp reward (FREE)",
          cartItemId,
          isStampReward: true,
        };
        if (!rewardToastShownRef.current) {
          toast.success(`🎁 Free ${cleanName(item.name)} added to your cart!`);
          rewardToastShownRef.current = true;
        }
        return [...deduped, rewardCartItem];
      }

      if (!shouldHaveFreeItem && hasReward) {
        rewardToastShownRef.current = false;
        return deduped.filter((c) => !c.isStampReward);
      }

      return deduped;
    });
  }, [stampReward, cart, orderType, store?.takeaway_packing_charge, discountMilestones, loyaltyDiscountPercent, customerMembership, membershipPlans, membershipMinimums]);

  useEffect(() => {
    if (slug) {
      fetchStoreBySlug();
    } else {
      setLoading(false);
      setNotFound(true);
    }
  }, [slug]);

  // Real-time subscription for tables + catalog items (availability/stock)
  useEffect(() => {
    if (!store?.id) return;
    
    const channel = supabase
      .channel('digital-menu-live')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'medico_store_tables',
        filter: `store_id=eq.${store.id}`
      }, () => {
        fetchAvailableTables(store.id);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_catalog_items',
        filter: `store_id=eq.${store.id}`,
      }, () => {
        fetchCatalogItems(store.id);
      })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'medico_item_modifiers',
        filter: `store_id=eq.${store.id}`,
      }, () => {
        fetchCatalogItems(store.id);
      })
      .subscribe();

    const refreshTimer = window.setInterval(() => fetchCatalogItems(store.id), 5000);

    return () => {
      supabase.removeChannel(channel);
      window.clearInterval(refreshTimer);
    };
  }, [store?.id]);


  const fetchStoreBySlug = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("medico_stores")
      .select("id, name, slug, contact_number, whatsapp_number, tagline, google_location_url, google_review_url, latitude, longitude, catalog_access_type, catalog_access_radius, catalog_open_time, catalog_close_time, wifi_network_name, require_customer_details, whatsapp_bill_enabled, catalog_primary_color, catalog_bg_color, catalog_text_color, catalog_card_color, catalog_logo_url, catalog_theme, catalog_colors_swapped, currency_symbol, gst_percentage, takeaway_packing_charge")
      .eq("slug", slug)
      .maybeSingle();
    
    if (error || !data) {
      setNotFound(true);
      setLoading(false);
      return;
    }

    setStore({
      ...data,
      tagline: data.tagline || null,
      google_location_url: data.google_location_url || null,
      google_review_url: (data as any).google_review_url || null,
      latitude: data.latitude || null,
      longitude: data.longitude || null,
      catalog_access_type: (data as any).catalog_access_type || "full_access",
      catalog_access_radius: (data as any).catalog_access_radius || 2,
      catalog_open_time: (data as any).catalog_open_time || null,
      catalog_close_time: (data as any).catalog_close_time || null,
      wifi_network_name: (data as any).wifi_network_name || null,
      require_customer_details: (data as any).require_customer_details || false,
      whatsapp_bill_enabled: (data as any).whatsapp_bill_enabled || false,
      // Only the Default theme exists now; stores that had another theme fall back to Default colours
      catalog_primary_color: ((data as any).catalog_theme || "default") === "default" ? ((data as any).catalog_primary_color || null) : SOFTWARE_PRIMARY_COLOR,
      catalog_bg_color: ((data as any).catalog_theme || "default") === "default" ? ((data as any).catalog_bg_color || null) : "#001635",
      catalog_text_color: (data as any).catalog_text_color || null,
      catalog_card_color: (data as any).catalog_card_color || null,
      catalog_logo_url: (data as any).catalog_logo_url || null,
      catalog_theme: "default",
      catalog_colors_swapped: (data as any).catalog_colors_swapped || false,
      gst_percentage: (data as any).gst_percentage ?? 0,
      takeaway_packing_charge: (data as any).takeaway_packing_charge ?? 0,
    });

    await Promise.all([
      fetchCategories(data.id),
      fetchCatalogItems(data.id),
      fetchDiscountMilestones(data.id),
      fetchAvailableTables(data.id),
      fetchLoyaltyDiscounts(data.id),
      fetchMembershipPlans(data.id),
      supabase.from("medico_promo_codes").select("is_active, discount_type, discount_value")
        .eq("store_id", data.id).eq("code", DEFAULT_PROMOTION_CODE).maybeSingle()
        .then(({ data: promotion }) => setDefaultPromotion(promotion)),
    ]);
    setLoading(false);
  };

  const fetchMembershipPlans = async (storeId: string) => {
    const { data } = await (supabase as any)
      .from("medico_membership_plans")
      .select("tier, special_discount_percentage, birthday_discount_percentage")
      .eq("store_id", storeId);
    if (data) setMembershipPlans(data as MembershipPlanRow[]);
    try { setMembershipMinimums(await readMembershipMinimums(storeId)); }
    catch { setMembershipMinimums(null); }
  };

  const checkMembership = async (phone: string) => {
    if (!store || phone.length !== 10) {
      setCustomerMembership(null);
      return;
    }
    const { data } = await (supabase as any)
      .from("medico_customer_memberships")
      .select("tier, end_date, birth_date")
      .eq("store_id", store.id)
      .eq("customer_phone", phone)
      .maybeSingle();
    setCustomerMembership(data || null);
    if (data) {
      const plan = membershipPlans.find((p) => p.tier === data.tier);
      if (plan) {
        const pct = Number(plan.special_discount_percentage || 0);
        if (pct > 0) toast.success(`💳 ${data.tier.toUpperCase()} member: ${pct}% off`);
      }
    }
  };

  const fetchCategories = async (storeId: string) => {
    const { data } = await supabase
      .from("medico_catalog_categories")
      .select("id, name")
      .eq("store_id", storeId)
      .eq("is_active", true)
      .order("display_order");
    if (data) setCategories(data);
  };

  const fetchCatalogItems = async (storeId: string) => {
    const [{ data: itemData }, { data: modifierData }] = await Promise.all([
      supabase
        .from("medico_catalog_items")
        .select("*")
        .eq("store_id", storeId)
        .order("display_order"),
      supabase
        .from("medico_item_modifiers")
        .select("*")
        .eq("store_id", storeId),
    ]);
    if (itemData) {
      const rawItems = itemData as CatalogItem[];
      const displayableItems = getDisplayableCatalogItems(rawItems);
      const displayableIdByDedupeKey = new Map(displayableItems.map((item) => [getCatalogItemDedupeKey(item), item.id]));
      const displayableIdByModifierLinkKey = new Map(displayableItems.map((item) => [getCatalogItemModifierLinkKey(item), item.id]));
      const displayableIdBySourceId = new Map<string, string>();
      rawItems.forEach((item) => {
        const displayableId =
          displayableIdByDedupeKey.get(getCatalogItemDedupeKey(item)) ||
          displayableIdByModifierLinkKey.get(getCatalogItemModifierLinkKey(item));
        if (displayableId) displayableIdBySourceId.set(item.id, displayableId);
      });
      const displayableModifiers = ((modifierData || []) as ItemModifier[])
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
      setCatalogItems(displayableItems);
      setModifiers(uniqueDisplayableModifiers);
    }
  };

  const normalizeCatalogItemText = (value: string | null | undefined) =>
    (value || "").trim().replace(/\s+/g, " ").toLowerCase();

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
        const trackedRows = group.filter((i) => i.stock !== null && i.stock !== undefined);
        const candidates = trackedRows.length > 0 ? trackedRows : group;
        const available = candidates.filter(
          (i) => i.is_available !== false && (i.stock === null || i.stock === undefined || i.stock > 0)
        );
        if (available.length === 0) return null;
        return [...available].sort((a, b) => {
          const oa = a.display_order ?? Number.MAX_SAFE_INTEGER;
          const ob = b.display_order ?? Number.MAX_SAFE_INTEGER;
          if (oa !== ob) return oa - ob;
          return a.id.localeCompare(b.id);
        })[0];
      })
      .filter((i): i is CatalogItem => Boolean(i));
  };

  const fetchDiscountMilestones = async (storeId: string) => {
    const { data } = await supabase
      .from("medico_discount_milestones")
      .select("*")
      .eq("store_id", storeId)
      .order("threshold", { ascending: true });
    if (data) setDiscountMilestones(data);
  };

  const fetchAvailableTables = async (storeId: string) => {
    const { data } = await supabase
      .from("medico_store_tables")
      .select("id, table_number, capacity, section, status")
      .eq("store_id", storeId)
      .order("table_number");
    if (data) setAvailableTables(data);
  };

  const fetchLoyaltyDiscounts = async (storeId: string) => {
    const { data } = await supabase
      .from("medico_loyalty_discounts")
      .select("visit_threshold, discount_percentage")
      .eq("store_id", storeId)
      .order("visit_threshold", { ascending: true });
    if (data) setLoyaltyDiscounts(data);
  };

  const checkLoyaltyDiscount = async (phone: string) => {
    if (!store || phone.length !== 10 || loyaltyDiscounts.length === 0) {
      setLoyaltyDiscountPercent(0);
      setLoyaltyVisitCount(0);
      return;
    }
    setCheckingLoyalty(true);
    try {
      const { count } = await supabase
        .from("medico_orders")
        .select("*", { count: "exact", head: true }).neq("status", "deleted")
        .eq("store_id", store.id)
        .eq("customer_phone", phone);

      const visits = count || 0;
      setLoyaltyVisitCount(visits);

      const applicable = loyaltyDiscounts
        .filter(ld => visits >= ld.visit_threshold)
        .reduce((max, curr) => Math.max(max, curr.discount_percentage), 0);
      setLoyaltyDiscountPercent(applicable);

      if (applicable > 0) {
        toast.success(`🎉 Loyalty reward! ${applicable}% off for ${visits} visits`);
      }
    } catch (err) {
      console.error("Loyalty check error:", err);
    } finally {
      setCheckingLoyalty(false);
    }
  };

  const checkStampReward = async (phone: string) => {
    if (!store || phone.length !== 10) {
      setStampReward(null);
      return;
    }
    try {
      const { data: settings } = await supabase
        .from("medico_stamp_settings")
        .select("is_enabled, stamps_required, min_order_value, reward_label, reward_type, reward_value, reward_max_discount, reward_item_id")
        .eq("store_id", store.id)
        .maybeSingle();

      if (!settings || !settings.is_enabled) {
        setStampReward(null);
        return;
      }

      const { data: existing } = await supabase
        .from("medico_customer_stamps")
        .select("stamps")
        .eq("store_id", store.id)
        .eq("customer_phone", phone)
        .maybeSingle();

      const currentStamps = existing?.stamps ?? 0;
      const stampsRequired = settings.stamps_required ?? 10;
      const minOrderValue = Number(settings.min_order_value) || 0;
      // Reward triggers ONLY on the exact required order (e.g., the 10th order on a 10-stamp card).
      // Not on the 9th, and not after redemption (when stamps reset to 0 and start over).
      const earnsRewardThisOrder = currentStamps + 1 === stampsRequired;
      const rewardType = (settings.reward_type as "flat" | "percentage" | "free_item") || "flat";
      const rewardValue = Number(settings.reward_value || 0);

      let rewardItem: CatalogItem | null = null;
      if (rewardType === "free_item" && settings.reward_item_id) {
        rewardItem = catalogItems.find((m) => m.id === settings.reward_item_id) || null;
        if (!rewardItem) {
          const { data: itemData } = await supabase
            .from("medico_catalog_items")
            .select("*")
            .eq("id", settings.reward_item_id)
            .maybeSingle();
          if (itemData) rewardItem = itemData as CatalogItem;
        }
      }

      const rewardLabel =
        settings.reward_label ||
        (rewardType === "percentage"
          ? `${rewardValue}% OFF`
          : rewardType === "flat"
          ? `Flat ${cs}${rewardValue} OFF`
          : rewardItem
          ? `Free ${cleanName(rewardItem.name)}`
          : "Free Reward");

      setStampReward({
        stampsRequired,
        minOrderValue,
        rewardType,
        rewardValue,
        rewardMaxDiscount: settings.reward_max_discount ?? null,
        rewardLabel,
        rewardItemId: settings.reward_item_id ?? null,
        rewardItem,
        currentStamps,
        earnsRewardThisOrder,
      });

      if (earnsRewardThisOrder) {
        toast.success(`🎁 Stamp reward unlocked: ${rewardLabel}`);
      }
    } catch (err) {
      console.error("Stamp reward check error:", err);
      setStampReward(null);
    }
  };

  const getItemModifiers = (itemId: string) => {
    return modifiers.filter(m => m.catalog_item_id === itemId);
  };

  const filteredItems = catalogItems.filter((item) => {
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = !selectedCategory || item.category_id === selectedCategory;
    const matchesVeg =
      vegFilter === "all" ||
      (vegFilter === "veg" && item.is_vegetarian) ||
      (vegFilter === "nonveg" && !item.is_vegetarian);
    return matchesSearch && matchesCategory && matchesVeg;
  });

  const itemsByCategory = categories.reduce((acc, cat) => {
    const items = filteredItems.filter((item) => item.category_id === cat.id);
    if (items.length > 0) {
      acc[cat.id] = { name: cat.name, items };
    }
    return acc;
  }, {} as Record<string, { name: string; items: CatalogItem[] }>);

  const openCustomizeDialog = (item: CatalogItem) => {
    const itemMods = getItemModifiers(item.id);
    if (itemMods.length > 0) {
      setCustomizeItem(item);
      setSelectedModifiers([]);
      setSpecialInstructions("");
    } else {
      addToCartDirect(item, [], "");
    }
  };

  const toggleModifier = (modifier: ItemModifier) => {
    setSelectedModifiers(prev => {
      const exists = prev.find(m => m.id === modifier.id);
      if (exists) {
        return prev.filter(m => m.id !== modifier.id);
      }
      return [...prev, { id: modifier.id, name: modifier.name, price: modifier.price }];
    });
  };

  const addToCartDirect = (item: CatalogItem, mods: SelectedModifier[], instructions: string) => {
    const dedupeKey = getCatalogItemDedupeKey(item);
    if (item.stock !== null && item.stock !== undefined) {
      const inCart = cart
        .filter((c) => !c.isStampReward && getCatalogItemDedupeKey(c) === dedupeKey)
        .reduce((s, c) => s + c.quantity, 0);
      if (inCart + 1 > item.stock) {
        toast.error(`Only ${item.stock} ${cleanName(item.name)} available in stock`);
        return;
      }
    }

    // Stack with existing identical line (same item, no modifiers, no instructions)
    const modsSignature = JSON.stringify([...mods].map(m => m.id).sort());
    const existing = cart.find(
      (c) =>
        !c.isStampReward &&
        getCatalogItemDedupeKey(c) === dedupeKey &&
        (c.specialInstructions || "") === (instructions || "") &&
        JSON.stringify([...(c.selectedModifiers || [])].map(m => m.id).sort()) === modsSignature
    );
    if (existing) {
      setCart(prev =>
        prev.map(c =>
          c.cartItemId === existing.cartItemId ? { ...c, quantity: c.quantity + 1 } : c
        )
      );
      toast.success(`${cleanName(item.name)} added to cart`);
      return;
    }

    const cartItemId = `${item.id}-${Date.now()}`;
    const newCartItem: CartItem = {
      ...item,
      quantity: 1,
      selectedModifiers: mods,
      specialInstructions: instructions,
      cartItemId
    };
    setCart(prev => [...prev, newCartItem]);
    toast.success(`${cleanName(item.name)} added to cart`);
  };

  const confirmAddToCart = () => {
    if (!customizeItem) return;
    addToCartDirect(customizeItem, selectedModifiers, specialInstructions);
    setCustomizeItem(null);
    setSelectedModifiers([]);
    setSpecialInstructions("");
  };

  const updateQuantity = (cartItemId: string, delta: number) => {
    const item = cart.find(i => i.cartItemId === cartItemId);
    if (!item) return;
    if (item.isStampReward) {
      toast.info("🎁 Stamp reward item is fixed and free");
      return;
    }
    if (item.quantity + delta <= 0) {
      setItemToDelete(item);
      return;
    }
    if (delta > 0) {
      const catalogItem = catalogItems.find((m) => m.id === item.id);
      const stock = catalogItem?.stock;
      if (stock !== null && stock !== undefined) {
        const dedupeKey = getCatalogItemDedupeKey(item);
        const inCart = cart
          .filter((c) => !c.isStampReward && getCatalogItemDedupeKey(c) === dedupeKey)
          .reduce((s, c) => s + c.quantity, 0);
        if (inCart + delta > stock) {
          toast.error(`Only ${stock} ${cleanName(item.name)} available in stock`);
          return;
        }
      }
    }

    setCart((prev) => {
      return prev
        .map((i) => (i.cartItemId === cartItemId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0);
    });
  };

  const confirmDeleteItem = () => {
    if (itemToDelete) {
      setCart(prev => prev.filter(i => i.cartItemId !== itemToDelete.cartItemId));
      setItemToDelete(null);
    }
  };

  const getItemTotal = (item: CartItem) => {
    if (item.isStampReward) return 0;
    const modifiersTotal = item.selectedModifiers.reduce((sum, m) => sum + m.price, 0);
    return (item.price + modifiersTotal) * item.quantity;
  };

  const getCartTotal = () => round2(cart.reduce((sum, item) => sum + getItemTotal(item), 0));
  const getCartCount = () => cart.reduce((sum, item) => sum + item.quantity, 0);

  const getCurrentDiscount = () => {
    const total = getCartTotal();
    let currentDiscount = 0;
    for (const milestone of discountMilestones) {
      if (total >= milestone.threshold) {
        currentDiscount = milestone.discount_percentage;
      } else {
        break;
      }
    }
    return currentDiscount;
  };

  const getNextMilestone = () => {
    const total = getCartTotal();
    for (const milestone of discountMilestones) {
      if (total < milestone.threshold) {
        return {
          threshold: milestone.threshold,
          discount: milestone.discount_percentage,
          remaining: milestone.threshold - total,
          progress: (total / milestone.threshold) * 100
        };
      }
    }
    return null;
  };

  const getMembershipDiscountInfo = () => {
    if (!customerMembership) return { percent: 0, isBirthday: false, label: "Member Discount" };
    if (customerMembership.end_date && new Date(customerMembership.end_date).getTime() < Date.now()) {
      return { percent: 0, isBirthday: false, label: "Member Discount" };
    }
    const plan = membershipPlans.find((p) => p.tier === customerMembership.tier);
    if (!plan || !membershipMinimums || !meetsMembershipMinimum(getCartTotal(), membershipMinimums[customerMembership.tier])) return { percent: 0, isBirthday: false, label: "Member Discount" };
    let isBirthday = false;
    if (customerMembership.birth_date) {
      const [, mm, dd] = customerMembership.birth_date.split("-").map((n) => parseInt(n, 10));
      const today = new Date();
      isBirthday = !isNaN(mm) && !isNaN(dd) && mm === today.getMonth() + 1 && dd === today.getDate();
    }
    const percent = isBirthday
      ? Number(plan.birthday_discount_percentage || 0)
      : Number(plan.special_discount_percentage || 0);
    return { percent, isBirthday, label: isBirthday ? "Birthday Discount" : "Member Discount" };
  };

  const getPackingChargeAmount = () => {
    if (orderType !== "takeaway") return 0;
    const paidItems = cart.filter((c) => !c.isStampReward);
    if (paidItems.length === 0) return 0;
    return round2(Number(store?.takeaway_packing_charge || 0));
  };

  // Pre-discount taxable base = subtotal + packing (packing is part of value of supply, taxed under GST).
  const r2 = round2;
  const money = (n: number) => round2(n).toFixed(2);
  const getPreDiscountTaxableBase = () => r2(getCartTotal() + getPackingChargeAmount());

  // ── Cascading discount order: milestone → membership/birthday → loyalty → stamp → promo
  const getMilestoneDiscountAmount = () => {
    const pct = getCurrentDiscount();
    if (pct <= 0) return 0;
    return r2(getPreDiscountTaxableBase() * pct / 100);
  };

  const getMembershipDiscountAmount = () => {
    const { percent } = getMembershipDiscountInfo();
    if (percent <= 0) return 0;
    const base = Math.max(0, r2(getPreDiscountTaxableBase() - getMilestoneDiscountAmount()));
    return r2(base * percent / 100);
  };

  const getLoyaltyDiscountAmount = () => {
    if (loyaltyDiscountPercent <= 0) return 0;
    const base = Math.max(0, r2(getPreDiscountTaxableBase() - getMilestoneDiscountAmount() - getMembershipDiscountAmount()));
    return r2(base * loyaltyDiscountPercent / 100);
  };

  const getStampRewardBase = () => getStampRewardMinimumBase({
    preDiscountTaxableBase: getPreDiscountTaxableBase(),
    milestoneDiscount: getMilestoneDiscountAmount(),
    membershipDiscount: getMembershipDiscountAmount(),
    loyaltyDiscount: getLoyaltyDiscountAmount(),
  });

  const isStampRewardEligible = () =>
    !!stampReward && canApplyStampReward({
      earnsRewardThisOrder: stampReward.earnsRewardThisOrder,
      minOrderValue: stampReward.minOrderValue,
      minimumBase: getStampRewardBase(),
    });

  const getStampRewardDiscountAmount = () => {
    if (!stampReward || !isStampRewardEligible()) return 0;
    if (stampReward.rewardType === "free_item") return 0;
    const base = getStampRewardBase();
    if (stampReward.rewardType === "flat") {
      return r2(Math.min(stampReward.rewardValue, base));
    }
    let amt = r2(base * stampReward.rewardValue / 100);
    if (stampReward.rewardMaxDiscount && amt > stampReward.rewardMaxDiscount) {
      amt = r2(stampReward.rewardMaxDiscount);
    }
    return Math.min(amt, base);
  };

  // Promo applies LAST on the already-cascaded base.
  const getPromoDiscountAmount = () => {
    const base = Math.max(0, r2(
      getPreDiscountTaxableBase()
        - getMilestoneDiscountAmount()
        - getMembershipDiscountAmount()
        - getLoyaltyDiscountAmount()
        - getStampRewardDiscountAmount()
    ));
    const automatic = defaultPromotionDiscount(base, defaultPromotion);
    return r2(automatic + (appliedPromoCode ? (base - automatic) * appliedPromoCode.discount_value / 100 : 0));
  };

  const getPromotionLabel = () => [defaultPromotionLabel(defaultPromotion, cs), appliedPromoCode?.code].filter(Boolean).join(" + ") || undefined;

  const getTotalDiscountAmount = () =>
    getMilestoneDiscountAmount() + getMembershipDiscountAmount() + getLoyaltyDiscountAmount() + getStampRewardDiscountAmount() + getPromoDiscountAmount();

  // Net taxable value = preDiscountBase - cascaded discounts (with packing already in base).
  const getNetTaxable = () => Math.max(0, r2(getPreDiscountTaxableBase() - getTotalDiscountAmount()));

  // GST is applied on the net taxable value.
  const getGstAmount = () => {
    const pct = store?.gst_percentage || 0;
    if (pct <= 0) return 0;
    return splitGstFromTaxable(getNetTaxable(), pct).totalGstAmount;
  };

  // Final total: round only the final value to the nearest rupee.
  const getActualTotal = () => r2(getNetTaxable() + getGstAmount());
  const getDiscountedTotal = () => roundOffTotal(getActualTotal(), roundOffEnabled);

  const applyPromoCode = async () => {
    const code = promoCodeInput.trim().toUpperCase();
    if (!code) {
      toast.error("Please enter a promo code");
      return;
    }

    setApplyingPromo(true);
    if (code === DEFAULT_PROMOTION_CODE) {
      toast.error("This promotion is applied automatically");
      setApplyingPromo(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from("medico_promo_codes")
        .select("*")
        .eq("store_id", store!.id)
        .eq("code", code)
        .eq("is_active", true)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        toast.error("Invalid or expired promo code");
        return;
      }

      if (data.min_order_value && getCartTotal() < data.min_order_value) {
        toast.error(`Minimum order of ${cs}${data.min_order_value} required for this code`);
        return;
      }

      setAppliedPromoCode({
        code: data.code,
        discount_value: data.discount_value,
        description: data.description
      });
      setPromoCodeInput("");
      toast.success(`${data.discount_value}% discount applied!`);

      await supabase
        .from("medico_promo_codes")
        .update({ used_count: (data.used_count || 0) + 1 })
        .eq("id", data.id);

    } catch (error) {
      console.error("Error applying promo code:", error);
      toast.error("Failed to apply promo code");
    } finally {
      setApplyingPromo(false);
    }
  };

  const removePromoCode = () => {
    setAppliedPromoCode(null);
    toast.success("Promo code removed");
  };

  const getRecommendedItems = (item: CatalogItem): CatalogItem[] => {
    if (!item.recommended_pairing || item.recommended_pairing.length === 0) return [];
    
    return catalogItems.filter(catalogItem => 
      item.recommended_pairing!.some(pairing => 
        catalogItem.name.toLowerCase().includes(pairing.toLowerCase()) ||
        pairing.toLowerCase().includes(catalogItem.name.toLowerCase())
      )
    ).slice(0, 3);
  };

  const submitOrder = async () => {
    if (!roundOffReady) { toast.error("Billing settings are not ready. Please reconnect and reload."); return; }
    if (orderType === "dine_in" && !customerTableNumber) {
      toast.error("Please select your table");
      return;
    }
    const paidItems = cart.filter((c) => !c.isStampReward);
    if (paidItems.length === 0) {
      toast.error("Your cart is empty");
      return;
    }

    // Re-entry guard: if a submit is already in flight, ignore further calls.
    if (submittingOrderRef.current) {
      return;
    }

    // Validate customer details if required
    if (store?.require_customer_details) {
      if (!catalogCustomerName.trim()) {
        toast.error("Please enter your name");
        return;
      }
      const phoneDigits = catalogCustomerPhone.replace(/[^0-9]/g, '');
      if (!phoneDigits || phoneDigits.length !== 10) {
        toast.error("Please enter a valid 10-digit phone number");
        return;
      }
    }

    // Find the table by table_number to get its ID. If the local cache hasn't
    // hydrated yet (race on first click after a slow load), fall back to a
    // direct DB lookup so the first attempt no longer fails.
    let selectedTable: StoreTable | null = null;
    if (orderType === "dine_in") {
      selectedTable = availableTables.find(t => t.table_number === customerTableNumber) || null;
      if (!selectedTable && store?.id) {
        const { data: tableRow } = await supabase
          .from("medico_store_tables")
          .select("id, table_number, capacity, section, status")
          .eq("store_id", store.id)
          .eq("table_number", customerTableNumber)
          .maybeSingle();
        if (tableRow) {
          selectedTable = tableRow as any;
          setAvailableTables((prev) =>
            prev.some((t) => t.id === tableRow.id) ? prev : [...prev, tableRow as any]
          );
        }
      }
      if (!selectedTable) {
        toast.error("Invalid table selection");
        return;
      }
    }

    setIsSubmitting(true);
    const orderNumber = `DM${Date.now().toString().slice(-8)}`;
    submittingOrderRef.current = orderNumber;
    try {
      const subtotal = getCartTotal();
      const discountAmount = getTotalDiscountAmount();
      const totalAmount = getDiscountedTotal();
      const packingCharge = getPackingChargeAmount();
      const gstAmount = getGstAmount();

      const memInfo = getMembershipDiscountInfo();
      const stampRewardEligible = isStampRewardEligible();
      const discountNotes = [
        getCurrentDiscount() > 0 ? `Milestone: ${getCurrentDiscount()}%` : null,
        appliedPromoCode ? `Promo ${appliedPromoCode.code}: ${appliedPromoCode.discount_value}%` : null,
        loyaltyDiscountPercent > 0 ? `Loyalty: ${loyaltyDiscountPercent}% (${loyaltyVisitCount} visits)` : null,
        memInfo.percent > 0 ? `${memInfo.label}: ${memInfo.percent}%` : null,
        stampRewardEligible ? `Stamp Reward: ${stampReward.rewardLabel}` : null,
      ].filter(Boolean).join(', ');

      const orderHeader = orderType === "takeaway"
        ? `Digital Catalog Order - Takeaway`
        : `Digital Catalog Order - Table ${customerTableNumber}`;

      // Insert with one automatic retry to absorb transient network/cold-start
      // failures that previously made the first attempt fail.
      const insertOrder = async () => {
        return await supabase
          .from("medico_orders")
          .insert({
            store_id: store!.id,
            order_number: orderNumber,
            table_id: selectedTable?.id ?? null,
            order_type: orderType,
            subtotal,
            discount_amount: discountAmount,
            total_amount: totalAmount,
            packing_charge: packingCharge,
            tax_amount: gstAmount,
            status: "pending",
            payment_status: "pending",
            customer_name: catalogCustomerName || null,
            customer_phone: catalogCustomerPhone || null,
            special_instructions: `${orderHeader}${discountNotes ? ` | ${discountNotes}` : ''}`,
            milestone_discount: getMilestoneDiscountAmount() || 0,
            milestone_percent: getCurrentDiscount() || 0,
            membership_discount: getMembershipDiscountAmount() || 0,
            membership_percent: memInfo.percent || 0,
            membership_label: memInfo.percent > 0 ? (memInfo.label || null) : null,
            promo_discount: getPromoDiscountAmount() || 0,
            promo_code: getPromotionLabel() || null,
            stamp_reward_discount: getStampRewardDiscountAmount() || 0,
            stamp_reward_label: stampRewardEligible ? (stampReward?.rewardLabel || null) : null,
          })
          .select()
          .single();
      };

      let { data: order, error: orderError } = await insertOrder();
      if (orderError) {
        // Retry once after a short delay for transient errors
        await new Promise((r) => setTimeout(r, 600));
        const retry = await insertOrder();
        order = retry.data;
        orderError = retry.error;
      }

      if (orderError) throw orderError;

      // Table stays available - no auto-occupy

      // Dedupe cart by cartItemId before insert — final safeguard so the same
      // stamp-reward line (or any duplicate row) can never be persisted twice
      // for the same order, even if state was briefly out of sync.
      const seenCartIds = new Set<string>();
      const dedupedCart = cart.filter((c) => {
        if (seenCartIds.has(c.cartItemId)) return false;
        seenCartIds.add(c.cartItemId);
        return true;
      });

      const orderItems = dedupedCart.map((item) => ({
        order_id: order.id,
        catalog_item_id: item.id,
        item_name: item.isStampReward
          ? `🎁 ${cleanName(item.name)} (Stamp Reward)`
          : cleanName(item.name),
        quantity: item.quantity,
        unit_price: item.isStampReward ? 0 : item.price,
        total_price: getItemTotal(item),
        modifiers: item.selectedModifiers.length > 0
          ? item.selectedModifiers.map(m => ({ name: m.name, price: m.price }))
          : null,
        special_instructions: item.specialInstructions || null
      }));

      const { error: itemsError } = await supabase.from("medico_order_items").insert(orderItems);
      if (itemsError) throw itemsError;

      setLastOrderNumber(orderNumber);
      setLastOrderTotal(totalAmount);
      setCart([]);
      if (!tableFromUrl) setCustomerTableNumber("");
      setIsCartOpen(false);
      setShowOrderConfirmation(true);
    } catch (error) {
      console.error("Order error:", error);
      toast.error("Failed to place order. Please try again.");
    } finally {
      setIsSubmitting(false);
      submittingOrderRef.current = null;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-5 h-5 border-2 border-primary/30 border-t-primary rounded-full" />
      </div>
    );
  }

  if (notFound || !store) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <div className="bg-card/80 backdrop-blur-md rounded-xl border border-border max-w-sm w-full p-6 text-center glow-border">
          <Search className="h-6 w-6 text-muted-foreground mx-auto mb-3" />
          <h2 className="text-sm font-medium text-foreground mb-1">Catalog Not Found</h2>
          <p className="text-xs text-muted-foreground">This catalog link is invalid.</p>
        </div>
      </div>
    );
  }

  const isComic = store.catalog_theme === 'comic';
  const isMinimal = store.catalog_theme === 'minimal';
  const isElegant = store.catalog_theme === 'elegant';
  const isCoffee = store.catalog_theme === 'coffee';
  const isCloud = store.catalog_theme === 'cloud';
  
  const isFresh = store.catalog_theme === 'fresh';
  const isSwapped = store.catalog_colors_swapped || false;
  const isDefault = !isComic && !isMinimal && !isElegant && !isCoffee && !isFresh && !isCloud;

  // Comic swapped color palette
  const comicBg = isSwapped ? '#FFF5E6' : '#FFF9C4';
  const comicBorder = isSwapped ? '#3a1a24' : '#000';
  const comicYellow = isSwapped ? '#f0ae3a' : '#FFD600';
  const comicPrimary = isSwapped ? '#812d48' : '#FF1744';

  return (
    <MenuAccessGate
      accessType={store.catalog_access_type}
      storeLatitude={store.latitude}
      storeLongitude={store.longitude}
      accessRadius={store.catalog_access_radius}
      storeName={store.name}
      catalogOpenTime={store.catalog_open_time}
      catalogCloseTime={store.catalog_close_time}
    >
    <div
      className={`min-h-screen pb-28 ${isElegant ? (isSwapped ? 'elegant-floral-bg-swapped' : 'elegant-floral-bg') : ''} ${isCoffee ? (isSwapped ? 'coffee-grain-bg coffee-grain-bg-swapped' : 'coffee-grain-bg') : ''}`}
      style={{
        backgroundColor: isComic ? comicBg : isMinimal ? (isSwapped ? '#111111' : '#FFFFFF') : isElegant ? (isSwapped ? '#8B7332' : '#FFFDF7') : isCoffee ? (isSwapped ? '#5e2c1e' : '#d9bd9c') : isFresh ? (isSwapped ? '#fff6d5' : '#134230') : isCloud ? (isSwapped ? '#E8F4FD' : '#F5F0E8') : isSwapped ? '#FFFFFF' : (store.catalog_bg_color || '#001635'),
      }}
    >
      {/* Background effects - only for default theme */}
      {!isComic && !isMinimal && !isElegant && !isCoffee && !isFresh && !isCloud && (
        <div className="fixed inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-48 md:w-96 h-48 md:h-96 rounded-full blur-3xl animate-pulse-slow" style={{ backgroundColor: store.catalog_primary_color ? `${store.catalog_primary_color}12` : '#01a0a612' }} />
          <div className="absolute bottom-1/4 right-1/4 w-48 md:w-96 h-48 md:h-96 rounded-full blur-3xl animate-pulse-slow" style={{ backgroundColor: store.catalog_primary_color ? `${store.catalog_primary_color}12` : '#01a0a612', animationDelay: "1.5s" }} />
        </div>
      )}

      {/* Comic background pattern */}
      {isComic && (
        <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-[0.03]" style={{
          backgroundImage: `radial-gradient(circle, ${comicBorder} 1px, transparent 1px)`,
          backgroundSize: '8px 8px',
        }} />
      )}

      {/* Main Container - Full width */}
      <div className="w-full">
        {/* Header */}
        <div className="relative z-10">
          {isComic ? (
            <ComicMenuHeader store={store} swapped={isSwapped} />
          ) : isMinimal ? (
            <MinimalMenuHeader store={store} swapped={isSwapped} />
          ) : isElegant ? (
            <ElegantMenuHeader store={store} swapped={isSwapped} />
          ) : isCoffee ? (
            <CoffeeMenuHeader store={store} swapped={isSwapped} />
          ) : isFresh ? (
            <FreshMenuHeader store={store} swapped={isSwapped} />
          ) : isCloud ? (
            <CloudMenuHeader store={store} swapped={isSwapped} />
          ) : (
            <MenuHeader store={store} catalogPrimaryColor={store.catalog_primary_color} catalogBgColor={store.catalog_bg_color} />
          )}
        </div>

        {/* Search & Filters - Sticky */}
        <div className="relative z-10">
          {isComic ? (
            <ComicSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
            />
          ) : isMinimal ? (
            <MinimalSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
            />
          ) : isElegant ? (
            <ElegantSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
            />
          ) : isCoffee ? (
            <CoffeeSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
            />
          ) : isFresh ? (
            <FreshSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
             />
           ) : isCloud ? (
            <CloudSearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              swapped={isSwapped}
            />
           ) : (
            <SearchAndFilters
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              vegFilter={vegFilter}
              onVegFilterChange={setVegFilter}
              categories={categories}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              catalogBgColor={store?.catalog_bg_color}
            />
          )}
        </div>

        {/* Catalog Items Grid */}
        <div className="relative z-10 px-3 md:px-8 lg:px-12 py-4 md:py-6">
        {filteredItems.length === 0 ? (
          <div className="text-center py-10">
            <Search className="h-5 w-5 text-muted-foreground mx-auto mb-2" />
            <p className="text-xs text-muted-foreground">No items found</p>
          </div>
        ) : (
          <div className="space-y-3">
            {Object.entries(itemsByCategory).map(([catId, { name, items }]) => (
              <div key={catId}>
                {/* Category Header */}
                <div className="flex items-center gap-2 mb-3 md:mb-4">
                  {isComic ? (
                    <>
                      <h2
                        className="text-base md:text-lg lg:text-xl font-bold uppercase"
                        style={{ fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: isSwapped ? '#2a0f16' : '#000' }}
                      >
                        {name}
                      </h2>
                      <div className="flex-1 h-0.5" style={{ backgroundColor: comicBorder }} />
                      <span
                        className="text-xs font-bold px-2 py-0.5"
                        style={{
                          backgroundColor: comicYellow,
                          border: `2px solid ${comicBorder}`,
                          borderRadius: '8px',
                          fontFamily: "'Bangers', cursive",
                          color: isSwapped ? '#2a0f16' : '#000',
                        }}
                      >
                        {items.length}
                      </span>
                    </>
                  ) : isMinimal ? (
                    <>
                      <h2 className="text-xs md:text-sm font-medium uppercase tracking-[0.15em]" style={{ color: isSwapped ? '#FFFFFF' : '#111111' }}>
                        {name}
                      </h2>
                      <div className="flex-1 h-px" style={{ backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' }} />
                      <span className="text-[10px]" style={{ color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' }}>{items.length}</span>
                    </>
                  ) : isElegant ? (
                    <>
                      <h2 className="text-sm md:text-base font-normal tracking-[0.12em] uppercase" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: '#8B7332' }}>
                        {name}
                      </h2>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(212, 175, 55, 0.25)' }} />
                      <span className="text-[10px]" style={{ color: '#B8962E', fontFamily: "'Cormorant Garamond', Georgia, serif" }}>{items.length}</span>
                    </>
                  ) : isCoffee ? (
                    <>
                      <h2 className="text-sm md:text-base font-bold tracking-wide" style={{ fontFamily: "'Playfair Display', Georgia, serif", color: '#703424' }}>
                        {name}
                      </h2>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(112, 52, 36, 0.2)' }} />
                      <span className="text-[10px] font-semibold" style={{ color: 'rgba(112, 52, 36, 0.5)', fontFamily: "'Cormorant Garamond', Georgia, serif" }}>{items.length}</span>
                    </>
                  ) : isFresh ? (
                    <>
                      <h2 className="text-xs md:text-sm font-medium uppercase tracking-[0.12em]" style={{ color: '#fff6d5' }}>
                        {name}
                      </h2>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(217,207,168,0.2)' }} />
                      <span className="text-[10px]" style={{ color: 'rgba(217,207,168,0.5)' }}>{items.length}</span>
                    </>
                  ) : isCloud ? (
                    <>
                      <h2 className="text-xs md:text-sm font-bold tracking-wide" style={{ fontFamily: "'Quicksand', sans-serif", color: isSwapped ? '#4A6B82' : '#5A4E3C' }}>
                        {name}
                      </h2>
                      <div className="flex-1 h-px" style={{ backgroundColor: 'rgba(124,185,232,0.25)' }} />
                      <span className="text-[10px] font-semibold" style={{ color: '#7CB9E8' }}>{items.length}</span>
                    </>
                  ) : (
                    <>
                      <h2 className="text-sm md:text-base lg:text-lg font-semibold text-foreground">
                        {name}
                      </h2>
                      <div className="flex-1 h-px bg-border" />
                      <span className="text-[10px] md:text-xs text-muted-foreground">{items.length} items</span>
                    </>
                  )}
                </div>
                
                {/* Items Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3 md:gap-4">
                  {items.map((item) => {
                    const itemMods = getItemModifiers(item.id);
                    const recommendedItems = getRecommendedItems(item);
                    const itemDedupeKey = getCatalogItemDedupeKey(item);
                    const cartItemsForThis = cart.filter(c => !c.isStampReward && getCatalogItemDedupeKey(c) === itemDedupeKey);
                    const totalQuantity = cartItemsForThis.reduce((sum, c) => sum + c.quantity, 0);
                    
                    return isComic ? (
                      <ComicMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : isMinimal ? (
                      <MinimalMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : isElegant ? (
                      <ElegantMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : isCoffee ? (
                      <CoffeeMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : isFresh ? (
                      <FreshMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : isCloud ? (
                      <CloudMenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                        index={items.indexOf(item)}
                        swapped={isSwapped}
                      />
                    ) : (
                      <MenuItemCard
                        currencySymbol={cs}
                        key={item.id}
                        item={item}
                        modifiers={itemMods}
                        totalQuantity={totalQuantity}
                        recommendedItems={recommendedItems}
                        onAddToCart={openCustomizeDialog}
                        onAddRecommended={openCustomizeDialog}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      </div>

      {/* Customization Dialog */}
      <Dialog open={!!customizeItem} onOpenChange={() => setCustomizeItem(null)}>
         <DialogContent
          className={`w-[calc(100%-2rem)] max-w-sm sm:max-w-md p-0 overflow-hidden ${isComic ? '' : isMinimal ? 'rounded-2xl' : isFresh ? 'rounded-2xl border-0' : isElegant ? 'rounded border-0' : isCoffee ? 'rounded-xl border-0' : isCloud ? 'rounded-2xl border-0' : 'rounded-2xl border-white/10'}`}
          style={isComic ? {
            backgroundColor: isSwapped ? '#FFFBF0' : '#FFFDE7',
            border: `3px solid ${comicBorder}`,
            borderRadius: '16px',
            boxShadow: `6px 6px 0px ${comicBorder}`,
          } : isElegant ? { backgroundColor: isSwapped ? '#8B7332' : '#FFFDF7', border: `1px solid ${isSwapped ? 'rgba(255,253,247,0.3)' : 'rgba(212, 175, 55, 0.3)'}` } : isCoffee ? { backgroundColor: isSwapped ? '#5e2c1e' : '#ddc4a6', border: `1px solid ${isSwapped ? 'rgba(217,189,156,0.3)' : 'rgba(112, 52, 36, 0.3)'}` } : isMinimal ? { backgroundColor: isSwapped ? '#111111' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isFresh ? { backgroundColor: isSwapped ? '#fff6d5' : '#134230', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.2)' : 'rgba(255,246,213,0.2)'}` } : isCloud ? { backgroundColor: isSwapped ? '#E8F4FD' : '#F5F0E8', border: '1px solid rgba(124,185,232,0.2)' } : { backgroundColor: isSwapped ? '#FFFFFF' : '#001635', border: isSwapped ? '1px solid rgba(0,0,0,0.06)' : 'none' }}
        >
          <div
            className={`p-4 ${isComic ? '' : isMinimal ? 'border-b' : isElegant ? '' : 'border-b'}`}
            style={isComic ? {
              backgroundColor: comicYellow,
              borderBottom: `3px solid ${comicBorder}`,
            } : isElegant ? { backgroundColor: isSwapped ? 'rgba(255,253,247,0.1)' : '#FFF9EE', borderBottom: `1px solid ${isSwapped ? 'rgba(255,253,247,0.15)' : 'rgba(212, 175, 55, 0.2)'}` } : isCoffee ? { backgroundColor: isSwapped ? 'rgba(217,189,156,0.1)' : '#703424', borderBottom: `1px solid ${isSwapped ? 'rgba(217,189,156,0.2)' : 'rgba(221, 196, 166, 0.3)'}` } : isMinimal ? { backgroundColor: isSwapped ? '#1a1a1a' : '#FAFAFA', borderColor: isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.1)', borderBottom: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` } : isCloud ? { backgroundColor: isSwapped ? '#dbedf7' : '#faf5ed', borderBottom: '1px solid rgba(124,185,232,0.25)' } : { backgroundColor: isSwapped ? '#F3F4F6' : 'rgba(0, 22, 53, 0.9)', borderColor: isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)' }}
          >
            <DialogHeader>
              <DialogTitle
                className={`text-sm font-medium flex items-center gap-2`}
                style={isComic ? { fontFamily: "'Bangers', cursive", fontSize: '18px', letterSpacing: '1px', color: isSwapped ? '#3a1a24' : '#000' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332' } : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#ddc4a6' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    customizeItem?.is_vegetarian ? "bg-green-500" : "bg-red-500"
                  }`}
                />
                {customizeItem ? cleanName(customizeItem.name) : ''}
              </DialogTitle>
            </DialogHeader>
          </div>
          
          {customizeItem && (
            <div className="p-4 space-y-4">
              <div className="flex items-center justify-between pb-3"
                style={isComic ? { borderBottom: `2px solid ${comicBorder}` } : isMinimal ? { borderBottom: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { borderBottom: `1px solid ${isSwapped ? 'rgba(255,253,247,0.15)' : 'rgba(212, 175, 55, 0.15)'}` } : isCoffee ? { borderBottom: `1px solid ${isSwapped ? 'rgba(217,189,156,0.2)' : 'rgba(112, 52, 36, 0.2)'}` } : isFresh ? { borderBottom: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}` } : isCloud ? { borderBottom: '1px solid rgba(124,185,232,0.15)' } : { borderBottom: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'}` }}
              >
                <span className="text-xs"
                  style={isComic ? { fontFamily: 'Comic Sans MS, cursive', color: `${isSwapped ? '#3a1a24' : '#000'}99` } : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)' } : isElegant ? { color: isSwapped ? 'rgba(255,253,247,0.5)' : 'rgba(0,0,0,0.4)', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: isSwapped ? 'rgba(217,189,156,0.5)' : 'rgba(112, 52, 36, 0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                >Base Price</span>
                <span
                  className="text-base font-semibold"
                  style={isComic ? { fontFamily: "'Bangers', cursive", fontSize: '20px', color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332' } : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif", fontWeight: 700 } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                >
                  {cs}{customizeItem.price}
                </span>
              </div>
              
              {getItemModifiers(customizeItem.id).length > 0 && (
                <div>
                  <h4
                    className="text-xs font-medium mb-2 uppercase tracking-wide"
                    style={isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Cormorant Garamond', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332', fontWeight: 600, letterSpacing: '0.1em' } : isCoffee ? { fontFamily: "'Cormorant Garamond', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                  >
                    Customize
                  </h4>
                  <div className="space-y-2">
                    {getItemModifiers(customizeItem.id).map(mod => (
                      <label
                        key={mod.id}
                        className="flex items-center justify-between p-3 cursor-pointer transition-all rounded-xl"
                        style={isComic ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? '#E3F2FD' : '#FFF',
                          border: `2px solid ${selectedModifiers.some(m => m.id === mod.id) ? '#2979FF' : comicBorder}`,
                          borderRadius: '10px',
                          boxShadow: selectedModifiers.some(m => m.id === mod.id) ? `2px 2px 0px ${comicBorder}` : `1px 1px 0px ${comicBorder}`,
                        } : isMinimal ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(255,255,255,0.1)' : '#F3F4F6') : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(255,255,255,0.3)' : '#111111') : (isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)')}`,
                        } : isElegant ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(255,253,247,0.1)' : 'rgba(212, 175, 55, 0.1)') : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(255,253,247,0.4)' : '#D4AF37') : (isSwapped ? 'rgba(255,253,247,0.2)' : 'rgba(212, 175, 55, 0.2)')}`,
                          borderRadius: '4px',
                        } : isCoffee ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(217,189,156,0.15)' : 'rgba(112, 52, 36, 0.15)') : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(217,189,156,0.5)' : 'rgba(112, 52, 36, 0.5)') : (isSwapped ? 'rgba(217,189,156,0.2)' : 'rgba(112, 52, 36, 0.2)')}`,
                        } : isFresh ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)') : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(19,66,48,0.3)' : 'rgba(255,246,213,0.3)') : (isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)')}`,
                        } : isCloud ? {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? 'rgba(124,185,232,0.12)' : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? 'rgba(124,185,232,0.4)' : 'rgba(124,185,232,0.15)'}`,
                          borderRadius: '12px',
                        } : {
                          backgroundColor: selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(0,0,0,0.04)' : 'rgba(0, 58, 119,0.1)') : 'transparent',
                          border: `1px solid ${selectedModifiers.some(m => m.id === mod.id) ? (isSwapped ? 'rgba(0,0,0,0.15)' : 'rgba(0, 58, 119,0.3)') : (isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)')}`,
                        }}
                      >
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={selectedModifiers.some(m => m.id === mod.id)}
                            onCheckedChange={() => toggleModifier(mod)}
                            className="w-4 h-4"
                          />
                          <span className="text-xs"
                            style={isComic ? { fontFamily: 'Comic Sans MS, cursive', fontWeight: 700, color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { color: isSwapped ? '#FFFDF7' : '#2D2A24', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                          >{mod.name}</span>
                        </div>
                        <span className="text-xs font-medium"
                          style={isComic ? { color: `${isSwapped ? '#3a1a24' : '#000'}99` } : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { color: isSwapped ? 'rgba(255,253,247,0.6)' : '#B8962E', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: isSwapped ? 'rgba(217,189,156,0.5)' : 'rgba(112, 52, 36, 0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                        >+{cs}{mod.price}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Special Instructions */}
              <div>
                  <h4
                    className="text-xs font-medium mb-2 uppercase tracking-wide"
                    style={isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Cormorant Garamond', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332', fontWeight: 600, letterSpacing: '0.1em' } : isCoffee ? { fontFamily: "'Cormorant Garamond', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                >
                  Special Instructions
                </h4>
                <textarea
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="e.g., Extra spicy, No onions..."
                  className="w-full p-3 text-xs resize-none focus:outline-none rounded-xl"
                  style={isComic ? {
                    backgroundColor: '#FFF',
                    border: `2px solid ${comicBorder}`,
                    borderRadius: '10px',
                    fontFamily: 'Comic Sans MS, cursive',
                    color: isSwapped ? '#3a1a24' : '#000',
                  } : isMinimal ? {
                    backgroundColor: isSwapped ? 'rgba(255,255,255,0.05)' : '#F9FAFB',
                    border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`,
                    color: isSwapped ? '#FFFFFF' : '#111111',
                  } : isElegant ? {
                    backgroundColor: isSwapped ? 'rgba(255,253,247,0.08)' : 'rgba(212, 175, 55, 0.05)',
                    border: `1px solid ${isSwapped ? 'rgba(255,253,247,0.2)' : 'rgba(212, 175, 55, 0.2)'}`,
                    color: isSwapped ? '#FFFDF7' : '#2D2A24',
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                    borderRadius: '4px',
                  } : isCoffee ? {
                    backgroundColor: isSwapped ? 'rgba(217,189,156,0.1)' : 'rgba(112, 52, 36, 0.1)',
                    border: `1px solid ${isSwapped ? 'rgba(217,189,156,0.2)' : 'rgba(112, 52, 36, 0.2)'}`,
                    color: isSwapped ? '#d9bd9c' : '#703424',
                  } : isFresh ? {
                    backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)',
                    border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.12)' : 'rgba(255,246,213,0.12)'}`,
                    color: isSwapped ? '#134230' : '#fff6d5',
                  } : isCloud ? {
                    backgroundColor: 'rgba(124,185,232,0.06)',
                    border: '1px solid rgba(124,185,232,0.15)',
                    color: isSwapped ? '#4A6B82' : '#5A4E3C',
                    fontFamily: "'Quicksand', sans-serif",
                    borderRadius: '12px',
                  } : {
                    backgroundColor: isSwapped ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)',
                    border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'}`,
                    color: isSwapped ? '#111111' : '#FFFFFF',
                  }}
                  rows={2}
                />
              </div>
              
              <div className="pt-3"
                style={isComic ? { borderTop: `2px solid ${comicBorder}` } : isMinimal ? { borderTop: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { borderTop: `1px solid ${isSwapped ? 'rgba(255,253,247,0.15)' : 'rgba(212, 175, 55, 0.15)'}` } : isCoffee ? { borderTop: `1px solid ${isSwapped ? 'rgba(217,189,156,0.2)' : 'rgba(112, 52, 36, 0.2)'}` } : isFresh ? { borderTop: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}` } : isCloud ? { borderTop: '1px solid rgba(124,185,232,0.15)' } : { borderTop: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'}` }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium"
                    style={isComic ? { color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { color: isSwapped ? '#FFFDF7' : '#2D2A24', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                  >Total</span>
                  <span
                    className="text-lg font-semibold"
                    style={isComic ? { fontFamily: "'Bangers', cursive", fontSize: '22px', color: isSwapped ? '#3a1a24' : '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332' } : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif", fontWeight: 700 } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                  >
                    {cs}{customizeItem.price + selectedModifiers.reduce((sum, m) => sum + m.price, 0)}
                  </span>
                </div>
                <Button
                  onClick={confirmAddToCart}
                  className="w-full h-10 text-xs font-medium tracking-wide uppercase"
                  style={isComic ? {
                    backgroundColor: '#00E676',
                    color: isSwapped ? '#3a1a24' : '#000',
                    border: `2px solid ${comicBorder}`,
                    borderRadius: '12px',
                    boxShadow: `3px 3px 0px ${comicBorder}`,
                    fontFamily: "'Bangers', cursive",
                    letterSpacing: '2px',
                    fontSize: '14px',
                  } : isMinimal ? {
                    backgroundColor: isSwapped ? '#FFFFFF' : '#111111',
                    color: isSwapped ? '#111111' : '#FFFFFF',
                    borderRadius: '9999px',
                  } : isElegant ? {
                    backgroundColor: '#D4AF37',
                    color: '#FFFFFF',
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                    fontWeight: 700,
                    borderRadius: '4px',
                    letterSpacing: '0.1em',
                  } : isCoffee ? {
                    backgroundColor: isSwapped ? '#d9bd9c' : '#703424',
                    color: isSwapped ? '#5e2c1e' : '#ddc4a6',
                    fontFamily: "'Cormorant Garamond', Georgia, serif",
                    fontWeight: 700,
                    borderRadius: '12px',
                  } : isFresh ? {
                    backgroundColor: isSwapped ? '#134230' : '#fff6d5',
                    color: isSwapped ? '#fff6d5' : '#134230',
                    borderRadius: '9999px',
                  } : isCloud ? {
                    backgroundColor: '#7CB9E8',
                    color: '#FFFFFF',
                    fontFamily: "'Quicksand', sans-serif",
                    fontWeight: 700,
                    borderRadius: '12px',
                  } : {
                    backgroundColor: isSwapped ? SOFTWARE_PRIMARY_COLOR : SOFTWARE_PRIMARY_COLOR,
                    color: '#FFFFFF',
                    borderRadius: '12px',
                  }}
                >
                  {isComic ? 'ADD TO CART!' : isElegant ? 'Add to Selection' : isCoffee ? 'Add to Order' : 'Add to Cart'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Floating Cart */}
      {isComic ? (
        <ComicFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : isMinimal ? (
        <MinimalFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : isElegant ? (
        <ElegantFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : isCoffee ? (
        <CoffeeFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : isFresh ? (
        <FreshFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : isCloud ? (
        <CloudFloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
          swapped={isSwapped}
        />
      ) : (
        <FloatingCart
                        currencySymbol={cs}
          cartCount={getCartCount()}
          cartTotal={getCartTotal()}
          discountedTotal={getDiscountedTotal()}
          currentDiscount={getCurrentDiscount()}
          totalDiscountAmount={getTotalDiscountAmount()}
          loyaltyDiscountPercent={loyaltyDiscountPercent}
          appliedPromoCode={appliedPromoCode}
          nextMilestone={getNextMilestone()}
          hasDiscountMilestones={discountMilestones.length > 0}
          onOpenCart={() => setIsCartOpen(true)}
        />
      )}

      {/* Cart Sheet */}
      <Sheet open={isCartOpen} onOpenChange={setIsCartOpen}>
         <SheetContent
          side="bottom"
          className={`h-[85dvh] md:h-[90dvh] md:max-w-2xl md:mx-auto p-0 flex flex-col ${isComic ? '' : isMinimal ? 'md:rounded-t-2xl' : isFresh ? 'md:rounded-t-2xl' : isElegant ? 'md:rounded-t border-0' : isCoffee ? 'md:rounded-t-xl border-0' : isCloud ? 'md:rounded-t-2xl border-0' : 'md:rounded-t-2xl border-white/10'}`}
          style={isComic ? {
            backgroundColor: '#FFFDE7',
            border: '3px solid #000',
            borderBottom: 'none',
            borderRadius: '16px 16px 0 0',
          } : isElegant ? { backgroundColor: '#FFFDF7', border: '1px solid rgba(212, 175, 55, 0.3)', borderBottom: 'none' } : isCoffee ? { backgroundColor: '#ddc4a6', border: '1px solid rgba(112, 52, 36, 0.3)', borderBottom: 'none' } : isMinimal ? { backgroundColor: isSwapped ? '#111111' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`, borderBottom: 'none' } : isFresh ? { backgroundColor: isSwapped ? '#fff6d5' : '#134230', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.2)' : 'rgba(255,246,213,0.2)'}`, borderBottom: 'none' } : isCloud ? { backgroundColor: isSwapped ? '#E8F4FD' : '#F5F0E8', border: '1px solid rgba(124,185,232,0.2)', borderBottom: 'none' } : isDefault ? { backgroundColor: isSwapped ? '#FFFFFF' : '#001635', border: isSwapped ? '1px solid rgba(0,0,0,0.06)' : 'none', borderBottom: 'none' } : { backgroundColor: '#001635' }}
        >
          <div
            className="p-3"
            style={isComic ? {
              backgroundColor: '#FFD600',
              borderBottom: '3px solid #000',
            } : isMinimal ? { backgroundColor: isSwapped ? '#1a1a1a' : '#FAFAFA', borderBottom: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { backgroundColor: '#FFF9EE', borderBottom: '1px solid rgba(212, 175, 55, 0.2)' } : isCoffee ? { backgroundColor: '#703424', borderBottom: '1px solid rgba(221, 196, 166, 0.3)' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.1)', borderBottom: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` } : isCloud ? { backgroundColor: isSwapped ? '#dbedf7' : '#faf5ed', borderBottom: '1px solid rgba(124,185,232,0.25)' } : { backgroundColor: isSwapped ? '#F3F4F6' : 'rgba(0, 22, 53, 0.95)', borderBottom: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'}` }}
          >
            <SheetHeader className="text-left">
              <SheetTitle
                className="text-sm font-medium flex items-center gap-2"
                style={isComic ? { fontFamily: "'Bangers', cursive", fontSize: '18px', letterSpacing: '1px', color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#8B7332' } : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#ddc4a6' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
              >
                <ShoppingCart className="h-4 w-4" style={isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { color: '#D4AF37' } : isCoffee ? { color: '#ddc4a6' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: '#7CB9E8' } : { color: isSwapped ? '#111111' : '#FFFFFF' }} />
                {isComic ? 'YOUR ORDER!' : isElegant ? 'Your Selection' : isCoffee ? 'Your Order' : 'Your Order'}
                <span
                  className="px-2 py-0.5 text-[10px] rounded-full font-medium"
                  style={isComic ? {
                    backgroundColor: '#FF1744',
                    color: '#FFF',
                    border: '2px solid #000',
                    borderRadius: '8px',
                    fontFamily: "'Bangers', cursive",
                  } : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.15)' : '#F3F4F6', color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.1)', color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { backgroundColor: 'rgba(221,196,166,0.2)', color: '#ddc4a6' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.15)', color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.15)', color: '#7CB9E8', fontFamily: "'Quicksand', sans-serif" } : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)', color: isSwapped ? '#111111' : '#FFFFFF' }}
                >
                  {getCartCount()} items
                </span>
              </SheetTitle>
            </SheetHeader>
          </div>
          
          <div className="shrink-0 max-h-[24dvh] md:max-h-[34dvh] overflow-y-auto p-3">
            {/* Cart Items */}
            {cart.map((item) => (
              <div
                key={item.cartItemId}
                className="py-2.5 last:border-0"
                style={isComic ? { borderBottom: '2px solid #000' } : isMinimal ? { borderBottom: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { borderBottom: '1px solid rgba(212, 175, 55, 0.1)' } : isCoffee ? { borderBottom: '1px solid rgba(112, 52, 36, 0.15)' } : isFresh ? { borderBottom: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}` } : isCloud ? { borderBottom: '1px solid rgba(124,185,232,0.15)' } : { borderBottom: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}` }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          item.is_vegetarian ? "bg-green-500" : "bg-red-500"
                        }`}
                      />
                      <span className="text-xs font-medium"
                        style={isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '0.5px', color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#2D2A24' } : isCoffee ? { color: '#38220F' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                      >{cleanName(item.name)}</span>
                    </div>
                    {item.selectedModifiers.length > 0 && (
                      <p className="text-[10px] mt-0.5 ml-3.5"
                        style={isComic ? { fontFamily: 'Comic Sans MS, cursive', color: 'rgba(0,0,0,0.5)' } : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { color: 'rgba(0,0,0,0.35)', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: 'rgba(56,34,15,0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)' } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                      >
                        + {item.selectedModifiers.map(m => m.name).join(", ")}
                      </p>
                    )}
                    {item.specialInstructions && (
                      <p className="text-[10px] mt-0.5 ml-3.5 italic"
                        style={isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { color: 'rgba(0,0,0,0.35)' } : isCoffee ? { color: 'rgba(56,34,15,0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)' } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                      >
                        "{item.specialInstructions}"
                      </p>
                    )}
                    <p className="text-[10px] mt-0.5 ml-3.5"
                      style={isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { color: 'rgba(0,0,0,0.35)' } : isCoffee ? { color: 'rgba(56,34,15,0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)' } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                    >
                      {cs}{item.price + item.selectedModifiers.reduce((s, m) => s + m.price, 0)} each
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-0.5 rounded-xl p-0.5"
                      style={isComic ? { border: '2px solid #000', borderRadius: '10px', backgroundColor: '#FFD600' } : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : '#F3F4F6', borderRadius: '10px' } : isElegant ? { border: '1px solid rgba(212, 175, 55, 0.3)', borderRadius: '4px' } : isCoffee ? { backgroundColor: 'rgba(112,52,36,0.1)', border: '1px solid rgba(112,52,36,0.2)', borderRadius: '10px' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, borderRadius: '10px' } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.1)', border: '1px solid rgba(124,185,232,0.2)', borderRadius: '12px' } : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.04)' : 'rgba(255,255,255,0.08)', border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.12)'}`, borderRadius: '10px' }}
                    >
                      <button
                        onClick={() => updateQuantity(item.cartItemId, -1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                        style={isComic ? { border: '1px solid #000', backgroundColor: '#FFF', color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111', backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : '#FFFFFF' } : isElegant ? { color: '#D4AF37', borderRadius: '2px' } : isCoffee ? { color: '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: '#7CB9E8' } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-6 text-center text-xs font-medium"
                        style={isComic ? { fontFamily: "'Bangers', cursive", color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { color: '#2D2A24', fontFamily: "'Playfair Display', Georgia, serif" } : isCoffee ? { color: '#38220F' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                      >{item.quantity}</span>
                      <button
                        onClick={() => updateQuantity(item.cartItemId, 1)}
                        className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors"
                        style={isComic ? { border: '1px solid #000', backgroundColor: '#FFF', color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111', backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : '#FFFFFF' } : isElegant ? { color: '#D4AF37', borderRadius: '2px' } : isCoffee ? { color: '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: '#7CB9E8' } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="text-xs font-semibold w-14 text-right"
                      style={isComic ? { fontFamily: "'Bangers', cursive", color: '#000' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#8B7332' } : isCoffee ? { color: '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                    >
                      {item.isStampReward ? '🎁 FREE' : `${cs}${getItemTotal(item)}`}
                    </span>
                  </div>
                </div>
              </div>
            ))}

            {/* Random Items Suggestions */}
            {(() => {
              const cartItemIds = cart.map(c => c.id);
              const suggestedItems = catalogItems
                .filter(item => !cartItemIds.includes(item.id) && item.is_available)
                .sort(() => Math.random() - 0.5)
                .slice(0, 4);
              
              if (suggestedItems.length === 0) return null;
              
              return (
                <div className="mt-3 pt-3"
                  style={isComic ? { borderTop: '2px solid #000' } : isMinimal ? { borderTop: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { borderTop: '1px solid rgba(212, 175, 55, 0.15)' } : isCoffee ? { borderTop: '1px solid rgba(112, 52, 36, 0.2)' } : isFresh ? { borderTop: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}` } : isCloud ? { borderTop: '1px solid rgba(124,185,232,0.15)' } : { borderTop: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}` }}
                >
                   <h4 className="text-[10px] font-medium mb-2 uppercase tracking-wide"
                    style={isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: '#000' } : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { fontFamily: "'Cormorant Garamond', Georgia, serif", color: '#B8962E' } : isCoffee ? { color: 'rgba(112, 52, 36, 0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                  >You might also like</h4>
                  <div className="flex gap-2 overflow-x-auto pb-2">
                    {suggestedItems.map(item => (
                      <div
                        key={item.id}
                        className="flex-shrink-0 w-28 rounded-lg p-2"
                        style={isComic ? { backgroundColor: '#FFF', border: '2px solid #000', borderRadius: '10px', boxShadow: '2px 2px 0px #000' } : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.05)' : '#F9FAFB', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.05)', border: '1px solid rgba(212, 175, 55, 0.15)', borderRadius: '4px' } : isCoffee ? { backgroundColor: 'rgba(112, 52, 36, 0.1)', border: '1px solid rgba(112, 52, 36, 0.15)', borderRadius: '8px' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.12)' : 'rgba(255,246,213,0.12)'}`, borderRadius: '10px' } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.08)', border: '1px solid rgba(124,185,232,0.15)', borderRadius: '12px' } : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)', border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)'}`, borderRadius: '8px' }}
                      >
                        <div className="flex items-center gap-1 mb-1">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.is_vegetarian ? "bg-green-500" : "bg-red-500"
                            }`}
                          />
                          <span className="text-[9px] font-medium truncate"
                            style={isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { color: '#2D2A24', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
                          >{cleanName(item.name)}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[9px]"
                            style={isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.35)' } : isElegant ? { color: '#B8962E' } : isCoffee ? { color: 'rgba(112, 52, 36, 0.5)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' } : isCloud ? { color: 'rgba(90,78,60,0.5)' } : { color: isSwapped ? 'rgba(0,0,0,0.4)' : 'rgba(255,255,255,0.5)' }}
                          >{cs}{item.price}</span>
                          <button
                            onClick={() => openCustomizeDialog(item)}
                            className="w-5 h-5 rounded-md flex items-center justify-center transition-colors"
                            style={isComic ? { backgroundColor: '#FFD600', color: '#000' } : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : '#E5E7EB', color: isSwapped ? '#FFFFFF' : '#6B7280' } : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.15)', color: '#D4AF37', borderRadius: '2px' } : isCoffee ? { backgroundColor: 'rgba(112, 52, 36, 0.2)', color: '#703424' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)', color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.15)', color: '#7CB9E8' } : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)', color: isSwapped ? SOFTWARE_PRIMARY_COLOR : SOFTWARE_PRIMARY_COLOR }}
                          >
                            <Plus className="h-2.5 w-2.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Bottom Section - Slim */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 overscroll-contain"
            style={
              isComic ? { backgroundColor: '#FFFDE7', borderTop: '3px solid #000' }
              : isMinimal ? { backgroundColor: isSwapped ? '#1a1a1a' : '#F9FAFB', borderTop: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` }
              : isElegant ? { backgroundColor: '#FFF9EE', borderTop: '1px solid rgba(212, 175, 55, 0.2)' }
              : isCoffee ? { backgroundColor: isSwapped ? '#3a1f0f' : '#f5ebe0', borderTop: '1px solid rgba(112, 52, 36, 0.2)' }
              : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', borderTop: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
              : isCloud ? { backgroundColor: isSwapped ? '#dbedf7' : '#faf5ed', borderTop: '1px solid rgba(124, 185, 232, 0.25)' }
              : isDefault ? { backgroundColor: isSwapped ? '#F9FAFB' : 'rgba(0,22,53,0.95)', borderTop: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}` }
              : { backgroundColor: 'rgba(0,22,53,0.95)', borderTop: '1px solid rgba(255,255,255,0.08)' }
            }
          >
            {/* Discount Progress in Cart */}
            {discountMilestones.length > 0 && getNextMilestone() && (
              <div className="rounded-lg p-2"
                style={
                  isComic ? { backgroundColor: '#FFD600', border: '2px solid #000', borderRadius: '10px' }
                  : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#F3F4F6', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.12)' : '#E5E7EB'}`, borderRadius: '8px' }
                  : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '8px' }
                  : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', border: '1px solid rgba(94, 44, 30, 0.2)', borderRadius: '6px' }
                  : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, borderRadius: '8px' }
                  : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.1)', border: '1px solid rgba(124, 185, 232, 0.25)', borderRadius: '12px' }
                  : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)', border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)'}`, borderRadius: '8px' }
                }
              >
                <div className="flex items-center justify-between text-[9px] font-medium mb-1"
                  style={
                    isComic ? { fontFamily: "'Bangers', cursive", color: '#000' }
                    : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.6)' : '#4B5563' }
                    : isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#5e2c1e' }
                    : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' }
                    : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" }
                    : { color: isSwapped ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.8)' }
                  }
                >
                  <span>Add {cs}{money(getNextMilestone()!.remaining)} more for {getNextMilestone()!.discount}% off</span>
                  <span>{getNextMilestone()!.progress.toFixed(0)}%</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden"
                  style={
                    isComic ? { backgroundColor: 'rgba(0,0,0,0.2)' }
                    : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.15)' : '#E5E7EB' }
                    : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.15)' }
                    : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.15)' }
                    : isFresh ? { backgroundColor: isSwapped ? 'rgba(255,246,213,0.15)' : 'rgba(19,66,48,0.15)' }
                    : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.2)' }
                    : { backgroundColor: isSwapped ? 'rgba(0, 58, 119, 0.15)' : 'rgba(0, 58, 119, 0.15)' }
                  }
                >
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${Math.min(getNextMilestone()!.progress, 100)}%`,
                      backgroundColor: isComic ? '#004a8f' : isMinimal ? (isSwapped ? '#FFFFFF' : '#111111') : isElegant ? '#D4AF37' : isCoffee ? '#5e2c1e' : isFresh ? (isSwapped ? '#fff6d5' : '#134230') : isCloud ? '#7CB9E8' : SOFTWARE_PRIMARY_COLOR
                    }}
                  />
                </div>
              </div>
            )}

            {/* Promo Code Input */}
            <div>
              <label className="block text-[9px] font-medium mb-1 uppercase tracking-wide"
                style={
                  isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: '#000' }
                  : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.5)' : '#6B7280' }
                  : isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isCoffee ? { color: '#703424', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' }
                  : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" }
                  : { color: isSwapped ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.6)' }
                }
              >Promo Code</label>
              {appliedPromoCode ? (
                <div className="flex items-center justify-between p-2 rounded-lg"
                  style={
                    isComic ? { backgroundColor: '#C8E6C9', border: '2px solid #000', borderRadius: '10px' }
                    : isMinimal ? { backgroundColor: isSwapped ? 'rgba(74,222,128,0.1)' : '#F0FDF4', border: `1px solid ${isSwapped ? 'rgba(74,222,128,0.2)' : '#BBF7D0'}` }
                    : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '8px' }
                    : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', border: '1px solid rgba(94, 44, 30, 0.2)', borderRadius: '6px' }
                    : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, borderRadius: '8px' }
                    : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.1)', border: '1px solid rgba(124, 185, 232, 0.25)', borderRadius: '12px' }
                    : { backgroundColor: isSwapped ? 'rgba(74,222,128,0.08)' : 'rgba(255,255,255,0.05)', border: `1px solid ${isSwapped ? 'rgba(74,222,128,0.15)' : 'rgba(255,255,255,0.1)'}`, borderRadius: '8px' }
                  }
                >
                  <div className="text-[10px]">
                    <span className="font-mono font-medium"
                      style={isComic ? { color: '#000' } : isMinimal ? { color: isSwapped ? '#4ade80' : '#15803d' } : isElegant ? { color: '#8B7332' } : isCoffee ? { color: '#5e2c1e' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: '#4A6B82' } : { color: isSwapped ? '#15803d' : '#FFFFFF' }}
                    >{appliedPromoCode.code}</span>
                    <span className="ml-1"
                      style={isComic ? { color: 'rgba(0,0,0,0.6)' } : isMinimal ? { color: isSwapped ? 'rgba(74,222,128,0.7)' : '#16a34a' } : isElegant ? { color: 'rgba(139,115,50,0.6)' } : isCoffee ? { color: 'rgba(94,44,30,0.6)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.6)' : 'rgba(255,246,213,0.6)' } : isCloud ? { color: 'rgba(74,107,130,0.7)' } : { color: isSwapped ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.6)' }}
                    >({appliedPromoCode.discount_value}% off)</span>
                  </div>
                  <button
                    onClick={removePromoCode}
                    className="text-[9px] font-medium"
                    style={{ color: '#ef4444' }}
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  <Input
                    placeholder="Enter code"
                    value={promoCodeInput}
                    onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                    className="h-8 flex-1 rounded-lg text-[10px]"
                    style={
                      isComic ? { backgroundColor: '#FFFFFF', border: '2px solid #000', color: '#000' }
                      : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.15)' : '#E5E7EB'}`, color: isSwapped ? '#FFFFFF' : '#111111' }
                      : isElegant ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(212, 175, 55, 0.3)', color: '#2D2A24', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                      : isCoffee ? { backgroundColor: '#FFFFFF', border: '1px solid #BC9478', color: '#38220F', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                      : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.1)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5' }
                      : isCloud ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(124, 185, 232, 0.3)', color: '#5A4E3C', fontFamily: "'Quicksand', sans-serif" }
                      : { backgroundColor: isSwapped ? '#FFFFFF' : 'rgba(255,255,255,0.06)', border: `1px solid ${isSwapped ? '#E5E7EB' : 'rgba(255,255,255,0.12)'}`, color: isSwapped ? '#111111' : '#FFFFFF' }
                    }
                    maxLength={20}
                  />
                  <Button
                    onClick={applyPromoCode}
                    disabled={applyingPromo || !promoCodeInput.trim()}
                    className="h-8 px-3 rounded-lg text-[10px] font-medium"
                    style={
                      isComic ? { backgroundColor: '#2979FF', color: '#FFF', border: '2px solid #000', fontFamily: "'Bangers', cursive" }
                      : isMinimal ? { backgroundColor: isSwapped ? '#FFFFFF' : '#111111', color: isSwapped ? '#111111' : '#FFFFFF' }
                      : isElegant ? { backgroundColor: '#D4AF37', color: '#FFFFFF', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 700 }
                      : isCoffee ? { backgroundColor: '#38220F', color: '#ECE0D1', fontFamily: "'Cormorant Garamond', Georgia, serif", fontWeight: 700 }
                      : isFresh ? { backgroundColor: isSwapped ? '#fff6d5' : '#134230', color: isSwapped ? '#134230' : '#fff6d5', borderRadius: '999px', fontWeight: 600 }
                      : isCloud ? { backgroundColor: '#7CB9E8', color: '#FFFFFF', fontFamily: "'Quicksand', sans-serif", fontWeight: 700, borderRadius: '999px' }
                      : { backgroundColor: SOFTWARE_PRIMARY_COLOR, color: '#FFFFFF', fontWeight: 600 }
                    }
                  >
                    {applyingPromo ? (
                      <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </div>
              )}
            </div>

            {/* Loyalty Discount Info */}
            {store?.require_customer_details && loyaltyDiscounts.length > 0 && loyaltyDiscountPercent > 0 && (
              <div className={`rounded-lg p-2.5 flex items-center gap-2 ${isComic ? '' : isMinimal ? 'bg-green-50 border border-green-100' : ''}`}
                style={
                  isComic ? { backgroundColor: '#C8E6C9', border: '2px solid #000', borderRadius: '10px' }
                  : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)', borderRadius: '8px' }
                  : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', border: '1px solid rgba(94, 44, 30, 0.2)', borderRadius: '6px' }
                  : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, borderRadius: '8px' }
                  : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.1)', border: '1px solid rgba(124, 185, 232, 0.25)', borderRadius: '12px' }
                  : { backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }
                }
              >
                <span className="text-sm">🎉</span>
                <div className="flex-1">
                  <p className={`text-[10px] font-medium ${isComic ? 'text-black' : isMinimal ? 'text-green-700' : ''}`}
                    style={isElegant ? { color: '#8B7332' } : isCoffee ? { color: '#5e2c1e' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: '#4A6B82', fontFamily: "'Quicksand', sans-serif" } : isDefault ? { color: '#FFFFFF' } : {}}
                  >Loyalty Reward Active!</p>
                  <p className={`text-[9px] ${isComic ? 'text-black/60' : isMinimal ? 'text-green-600' : ''}`}
                    style={isElegant ? { color: 'rgba(139,115,50,0.6)' } : isCoffee ? { color: 'rgba(94,44,30,0.6)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.6)' : 'rgba(255,246,213,0.6)' } : isCloud ? { color: 'rgba(74,107,130,0.7)', fontFamily: "'Quicksand', sans-serif" } : isDefault ? { color: 'rgba(255,255,255,0.6)' } : {}}
                  >{loyaltyDiscountPercent}% off for {loyaltyVisitCount} visits</p>
                </div>
              </div>
            )}
            {store?.require_customer_details && loyaltyDiscounts.length > 0 && loyaltyDiscountPercent === 0 && catalogCustomerPhone.length === 0 && (
              <div className={`rounded-lg p-2.5 flex items-center gap-2 ${isMinimal ? 'bg-gray-50 border border-gray-100' : ''}`}
                style={isDefault ? { backgroundColor: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.05)' : 'rgba(255,246,213,0.05)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}` } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.08)', border: '1px solid rgba(124,185,232,0.15)' } : isCoffee ? { backgroundColor: 'rgba(94,44,30,0.05)', border: '1px solid rgba(94,44,30,0.1)' } : isElegant ? { backgroundColor: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.15)' } : {}}
              >
                <span className="text-sm">💡</span>
                <p className="text-[9px]" style={isDefault ? { color: 'rgba(255,255,255,0.6)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.6)' : 'rgba(255,246,213,0.6)' } : isCoffee ? { color: 'rgba(112,52,36,0.6)' } : isElegant ? { color: 'rgba(139,115,50,0.6)' } : isCloud ? { color: 'rgba(90,78,60,0.6)' } : {}}>Enter your phone number below to check for loyalty rewards!</p>
              </div>
            )}

            {/* Customer Details - collapsible when required */}
            {store?.require_customer_details && (
              <Collapsible>
                <CollapsibleTrigger className="flex items-center justify-between w-full p-2.5 rounded-lg text-[9px] font-medium"
                  style={
                    isComic ? { backgroundColor: '#FFD600', border: '2px solid #000', borderRadius: '10px', fontFamily: "'Bangers', cursive", letterSpacing: '1px', color: '#000' }
                    : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#F3F4F6', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.12)' : '#E5E7EB'}`, color: isSwapped ? 'rgba(255,255,255,0.6)' : '#6B7280' }
                    : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.08)', border: '1px solid rgba(212, 175, 55, 0.25)', color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', border: '1px solid rgba(94, 44, 30, 0.2)', color: '#703424', fontFamily: "'Cormorant Garamond', Georgia, serif", borderRadius: '6px' }
                    : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5', borderRadius: '999px' }
                    : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.08)', border: '1px solid rgba(124, 185, 232, 0.2)', color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif", borderRadius: '12px' }
                    : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.03)' : 'rgba(255,255,255,0.05)', border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.1)'}`, color: isSwapped ? 'rgba(0,0,0,0.6)' : 'rgba(255,255,255,0.7)' }
                  }
                >
                  <span>Your Details <span className="text-red-500">*</span></span>
                  <ChevronDown className="h-3 w-3 transition-transform duration-200 [&[data-state=open]]:rotate-180" />
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-2 p-2.5 rounded-b-lg"
                  style={
                    isComic ? { backgroundColor: '#FFF', border: '2px solid #000', borderTop: 'none', borderRadius: '0 0 10px 10px' }
                    : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.03)' : '#F9FAFB', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.08)' : '#E5E7EB'}`, borderTop: 'none', borderRadius: '0 0 8px 8px' }
                    : isElegant ? { backgroundColor: 'rgba(212, 175, 55, 0.03)', border: '1px solid rgba(212, 175, 55, 0.15)', borderTop: 'none', borderRadius: '0 0 8px 8px' }
                    : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.03)', border: '1px solid rgba(94, 44, 30, 0.15)', borderTop: 'none', borderRadius: '0 0 6px 6px' }
                    : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.03)' : 'rgba(255,246,213,0.03)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)'}`, borderTop: 'none', borderRadius: '0 0 12px 12px' }
                    : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.04)', border: '1px solid rgba(124, 185, 232, 0.15)', borderTop: 'none', borderRadius: '0 0 12px 12px' }
                    : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.03)', border: `1px solid ${isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.08)'}`, borderTop: 'none', borderRadius: '0 0 8px 8px' }
                  }
                >
                  <Input
                    placeholder="Your Name"
                    value={catalogCustomerName}
                    onChange={(e) => setCatalogCustomerName(e.target.value)}
                    className="h-8 rounded-lg text-[10px]"
                    style={
                      isComic ? { backgroundColor: '#FFFFFF', border: '2px solid #000', color: '#000', borderRadius: '8px' }
                      : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.15)' : '#e5e7eb'}`, color: isSwapped ? '#FFFFFF' : '#111' }
                      : isCoffee ? { backgroundColor: '#FFFFFF', border: '1px solid #BC9478', color: '#38220F' }
                      : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5' }
                      : isCloud ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(124, 185, 232, 0.3)', color: '#5A4E3C' }
                      : isElegant ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(212, 175, 55, 0.3)', color: '#2D2A24' }
                      : { backgroundColor: isSwapped ? '#FFFFFF' : 'rgba(255,255,255,0.06)', border: `1px solid ${isSwapped ? '#e5e7eb' : 'rgba(255,255,255,0.12)'}`, color: isSwapped ? '#111' : '#FFFFFF' }
                    }
                  />
                  <div className="flex gap-1.5">
                    <span className="flex items-center px-2 rounded-lg text-[10px]"
                      style={
                        isComic ? { backgroundColor: '#FFD600', border: '2px solid #000', color: '#000', borderRadius: '8px', fontFamily: "'Bangers', cursive", letterSpacing: '1px' }
                        : isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', border: '1px solid #BC9478', color: '#703424' }
                        : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5' }
                        : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.08)', border: '1px solid rgba(124, 185, 232, 0.3)', color: '#5A4E3C' }
                        : isElegant ? { backgroundColor: 'rgba(212,175,55,0.05)', border: '1px solid rgba(212,175,55,0.2)', color: '#8B7332' }
                        : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#f3f4f6', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.15)' : '#e5e7eb'}`, color: isSwapped ? 'rgba(255,255,255,0.6)' : '#6b7280' }
                        : { backgroundColor: isSwapped ? '#f3f4f6' : 'rgba(255,255,255,0.05)', border: `1px solid ${isSwapped ? '#e5e7eb' : 'rgba(255,255,255,0.1)'}`, color: isSwapped ? '#6b7280' : 'rgba(255,255,255,0.6)' }
                      }
                    >+91</span>
                    <Input
                      placeholder="10 digit phone number"
                      value={catalogCustomerPhone}
                      onChange={(e) => {
                        const val = e.target.value.replace(/[^0-9]/g, '').slice(0, 10);
                        setCatalogCustomerPhone(val);
                        if (val.length === 10) {
                          checkLoyaltyDiscount(val);
                          checkStampReward(val);
                          checkMembership(val);
                        } else {
                          setLoyaltyDiscountPercent(0);
                          setLoyaltyVisitCount(0);
                          setStampReward(null);
                          setCustomerMembership(null);
                        }
                      }}
                      maxLength={10}
                      inputMode="numeric"
                      className="h-8 rounded-lg text-[10px] flex-1"
                      style={
                        isComic ? { backgroundColor: '#FFFFFF', border: '2px solid #000', color: '#000', borderRadius: '8px' }
                        : isCoffee ? { backgroundColor: '#FFFFFF', border: '1px solid #BC9478', color: '#38220F' }
                        : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5' }
                        : isCloud ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(124, 185, 232, 0.3)', color: '#5A4E3C' }
                        : isElegant ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(212, 175, 55, 0.3)', color: '#2D2A24' }
                        : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.08)' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.15)' : '#e5e7eb'}`, color: isSwapped ? '#FFFFFF' : '#111' }
                        : { backgroundColor: isSwapped ? '#FFFFFF' : 'rgba(255,255,255,0.06)', border: `1px solid ${isSwapped ? '#e5e7eb' : 'rgba(255,255,255,0.12)'}`, color: isSwapped ? '#111' : '#FFFFFF' }
                      }
                    />
                  </div>
                </CollapsibleContent>
              </Collapsible>
            )}

            {/* Order Type: In-Store / Takeaway */}
            {!tableFromUrl && (
              <div>
                <label className={`block text-[9px] font-medium mb-1 ${isComic ? 'text-black uppercase' : isMinimal ? 'text-gray-500 uppercase tracking-wide' : ''}`}
                  style={
                    isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px' }
                    : isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#703424', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' }
                    : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" }
                    : { color: 'rgba(255,255,255,0.6)' }
                  }
                >Order Type</label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["dine_in", "takeaway"] as const).map((opt) => {
                    const active = orderType === opt;
                    const baseCls = `flex items-center justify-center gap-1.5 h-8 rounded-lg text-[10px] font-medium transition-colors`;
                    const themeStyle: React.CSSProperties = active
                      ? (isComic ? { backgroundColor: '#000', color: '#fff', border: '2px solid #000' }
                        : isElegant ? { backgroundColor: '#8B7332', color: '#fff', border: '1px solid #8B7332' }
                        : isCoffee ? { backgroundColor: '#703424', color: '#fff', border: '1px solid #703424' }
                        : isFresh ? { backgroundColor: isSwapped ? '#134230' : '#fff6d5', color: isSwapped ? '#fff6d5' : '#134230', border: '1px solid transparent' }
                        : isCloud ? { backgroundColor: '#7CB9E8', color: '#fff', border: '1px solid #7CB9E8', borderRadius: '12px' }
                        : isMinimal ? { backgroundColor: '#111', color: '#fff', border: '1px solid #111' }
                        : { backgroundColor: 'rgba(255,255,255,0.92)', color: '#111', border: '1px solid rgba(255,255,255,0.92)' })
                      : (isComic ? { backgroundColor: '#fff', color: '#000', border: '2px solid #000' }
                        : isElegant ? { backgroundColor: '#FFFFFF', color: '#2D2A24', border: '1px solid rgba(212, 175, 55, 0.3)' }
                        : isCoffee ? { backgroundColor: '#FFFFFF', color: '#38220F', border: '1px solid #BC9478' }
                        : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', color: isSwapped ? '#134230' : '#fff6d5', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
                        : isCloud ? { backgroundColor: '#FFFFFF', color: '#5A4E3C', border: '1px solid rgba(124, 185, 232, 0.3)', borderRadius: '12px' }
                        : isMinimal ? { backgroundColor: '#FFFFFF', color: '#111', border: '1px solid #e5e7eb' }
                        : { backgroundColor: 'rgba(255,255,255,0.06)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.12)' });
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setOrderType(opt)}
                        className={baseCls}
                        style={themeStyle}
                      >
                        {opt === "dine_in"
                          ? <><UtensilsCrossed className="w-3 h-3" /> In-Store</>
                          : <><ShoppingBag className="w-3 h-3" /> Takeaway</>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Table Number (in-store only) */}
            {orderType === "dine_in" && (tableFromUrl ? (
              <div className={`flex items-center gap-2 py-1.5 px-3 rounded-lg text-[10px] font-medium ${isComic ? 'bg-yellow-100 border-2 border-black text-black' : isMinimal ? 'bg-gray-100 text-gray-700' : isElegant ? 'bg-amber-50 text-amber-800' : ''}`}
                style={
                  isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', color: '#703424', border: '1px solid rgba(94, 44, 30, 0.2)' }
                  : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', color: isSwapped ? '#134230' : '#fff6d5', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
                  : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.1)', color: isSwapped ? '#4A6B82' : '#5A4E3C', border: '1px solid rgba(124, 185, 232, 0.25)', borderRadius: '12px' }
                  : isDefault ? { backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.1)' }
                  : {}
                }
              >
                <UtensilsCrossed className="w-3 h-3" />
                Table {tableFromUrl} (Auto-detected)
              </div>
            ) : (
              <div>
                <label className={`block text-[9px] font-medium mb-1 ${isComic ? 'text-black uppercase' : isMinimal ? 'text-gray-500 uppercase tracking-wide' : ''}`}
                  style={
                    isComic ? { fontFamily: "'Bangers', cursive", letterSpacing: '1px' }
                    : isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#703424', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' }
                    : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" }
                    : { color: 'rgba(255,255,255,0.6)' }
                  }
                >Table Number</label>
                <Select value={customerTableNumber} onValueChange={setCustomerTableNumber}>
                  <SelectTrigger className={`h-8 rounded-lg text-[10px] ${isComic ? 'bg-white border-2 border-black text-black' : isMinimal ? 'bg-white border border-gray-200 text-gray-900' : ''}`}
                    style={
                      isElegant ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(212, 175, 55, 0.3)', color: '#2D2A24' }
                      : isCoffee ? { backgroundColor: '#FFFFFF', border: '1px solid #BC9478', color: '#38220F' }
                      : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}`, color: isSwapped ? '#134230' : '#fff6d5' }
                      : isCloud ? { backgroundColor: '#FFFFFF', border: '1px solid rgba(124, 185, 232, 0.3)', color: '#5A4E3C', borderRadius: '12px' }
                      : { backgroundColor: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', color: '#FFFFFF' }
                    }
                  >
                    <SelectValue placeholder="Select your table" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableTables.length === 0 ? (
                      <SelectItem value="no-tables" disabled>No tables available</SelectItem>
                    ) : (
                      availableTables.map((table) => (
                        <SelectItem key={table.id} value={table.table_number}>
                          Table {table.table_number}
                          {table.capacity && ` (${table.capacity} seats)`}
                          {table.section && ` - ${table.section}`}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>
            ))}
            
            {/* Takeaway info badge */}
            {orderType === "takeaway" && (
              <div className={`flex items-center gap-2 py-1.5 px-3 rounded-lg text-[10px] font-medium ${isComic ? 'bg-yellow-100 border-2 border-black text-black' : isMinimal ? 'bg-gray-100 text-gray-700' : isElegant ? 'bg-amber-50 text-amber-800' : ''}`}
                style={
                  isCoffee ? { backgroundColor: 'rgba(94, 44, 30, 0.08)', color: '#703424', border: '1px solid rgba(94, 44, 30, 0.2)' }
                  : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.08)' : 'rgba(255,246,213,0.08)', color: isSwapped ? '#134230' : '#fff6d5', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
                  : isCloud ? { backgroundColor: 'rgba(124, 185, 232, 0.1)', color: isSwapped ? '#4A6B82' : '#5A4E3C', border: '1px solid rgba(124, 185, 232, 0.25)', borderRadius: '12px' }
                  : isDefault ? { backgroundColor: 'rgba(255,255,255,0.05)', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.1)' }
                  : {}
                }
              >
                <ShoppingBag className="w-3 h-3" />
                Takeaway Order{(store?.takeaway_packing_charge || 0) > 0 ? ` · Packing ${cs}${money(Number(store?.takeaway_packing_charge || 0))}` : ''}
              </div>
            )}


            {/* Totals */}
            <div className={`space-y-1 py-2 ${isComic ? 'border-t-2 border-black' : isMinimal ? 'border-t border-gray-200' : ''}`}
              style={
                isElegant ? { borderTop: '1px solid rgba(212, 175, 55, 0.2)' }
                : isCoffee ? { borderTop: '1px solid rgba(94, 44, 30, 0.15)' }
                : isFresh ? { borderTop: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
                : isCloud ? { borderTop: '1px solid rgba(124, 185, 232, 0.2)' }
                : isDefault ? { borderTop: '1px solid rgba(255,255,255,0.08)' }
                : {}
              }
            >
              <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-black/60' : isMinimal ? 'text-gray-500' : ''}`}
                style={
                  isElegant ? { color: 'rgba(0,0,0,0.4)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isCoffee ? { color: 'rgba(112, 52, 36, 0.5)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.5)' : 'rgba(255,246,213,0.5)' }
                  : isCloud ? { color: isSwapped ? 'rgba(74,107,130,0.6)' : 'rgba(90,78,60,0.5)', fontFamily: "'Quicksand', sans-serif" }
                  : isDefault ? { color: 'rgba(255,255,255,0.5)' }
                  : {}
                }
              >
                <span>Subtotal</span>
                <span>{cs}{money(getCartTotal())}</span>
              </div>
              {getPackingChargeAmount() > 0 && (
                <>
                  <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-black/70 font-bold' : isMinimal ? 'text-gray-600' : ''}`}
                    style={
                      isElegant ? { color: 'rgba(0,0,0,0.55)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                      : isCoffee ? { color: 'rgba(112, 52, 36, 0.7)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                      : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.7)' : 'rgba(255,246,213,0.7)' }
                      : isCloud ? { color: isSwapped ? 'rgba(74,107,130,0.7)' : 'rgba(90,78,60,0.7)', fontFamily: "'Quicksand', sans-serif" }
                      : isDefault ? { color: 'rgba(255,255,255,0.7)' }
                      : {}
                    }
                  >
                    <span>Packing Charge</span>
                    <span>{cs}{money(getPackingChargeAmount())}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-semibold border-t pt-1 mt-1" style={{ borderColor: 'rgba(127,127,127,0.2)' }}>
                    <span>Total</span>
                    <span>{cs}{money(getPreDiscountTaxableBase())}</span>
                  </div>
                </>
              )}
              {getCurrentDiscount() > 0 && (
                <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-green-700 font-bold' : isMinimal ? 'text-green-600' : ''}`}
                  style={
                    isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#2d6a2d', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: '#4ade80' }
                    : isCloud ? { color: '#4A9B4A', fontFamily: "'Quicksand', sans-serif" }
                    : isDefault ? { color: '#4ade80' }
                    : {}
                  }
                >
                  <span>Discount ({getCurrentDiscount()}%)</span>
                  <span>-{cs}{money(getMilestoneDiscountAmount())}</span>
                </div>
              )}
              {getPromoDiscountAmount() > 0 && (
                <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-green-700 font-bold' : isMinimal ? 'text-green-600' : ''}`}
                  style={
                    isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#2d6a2d', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: '#4ade80' }
                    : isCloud ? { color: '#4A9B4A', fontFamily: "'Quicksand', sans-serif" }
                    : isDefault ? { color: '#4ade80' }
                    : {}
                  }
                >
                  <span>Promo: {getPromotionLabel()}</span>
                  <span>-{cs}{money(getPromoDiscountAmount())}</span>
                </div>
              )}
              {loyaltyDiscountPercent > 0 && (
                <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-green-700 font-bold' : isMinimal ? 'text-green-600' : ''}`}
                  style={
                    isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#2d6a2d', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: '#4ade80' }
                    : isCloud ? { color: '#4A9B4A', fontFamily: "'Quicksand', sans-serif" }
                    : isDefault ? { color: '#4ade80' }
                    : {}
                  }
                >
                  <span>Loyalty ({loyaltyDiscountPercent}% · {loyaltyVisitCount} visits)</span>
                  <span>-{cs}{money(getLoyaltyDiscountAmount())}</span>
                </div>
              )}
              {getMembershipDiscountAmount() > 0 && (
                <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-green-700 font-bold' : isMinimal ? 'text-green-600' : ''}`}
                  style={
                    isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#2d6a2d', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: '#4ade80' }
                    : isCloud ? { color: '#4A9B4A', fontFamily: "'Quicksand', sans-serif" }
                    : isDefault ? { color: '#4ade80' }
                    : {}
                  }
                >
                  <span>{getMembershipDiscountInfo().label} ({getMembershipDiscountInfo().percent}%)</span>
                  <span>-{cs}{money(getMembershipDiscountAmount())}</span>
                </div>
              )}
              {isStampRewardEligible() && (
                <div className={`flex items-center justify-between text-[10px] ${isComic ? 'text-green-700 font-bold' : isMinimal ? 'text-green-600' : ''}`}
                  style={
                    isElegant ? { color: '#8B7332', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isCoffee ? { color: '#2d6a2d', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                    : isFresh ? { color: '#4ade80' }
                    : isCloud ? { color: '#4A9B4A', fontFamily: "'Quicksand', sans-serif" }
                    : isDefault ? { color: '#4ade80' }
                    : {}
                  }
                >
                  <span>
                    Stamp Reward
                    {stampReward.rewardType === 'percentage'
                      ? ` (${stampReward.rewardValue}% OFF)`
                      : stampReward.rewardType === 'flat'
                      ? ` (Flat ${cs}${stampReward.rewardValue} OFF)`
                      : stampReward.rewardItem
                      ? ` (Free ${cleanName(stampReward.rewardItem.name)})`
                      : ' (Free Item)'}
                  </span>
                  <span>
                    {stampReward.rewardType === 'free_item'
                      ? 'FREE'
                      : `-${cs}${money(getStampRewardDiscountAmount())}`}
                  </span>
                </div>
              )}
              {getTotalDiscountAmount() > 0 && (
                <div className="flex items-center justify-between text-[10px] font-semibold border-t pt-1 mt-1" style={{ borderColor: 'rgba(127,127,127,0.2)' }}>
                  <span>Taxable Value</span>
                  <span>{cs}{money(getNetTaxable())}</span>
                </div>
              )}
              {(store?.gst_percentage || 0) > 0 && (() => {
                const g = splitGstFromTaxable(getNetTaxable(), store?.gst_percentage || 0);
                const fp = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
                const lineClass = `flex items-center justify-between text-[10px] ${isComic ? 'text-black/70 font-bold' : isMinimal ? 'text-gray-600' : ''}`;
                const lineStyle =
                  isElegant ? { color: 'rgba(0,0,0,0.55)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isCoffee ? { color: 'rgba(112, 52, 36, 0.7)', fontFamily: "'Cormorant Garamond', Georgia, serif" }
                  : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.7)' : 'rgba(255,246,213,0.7)' }
                  : isCloud ? { color: isSwapped ? 'rgba(74,107,130,0.7)' : 'rgba(90,78,60,0.7)', fontFamily: "'Quicksand', sans-serif" }
                  : isDefault ? { color: 'rgba(255,255,255,0.7)' }
                  : {};
                return (
                  <>
                    <div className={lineClass} style={lineStyle}>
                      <span>CGST ({fp(g.cgstPercent)}%)</span>
                      <span>+{cs}{money(g.cgstAmount)}</span>
                    </div>
                    <div className={lineClass} style={lineStyle}>
                      <span>SGST ({fp(g.sgstPercent)}%)</span>
                      <span>+{cs}{money(g.sgstAmount)}</span>
                    </div>
                  </>
                );
              })()}
              <div className={`flex items-center justify-between pt-1.5 ${isComic ? 'border-t-2 border-black' : isMinimal ? 'border-t border-gray-200' : ''}`}
                style={
                  isElegant ? { borderTop: '1px solid rgba(212, 175, 55, 0.2)' }
                  : isCoffee ? { borderTop: '1px solid rgba(94, 44, 30, 0.15)' }
                  : isFresh ? { borderTop: `1px solid ${isSwapped ? 'rgba(19,66,48,0.15)' : 'rgba(255,246,213,0.15)'}` }
                  : isCloud ? { borderTop: '1px solid rgba(124, 185, 232, 0.2)' }
                  : isDefault ? { borderTop: '1px solid rgba(255,255,255,0.08)' }
                  : {}
                }
              >
                <span className={`text-xs font-semibold ${isComic ? 'text-black' : isMinimal ? 'text-gray-900' : ''}`}
                  style={
                    isComic ? { fontFamily: "'Bangers', cursive", fontSize: '14px' }
                    : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#2D2A24' }
                    : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#38220F' }
                    : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5', fontWeight: 700 }
                    : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif", fontWeight: 700 }
                    : isDefault ? { color: '#FFFFFF' }
                    : {}
                  }
                 >Grand Total{roundOffAdjustment(getActualTotal(), roundOffEnabled) !== 0 ? " (rounded)" : ""}</span>
                <span className={`text-sm font-semibold ${isComic ? 'text-black' : isMinimal ? 'text-gray-900' : ''}`}
                  style={
                    isComic ? { fontFamily: "'Bangers', cursive", fontSize: '18px' }
                    : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#8B7332', fontSize: '18px' }
                    : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: '#703424', fontSize: '18px' }
                    : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5', fontSize: '18px', fontWeight: 700 }
                    : isCloud ? { color: '#7CB9E8', fontFamily: "'Quicksand', sans-serif", fontSize: '18px', fontWeight: 700 }
                    : isDefault ? { color: '#FFFFFF', fontSize: '18px' }
                    : {}
                  }
                >{cs}{money(getDiscountedTotal())}</span>
              </div>
            </div>
            
          </div>
            
          <div
              className="shrink-0 px-3 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+8px)] z-10"
              style={{
                backgroundColor: isComic ? '#FFFDE7'
                  : isElegant ? '#FFFDF7'
                  : isCoffee ? '#ddc4a6'
                  : isMinimal ? (isSwapped ? '#111111' : '#FFFFFF')
                  : isFresh ? (isSwapped ? '#fff6d5' : '#134230')
                  : isCloud ? (isSwapped ? '#E8F4FD' : '#F5F0E8')
                  : isDefault ? (isSwapped ? '#FFFFFF' : '#001635')
                  : '#001635',
                boxShadow: '0 -8px 12px -8px rgba(0,0,0,0.15)',
              }}
            >
            <Button
              onClick={submitOrder}
              disabled={isSubmitting}
              className={`w-full h-11 text-xs font-medium ${isComic ? '' : isMinimal ? 'bg-gray-900 hover:bg-gray-800 text-white rounded-full tracking-wide uppercase' : isElegant ? 'rounded tracking-[0.1em] uppercase' : isCoffee ? 'rounded-xl tracking-wide uppercase' : isFresh ? 'rounded-full tracking-wide uppercase' : isCloud ? 'rounded-full tracking-wide' : 'rounded-xl'}`}
              style={isComic ? {
                backgroundColor: '#FF1744',
                color: '#FFF',
                border: '3px solid #000',
                borderRadius: '12px',
                boxShadow: '3px 3px 0px #000',
                fontFamily: "'Bangers', cursive",
                letterSpacing: '2px',
                fontSize: '16px',
              } : isElegant ? {
                backgroundColor: '#D4AF37',
                color: '#FFFFFF',
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontWeight: 700,
                boxShadow: '0 4px 20px rgba(212, 175, 55, 0.3)',
              } : isCoffee ? {
                backgroundColor: '#38220F',
                color: '#ECE0D1',
                fontFamily: "'Cormorant Garamond', Georgia, serif",
                fontWeight: 700,
                boxShadow: '0 4px 16px rgba(56, 34, 15, 0.3)',
              } : isFresh ? {
                backgroundColor: isSwapped ? '#fff6d5' : '#134230',
                color: isSwapped ? '#134230' : '#fff6d5',
                fontWeight: 700,
              } : isCloud ? {
                backgroundColor: '#7CB9E8',
                color: '#FFFFFF',
                fontFamily: "'Quicksand', sans-serif",
                fontWeight: 700,
                boxShadow: '0 4px 16px rgba(124, 185, 232, 0.35)',
              } : {
                backgroundColor: SOFTWARE_PRIMARY_COLOR,
                color: '#FFFFFF',
                fontWeight: 600,
                boxShadow: '0 4px 16px rgba(0, 58, 119, 0.3)',
              }}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Placing Order...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  Place Order
                </span>
              )}
            </Button>
            </div>
        </SheetContent>
      </Sheet>

      {/* Floating Action Buttons - Call button only */}
      <FloatingActions 
        contactNumber={store.contact_number}
        theme={store.catalog_theme}
      />

      {/* Catalog Chatbot */}
      <MenuChatbot
                        currencySymbol={cs}
        catalogItems={catalogItems}
        categories={categories}
        cart={cart}
        storeName={store.name}
        onAddToCart={openCustomizeDialog}
        theme={store.catalog_theme}
        swapped={isSwapped}
        catalogPrimaryColor={store.catalog_primary_color}
        catalogBgColor={store.catalog_bg_color}
        catalogTextColor={store.catalog_text_color}
        catalogCardColor={store.catalog_card_color}
      />

      {/* Order Confirmation Modal */}
      <OrderConfirmation
        open={showOrderConfirmation}
        onClose={() => setShowOrderConfirmation(false)}
        googleReviewUrl={store.google_review_url}
        whatsappBillEnabled={store.whatsapp_bill_enabled}
        customerPhone={catalogCustomerPhone}
        customerName={catalogCustomerName}
        storeId={store.id}
        storeName={store.name}
        storeSlug={store.slug}
        orderNumber={lastOrderNumber}
        orderTotal={lastOrderTotal}
        catalogTheme={store.catalog_theme}
        catalogColorsSwapped={isSwapped}
        catalogPrimaryColor={store.catalog_primary_color}
      />

      {/* Delete Item Confirmation */}
      <AlertDialog open={!!itemToDelete} onOpenChange={() => setItemToDelete(null)}>
        <AlertDialogContent
          className={`max-w-sm mx-4 p-5 ${isComic ? '' : isMinimal ? 'rounded-2xl' : isFresh ? 'rounded-2xl border-0' : isElegant ? 'rounded border-0' : isCoffee ? 'rounded-xl border-0' : isCloud ? 'rounded-2xl border-0' : 'rounded-2xl'}`}
          style={isComic ? {
            backgroundColor: isSwapped ? '#FFFBF0' : '#FFFDE7',
            border: `3px solid ${comicBorder}`,
            borderRadius: '16px',
            boxShadow: `6px 6px 0px ${comicBorder}`,
          } : isElegant ? { backgroundColor: isSwapped ? '#8B7332' : '#FFFDF7', border: `1px solid ${isSwapped ? 'rgba(255,253,247,0.3)' : 'rgba(212, 175, 55, 0.3)'}` } : isCoffee ? { backgroundColor: isSwapped ? '#5e2c1e' : '#ddc4a6', border: `1px solid ${isSwapped ? 'rgba(217,189,156,0.3)' : 'rgba(112, 52, 36, 0.3)'}` } : isMinimal ? { backgroundColor: isSwapped ? '#111111' : '#FFFFFF', border: `1px solid ${isSwapped ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}` } : isFresh ? { backgroundColor: isSwapped ? '#fff6d5' : '#134230', border: `1px solid ${isSwapped ? 'rgba(19,66,48,0.2)' : 'rgba(255,246,213,0.2)'}` } : isCloud ? { backgroundColor: isSwapped ? '#E8F4FD' : '#F5F0E8', border: '1px solid rgba(124,185,232,0.2)' } : { backgroundColor: isSwapped ? '#FFFFFF' : '#001635', border: isSwapped ? '1px solid rgba(0,0,0,0.06)' : '1px solid rgba(255,255,255,0.1)' }}
        >
          <AlertDialogHeader>
            <AlertDialogTitle className="text-sm font-medium"
              style={isComic ? { fontFamily: "'Bangers', cursive", color: isSwapped ? '#3a1a24' : '#000', letterSpacing: '1px' } : isMinimal ? { color: isSwapped ? '#FFFFFF' : '#111111' } : isElegant ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#FFFDF7' : '#8B7332' } : isCoffee ? { fontFamily: "'Playfair Display', Georgia, serif", color: isSwapped ? '#d9bd9c' : '#703424' } : isFresh ? { color: isSwapped ? '#134230' : '#fff6d5' } : isCloud ? { color: isSwapped ? '#4A6B82' : '#5A4E3C', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? '#111111' : '#FFFFFF' }}
            >Remove Item?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs"
              style={isComic ? { color: `${isSwapped ? '#3a1a24' : '#000'}99`, fontFamily: 'Comic Sans MS, cursive' } : isMinimal ? { color: isSwapped ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.45)' } : isElegant ? { color: isSwapped ? 'rgba(255,253,247,0.6)' : 'rgba(0,0,0,0.45)', fontFamily: "'Cormorant Garamond', Georgia, serif" } : isCoffee ? { color: isSwapped ? 'rgba(217,189,156,0.6)' : 'rgba(112, 52, 36, 0.6)' } : isFresh ? { color: isSwapped ? 'rgba(19,66,48,0.6)' : 'rgba(255,246,213,0.6)' } : isCloud ? { color: 'rgba(90,78,60,0.6)', fontFamily: "'Quicksand', sans-serif" } : { color: isSwapped ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.5)' }}
            >
              Remove "{itemToDelete ? cleanName(itemToDelete.name) : ''}" from your cart?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="flex-row gap-2">
            <AlertDialogCancel className="flex-1 h-10 text-xs border-0"
              style={isComic ? {
                backgroundColor: '#E0E0E0',
                color: '#000',
                border: `2px solid ${comicBorder}`,
                borderRadius: '10px',
                fontFamily: "'Bangers', cursive",
              } : isMinimal ? { backgroundColor: isSwapped ? 'rgba(255,255,255,0.1)' : '#F3F4F6', color: isSwapped ? '#FFFFFF' : '#111111', borderRadius: '9999px' } : isElegant ? { backgroundColor: isSwapped ? 'rgba(255,253,247,0.1)' : 'rgba(212,175,55,0.1)', color: isSwapped ? '#FFFDF7' : '#8B7332', borderRadius: '4px', border: `1px solid ${isSwapped ? 'rgba(255,253,247,0.2)' : 'rgba(212,175,55,0.2)'}` } : isCoffee ? { backgroundColor: isSwapped ? 'rgba(217,189,156,0.1)' : 'rgba(112,52,36,0.1)', color: isSwapped ? '#d9bd9c' : '#703424', borderRadius: '12px' } : isFresh ? { backgroundColor: isSwapped ? 'rgba(19,66,48,0.1)' : 'rgba(255,246,213,0.1)', color: isSwapped ? '#134230' : '#fff6d5', borderRadius: '9999px' } : isCloud ? { backgroundColor: 'rgba(124,185,232,0.1)', color: isSwapped ? '#4A6B82' : '#5A4E3C', borderRadius: '12px' } : { backgroundColor: isSwapped ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.1)', color: isSwapped ? '#111111' : '#FFFFFF', borderRadius: '12px' }}
            >Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={confirmDeleteItem}
              className="flex-1 h-10 text-xs border-0"
              style={isComic ? {
                backgroundColor: '#FF1744',
                color: '#FFF',
                border: `2px solid ${comicBorder}`,
                borderRadius: '10px',
                fontFamily: "'Bangers', cursive",
                boxShadow: `2px 2px 0px ${comicBorder}`,
              } : isMinimal ? { backgroundColor: '#EF4444', color: '#FFFFFF', borderRadius: '9999px' } : isElegant ? { backgroundColor: '#C62828', color: '#FFFFFF', borderRadius: '4px' } : isCoffee ? { backgroundColor: '#C62828', color: '#FFFFFF', borderRadius: '12px' } : isFresh ? { backgroundColor: '#EF4444', color: '#FFFFFF', borderRadius: '9999px' } : isCloud ? { backgroundColor: '#EF4444', color: '#FFFFFF', borderRadius: '12px' } : { backgroundColor: '#EF4444', color: '#FFFFFF', borderRadius: '12px' }}
            >
              Remove
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
    </MenuAccessGate>
  );
};

export default DigitalCatalog;
