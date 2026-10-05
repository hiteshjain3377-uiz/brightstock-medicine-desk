import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/lib/supabase";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Save, Store, MapPin, Phone, Receipt, CreditCard, Loader2, Shield, Globe, Clock, CheckCircle2, Link2, Eye, EyeOff, ChefHat, KeyRound, Camera, UserCircle, RefreshCcw, Upload, ImageIcon, X, Coins, Search, Monitor, UtensilsCrossed, Package, ClipboardList, Palette, BookOpen, Settings2, Smartphone, ToggleLeft, CalendarDays, Download, Users, Crown, Wallet, Copy, Check, Fingerprint } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CURRENCIES, getCurrencySymbol, getCurrencyByCode } from "@/lib/currencies";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { cn } from "@/lib/utils";
import { MultiStoreManagement } from "./MultiStoreManagement";
import ThemePreview from "./ThemePreview";
import ThemePreviewDialog from "./ThemePreviewDialog";
import { SubscriptionStatus } from "./SubscriptionStatus";
import { AddonExpiryStatus } from "./AddonExpiryStatus";
import { HoldStoreCard } from "./HoldStoreCard";
import BillFormatPreview from "./BillFormatPreview";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import { useStoreAddons } from "@/hooks/useStoreAddons";
import { OtpStatusIndicator } from "@/components/shared/OtpStatusIndicator";
import SubscriptionHistoryTab from "./SubscriptionHistoryTab";
import { syncStoreById } from "@/lib/superadmin-sync";
import { REQUIRED_FACE_SAMPLES, getFaceSamplePrompt, serializeFaceRegistration, verifyFaceMatch, checkFaceUniqueness } from "@/lib/face-verification";
import { formatMaskedPhone } from "@/lib/phone-mask";
import { usePwaInstall } from "@/hooks/usePwaInstall";
import { useEmailOtp } from "@/hooks/useEmailOtp";

import { Lock } from "lucide-react";
import { FoodAggregatorsCard } from "./FoodAggregatorsCard";
import { BargainPriceSettingCard } from "./BargainPriceSettingCard";
import { isBillQrEnabled, setBillQrEnabled, syncBillQrFromDb } from "@/lib/bill-qr-visibility";
import { isReceiptPopupEnabled, setReceiptPopupEnabled, syncReceiptPopupFromDb } from "@/lib/receipt-popup";
import { useCurrency } from "@/hooks/useCurrency";
import { YourDetailsTab } from "./YourDetailsTab";
import { AddonRequiredDialog } from "@/components/subscription/AddonRequiredDialog";
import AddonPurchaseSection from "@/components/subscription/AddonPurchaseSection";
import { useStoreCurrencyPricing } from "@/hooks/useStoreCurrencyPricing";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";
import type { AddonKey } from "@/lib/subscription-plans";
import { IdCard } from "lucide-react";
import { isKotBillModeEnabled, setKotBillModeEnabled } from "@/lib/kot-bill-mode";

interface StoreSettingsProps {
  storeId: string;
  storeCreatedAt?: string;
  onOperationsSettingChange?: (enabled: boolean) => void;
  onCustomerSettingChange?: (enabled: boolean) => void;
  onCashCountersSettingChange?: (enabled: boolean) => void;
}

interface StoreSettings {
  name: string;
  tagline: string;
  address: string;
  address_city: string;
  address_state: string;
  address_country: string;
  address_pincode: string;
  contact_number: string;
  google_location_url: string;
  google_review_url: string;
  gst_percentage: number;
  gst_number: string;
  takeaway_packing_charge: number;
  upi_id: string;
  upi_name: string;
  catalog_access_type: string;
  catalog_access_radius: number;
  catalog_open_time: string;
  catalog_close_time: string;
  business_day_reset_time: string;
  latitude: number | null;
  longitude: number | null;
  zomato_api_key: string;
  swiggy_api_key: string;
  other_platform_name: string;
  other_platform_api_key: string;
  operations_display_enabled: boolean;
  logo_url: string;
  require_customer_details: boolean;
  whatsapp_bill_enabled: boolean;
  wallet_enabled: boolean;
  business_whatsapp_number: string;
  currency: string;
  cash_counters_enabled: boolean;
  catalog_link_password: string;
  inventory_link_password: string;
  orders_link_password: string;
  operations_link_password: string;
  
  reservation_link_password: string;
  customer_link_password: string;
  catalog_primary_color: string;
  catalog_bg_color: string;
  catalog_logo_url: string;
  catalog_theme: string;
  catalog_colors_swapped: boolean;
  default_bill_format: string;
  kot_bill_print_delay_ms: number;
}

// Helper function to extract lat/lng from Google Maps URL
const extractLatLngFromGoogleUrl = (url: string): { latitude: number; longitude: number } | null => {
  if (!url) return null;
  
  // Pattern 1: @lat,lng,zoom
  const atPattern = /@(-?\d+\.?\d*),(-?\d+\.?\d*)/;
  const atMatch = url.match(atPattern);
  if (atMatch) {
    return {
      latitude: parseFloat(atMatch[1]),
      longitude: parseFloat(atMatch[2])
    };
  }
  
  // Pattern 2: !3d{lat}!4d{lng}
  const dPattern = /!3d(-?\d+\.?\d*)!4d(-?\d+\.?\d*)/;
  const dMatch = url.match(dPattern);
  if (dMatch) {
    return {
      latitude: parseFloat(dMatch[1]),
      longitude: parseFloat(dMatch[2])
    };
  }
  
  // Pattern 3: q=lat,lng
  const qPattern = /[?&]q=(-?\d+\.?\d*),(-?\d+\.?\d*)/;
  const qMatch = url.match(qPattern);
  if (qMatch) {
    return {
      latitude: parseFloat(qMatch[1]),
      longitude: parseFloat(qMatch[2])
    };
  }
  
  // Pattern 4: place/lat,lng
  const placePattern = /place\/(-?\d+\.?\d*),(-?\d+\.?\d*)/;
  const placeMatch = url.match(placePattern);
  if (placeMatch) {
    return {
      latitude: parseFloat(placeMatch[1]),
      longitude: parseFloat(placeMatch[2])
    };
  }
  
  return null;
};

// Reusable shared link block with show/hide password toggle
const SharedLinkBlock = ({ icon, label, passwordField, password, onChange, linkPath, toast }: {
  icon: React.ReactNode;
  label: string;
  passwordField: string;
  password: string;
  onChange: (field: any, value: string) => void;
  linkPath: string;
  toast: (opts: any) => void;
}) => {
  const [showPassword, setShowPassword] = useState(false);
  return (
    <div className="space-y-3 p-4 border rounded-lg">
      <div className="flex items-center gap-2">
        {icon}
        <Label className="font-medium text-base">{label}</Label>
      </div>
      <div className="space-y-2">
        <Label>Password</Label>
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => onChange(passwordField, e.target.value)}
            placeholder="Set a password for link access"
            className="pr-10"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff className="w-4 h-4 text-muted-foreground" /> : <Eye className="w-4 h-4 text-muted-foreground" />}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Leave empty to disable password protection (not recommended).</p>
      </div>
      {password && (
        <div className="space-y-2">
          <Label className="text-sm text-muted-foreground">Shareable Link:</Label>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              value={`${window.location.origin}${linkPath}`}
              className="text-xs font-mono"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                navigator.clipboard.writeText(`${window.location.origin}${linkPath}`);
                toast({ title: "Link copied!" });
              }}
            >
              Copy
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

export const StoreSettings = ({ storeId, storeCreatedAt, onOperationsSettingChange, onCustomerSettingChange, onCashCountersSettingChange }: StoreSettingsProps) => {
  const navigate = useNavigate();
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const [billQr, setBillQr] = useState<boolean>(() => isBillQrEnabled(storeId));
  const [receiptPopup, setReceiptPopup] = useState<boolean>(() => (storeId ? isReceiptPopupEnabled(storeId) : true));
  useEffect(() => {
    if (!storeId) return;
    syncBillQrFromDb(storeId).then(setBillQr);
    syncReceiptPopupFromDb(storeId).then(setReceiptPopup);
  }, [storeId]);
  const { isPro, isLocal } = useSubscriptionTier(storeId);
  const { hasAddon, isLoading: addonsLoading, refetch: refetchAddons } = useStoreAddons(storeId);
  const hasWhatsAppAddon = hasAddon("whatsapp_bill");
  const hasLoyaltyAddon = hasAddon("loyalty_card");
  const hasMembershipAddon = hasAddon("membership");
  const hasWalletAddon = hasAddon("virtual_wallet");
  const [addonDialogKey, setAddonDialogKey] = useState<import("@/lib/subscription-plans").AddonKey | null>(null);
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const [upgradeFeatureName, setUpgradeFeatureName] = useState("");
  const [loading, setLoading] = useState(true);
  const [storeIdCopied, setStoreIdCopied] = useState(false);
  const [activeTab, setActiveTab] = useState("general");
  const [saving, setSaving] = useState(false);
  const [showZomatoKey, setShowZomatoKey] = useState(false);
  const [showSwiggyKey, setShowSwiggyKey] = useState(false);
  const [showOtherKey, setShowOtherKey] = useState(false);
  
  // Password change states (email OTP based) — OTP machinery now lives in useEmailOtp
  const [passwordChangeStep, setPasswordChangeStep] = useState<"idle" | "otp_sent" | "password_form">("idle");
  const [storeAdminEmail, setStoreAdminEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const otp = useEmailOtp();
  const otpVerified = otp.status === "verified";

  // Face change states
  const [faceChangeStep, setFaceChangeStep] = useState<"idle" | "verify_old" | "capture_new" | "saving">("idle");
  const [isVerifyingOldFace, setIsVerifyingOldFace] = useState(false);
  const [oldFaceVerified, setOldFaceVerified] = useState(false);
  const [isSavingNewFace, setIsSavingNewFace] = useState(false);
  const [newFaceSamples, setNewFaceSamples] = useState<string[]>([]);
  const faceVideoRef = useRef<HTMLVideoElement>(null);
  const faceCanvasRef = useRef<HTMLCanvasElement>(null);
  const faceStreamRef = useRef<MediaStream | null>(null);
  
  const [settings, setSettings] = useState<StoreSettings>({
    name: "",
    tagline: "",
    address: "",
    address_city: "",
    address_state: "",
    address_country: "",
    address_pincode: "",
    contact_number: "",
    google_location_url: "",
    google_review_url: "",
    gst_percentage: 0,
    gst_number: "",
    takeaway_packing_charge: 0,
    upi_id: "",
    upi_name: "",
    catalog_access_type: "full_access",
    catalog_access_radius: 2,
    catalog_open_time: "",
    catalog_close_time: "",
    business_day_reset_time: "00:00",
    latitude: null,
    longitude: null,
    zomato_api_key: "",
    swiggy_api_key: "",
    other_platform_name: "",
    other_platform_api_key: "",
    operations_display_enabled: false,
    logo_url: "",
    require_customer_details: false,
    whatsapp_bill_enabled: false,
    wallet_enabled: false,
    business_whatsapp_number: "",
    currency: "INR",
    cash_counters_enabled: false,
    catalog_link_password: "",
    inventory_link_password: "",
    orders_link_password: "",
    operations_link_password: "",
    
    reservation_link_password: "",
    customer_link_password: "",
    catalog_primary_color: "#003a77",
    catalog_bg_color: "#001635",
    catalog_logo_url: "",
    catalog_theme: "default",
    catalog_colors_swapped: false,
    default_bill_format: "thermal58",
    kot_bill_print_delay_ms: 1800,
  });

  // Logo upload states
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [previewTheme, setPreviewTheme] = useState<string | null>(null);

  // Stamp Card Reward module toggle (stored in stamp_settings.is_enabled)
  const [stampModuleEnabled, setStampModuleEnabled] = useState(false);
  const [stampModuleSaving, setStampModuleSaving] = useState(false);

  // Membership Plans module toggle (stored in membership_settings.is_enabled)
  const [membershipModuleEnabled, setMembershipModuleEnabled] = useState(false);
  const [membershipModuleSaving, setMembershipModuleSaving] = useState(false);

  // Order Ticket + Bill mode (modular toggle) — controls whether the default-bill-format
  // picker shows the plain thermal/A4/A5 options or ONLY the Order Ticket + Bill options.
  const [kotBillMode, setKotBillMode] = useState<boolean>(() => isKotBillModeEnabled());

  useEffect(() => {
    fetchSettings();
    fetchStampModule();
    fetchMembershipModule();
  }, [storeId]);

  // Auto-enable Require Customer Details when any customer add-on module is on
  useEffect(() => {
    const derived = stampModuleEnabled || membershipModuleEnabled || settings.whatsapp_bill_enabled || settings.wallet_enabled;
    if (derived !== settings.require_customer_details) {
      setSettings((prev) => ({ ...prev, require_customer_details: derived }));
      onCustomerSettingChange?.(derived);
      if (storeId) {
        (supabase as any)
          .from("salezy_stores")
          .update({ require_customer_details: derived })
          .eq("id", storeId)
          .then(() => {});
      }
    }
  }, [stampModuleEnabled, membershipModuleEnabled, settings.whatsapp_bill_enabled, settings.wallet_enabled, storeId]);

  // Auto-disable add-on-gated modules when their add-on is no longer active
  useEffect(() => {
    if (!storeId || addonsLoading) return;
    if (!hasLoyaltyAddon && stampModuleEnabled) {
      (supabase as any)
        .from("salezy_stamp_settings")
        .update({ is_enabled: false })
        .eq("store_id", storeId)
        .then(() => setStampModuleEnabled(false));
    }
    if (!hasMembershipAddon && membershipModuleEnabled) {
      (supabase as any)
        .from("salezy_membership_settings")
        .update({ is_enabled: false })
        .eq("store_id", storeId)
        .then(() => setMembershipModuleEnabled(false));
    }
    if (!hasWhatsAppAddon && settings.whatsapp_bill_enabled) {
      (supabase as any)
        .from("salezy_stores")
        .update({ whatsapp_bill_enabled: false })
        .eq("id", storeId)
        .then(() => setSettings((prev) => ({ ...prev, whatsapp_bill_enabled: false })));
    }
    if (!hasWalletAddon && settings.wallet_enabled) {
      (supabase as any)
        .from("salezy_stores")
        .update({ wallet_enabled: false })
        .eq("id", storeId)
        .then(() => setSettings((prev) => ({ ...prev, wallet_enabled: false })));
    }
  }, [addonsLoading, hasLoyaltyAddon, hasMembershipAddon, hasWhatsAppAddon, hasWalletAddon, stampModuleEnabled, membershipModuleEnabled, settings.whatsapp_bill_enabled, settings.wallet_enabled, storeId]);

  useEffect(() => {
    if (!storeId || addonsLoading) return;

    const addonKeysToEnable: AddonKey[] = [];
    const shouldAutoEnable = (key: AddonKey) => localStorage.getItem(`addon_feature_autosync:${storeId}:${key}`) !== "done";

    if (hasLoyaltyAddon && !stampModuleEnabled && shouldAutoEnable("loyalty_card")) addonKeysToEnable.push("loyalty_card");
    if (hasMembershipAddon && !membershipModuleEnabled && shouldAutoEnable("membership")) addonKeysToEnable.push("membership");
    if (hasWhatsAppAddon && !settings.whatsapp_bill_enabled && shouldAutoEnable("whatsapp_bill")) addonKeysToEnable.push("whatsapp_bill");
    if (hasWalletAddon && !settings.wallet_enabled && shouldAutoEnable("virtual_wallet")) addonKeysToEnable.push("virtual_wallet");
    if (addonKeysToEnable.length === 0) return;

    enableStoreAddonFeatures(storeId, addonKeysToEnable)
      .then(() => {
        addonKeysToEnable.forEach((key) => localStorage.setItem(`addon_feature_autosync:${storeId}:${key}`, "done"));
        if (addonKeysToEnable.includes("loyalty_card")) setStampModuleEnabled(true);
        if (addonKeysToEnable.includes("membership")) setMembershipModuleEnabled(true);
        if (addonKeysToEnable.includes("whatsapp_bill")) setSettings((prev) => ({ ...prev, whatsapp_bill_enabled: true, require_customer_details: true }));
        if (addonKeysToEnable.includes("virtual_wallet")) setSettings((prev) => ({ ...prev, wallet_enabled: true, require_customer_details: true }));
      })
      .catch((error) => console.error("Add-on feature auto-sync failed:", error));
  }, [addonsLoading, hasLoyaltyAddon, hasMembershipAddon, hasWhatsAppAddon, hasWalletAddon, stampModuleEnabled, membershipModuleEnabled, settings.whatsapp_bill_enabled, settings.wallet_enabled, storeId]);

  useEffect(() => {
    if (!storeId || addonsLoading) return;
    if (hasLoyaltyAddon && stampModuleEnabled) localStorage.setItem(`addon_feature_autosync:${storeId}:loyalty_card`, "done");
    if (hasMembershipAddon && membershipModuleEnabled) localStorage.setItem(`addon_feature_autosync:${storeId}:membership`, "done");
    if (hasWhatsAppAddon && settings.whatsapp_bill_enabled) localStorage.setItem(`addon_feature_autosync:${storeId}:whatsapp_bill`, "done");
    if (hasWalletAddon && settings.wallet_enabled) localStorage.setItem(`addon_feature_autosync:${storeId}:virtual_wallet`, "done");
  }, [addonsLoading, hasLoyaltyAddon, hasMembershipAddon, hasWhatsAppAddon, hasWalletAddon, stampModuleEnabled, membershipModuleEnabled, settings.whatsapp_bill_enabled, settings.wallet_enabled, storeId]);

  useEffect(() => {
    const handleAddonActivated = (event: Event) => {
      const detail = (event as CustomEvent<{ storeId?: string; addonKey?: string }>).detail;
      if (detail?.storeId && detail.storeId !== storeId) return;
      if (detail?.addonKey) localStorage.setItem(`addon_feature_autosync:${storeId}:${detail.addonKey}`, "done");
      if (detail?.addonKey === "loyalty_card") setStampModuleEnabled(true);
      if (detail?.addonKey === "membership") setMembershipModuleEnabled(true);
      if (detail?.addonKey === "whatsapp_bill") setSettings((prev) => ({ ...prev, whatsapp_bill_enabled: true, require_customer_details: true }));
      if (detail?.addonKey === "virtual_wallet") setSettings((prev) => ({ ...prev, wallet_enabled: true, require_customer_details: true }));
      refetchAddons?.();
    };
    window.addEventListener("store-addon-activated", handleAddonActivated);
    return () => window.removeEventListener("store-addon-activated", handleAddonActivated);
  }, [refetchAddons, storeId]);

  const fetchMembershipModule = async () => {
    const { data } = await (supabase as any)
      .from("salezy_membership_settings")
      .select("is_enabled")
      .eq("store_id", storeId)
      .maybeSingle();
    setMembershipModuleEnabled(!!data?.is_enabled);
  };

  const handleMembershipModuleToggle = async (checked: boolean) => {
    setMembershipModuleSaving(true);
    const previous = membershipModuleEnabled;
    setMembershipModuleEnabled(checked);
    try {
      const { data: existing } = await (supabase as any)
        .from("salezy_membership_settings")
        .select("id")
        .eq("store_id", storeId)
        .maybeSingle();

      if (existing?.id) {
        const { error } = await (supabase as any)
          .from("salezy_membership_settings")
          .update({ is_enabled: checked })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any)
          .from("salezy_membership_settings")
          .insert({ store_id: storeId, is_enabled: checked });
        if (error) throw error;
      }
      toast({ title: checked ? "Membership Plans enabled" : "Membership Plans disabled" });
    } catch (err) {
      console.error(err);
      setMembershipModuleEnabled(previous);
      toast({ title: "Failed to update Membership Plans", variant: "destructive" });
    } finally {
      setMembershipModuleSaving(false);
    }
  };

  const fetchStampModule = async () => {
    const { data } = await supabase
      .from("salezy_stamp_settings")
      .select("is_enabled")
      .eq("store_id", storeId)
      .maybeSingle();
    setStampModuleEnabled(!!data?.is_enabled);
  };

  const handleStampModuleToggle = async (checked: boolean) => {
    setStampModuleSaving(true);
    const previous = stampModuleEnabled;
    setStampModuleEnabled(checked);
    try {
      const { data: existing } = await supabase
        .from("salezy_stamp_settings")
        .select("id")
        .eq("store_id", storeId)
        .maybeSingle();

      if (existing?.id) {
        const { error } = await supabase
          .from("salezy_stamp_settings")
          .update({ is_enabled: checked })
          .eq("id", existing.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("salezy_stamp_settings")
          .insert({ store_id: storeId, is_enabled: checked });
        if (error) throw error;
      }
      toast({ title: checked ? "Stamp Card Reward enabled" : "Stamp Card Reward disabled" });
    } catch (err) {
      console.error(err);
      setStampModuleEnabled(previous);
      toast({ title: "Failed to update Stamp Card Reward", variant: "destructive" });
    } finally {
      setStampModuleSaving(false);
    }
  };

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("salezy_stores")
        .select("name, tagline, address, contact_number, google_location_url, google_review_url, gst_percentage, gst_number, takeaway_packing_charge, upi_id, upi_name, catalog_access_type, catalog_access_radius, catalog_open_time, catalog_close_time, latitude, longitude, zomato_api_key, swiggy_api_key, other_platform_name, other_platform_api_key, operations_display_enabled, logo_url, require_customer_details, whatsapp_bill_enabled, wallet_enabled, business_whatsapp_number, currency, cash_counters_enabled, catalog_link_password, inventory_link_password, orders_link_password, operations_link_password, reservation_link_password, customer_link_password, catalog_primary_color, catalog_bg_color, catalog_logo_url, catalog_theme, catalog_colors_swapped, slug")
        .eq("id", storeId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          name: data.name || "",
          tagline: data.tagline || "",
          address: data.address || "",
          address_city: "",
          address_state: "",
          address_country: "",
          address_pincode: "",
          contact_number: data.contact_number || "",
          google_location_url: data.google_location_url || "",
          google_review_url: (data as any).google_review_url || "",
          gst_percentage: data.gst_percentage || 0,
          gst_number: (data as any).gst_number || "",
          takeaway_packing_charge: data.takeaway_packing_charge || 0,
          upi_id: data.upi_id || "",
          upi_name: data.upi_name || "",
          catalog_access_type: (data as any).catalog_access_type || "full_access",
          catalog_access_radius: (data as any).catalog_access_radius || 2,
          catalog_open_time: (data as any).catalog_open_time || "",
          catalog_close_time: (data as any).catalog_close_time || "",
          business_day_reset_time:
            (typeof window !== "undefined"
              ? localStorage.getItem(`business_day_reset_time:${storeId}`)
              : null) ||
            (data as any).business_day_reset_time?.slice(0, 5) ||
            "00:00",
          latitude: data.latitude || null,
          longitude: data.longitude || null,
          zomato_api_key: (data as any).zomato_api_key || "",
          swiggy_api_key: (data as any).swiggy_api_key || "",
          other_platform_name: (data as any).other_platform_name || "",
          other_platform_api_key: (data as any).other_platform_api_key || "",
          operations_display_enabled: (data as any).operations_display_enabled || false,
          logo_url: (data as any).logo_url || "",
          require_customer_details: (data as any).require_customer_details || false,
          whatsapp_bill_enabled: (data as any).whatsapp_bill_enabled || false,
          wallet_enabled: (data as any).wallet_enabled || false,
          business_whatsapp_number: (data as any).business_whatsapp_number || "",
          currency: (data as any).currency || "INR",
          cash_counters_enabled: (data as any).cash_counters_enabled || false,
          catalog_link_password: (data as any).catalog_link_password || "",
          inventory_link_password: (data as any).inventory_link_password || "",
          orders_link_password: (data as any).orders_link_password || "",
          operations_link_password: (data as any).operations_link_password || "",
          
          reservation_link_password: (data as any).reservation_link_password || "",
          customer_link_password: (data as any).customer_link_password || "",
          catalog_primary_color: (data as any).catalog_primary_color || "#003a77",
          catalog_bg_color: (data as any).catalog_bg_color || "#001635",
          catalog_logo_url: (data as any).catalog_logo_url || "",
          catalog_theme: (data as any).catalog_theme || "default",
          catalog_colors_swapped: (data as any).catalog_colors_swapped || false,
          default_bill_format: (data as any).default_bill_format || "thermal58",
          kot_bill_print_delay_ms:
            typeof (data as any).kot_bill_print_delay_ms === "number"
              ? (data as any).kot_bill_print_delay_ms
              : (() => {
                  try {
                    const stored = localStorage.getItem(
                      `kot_bill_print_delay_ms:${storeId}`,
                    );
                    const n = stored ? Number(stored) : NaN;
                    return Number.isFinite(n) ? n : 1800;
                  } catch {
                    return 1800;
                  }
                })(),

        });
        if ((data as any).slug) setStoreSlug((data as any).slug);

        // Address breakdown columns are fetched separately so older hosts
        // without these columns still load the rest of the settings.
        try {
          const { data: addr } = await (supabase as any)
            .from("salezy_stores")
            .select("address_city, address_state, address_country, address_pincode")
            .eq("id", storeId)
            .maybeSingle();
          if (addr) {
            setSettings((prev) => ({
              ...prev,
              address_city: addr.address_city || "",
              address_state: addr.address_state || "",
              address_country: addr.address_country || "",
              address_pincode: addr.address_pincode || "",
            }));
          }
        } catch {
          // columns not present on this host yet
        }
      }
    } catch (error) {
      console.error("Error fetching settings:", error);
      toast({
        title: "Error",
        description: "Failed to load settings",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const showProFeatureDialog = (featureName: string) => {
    setUpgradeFeatureName(featureName);
    setShowUpgradeDialog(true);
  };

  const handleSave = async () => {
    // Check if starter user selected pro-only features
    if (!isPro) {
      const proFeaturesSelected: string[] = [];
      if (settings.catalog_theme !== "default") proFeaturesSelected.push("Premium Catalog Theme");
      if (settings.catalog_open_time || settings.catalog_close_time) proFeaturesSelected.push("Catalog Operating Hours");
      if (settings.catalog_access_type === "location_based") proFeaturesSelected.push("Location Based Access");
      if (proFeaturesSelected.length > 0) {
        setUpgradeFeatureName(proFeaturesSelected.join(", "));
        setShowUpgradeDialog(true);
        return;
      }
    }

    setSaving(true);
    try {
      // Extract lat/lng from Google URL if location_based is selected
      let latitude = settings.latitude;
      let longitude = settings.longitude;
      
      if (settings.catalog_access_type === "location_based" && settings.google_location_url) {
        const extracted = extractLatLngFromGoogleUrl(settings.google_location_url);
        if (extracted) {
          latitude = extracted.latitude;
          longitude = extracted.longitude;
        }
      }

      const clampedKotDelay = Math.max(
        0,
        Math.min(10000, Number(settings.kot_bill_print_delay_ms) || 1800)
      );

      const basePayload: Record<string, unknown> = {
          name: settings.name,
          tagline: settings.tagline,
          address: settings.address,
          address_city: settings.address_city?.trim() || null,
          address_state: settings.address_state?.trim() || null,
          address_country: settings.address_country?.trim() || null,
          address_pincode: settings.address_pincode?.trim() || null,
          contact_number: settings.contact_number,
          google_location_url: settings.google_location_url,
          google_review_url: settings.google_review_url,
          gst_percentage: settings.gst_percentage,
          gst_number: settings.gst_number?.trim() || null,
          takeaway_packing_charge: settings.takeaway_packing_charge,
          upi_id: settings.upi_id,
          upi_name: settings.upi_name,
          catalog_access_type: settings.catalog_access_type,
          catalog_access_radius: settings.catalog_access_radius,
          catalog_open_time: settings.catalog_open_time || null,
          catalog_close_time: settings.catalog_close_time || null,
          latitude: latitude,
          longitude: longitude,
          zomato_api_key: settings.zomato_api_key || null,
          swiggy_api_key: settings.swiggy_api_key || null,
          other_platform_name: settings.other_platform_name || null,
          other_platform_api_key: settings.other_platform_api_key || null,
          operations_display_enabled: settings.operations_display_enabled,
          logo_url: settings.logo_url || null,
          require_customer_details: settings.require_customer_details,
          whatsapp_bill_enabled: settings.whatsapp_bill_enabled,
          wallet_enabled: settings.wallet_enabled,
          business_whatsapp_number: settings.business_whatsapp_number || null,
          currency: settings.currency,
          cash_counters_enabled: settings.cash_counters_enabled,
          catalog_link_password: settings.catalog_link_password || null,
          inventory_link_password: settings.inventory_link_password || null,
          orders_link_password: settings.orders_link_password || null,
          operations_link_password: settings.operations_link_password || null,
          
          reservation_link_password: settings.reservation_link_password || null,
          customer_link_password: settings.customer_link_password || null,
          catalog_primary_color: settings.catalog_primary_color || null,
          catalog_bg_color: settings.catalog_bg_color || null,
          catalog_logo_url: settings.catalog_logo_url || null,
          catalog_theme: settings.catalog_theme || "default",
          catalog_colors_swapped: settings.catalog_colors_swapped,
          default_bill_format: settings.default_bill_format || "thermal58",
      };

      // Try with the new kot_bill_print_delay_ms column; if the host DB
      // hasn't had the migration applied yet, retry without it and persist
      // the value in localStorage so the setting still works client-side.
      let { error } = await supabase
        .from("salezy_stores")
        .update({ ...basePayload, kot_bill_print_delay_ms: clampedKotDelay } as any)
        .eq("id", storeId);

      if (error && /kot_bill_print_delay_ms/i.test(error.message || "")) {
        const retry = await supabase
          .from("salezy_stores")
          .update(basePayload as any)
          .eq("id", storeId);
        error = retry.error;
      }

      if (error) throw error;

      try {
        localStorage.setItem(
          `kot_bill_print_delay_ms:${storeId}`,
          String(clampedKotDelay),
        );
      } catch {}



      // Update local state with extracted coordinates
      setSettings(prev => ({ ...prev, latitude, longitude }));

      // Update localStorage with new name
      const stored = localStorage.getItem("currentStore");
      if (stored) {
        const store = JSON.parse(stored);
        store.name = settings.name;
        localStorage.setItem("currentStore", JSON.stringify(store));
      }

      // Persist business day reset time locally (host DB column pending)
      try {
        localStorage.setItem(
          `business_day_reset_time:${storeId}`,
          settings.business_day_reset_time || "00:00",
        );
      } catch {}

      void syncStoreById("head-admin", storeId);

      toast({
        title: "Settings saved",
        description: "Your business settings have been updated successfully",
      });
    } catch (error) {
      console.error("Error saving settings:", error);
      toast({
        title: "Error",
        description: "Failed to save settings",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof StoreSettings, value: string | number | boolean | null) => {
    setSettings((prev) => ({ ...prev, [field]: value }));
    
    // Auto-extract coordinates when Google URL changes
    if (field === "google_location_url" && typeof value === "string") {
      const extracted = extractLatLngFromGoogleUrl(value);
      if (extracted) {
        setSettings(prev => ({
          ...prev,
          latitude: extracted.latitude,
          longitude: extracted.longitude
        }));
      }
    }
  };

  // Logo upload handler
  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid File",
        description: "Please upload an image file (JPG, PNG, etc.)",
        variant: "destructive",
      });
      return;
    }

    // Validate file size (max 2MB)
    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File Too Large",
        description: "Logo must be smaller than 2MB",
        variant: "destructive",
      });
      return;
    }

    setIsUploadingLogo(true);

    try {
      const fileExt = (file.name.split('.').pop() || 'png').toLowerCase();
      const fileName = `${storeId}-logo-${Date.now()}.${fileExt}`;

      // Read current store credentials (set on admin login) to authorize the upload server-side
      const stored = localStorage.getItem("currentStore");
      const accessCode = stored ? (JSON.parse(stored)?.access_code ?? "") : "";
      if (!accessCode) throw new Error("Missing store credentials. Please sign in again.");

      // Convert file to base64
      const dataBase64: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });

      const { data: uploadRes, error: uploadError } = await supabase.functions.invoke(
        "upload-public-asset",
        {
          body: {
            bucket: "store-logos",
            fileName,
            contentType: file.type,
            dataBase64,
            storeId,
            accessCode,
          },
        }
      );

      if (uploadError || !uploadRes?.success) {
        throw new Error(uploadError?.message || uploadRes?.error || "Upload failed");
      }

      const publicUrl = uploadRes.publicUrl as string;

      // Update settings state
      setSettings(prev => ({ ...prev, logo_url: publicUrl }));

      // Save to database immediately
      const { error: dbError } = await supabase
        .from("salezy_stores")
        .update({ logo_url: publicUrl } as any)
        .eq("id", storeId);

      if (dbError) throw dbError;

      void syncStoreById("head-admin", storeId);

      toast({
        title: "Logo Uploaded",
        description: "Your store logo has been uploaded successfully",
      });
    } catch (error) {
      console.error("Logo upload error:", error);
      toast({
        title: "Upload Failed",
        description: "Failed to upload logo. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUploadingLogo(false);
      // Reset file input
      if (logoInputRef.current) {
        logoInputRef.current.value = '';
      }
    }
  };

  // Remove logo handler
  const handleRemoveLogo = async () => {
    try {
      // Update database to remove logo_url
      const { error } = await supabase
        .from("salezy_stores")
        .update({ logo_url: null } as any)
        .eq("id", storeId);

      if (error) throw error;

      void syncStoreById("head-admin", storeId);

      setSettings(prev => ({ ...prev, logo_url: "" }));

      toast({
        title: "Logo Removed",
        description: "Your store logo has been removed",
      });
    } catch (error) {
      console.error("Remove logo error:", error);
      toast({
        title: "Error",
        description: "Failed to remove logo. Please try again.",
        variant: "destructive",
      });
    }
  };

  // Password change functions (Email OTP based)
  const startCamera = useCallback(async () => {
    // No-op: camera is no longer used for password change
  }, []);

  const stopCamera = useCallback(() => {
    // No-op: camera is no longer used for password change
  }, []);

  const handleStartPasswordChange = async () => {
    try {
      const { data: storeData, error: fetchError } = await supabase
        .from("salezy_stores")
        .select("email, owner_name")
        .eq("id", storeId)
        .maybeSingle();

      if (fetchError) throw fetchError;

      const email = storeData?.email?.trim();
      if (!email) {
        toast({
          title: "No Email Found",
          description: "This store does not have a registered email address. Please contact support.",
          variant: "destructive",
        });
        return;
      }

      const normalizedEmail = email.toLowerCase();
      setStoreAdminEmail(normalizedEmail);

      const ok = await otp.sendOtp({
        email: normalizedEmail,
        storeId,
        ownerName: storeData?.owner_name ?? undefined,
      });

      if (!ok) return;

      setPasswordChangeStep("otp_sent");
      toast({
        title: "Verification Code Sent",
        description: `A 6-digit code has been sent to ${normalizedEmail}.`,
      });
    } catch (error) {
      console.error("Send OTP error:", error);
      toast({
        title: "Error",
        description: "Failed to send verification code. Please try again.",
        variant: "destructive",
      });
    }
  };

  const handleResendOtp = async () => {
    if (!storeAdminEmail) return;
    const ok = await otp.resendOtp();
    if (ok) {
      toast({
        title: "Code Resent",
        description: `A new code has been sent to ${storeAdminEmail}.`,
      });
    }
  };

  const handleVerifyOtp = async () => {
    const result = await otp.verifyOtp();
    if (result.success) {
      setPasswordChangeStep("password_form");
      toast({
        title: "Email Verified",
        description: "You can now set a new password.",
      });
    }
  };

  const handleChangePassword = async () => {
    if (!newPassword || !confirmPassword) {
      toast({
        title: "Required Fields",
        description: "Please enter both password fields.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword.length < 6) {
      toast({
        title: "Password Too Short",
        description: "Password must be at least 6 characters.",
        variant: "destructive",
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      toast({
        title: "Passwords Don't Match",
        description: "New password and confirm password must match.",
        variant: "destructive",
      });
      return;
    }

    setIsChangingPassword(true);

    try {
      const { error } = await supabase
        .from("salezy_stores")
        .update({ admin_password: newPassword })
        .eq("id", storeId);

      if (error) throw error;

      const stored = localStorage.getItem("currentStore");
      if (stored) {
        const store = JSON.parse(stored);
        store.admin_password = newPassword;
        localStorage.setItem("currentStore", JSON.stringify(store));
      }

      void syncStoreById("head-admin", storeId);

      toast({
        title: "Password Changed",
        description: "Your password has been updated successfully.",
      });

      setNewPassword("");
      setConfirmPassword("");
      setPasswordChangeStep("idle");
      otp.reset();
    } catch (error) {
      console.error("Password change error:", error);
      toast({
        title: "Error",
        description: "Failed to change password. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  const cancelPasswordChange = () => {
    setPasswordChangeStep("idle");
    setNewPassword("");
    setConfirmPassword("");
    otp.reset();
  };

  // Face change functions
  const startFaceCamera = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera API not supported");
      }

      if (faceStreamRef.current) {
        faceStreamRef.current.getTracks().forEach((track) => track.stop());
        faceStreamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });

      faceStreamRef.current = stream;

      if (faceVideoRef.current) {
        faceVideoRef.current.srcObject = stream;
        await faceVideoRef.current.play().catch(() => undefined);
      }
    } catch (error) {
      console.error("Face camera start error:", error);
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const stopFaceCamera = useCallback(() => {
    if (faceVideoRef.current) {
      faceVideoRef.current.srcObject = null;
    }

    if (faceStreamRef.current) {
      faceStreamRef.current.getTracks().forEach((track) => track.stop());
      faceStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (faceChangeStep !== "verify_old" && faceChangeStep !== "capture_new") {
      return;
    }

    let cancelled = false;

    const initializeFaceCamera = async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (!cancelled) {
        await startFaceCamera();
      }
    };

    void initializeFaceCamera();

    return () => {
      cancelled = true;
      stopFaceCamera();
    };
  }, [faceChangeStep, startFaceCamera, stopFaceCamera]);

  const handleStartFaceChange = async () => {
    const { data } = await supabase
      .from("salezy_stores")
      .select("admin_face_data")
      .eq("id", storeId)
      .maybeSingle();

    if (!data?.admin_face_data) {
      toast({
        title: "No Face Registered",
        description: "You need to register your face first. Use the Change Password feature to register.",
        variant: "destructive",
      });
      return;
    }

    setFaceChangeStep("verify_old");
    setNewFaceSamples([]);
  };

  const verifyOldFace = async () => {
    if (!faceVideoRef.current || !faceCanvasRef.current) return;

    setIsVerifyingOldFace(true);

    const canvas = faceCanvasRef.current;
    const video = faceVideoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    try {
      const { data: storeData } = await supabase
        .from("salezy_stores")
        .select("admin_face_data, name")
        .eq("id", storeId)
        .maybeSingle();

      if (!storeData?.admin_face_data) {
        toast({
          title: "Error",
          description: "No face data found. Please register your face first.",
          variant: "destructive",
        });
        return;
      }

      // Verify face using AI
      const data = await verifyFaceMatch({
        capturedImage,
        storedFaceData: storeData.admin_face_data,
      });

      if (data.verified) {
        setOldFaceVerified(true);
        setFaceChangeStep("capture_new");
        toast({
          title: "Face Verified",
          description: "Now scan your new face to update.",
        });
      } else {
        toast({
          title: "Verification Failed",
          description: data.message || "Face not recognized. Please try again.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Face verification error:", error);
      toast({
        title: "Error",
        description: "Face verification failed. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsVerifyingOldFace(false);
    }
  };

  const captureAndSaveNewFace = async () => {
    if (!faceVideoRef.current || !faceCanvasRef.current) return;

    setIsSavingNewFace(true);

    const canvas = faceCanvasRef.current;
    const video = faceVideoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    
    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);
    const nextSamples = [...newFaceSamples, capturedImage];

    try {
      if (nextSamples.length < REQUIRED_FACE_SAMPLES) {
        setNewFaceSamples(nextSamples);
        toast({
          title: `Sample ${nextSamples.length} saved`,
          description: `${getFaceSamplePrompt(nextSamples.length)} Capture the next angle.`,
        });
        return;
      }

      // Check face uniqueness before saving
      const uniquenessResult = await checkFaceUniqueness({
        newFaceImages: nextSamples,
        excludeStoreId: storeId,
      });

      if (!uniquenessResult.unique) {
        toast({
          title: "Face Already Registered",
          description: `This face is already registered to "${uniquenessResult.conflictStoreName}". Each store must have a unique admin face.`,
          variant: "destructive",
        });
        setNewFaceSamples([]);
        setIsSavingNewFace(false);
        return;
      }

      const { error } = await supabase
        .from("salezy_stores")
        .update({ admin_face_data: serializeFaceRegistration(nextSamples) })
        .eq("id", storeId);

      if (error) throw error;

      void syncStoreById("head-admin", storeId);

      toast({
        title: "Face Updated",
        description: "Your new face has been saved successfully.",
      });

      // Reset state
      stopFaceCamera();
      setFaceChangeStep("idle");
      setOldFaceVerified(false);
      
      setNewFaceSamples([]);
    } catch (error) {
      console.error("Face save error:", error);
      toast({
        title: "Error",
        description: "Failed to save new face. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSavingNewFace(false);
    }
  };

  const cancelFaceChange = () => {
    stopFaceCamera();
    setFaceChangeStep("idle");
    setOldFaceVerified(false);
    setNewFaceSamples([]);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Business Settings</h2>
        <p className="text-muted-foreground">Configure your store details for digital catalog and billing</p>
      </div>


      <Tabs defaultValue="general" value={activeTab} onValueChange={setActiveTab} className="w-full">
        <div className="mb-6 -mx-2 px-2 overflow-x-auto sm:mx-0 sm:px-0 sm:overflow-visible">
          <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-7">
            <TabsTrigger value="subscription-overview" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <CreditCard className="w-3.5 h-3.5 hidden sm:inline" />
              Subscription
            </TabsTrigger>
            <TabsTrigger value="general" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Settings2 className="w-3.5 h-3.5 hidden sm:inline" />
              General
            </TabsTrigger>
            <TabsTrigger value="your-details" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <IdCard className="w-3.5 h-3.5 hidden sm:inline" />
              Your Details
            </TabsTrigger>
            <TabsTrigger
              value="digital-catalog"
              disabled={isLocal}
              onClick={(e) => {
                if (isLocal) {
                  e.preventDefault();
                  toast({ title: "Not available on Local plan", description: "Digital Catalog requires a cloud plan.", variant: "destructive" });
                }
              }}
              className="gap-1.5 text-xs sm:text-sm whitespace-nowrap data-[disabled]:opacity-60 data-[disabled]:cursor-not-allowed"
            >
              <Smartphone className="w-3.5 h-3.5 hidden sm:inline" />
              Digital Catalog
              {isLocal && <Lock className="w-3 h-3 ml-1 text-muted-foreground" />}
            </TabsTrigger>
            <TabsTrigger
              value="modules"
              disabled={isLocal}
              onClick={(e) => {
                if (isLocal) {
                  e.preventDefault();
                  toast({ title: "Not available on Local plan", description: "Modules require a cloud plan.", variant: "destructive" });
                }
              }}
              className="gap-1.5 text-xs sm:text-sm whitespace-nowrap data-[disabled]:opacity-60 data-[disabled]:cursor-not-allowed"
            >
              <ToggleLeft className="w-3.5 h-3.5 hidden sm:inline" />
              Modules
              {isLocal && <Lock className="w-3 h-3 ml-1 text-muted-foreground" />}
            </TabsTrigger>
            <TabsTrigger
              value="shared-links"
              disabled={isLocal}
              onClick={(e) => {
                if (isLocal) {
                  e.preventDefault();
                  toast({ title: "Not available on Local plan", description: "Shared Links require a cloud plan.", variant: "destructive" });
                }
              }}
              className="gap-1.5 text-xs sm:text-sm whitespace-nowrap data-[disabled]:opacity-60 data-[disabled]:cursor-not-allowed"
            >
              <Link2 className="w-3.5 h-3.5 hidden sm:inline" />
              Shared Links
              {isLocal && <Lock className="w-3 h-3 ml-1 text-muted-foreground" />}
            </TabsTrigger>
            <TabsTrigger value="subscription" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Receipt className="w-3.5 h-3.5 hidden sm:inline" />
              Invoice History
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: General */}
        {/* Tab: Subscription Overview */}
        <TabsContent value="subscription-overview">
          <div className="space-y-6">
            {storeCreatedAt && (
              <SubscriptionStatus storeId={storeId} storeCreatedAt={storeCreatedAt} />
            )}
            <AddonExpiryStatus storeId={storeId} />
            <HoldStoreCard storeId={storeId} />
          </div>
        </TabsContent>

        <TabsContent value="general">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Business Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="w-5 h-5" />
              Business Details
            </CardTitle>
            <CardDescription>Basic information displayed on catalog and bills</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Logo Upload Section */}
            <div className="space-y-2">
              <Label>Store Logo</Label>
              <div className="flex items-start gap-4">
                {settings.logo_url ? (
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-lg border border-border overflow-hidden bg-muted">
                      <img 
                        src={settings.logo_url} 
                        alt="Store Logo" 
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Remove logo"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="w-24 h-24 rounded-lg border-2 border-dashed border-muted-foreground/25 flex items-center justify-center bg-muted/50">
                    <ImageIcon className="w-8 h-8 text-muted-foreground/50" />
                  </div>
                )}
                <div className="flex flex-col gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="hidden"
                    id="logo-upload"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={isUploadingLogo}
                  >
                    {isUploadingLogo ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4 mr-1" />
                        {settings.logo_url ? "Change Logo" : "Upload Logo"}
                      </>
                    )}
                  </Button>
                  <p className="text-xs text-muted-foreground">
                    Max 2MB, JPG/PNG
                  </p>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">Will appear on printed bills</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="name">Store Name</Label>
              <Input
                id="name"
                value={settings.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Enter store name"
              />
              <p className="text-xs text-muted-foreground">Displayed on digital catalog and bills</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="store-id" className="flex items-center gap-2">
                <Fingerprint className="w-4 h-4" />
                Store ID
              </Label>
              <div className="relative">
                <Input
                  id="store-id"
                  value={storeId || ""}
                  readOnly
                  disabled
                  className="pr-10 font-mono text-xs"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7"
                  onClick={async () => {
                    if (!storeId) return;
                    try {
                      await navigator.clipboard.writeText(storeId);
                      setStoreIdCopied(true);
                      toast({ title: "Copied", description: "Store ID copied to clipboard." });
                      setTimeout(() => setStoreIdCopied(false), 2000);
                    } catch {
                      toast({ title: "Copy failed", variant: "destructive" });
                    }
                  }}
                  title="Copy Store ID"
                >
                  {storeIdCopied ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Unique identifier for your store. Cannot be changed.</p>
            </div>


            <div className="space-y-2">
              <Label htmlFor="tagline">Tagline</Label>
              <Input
                id="tagline"
                value={settings.tagline}
                onChange={(e) => handleChange("tagline", e.target.value)}
                placeholder="e.g., Authentic Italian Cuisine"
              />
              <p className="text-xs text-muted-foreground">e.g., Pure Veg | Since 2020 | Family Store</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={settings.address}
                onChange={(e) => handleChange("address", e.target.value)}
                placeholder="Location / street area (e.g. Newtown)"
                rows={2}
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="address_city"
                  value={settings.address_city}
                  onChange={(e) => handleChange("address_city", e.target.value)}
                  placeholder="City (e.g. Kolkata)"
                />
                <Input
                  id="address_state"
                  value={settings.address_state}
                  onChange={(e) => handleChange("address_state", e.target.value)}
                  placeholder="State (e.g. West Bengal)"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  id="address_country"
                  value={settings.address_country}
                  onChange={(e) => handleChange("address_country", e.target.value)}
                  placeholder="Country (e.g. India)"
                />
                <Input
                  id="address_pincode"
                  value={settings.address_pincode}
                  onChange={(e) => handleChange("address_pincode", e.target.value)}
                  placeholder="PIN (e.g. 700156)"
                  className="font-mono"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Displayed on bills and on your subscription invoice as LOCATION, CITY, STATE with the
                COUNTRY in bold capitals below, followed by the PIN.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Contact & Location */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5" />
              Contact & Location
            </CardTitle>
            <CardDescription>Contact details and location settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="phone">Phone Number</Label>
              <Input
                id="phone"
                value={formatMaskedPhone(settings.contact_number)}
                onChange={(e) => handleChange("contact_number", e.target.value)}
                placeholder="+91 XXXXX43210"
              />
              <p className="text-xs text-muted-foreground">Call button on digital catalog and displayed on bills</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="google_url">Google location URL</Label>
              <Input
                id="google_url"
                value={settings.google_location_url}
                onChange={(e) => handleChange("google_location_url", e.target.value)}
                placeholder="https://maps.google.com/..."
              />
              <p className="text-xs text-muted-foreground">Coordinates will be auto-extracted. Use format with @lat,lng</p>
              {settings.latitude && settings.longitude && (
                <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-2 rounded">
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Coordinates extracted: {settings.latitude.toFixed(6)}, {settings.longitude.toFixed(6)}</span>
                </div>
              )}
            </div>


            <div className="space-y-2">
              <Label htmlFor="google_review_url">Google review URL</Label>
              <Input
                id="google_review_url"
                value={settings.google_review_url}
                onChange={(e) => handleChange("google_review_url", e.target.value)}
                placeholder="https://g.page/r/..."
              />
              <p className="text-xs text-muted-foreground">Google review link for customers to leave reviews</p>
            </div>
          </CardContent>
        </Card>



        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Tax & Charges
            </CardTitle>
            <CardDescription>GST and additional charges</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="gst">GST / Tax (%)</Label>
              <Input
                id="gst"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={settings.gst_percentage}
                onChange={(e) => handleChange("gst_percentage", parseFloat(e.target.value) || 0)}
                placeholder="5"
              />
              <p className="text-xs text-muted-foreground">Applied to all orders and shown on bills</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gst_number">GST Number (Optional)</Label>
              <Input
                id="gst_number"
                value={settings.gst_number}
                onChange={(e) => handleChange("gst_number", e.target.value.toUpperCase())}
                placeholder="e.g., 22AAAAA0000A1Z5"
                maxLength={20}
              />
              <p className="text-xs text-muted-foreground">If provided, displayed on all bills below the store phone number</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="packing">Takeaway Packing Charge ({cs})</Label>
              <Input
                id="packing"
                type="number"
                min="0"
                step="1"
                value={settings.takeaway_packing_charge}
                onChange={(e) => handleChange("takeaway_packing_charge", parseFloat(e.target.value) || 0)}
                placeholder="20"
              />
              <p className="text-xs text-muted-foreground">Added to takeaway orders</p>
            </div>


          </CardContent>
        </Card>


        {/* UPI Payment */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              UPI Payment
            </CardTitle>
            <CardDescription>UPI details for bill QR code</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="upi_id">UPI ID</Label>
                  <Input
                    id="upi_id"
                    value={settings.upi_id}
                    onChange={(e) => handleChange("upi_id", e.target.value)}
                    placeholder="store@upi"
                  />
                  <p className="text-xs text-muted-foreground">e.g., yourname@oksbi / yourname@okaxis / 9876543210@ybl</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="upi_name">UPI Name</Label>
                  <Input
                    id="upi_name"
                    value={settings.upi_name}
                    onChange={(e) => handleChange("upi_name", e.target.value)}
                    placeholder="Store Name"
                  />
                  <p className="text-xs text-muted-foreground">Displayed alongside UPI QR on bills</p>
                </div>
              </div>

              {settings.upi_id && (
                <div className="flex flex-col items-center justify-center p-4 border border-border rounded-lg bg-muted/30">
                  <p className="text-sm font-medium mb-3">UPI QR Preview</p>
                  <div className="bg-white p-4 rounded-lg">
                    <img
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=upi://pay?pa=${encodeURIComponent(settings.upi_id)}&pn=${encodeURIComponent(settings.upi_name || settings.name)}`}
                      alt="UPI QR Code"
                      className="w-32 h-32"
                    />
                  </div>
                  <p className="text-xs text-muted-foreground mt-3 text-center">
                    Note: Actual bill QR will include the exact amount
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Default Bill Format */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Default Bill Format
            </CardTitle>
            <CardDescription>Choose the default print format for order receipts</CardDescription>
          </CardHeader>
          <CardContent>
            <RadioGroup
              value={settings.default_bill_format}
              onValueChange={(v) => handleChange("default_bill_format", v)}
              className="grid grid-cols-2 md:grid-cols-3 gap-3"
            >
              {([
                { value: "thermal58", label: "Thermal 58mm", desc: "Small receipt printer" },
                { value: "thermal80", label: "Thermal 80mm", desc: "Wide receipt printer" },
                { value: "kot_thermal58", label: "Order Ticket + Bill 58mm", desc: "Operations Order Ticket then customer bill" },
                { value: "kot_thermal80", label: "Order Ticket + Bill 80mm", desc: "Operations Order Ticket then customer bill" },
                { value: "a4", label: "A4 GST Invoice", desc: "Full page invoice" },
                { value: "a5", label: "A5 Half Page", desc: "Compact invoice" },
              ] as const).filter((fmt) => {
                const isKot = fmt.value === "kot_thermal58" || fmt.value === "kot_thermal80";
                return kotBillMode ? isKot : !isKot;
              }).map((fmt) => (
                <label
                  key={fmt.value}
                  className={`flex flex-col items-center gap-2 p-4 border rounded-lg cursor-pointer transition-all ${
                    settings.default_bill_format === fmt.value
                      ? "border-[#003a77] bg-[#003a77]/5 ring-1 ring-[#003a77]"
                      : "border-border hover:border-muted-foreground/30"
                  }`}
                >
                  <RadioGroupItem value={fmt.value} className="sr-only" />
                  <span className="text-sm font-medium">{fmt.label}</span>
                  <span className="text-[10px] text-muted-foreground text-center">{fmt.desc}</span>
                </label>
              ))}
            </RadioGroup>
            <BillFormatPreview format={settings.default_bill_format} />
          </CardContent>
        </Card>


        {/* Daily Refresh Time (IST) - full width, standalone */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              Daily Refresh Time (IST)
            </CardTitle>
            <CardDescription>
              At this IST time every day, store analytics and cash counter totals roll over to a new business day (24 hr cycle). Set to <strong>00:00</strong> for a normal midnight-to-midnight calendar day.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-w-xs">
              <Label htmlFor="business_day_reset_time">Refresh Time</Label>
              <Input
                id="business_day_reset_time"
                type="time"
                value={settings.business_day_reset_time}
                onChange={(e) => handleChange("business_day_reset_time", e.target.value || "00:00")}
              />
            </div>
          </CardContent>
        </Card>

        {/* Change Password - moved here from below */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" />
              Change Password
            </CardTitle>
            <CardDescription>Update your admin password using an email verification code</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {passwordChangeStep === "idle" && (
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-1">
                  <Label className="font-medium">Admin Password</Label>
                  <p className="text-sm text-muted-foreground">
                    Change your admin password. A verification code will be sent to your registered email.
                  </p>
                </div>
                <Button onClick={handleStartPasswordChange} disabled={otp.isSending}>
                  {otp.isSending ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4 mr-2" />
                      Change Password
                    </>
                  )}
                </Button>
              </div>
            )}

            {passwordChangeStep === "otp_sent" && (
              <div className="space-y-4 p-4 border rounded-lg max-w-md">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">
                    A 6-digit verification code has been sent to:
                  </p>
                  <p className="text-sm font-medium">{storeAdminEmail}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="otp-code">Verification Code</Label>
                  <Input
                    id="otp-code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Enter 6-digit code"
                    value={otp.code}
                    onChange={(e) => otp.setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    disabled={otp.lockedOut || otp.expired}
                    className="text-center text-lg tracking-[0.5em] font-mono"
                  />

                  {/* Resend cooldown row */}
                  <div className="flex items-center justify-end text-xs">
                    {otp.resendCooldown > 0 ? (
                      <span className="text-muted-foreground">Resend in {otp.resendCooldown}s</span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
                        disabled={otp.isSending || otp.lockedOut}
                        className="text-primary hover:underline disabled:opacity-50"
                      >
                        {otp.isSending ? "Sending..." : "Resend code"}
                      </button>
                    )}
                  </div>

                  <OtpStatusIndicator otp={otp} variant="inline" />

                  {otp.errorMessage && (
                    <div className="pt-1">
                      <p className="text-primary text-xs font-medium">{otp.errorMessage}</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" onClick={cancelPasswordChange}>
                    Cancel
                  </Button>
                  {otp.needsNewCode ? (
                    <Button
                      variant="secondary"
                      onClick={handleResendOtp}
                      disabled={otp.isSending || otp.resendCooldown > 0}
                    >
                      {otp.isSending ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Sending...
                        </>
                      ) : otp.resendCooldown > 0 ? (
                        <>Request a new code in {otp.resendCooldown}s</>
                      ) : (
                        <>
                          <RefreshCcw className="w-4 h-4 mr-2" />
                          Request a new code
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button onClick={handleVerifyOtp} disabled={otp.verifyDisabled}>
                      {otp.isVerifying ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Verifying...
                        </>
                      ) : otp.expired ? (
                        <>
                          <Shield className="w-4 h-4 mr-2" />
                          Code Expired
                        </>
                      ) : otp.attemptsRemaining === 0 ? (
                        <>
                          <Shield className="w-4 h-4 mr-2" />
                          No attempts left
                        </>
                      ) : (
                        <>
                          <Shield className="w-4 h-4 mr-2" />
                          Verify Code
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}

            {passwordChangeStep === "password_form" && otpVerified && (
              <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-center gap-2 text-primary bg-primary/10 p-3 rounded-lg">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">Email verified successfully</span>
                </div>

                <div className="grid gap-4 max-w-md">
                  <div className="space-y-2">
                    <Label htmlFor="new-password">New Password</Label>
                    <div className="relative">
                      <Input
                        id="new-password"
                        type={showNewPassword ? "text" : "password"}
                        placeholder="Enter new password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="confirm-password">Confirm Password</Label>
                    <div className="relative">
                      <Input
                        id="confirm-password"
                        type={showConfirmPassword ? "text" : "password"}
                        placeholder="Confirm new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button variant="outline" onClick={cancelPasswordChange}>
                    Cancel
                  </Button>
                  <Button onClick={handleChangePassword} disabled={isChangingPassword}>
                    {isChangingPassword ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Changing...
                      </>
                    ) : (
                      "Change Password"
                    )}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* External Platforms - moved directly below Change Password */}
        <FoodAggregatorsCard storeId={storeId} />

        <MultiStoreManagement storeId={storeId} />

        {/* Install App Section */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="w-5 h-5" />
              Download SALEzy App
            </CardTitle>
            <CardDescription>
              Install SALEzy on your device for quick one-click access. Works on Windows, Mac, Android and iOS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isInstalled ? (
              <div className="flex items-center gap-2 text-green-600 font-medium">
                <CheckCircle2 className="w-5 h-5" />
                SALEzy is installed on your device
              </div>
            ) : (
              <>
                <Button
                  onClick={async () => {
                    if (canInstall) {
                      const accepted = await promptInstall();
                      if (accepted) {
                        toast({ title: "SALEzy installed successfully!", description: "You can now launch SALEzy from your home screen or desktop." });
                      }
                    } else {
                      toast({ title: "Install via browser", description: "Use Chrome or Edge and look for the install icon (⊕) in your browser's address bar. On iOS, use Safari → Share → Add to Home Screen." });
                    }
                  }}
                  className="gap-2"
                >
                  <Download className="w-4 h-4" />
                  Install App
                </Button>
                {!canInstall && (
                  <p className="text-xs text-muted-foreground">
                    Use Chrome or Edge on desktop, or Safari on iOS to install the app.
                  </p>
                )}
              </>
            )}

            <div className="border-t pt-4 space-y-3">
              <h4 className="text-sm font-semibold">Platform-Specific Instructions</h4>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div>
                  <span className="font-medium text-foreground">Windows/Mac (Chrome/Edge):</span>{" "}
                  Click the Install App button above, or look for the install icon (⊕) in your browser's address bar.
                </div>
                <div>
                  <span className="font-medium text-foreground">iPhone/iPad (Safari):</span>{" "}
                  Tap the Share button → scroll down → tap "Add to Home Screen" → tap Add.
                </div>
                <div>
                  <span className="font-medium text-foreground">Android (Chrome):</span>{" "}
                  Tap the catalog (⋮) → tap "Add to Home screen" → tap Add.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
        </TabsContent>

        {/* Tab: Your Details */}
        <TabsContent value="your-details">
          <YourDetailsTab storeId={storeId} />
        </TabsContent>

        {/* Tab 2: Digital Catalog */}
        <TabsContent value="digital-catalog">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Catalog Access Control */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Digital Catalog Access Control
            </CardTitle>
            <CardDescription>Control how and when customers can access your digital catalog</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Operating Hours */}
            <div className="p-4 border rounded-lg space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <Label className="font-medium flex items-center gap-1.5">
                  Catalog Operating Hours
                  {!isPro && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="open_time" className="text-sm text-muted-foreground">Opening Time</Label>
                  <Input
                    id="open_time"
                    type="time"
                    value={settings.catalog_open_time}
                    onChange={(e) => handleChange("catalog_open_time", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="close_time" className="text-sm text-muted-foreground">Closing Time</Label>
                  <Input
                    id="close_time"
                    type="time"
                    value={settings.catalog_close_time}
                    onChange={(e) => handleChange("catalog_close_time", e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Leave empty for 24/7 access. Catalog will be blocked outside these hours.
              </p>
              {settings.catalog_open_time && settings.catalog_close_time && (
                <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 dark:bg-blue-950 p-2 rounded">
                  <Clock className="w-3 h-3" />
                  <span>Catalog accessible from {settings.catalog_open_time} to {settings.catalog_close_time}</span>
                </div>
              )}
            </div>

            {/* Access Type */}
            <RadioGroup
              value={settings.catalog_access_type}
              onValueChange={(value) => handleChange("catalog_access_type", value)}
              className="grid gap-4"
            >
              <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                <RadioGroupItem value="full_access" id="full_access" className="mt-1" />
                <div className="flex-1">
                  <Label htmlFor="full_access" className="flex items-center gap-2 cursor-pointer font-medium">
                    <Globe className="w-4 h-4 text-green-500" />
                    Full Access (No Restrictions)
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Anyone with the catalog link can access it from anywhere. Best for delivery and online orders.
                  </p>
                </div>
              </div>

              <div className="flex items-start space-x-3 p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                <RadioGroupItem value="location_based" id="location_based" className="mt-1" />
                <div className="flex-1">
                  <Label htmlFor="location_based" className="flex items-center gap-2 cursor-pointer font-medium">
                    <MapPin className="w-4 h-4 text-blue-500" />
                    Location Based Access
                    {!isPro && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                  </Label>
                  <p className="text-sm text-muted-foreground mt-1">
                    Catalog only accessible within a specified radius of your store. Best for in-store only.
                  </p>
                  {settings.catalog_access_type === "location_based" && (
                    <div className="mt-3 space-y-4 p-4 bg-muted/50 rounded-lg">
                      <div className="space-y-2">
                        <Label htmlFor="location_url">Google Maps URL</Label>
                        <Input
                          id="location_url"
                          value={settings.google_location_url}
                          onChange={(e) => handleChange("google_location_url", e.target.value)}
                          placeholder="https://maps.google.com/..."
                        />
                        <p className="text-xs text-muted-foreground">
                          Paste your store's Google Maps link. Coordinates will be auto-extracted.
                        </p>
                        {settings.latitude && settings.longitude && (
                          <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-2 rounded">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Lat: {settings.latitude.toFixed(6)}, Lng: {settings.longitude.toFixed(6)}</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="radius">Access Radius (km)</Label>
                        <Input
                          id="radius"
                          type="number"
                          min="0.1"
                          max="10"
                          step="0.1"
                          value={settings.catalog_access_radius}
                          onChange={(e) => handleChange("catalog_access_radius", parseFloat(e.target.value) || 2)}
                          className="max-w-[150px]"
                        />
                        <p className="text-xs text-muted-foreground">
                          Customers must be within {settings.catalog_access_radius}km to access the catalog.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

            </RadioGroup>
          </CardContent>
        </Card>

        {/* Digital Catalog Theme */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Digital Catalog Theme
            </CardTitle>
            <CardDescription>Customize the look of your digital catalog for customers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6">
              {/* Left: Theme Preset + Swap Colors */}
              <div className="space-y-4">
                <div className="space-y-3">
                  <Label>Theme Preset</Label>
                  <p className="text-xs text-muted-foreground">Select the theme style for your digital catalog</p>
                  {!isPro && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Premium themes require a <strong>Pro Plan</strong>. Upgrade to unlock all themes.</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => { handleChange("catalog_theme", "default"); handleChange("catalog_bg_color", "#001635"); handleChange("catalog_primary_color", "#003a77"); }}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border-2 transition-all ${settings.catalog_theme === "default" ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-muted-foreground/40"}`}>
                      <div className="relative group">
                        <div className="flex rounded-md overflow-hidden w-16 h-10 border border-border">
                          <div className="w-1/2 h-full" style={{ backgroundColor: "#001635" }} />
                          <div className="w-1/2 h-full" style={{ backgroundColor: "#003a77" }} />
                        </div>
                        <button type="button" onClick={(e) => { e.stopPropagation(); setPreviewTheme("default"); }}
                          className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-md">
                          <Eye className="w-3.5 h-3.5 text-white" />
                        </button>
                      </div>
                      <span className="text-[10px] font-medium text-muted-foreground">Default</span>
                    </button>
                    {[
                      { key: "comic", label: "Bold", bg: "#FFF9C4", primary: "#FF1744", colors: ["#FFF9C4", "#FF1744", "#2979FF"], borderClass: "border-2 border-black", threeCol: true },
                      { key: "minimal", label: "Minimal", bg: "#FFFFFF", primary: "#111111", colors: ["#FFFFFF", "#111111"], borderClass: "border border-gray-200" },
                      { key: "elegant", label: "Elegant", bg: "#FFFDF7", primary: "#D4AF37", colors: ["#FFFDF7", "#D4AF37"], borderStyle: { border: '1px solid #D4AF37' } },
                      { key: "coffee", label: "Coffee", bg: "#ddc4a6", primary: "#703424", colors: ["#ddc4a6", "#703424"], borderStyle: { border: '1px solid rgba(112, 52, 36, 0.3)' } },
                      { key: "fresh", label: "Fresh", bg: "#134230", primary: "#fff6d5", colors: ["#134230", "#fff6d5"], borderStyle: { border: '1px solid #fff6d5' } },
                      { key: "cloud", label: "Soft", bg: "#F5F0E8", primary: "#7CB9E8", colors: ["#F5F0E8", "#7CB9E8", "#F5D76E"], borderStyle: { border: '1px solid rgba(124,185,232,0.4)' }, threeCol: true },
                    ].map(theme => {
                      const isLocked = !isPro;
                      return (
                        <button
                          key={theme.key}
                          type="button"
                          onClick={() => {
                            handleChange("catalog_theme", theme.key);
                            handleChange("catalog_bg_color", theme.bg);
                            handleChange("catalog_primary_color", theme.primary);
                          }}
                          className={`relative flex flex-col items-center gap-1.5 p-2 rounded-lg border-2 transition-all ${
                            settings.catalog_theme === theme.key ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-muted-foreground/40"
                          }`}
                        >
                          {isLocked && (
                            <div className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center z-10">
                              <Lock className="w-2.5 h-2.5 text-white" />
                            </div>
                          )}
                          <div className="relative group">
                            <div className={`flex rounded-md overflow-hidden w-16 h-10 ${theme.borderClass || ''}`} style={theme.borderStyle || {}}>
                              {theme.colors.map((c, i) => (
                                <div key={i} className="h-full" style={{ backgroundColor: c, width: `${100 / theme.colors.length}%` }} />
                              ))}
                            </div>
                            <button type="button" onClick={(e) => { e.stopPropagation(); setPreviewTheme(theme.key); }}
                              className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity rounded-md">
                              <Eye className="w-3.5 h-3.5 text-white" />
                            </button>
                          </div>
                          <span className="text-[10px] font-medium text-muted-foreground flex items-center gap-0.5">
                            {theme.label}
                            {isLocked && <Lock className="w-2.5 h-2.5 ml-0.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {(settings.catalog_theme === "default" || settings.catalog_theme === "comic" || settings.catalog_theme === "minimal" || settings.catalog_theme === "elegant" || settings.catalog_theme === "coffee" || settings.catalog_theme === "fresh" || settings.catalog_theme === "cloud") && (
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div className="space-y-0.5">
                      <Label className="font-medium text-sm flex items-center gap-2">
                        <Palette className="w-4 h-4" />
                        Swap Colors
                        {!isPro && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Switch background and accent colors
                      </p>
                    </div>
                    <Switch
                      checked={settings.catalog_colors_swapped}
                      onCheckedChange={(checked) => handleChange("catalog_colors_swapped", checked)}
                    />
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => setPreviewTheme(settings.catalog_theme)}
                >
                  <Smartphone className="w-4 h-4" />
                  Interactive Mobile Preview
                </Button>
              </div>

              {/* Right: Theme Preview */}
              <div className="space-y-2">
                <Label className="flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Theme Preview
                </Label>
                <p className="text-xs text-muted-foreground">Preview of how your digital catalog will look</p>
                <div className="w-[280px]">
                  <ThemePreview
                    theme={settings.catalog_theme}
                    storeName={settings.name}
                    swapped={settings.catalog_colors_swapped}
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

            <ThemePreviewDialog
              open={!!previewTheme}
              onOpenChange={(open) => { if (!open) setPreviewTheme(null); }}
              theme={previewTheme || settings.catalog_theme}
              storeName={settings.name}
              swapped={settings.catalog_colors_swapped}
              onApply={() => {
                if (previewTheme) {
                  const themeMap: Record<string, { bg: string; primary: string }> = {
                    default: { bg: "#001635", primary: "#003a77" },
                    comic: { bg: "#FFF9C4", primary: "#FF1744" },
                    minimal: { bg: "#FFFFFF", primary: "#111111" },
                    elegant: { bg: "#FFFDF7", primary: "#D4AF37" },
                    coffee: { bg: "#ddc4a6", primary: "#703424" },
                    fresh: { bg: "#134230", primary: "#fff6d5" },
                    cloud: { bg: "#F5F0E8", primary: "#7CB9E8" },
                  };
                  const t = themeMap[previewTheme] || themeMap.default;
                  handleChange("catalog_theme", previewTheme);
                  handleChange("catalog_bg_color", t.bg);
                  handleChange("catalog_primary_color", t.primary);
                }
              }}
            />
        </TabsContent>

        {/* Tab 3: Modules */}
        <TabsContent value="modules">
      <div className="grid gap-6 md:grid-cols-2">

        {/* Cash Counters */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Monitor className="w-5 h-5" />
              Cash Counters
            </CardTitle>
            <CardDescription>Enable or disable the Cash Counters tab for managing multiple billing counters</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Enable Cash Counters</Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, a Cash Counters tab will appear in the navigation where you can manage multiple billing counters with employee access links.
                </p>
              </div>
              <Switch
                checked={settings.cash_counters_enabled}
                onCheckedChange={(checked) => {
                  handleChange("cash_counters_enabled", checked);
                  onCashCountersSettingChange?.(checked);
                }}
              />
            </div>
            {settings.cash_counters_enabled && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Cash Counters is active. The Cash Counters tab will appear in the sidebar after saving.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Bargain Price */}
        <BargainPriceSettingCard storeId={storeId} />

        {/* Order Receipt Pop-up */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Order Receipt Pop-up
            </CardTitle>
            <CardDescription>Show or skip the receipt window after placing an order from POS</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Show receipt after order</Label>
                <p className="text-sm text-muted-foreground">
                  When off, the Order Receipt window won't appear. Orders are still saved and show in Orders, reports and records as usual.
                </p>
              </div>
              <Switch
                checked={receiptPopup}
                onCheckedChange={(checked) => {
                  setReceiptPopup(checked);
                  setReceiptPopupEnabled(storeId, checked).then((ok) => {
                    if (!ok) toast({ title: "Saved on this device only", description: "Couldn't sync this setting to your other devices. Please try again.", variant: "destructive" });
                  });
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Payment QR on Bill */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Payment QR on Bill
            </CardTitle>
            <CardDescription>Show or hide the UPI payment QR code on printed bills</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Show payment QR on bill</Label>
                <p className="text-sm text-muted-foreground">
                  When off, the "Scan to Pay" QR code is removed from all bills and receipts.
                </p>
              </div>
              <Switch
                checked={billQr}
                onCheckedChange={(checked) => {
                  setBillQr(checked);
                  setBillQrEnabled(storeId, checked).then((ok) => {
                    if (!ok) toast({ title: "Saved on this device only", description: "Couldn't sync the QR setting to your other devices. Please try again.", variant: "destructive" });
                  });
                }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Order Ticket + Bill Mode */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Receipt className="w-5 h-5" />
              Order Ticket + Bill Mode
            </CardTitle>
            <CardDescription>
              Restrict the Default Bill Format picker to only the Order Ticket + Bill (58mm / 80mm) options
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Enable Order Ticket + Bill Mode</Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, the Default Bill Format section will show ONLY <strong>Order Ticket + Bill 58mm</strong> and <strong>Order Ticket + Bill 80mm</strong>. The plain Thermal, A4 and A5 formats will be hidden. Turn it off to go back to the full list.
                </p>
              </div>
              <Switch
                checked={kotBillMode}
                onCheckedChange={(checked) => {
                  setKotBillMode(checked);
                  setKotBillModeEnabled(checked);
                  // Reset the currently selected format if it no longer matches the mode.
                  const current = settings.default_bill_format;
                  const isKot = current === "kot_thermal58" || current === "kot_thermal80";
                  if (checked && !isKot) {
                    handleChange("default_bill_format", "kot_thermal58");
                  } else if (!checked && isKot) {
                    handleChange("default_bill_format", "thermal58");
                  }
                }}
              />
            </div>
            {kotBillMode && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Order Ticket + Bill Mode is active. Only Order Ticket + Bill 58mm and Order Ticket + Bill 80mm are available as bill formats.</span>
              </div>
            )}
          </CardContent>
        </Card>


        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5" />
              Stamp Card Reward
            </CardTitle>
            <CardDescription>Reward repeat customers with stamps redeemable for a flat discount, % off, or a free catalog item</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium flex items-center gap-2">
                  Enable Stamp Card Reward
                  {!hasLoyaltyAddon && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, the Stamp Card Reward configuration becomes active. Manage stamps required and reward type from the Promotions page.
                  {!hasLoyaltyAddon && (
                    <span className="block mt-1 text-blue-600 font-medium">
                      Requires the Loyalty Card add-on.
                    </span>
                  )}
                </p>
              </div>
              <Switch
                checked={hasLoyaltyAddon && stampModuleEnabled}
                disabled={stampModuleSaving}
                onCheckedChange={(checked) => {
                  if (!hasLoyaltyAddon && checked) {
                    setAddonDialogKey("loyalty_card");
                    return;
                  }
                  handleStampModuleToggle(checked);
                }}
              />
            </div>
            {stampModuleEnabled && hasLoyaltyAddon && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Stamp Card Reward is active. Configure stamps required and reward type in the Promotions page.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Membership Plans */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Crown className="w-5 h-5" />
              Membership Plans
            </CardTitle>
            <CardDescription>Sell paid Bronze / Silver / Gold memberships with special discounts and birthday rewards</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium flex items-center gap-2">
                  Enable Membership Plans
                  {!hasMembershipAddon && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, the Membership Plans configuration becomes active. Manage tiers, pricing and discounts from the Promotions page.
                  {!hasMembershipAddon && (
                    <span className="block mt-1 text-blue-600 font-medium">
                      Requires the Membership add-on.
                    </span>
                  )}
                </p>
              </div>
              <Switch
                checked={hasMembershipAddon && membershipModuleEnabled}
                disabled={membershipModuleSaving}
                onCheckedChange={(checked) => {
                  if (!hasMembershipAddon && checked) {
                    setAddonDialogKey("membership");
                    return;
                  }
                  handleMembershipModuleToggle(checked);
                }}
              />
            </div>
            {membershipModuleEnabled && hasMembershipAddon && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Membership Plans is active. Configure tiers and pricing in the Promotions page.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Virtual Wallet */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="w-5 h-5" />
              Virtual Wallet
            </CardTitle>
            <CardDescription>Let customers prepay and pay from a digital wallet balance on every visit</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium flex items-center gap-2">
                  Enable Virtual Wallet
                  {!hasWalletAddon && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, the counter can recharge a customer's wallet from POS and deduct from the balance on future purchases. Each customer gets a shareable wallet link.
                  {!hasWalletAddon && (
                    <span className="block mt-1 text-blue-600 font-medium">
                      Requires the Virtual Wallet add-on.
                    </span>
                  )}
                </p>
              </div>
              <Switch
                checked={hasWalletAddon && settings.wallet_enabled}
                onCheckedChange={(checked) => {
                  if (!hasWalletAddon && checked) {
                    setAddonDialogKey("virtual_wallet");
                    return;
                  }
                  handleChange("wallet_enabled", checked);
                }}
              />
            </div>
            {settings.wallet_enabled && hasWalletAddon && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Virtual Wallet is active. Recharge wallets and deduct from balance via POS billing.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* WhatsApp Billing */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="w-5 h-5" />
              WhatsApp Billing
            </CardTitle>
            <CardDescription>Send digital bills directly to your customers on WhatsApp</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium flex items-center gap-2">
                  Enable WhatsApp Billing
                  {!hasWhatsAppAddon && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
                <p className="text-sm text-muted-foreground">
                  Show "Send Bill to WhatsApp" button after order completion. Opens WhatsApp with a pre-filled bill message.
                  {!hasWhatsAppAddon && (
                    <span className="block mt-1 text-blue-600 font-medium">
                      Requires the WhatsApp Bill Sharing add-on.
                    </span>
                  )}
                </p>
              </div>
              <Switch
                checked={hasWhatsAppAddon && settings.whatsapp_bill_enabled}
                onCheckedChange={(checked) => {
                  if (!hasWhatsAppAddon && checked) {
                    setAddonDialogKey("whatsapp_bill");
                    return;
                  }
                  handleChange("whatsapp_bill_enabled", checked);
                }}
              />
            </div>

            {settings.whatsapp_bill_enabled && hasWhatsAppAddon && (
              <div className="space-y-2 p-4 bg-muted/50 rounded-lg">
                <Label htmlFor="business_whatsapp">Business WhatsApp Number</Label>
                <Input
                  id="business_whatsapp"
                  value={formatMaskedPhone(settings.business_whatsapp_number)}
                  onChange={(e) => {
                    const val = e.target.value.replace(/[^0-9+]/g, '');
                    handleChange("business_whatsapp_number", val);
                  }}
                  placeholder="+91 XXXXX43210"
                />
                <p className="text-xs text-muted-foreground">
                  This number is used for the POS WhatsApp billing. Customers will receive bills from this number's WhatsApp session.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

      </div>
        </TabsContent>

        {/* Tab 4: Shared Links */}
        <TabsContent value="shared-links">
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Link2 className="w-5 h-5" />
              Shared External Links
            </CardTitle>
            <CardDescription>Share password-protected links for Inventory, Orders, and Customers with your staff</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SharedLinkBlock
              icon={<Package className="w-4 h-4 text-primary" />}
              label="Inventory Management Link"
              passwordField="inventory_link_password"
              password={settings.inventory_link_password}
              onChange={handleChange}
              linkPath={`/shared/inventory/${storeId}`}
              toast={toast}
            />
            <SharedLinkBlock
              icon={<ClipboardList className="w-4 h-4 text-primary" />}
              label="Order Management Link"
              passwordField="orders_link_password"
              password={settings.orders_link_password}
              onChange={handleChange}
              linkPath={`/shared/orders/${storeId}`}
              toast={toast}
            />



            <SharedLinkBlock
              icon={<Users className="w-4 h-4 text-primary" />}
              label="Customer Management Link"
              passwordField="customer_link_password"
              password={settings.customer_link_password}
              onChange={handleChange}
              linkPath={`/shared/customers/${storeId}`}
              toast={toast}
            />
          </CardContent>
        </Card>
      </div>
        </TabsContent>

        {/* Tab 5: Subscription History */}
        <TabsContent value="subscription">
          <SubscriptionHistoryTab storeId={storeId} storeName={settings.name} storeCreatedAt={storeCreatedAt} />
        </TabsContent>


      </Tabs>

      {activeTab !== "your-details" && (
        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving} size="lg">
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Save Settings
              </>
            )}
          </Button>
        </div>
      )}
    </div>

      {/* Upgrade Plan Dialog */}
      <Dialog open={showUpgradeDialog} onOpenChange={setShowUpgradeDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-primary" />
              Pro Feature Selected
            </DialogTitle>
            <DialogDescription>
              You have selected Pro Plan feature(s): <span className="font-semibold text-foreground">{upgradeFeatureName || "this feature"}</span>. Please upgrade to the <span className="font-semibold text-foreground">Pro Plan</span> to save and use these settings.
            </DialogDescription>
          </DialogHeader>
          <div className="flex gap-2 pt-2">
            <Button variant="outline" className="flex-1" onClick={() => setShowUpgradeDialog(false)}>
              Cancel
            </Button>
            <Button className="flex-1" onClick={() => {
              setShowUpgradeDialog(false);
              navigate("/subscription?upgrade=true");
            }}>
              Upgrade to Pro
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <AddonRequiredDialog
        open={addonDialogKey !== null}
        onOpenChange={(v) => { if (!v) setAddonDialogKey(null); }}
        addonKey={addonDialogKey}
      />

      {/* Headless add-on purchase listener — opens Razorpay directly when AddonRequiredDialog dispatches the event */}
      <AddonPurchaseListener storeId={storeId} />
    </>
  );
};

// Small wrapper that mounts headless AddonPurchaseSection so the
// `open-addon-purchase` window event triggers Razorpay directly.
const AddonPurchaseListener = ({ storeId }: { storeId: string }) => {
  const { currencySymbol, adjustPrice } = useStoreCurrencyPricing(storeId);
  return (
    <AddonPurchaseSection
      storeId={storeId}
      currencySymbol={currencySymbol}
      adjustPrice={adjustPrice}
      headless
    />
  );
};
