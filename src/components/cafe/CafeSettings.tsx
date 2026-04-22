import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Save, Store, MapPin, Phone, Receipt, CreditCard, Loader2, Shield, Globe, Clock, CheckCircle2, Link2, Eye, EyeOff, ChefHat, KeyRound, Camera, UserCircle, RefreshCcw, Upload, ImageIcon, X, Coins, Search, Monitor, UtensilsCrossed, Package, ClipboardList, Palette, BookOpen, Settings2, Smartphone, ToggleLeft, CalendarDays, Download } from "lucide-react";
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
import BillFormatPreview from "./BillFormatPreview";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";
import SubscriptionHistoryTab from "./SubscriptionHistoryTab";
import { syncStoreById } from "@/lib/superadmin-sync";
import { REQUIRED_FACE_SAMPLES, getFaceSamplePrompt, serializeFaceRegistration, verifyFaceMatch, checkFaceUniqueness } from "@/lib/face-verification";
import { formatMaskedPhone } from "@/lib/phone-mask";
import { usePwaInstall } from "@/hooks/usePwaInstall";

import { Lock } from "lucide-react";
import { FoodAggregatorsCard } from "./FoodAggregatorsCard";
import { useCurrency } from "@/hooks/useCurrency";

interface CafeSettingsProps {
  storeId: string;
  storeCreatedAt?: string;
  onKitchenSettingChange?: (enabled: boolean) => void;
  onCustomerSettingChange?: (enabled: boolean) => void;
  onCashCountersSettingChange?: (enabled: boolean) => void;
}

interface StoreSettings {
  name: string;
  tagline: string;
  address: string;
  contact_number: string;
  google_location_url: string;
  google_review_url: string;
  gst_percentage: number;
  takeaway_packing_charge: number;
  upi_id: string;
  upi_name: string;
  menu_access_type: string;
  menu_access_radius: number;
  menu_open_time: string;
  menu_close_time: string;
  latitude: number | null;
  longitude: number | null;
  zomato_api_key: string;
  swiggy_api_key: string;
  other_platform_name: string;
  other_platform_api_key: string;
  kitchen_display_enabled: boolean;
  logo_url: string;
  require_customer_details: boolean;
  whatsapp_bill_enabled: boolean;
  business_whatsapp_number: string;
  currency: string;
  cash_counters_enabled: boolean;
  menu_link_password: string;
  inventory_link_password: string;
  orders_link_password: string;
  kitchen_link_password: string;
  reservation_link_password: string;
  menu_primary_color: string;
  menu_bg_color: string;
  menu_logo_url: string;
  menu_theme: string;
  menu_colors_swapped: boolean;
  default_bill_format: string;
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

export const CafeSettings = ({ storeId, storeCreatedAt, onKitchenSettingChange, onCustomerSettingChange, onCashCountersSettingChange }: CafeSettingsProps) => {
  const navigate = useNavigate();
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const { isPro } = useSubscriptionTier(storeId);
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const [showUpgradeDialog, setShowUpgradeDialog] = useState(false);
  const [upgradeFeatureName, setUpgradeFeatureName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showZomatoKey, setShowZomatoKey] = useState(false);
  const [showSwiggyKey, setShowSwiggyKey] = useState(false);
  const [showOtherKey, setShowOtherKey] = useState(false);
  
  // Password change states
  const [passwordChangeStep, setPasswordChangeStep] = useState<"idle" | "face_scan" | "password_form">("idle");
  const [isVerifyingFace, setIsVerifyingFace] = useState(false);
  const [faceVerified, setFaceVerified] = useState(false);
  const [hasStoredFace, setHasStoredFace] = useState(false);
  const [isFirstTimeRegistration, setIsFirstTimeRegistration] = useState(false);
  const [passwordFaceSamples, setPasswordFaceSamples] = useState<string[]>([]);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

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
    contact_number: "",
    google_location_url: "",
    google_review_url: "",
    gst_percentage: 0,
    takeaway_packing_charge: 0,
    upi_id: "",
    upi_name: "",
    menu_access_type: "full_access",
    menu_access_radius: 2,
    menu_open_time: "",
    menu_close_time: "",
    latitude: null,
    longitude: null,
    zomato_api_key: "",
    swiggy_api_key: "",
    other_platform_name: "",
    other_platform_api_key: "",
    kitchen_display_enabled: false,
    logo_url: "",
    require_customer_details: false,
    whatsapp_bill_enabled: false,
    business_whatsapp_number: "",
    currency: "INR",
    cash_counters_enabled: false,
    menu_link_password: "",
    inventory_link_password: "",
    orders_link_password: "",
    kitchen_link_password: "",
    reservation_link_password: "",
    menu_primary_color: "#c12534",
    menu_bg_color: "#001635",
    menu_logo_url: "",
    menu_theme: "default",
    menu_colors_swapped: false,
    default_bill_format: "thermal58",
  });

  // Logo upload states
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const [previewTheme, setPreviewTheme] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, [storeId]);

  const fetchSettings = async () => {
    try {
      const { data, error } = await supabase
        .from("stores")
        .select("name, tagline, address, contact_number, google_location_url, google_review_url, gst_percentage, takeaway_packing_charge, upi_id, upi_name, menu_access_type, menu_access_radius, menu_open_time, menu_close_time, latitude, longitude, zomato_api_key, swiggy_api_key, other_platform_name, other_platform_api_key, kitchen_display_enabled, logo_url, require_customer_details, whatsapp_bill_enabled, business_whatsapp_number, currency, cash_counters_enabled, menu_link_password, inventory_link_password, orders_link_password, kitchen_link_password, reservation_link_password, menu_primary_color, menu_bg_color, menu_logo_url, menu_theme, menu_colors_swapped, slug")
        .eq("id", storeId)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setSettings({
          name: data.name || "",
          tagline: data.tagline || "",
          address: data.address || "",
          contact_number: data.contact_number || "",
          google_location_url: data.google_location_url || "",
          google_review_url: (data as any).google_review_url || "",
          gst_percentage: data.gst_percentage || 0,
          takeaway_packing_charge: data.takeaway_packing_charge || 0,
          upi_id: data.upi_id || "",
          upi_name: data.upi_name || "",
          menu_access_type: (data as any).menu_access_type || "full_access",
          menu_access_radius: (data as any).menu_access_radius || 2,
          menu_open_time: (data as any).menu_open_time || "",
          menu_close_time: (data as any).menu_close_time || "",
          latitude: data.latitude || null,
          longitude: data.longitude || null,
          zomato_api_key: (data as any).zomato_api_key || "",
          swiggy_api_key: (data as any).swiggy_api_key || "",
          other_platform_name: (data as any).other_platform_name || "",
          other_platform_api_key: (data as any).other_platform_api_key || "",
          kitchen_display_enabled: (data as any).kitchen_display_enabled || false,
          logo_url: (data as any).logo_url || "",
          require_customer_details: (data as any).require_customer_details || false,
          whatsapp_bill_enabled: (data as any).whatsapp_bill_enabled || false,
          business_whatsapp_number: (data as any).business_whatsapp_number || "",
          currency: (data as any).currency || "INR",
          cash_counters_enabled: (data as any).cash_counters_enabled || false,
          menu_link_password: (data as any).menu_link_password || "",
          inventory_link_password: (data as any).inventory_link_password || "",
          orders_link_password: (data as any).orders_link_password || "",
          kitchen_link_password: (data as any).kitchen_link_password || "",
          reservation_link_password: (data as any).reservation_link_password || "",
          menu_primary_color: (data as any).menu_primary_color || "#c12534",
          menu_bg_color: (data as any).menu_bg_color || "#001635",
          menu_logo_url: (data as any).menu_logo_url || "",
          menu_theme: (data as any).menu_theme || "default",
          menu_colors_swapped: (data as any).menu_colors_swapped || false,
          default_bill_format: (data as any).default_bill_format || "thermal58",
        });
        if ((data as any).slug) setStoreSlug((data as any).slug);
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
      if (settings.menu_theme !== "default") proFeaturesSelected.push("Premium Menu Theme");
      if (settings.menu_open_time || settings.menu_close_time) proFeaturesSelected.push("Menu Operating Hours");
      if (settings.menu_access_type === "location_based") proFeaturesSelected.push("Location Based Access");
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
      
      if (settings.menu_access_type === "location_based" && settings.google_location_url) {
        const extracted = extractLatLngFromGoogleUrl(settings.google_location_url);
        if (extracted) {
          latitude = extracted.latitude;
          longitude = extracted.longitude;
        }
      }

      const { error } = await supabase
        .from("stores")
        .update({
          name: settings.name,
          tagline: settings.tagline,
          address: settings.address,
          contact_number: settings.contact_number,
          google_location_url: settings.google_location_url,
          google_review_url: settings.google_review_url,
          gst_percentage: settings.gst_percentage,
          takeaway_packing_charge: settings.takeaway_packing_charge,
          upi_id: settings.upi_id,
          upi_name: settings.upi_name,
          menu_access_type: settings.menu_access_type,
          menu_access_radius: settings.menu_access_radius,
          menu_open_time: settings.menu_open_time || null,
          menu_close_time: settings.menu_close_time || null,
          latitude: latitude,
          longitude: longitude,
          zomato_api_key: settings.zomato_api_key || null,
          swiggy_api_key: settings.swiggy_api_key || null,
          other_platform_name: settings.other_platform_name || null,
          other_platform_api_key: settings.other_platform_api_key || null,
          kitchen_display_enabled: settings.kitchen_display_enabled,
          logo_url: settings.logo_url || null,
          require_customer_details: settings.require_customer_details,
          whatsapp_bill_enabled: settings.whatsapp_bill_enabled,
          business_whatsapp_number: settings.business_whatsapp_number || null,
          currency: settings.currency,
          cash_counters_enabled: settings.cash_counters_enabled,
          menu_link_password: settings.menu_link_password || null,
          inventory_link_password: settings.inventory_link_password || null,
          orders_link_password: settings.orders_link_password || null,
          kitchen_link_password: settings.kitchen_link_password || null,
          reservation_link_password: settings.reservation_link_password || null,
          menu_primary_color: settings.menu_primary_color || null,
          menu_bg_color: settings.menu_bg_color || null,
          menu_logo_url: settings.menu_logo_url || null,
          menu_theme: settings.menu_theme || "default",
          menu_colors_swapped: settings.menu_colors_swapped,
          default_bill_format: settings.default_bill_format || "thermal58",
        } as any)
        .eq("id", storeId);

      if (error) throw error;

      // Update local state with extracted coordinates
      setSettings(prev => ({ ...prev, latitude, longitude }));

      // Update localStorage with new name
      const stored = localStorage.getItem("currentStore");
      if (stored) {
        const store = JSON.parse(stored);
        store.name = settings.name;
        localStorage.setItem("currentStore", JSON.stringify(store));
      }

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
      const fileExt = file.name.split('.').pop();
      const fileName = `${storeId}-logo-${Date.now()}.${fileExt}`;

      // Upload to storage
      const { error: uploadError } = await supabase.storage
        .from('store-logos')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      // Get public URL
      const { data: { publicUrl } } = supabase.storage
        .from('store-logos')
        .getPublicUrl(fileName);

      // Update settings state
      setSettings(prev => ({ ...prev, logo_url: publicUrl }));

      // Save to database immediately
      const { error: dbError } = await supabase
        .from("stores")
        .update({ logo_url: publicUrl } as any)
        .eq("id", storeId);

      if (dbError) throw dbError;

      void syncStoreById("head-admin", storeId);

      toast({
        title: "Logo Uploaded",
        description: "Your cafe logo has been uploaded successfully",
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
        .from("stores")
        .update({ logo_url: null } as any)
        .eq("id", storeId);

      if (error) throw error;

      void syncStoreById("head-admin", storeId);

      setSettings(prev => ({ ...prev, logo_url: "" }));

      toast({
        title: "Logo Removed",
        description: "Your cafe logo has been removed",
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

  // Password change functions
  const startCamera = useCallback(async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error("Camera API not supported");
      }

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (error) {
      console.error("Camera start error:", error);
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive",
      });
    }
  }, [toast]);

  const stopCamera = useCallback(() => {
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (passwordChangeStep !== "face_scan") {
      return;
    }

    let cancelled = false;

    const initializeCamera = async () => {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (!cancelled) {
        await startCamera();
      }
    };

    void initializeCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [passwordChangeStep, startCamera, stopCamera]);

  const handleStartPasswordChange = async () => {
    const { data } = await supabase
      .from("stores")
      .select("admin_face_data")
      .eq("id", storeId)
      .maybeSingle();

    setHasStoredFace(!!data?.admin_face_data);
    setIsFirstTimeRegistration(!data?.admin_face_data);
    setPasswordFaceSamples([]);
    setPasswordChangeStep("face_scan");
  };

  const captureAndVerifyFace = async () => {
    if (!videoRef.current || !canvasRef.current) return;

    setIsVerifyingFace(true);

    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const capturedImage = canvas.toDataURL("image/jpeg", 0.8);

    try {
      const { data: storeData } = await supabase
        .from("stores")
        .select("admin_face_data, name")
        .eq("id", storeId)
        .maybeSingle();

      if (!storeData?.admin_face_data) {
        const nextSamples = [...passwordFaceSamples, capturedImage];

        if (nextSamples.length < REQUIRED_FACE_SAMPLES) {
          setPasswordFaceSamples(nextSamples);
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
          setPasswordFaceSamples([]);
          setIsVerifyingFace(false);
          return;
        }

        const { error } = await supabase
          .from("stores")
          .update({ admin_face_data: serializeFaceRegistration(nextSamples) })
          .eq("id", storeId);

        if (error) throw error;

        void syncStoreById("head-admin", storeId);
        setHasStoredFace(true);
        setPasswordFaceSamples([]);

        toast({
          title: "Face Registered",
          description: "Your face samples have been registered for this specific store.",
        });
        setFaceVerified(true);
        setPasswordChangeStep("password_form");
        stopCamera();
        return;
      }

      const data = await verifyFaceMatch({
        capturedImage,
        storedFaceData: storeData.admin_face_data,
      });

      if (data.verified) {
        setFaceVerified(true);
        setPasswordChangeStep("password_form");
        stopCamera();
        toast({
          title: "Face Verified",
          description: "You can now change your password.",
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
      setIsVerifyingFace(false);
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
        .from("stores")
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
      setFaceVerified(false);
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
    stopCamera();
    setPasswordChangeStep("idle");
    setFaceVerified(false);
    setPasswordFaceSamples([]);
    setNewPassword("");
    setConfirmPassword("");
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
      .from("stores")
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
        .from("stores")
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
        .from("stores")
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
      setHasStoredFace(true);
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
        <p className="text-muted-foreground">Configure your restaurant details for digital menu and billing</p>
      </div>

      {/* Subscription Status - Show at top */}
      {storeCreatedAt && (
        <SubscriptionStatus storeId={storeId} storeCreatedAt={storeCreatedAt} />
      )}

      <Tabs defaultValue="general" className="w-full">
        <div className="mb-6 -mx-2 px-2 overflow-x-auto sm:mx-0 sm:px-0 sm:overflow-visible">
          <TabsList className="inline-flex w-max sm:grid sm:w-full sm:grid-cols-5">
            <TabsTrigger value="general" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Settings2 className="w-3.5 h-3.5 hidden sm:inline" />
              General
            </TabsTrigger>
            <TabsTrigger value="digital-menu" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Smartphone className="w-3.5 h-3.5 hidden sm:inline" />
              Digital Menu
            </TabsTrigger>
            <TabsTrigger value="modules" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <ToggleLeft className="w-3.5 h-3.5 hidden sm:inline" />
              Modules
            </TabsTrigger>
            <TabsTrigger value="shared-links" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Link2 className="w-3.5 h-3.5 hidden sm:inline" />
              Shared Links
            </TabsTrigger>
            <TabsTrigger value="subscription" className="gap-1.5 text-xs sm:text-sm whitespace-nowrap">
              <Receipt className="w-3.5 h-3.5 hidden sm:inline" />
              Subscription
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: General */}
        <TabsContent value="general">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Business Details */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Store className="w-5 h-5" />
              Business Details
            </CardTitle>
            <CardDescription>Basic information displayed on menu and bills</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Logo Upload Section */}
            <div className="space-y-2">
              <Label>Cafe Logo</Label>
              <div className="flex items-start gap-4">
                {settings.logo_url ? (
                  <div className="relative group">
                    <div className="w-24 h-24 rounded-lg border border-border overflow-hidden bg-muted">
                      <img 
                        src={settings.logo_url} 
                        alt="Cafe Logo" 
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleRemoveLogo}
                      className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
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
              <Label htmlFor="name">Restaurant Name</Label>
              <Input
                id="name"
                value={settings.name}
                onChange={(e) => handleChange("name", e.target.value)}
                placeholder="Enter restaurant name"
              />
              <p className="text-xs text-muted-foreground">Displayed on digital menu and bills</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="tagline">Tagline</Label>
              <Input
                id="tagline"
                value={settings.tagline}
                onChange={(e) => handleChange("tagline", e.target.value)}
                placeholder="e.g., Authentic Italian Cuisine"
              />
              <p className="text-xs text-muted-foreground">e.g., Pure Veg | Since 2020 | Family Restaurant</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea
                id="address"
                value={settings.address}
                onChange={(e) => handleChange("address", e.target.value)}
                placeholder="Enter full address"
                rows={3}
              />
              <p className="text-xs text-muted-foreground">Displayed on bills</p>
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
              <p className="text-xs text-muted-foreground">Call button on digital menu and displayed on bills</p>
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

        {/* Currency Settings */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Coins className="w-5 h-5" />
              Currency
            </CardTitle>
            <CardDescription>Select your store's currency for prices and bills</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Currency</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full justify-between font-normal">
                    {settings.currency ? (
                      <span className="flex items-center gap-2">
                        <span className="font-mono w-6 text-center">{getCurrencySymbol(settings.currency)}</span>
                        <span>{settings.currency} — {getCurrencyByCode(settings.currency)?.country}</span>
                      </span>
                    ) : (
                      "Select currency..."
                    )}
                    <Search className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-[320px] p-0" align="start">
                  <Command>
                    <CommandInput placeholder="Search country or currency..." />
                    <CommandList>
                      <CommandEmpty>No currency found.</CommandEmpty>
                      <CommandGroup className="max-h-60 overflow-auto">
                        {CURRENCIES.map((c) => (
                          <CommandItem
                            key={c.code}
                            value={`${c.code} ${c.country} ${c.name}`}
                            onSelect={() => handleChange("currency", c.code)}
                          >
                            <CheckCircle2 className={cn("mr-2 h-4 w-4", settings.currency === c.code ? "opacity-100 text-primary" : "opacity-0")} />
                            <span className="font-mono w-6 text-center mr-2">{c.symbol}</span>
                            <span>{c.code} — {c.country}</span>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
              <p className="text-xs text-muted-foreground">
                Currently: <span className="font-semibold">{getCurrencySymbol(settings.currency)} ({settings.currency})</span> — This will apply across all prices, bills, and reports for this store only.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Tax & Charges */}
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
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CreditCard className="w-5 h-5" />
              UPI Payment
            </CardTitle>
            <CardDescription>UPI details for bill QR code</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="upi_id">UPI ID</Label>
                  <Input
                    id="upi_id"
                    value={settings.upi_id}
                    onChange={(e) => handleChange("upi_id", e.target.value)}
                    placeholder="restaurant@upi"
                  />
                  <p className="text-xs text-muted-foreground">e.g., yourname@oksbi / yourname@okaxis / 9876543210@ybl</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="upi_name">UPI Name</Label>
                  <Input
                    id="upi_name"
                    value={settings.upi_name}
                    onChange={(e) => handleChange("upi_name", e.target.value)}
                    placeholder="Restaurant Name"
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
              className="grid grid-cols-2 md:grid-cols-4 gap-3"
            >
              {[
                { value: "thermal58", label: "Thermal 58mm", desc: "Small receipt printer" },
                { value: "thermal80", label: "Thermal 80mm", desc: "Wide receipt printer" },
                { value: "a4", label: "A4 GST Invoice", desc: "Full page invoice" },
                { value: "a5", label: "A5 Half Page", desc: "Compact invoice" },
              ].map((fmt) => (
                <label
                  key={fmt.value}
                  className={`flex flex-col items-center gap-2 p-4 border rounded-lg cursor-pointer transition-all ${
                    settings.default_bill_format === fmt.value
                      ? "border-[#c12534] bg-[#c12534]/5 ring-1 ring-[#c12534]"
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

        {/* Change Password - moved here from below */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="w-5 h-5" />
              Change Password
            </CardTitle>
            <CardDescription>Update your admin password with face verification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {passwordChangeStep === "idle" && (
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-1">
                  <Label className="font-medium">Admin Password</Label>
                  <p className="text-sm text-muted-foreground">
                    Change your admin password. Face verification is required for security.
                  </p>
                </div>
                <Button onClick={handleStartPasswordChange}>
                  <KeyRound className="w-4 h-4 mr-2" />
                  Change Password
                </Button>
              </div>
            )}

            {passwordChangeStep === "face_scan" && (
              <div className="space-y-4 p-4 border rounded-lg">
                <p className="text-sm text-muted-foreground">
                  {isFirstTimeRegistration 
                    ? `Register ${REQUIRED_FACE_SAMPLES} face angles for secure password changes. ${getFaceSamplePrompt(passwordFaceSamples.length)}`
                    : "Verify your identity with face scan to change password."}
                </p>
                {isFirstTimeRegistration && (
                  <p className="text-xs text-muted-foreground text-center">
                    Sample {Math.min(passwordFaceSamples.length + 1, REQUIRED_FACE_SAMPLES)} of {REQUIRED_FACE_SAMPLES}
                  </p>
                )}
                
                <div className="relative aspect-video bg-black rounded-lg overflow-hidden max-w-md mx-auto">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-56 border-2 border-dashed border-primary/50 rounded-full" />
                  </div>
                </div>

                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={cancelPasswordChange}>
                    Cancel
                  </Button>
                  <Button onClick={captureAndVerifyFace} disabled={isVerifyingFace}>
                    {isVerifyingFace ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        {isFirstTimeRegistration ? "Registering..." : "Verifying..."}
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 mr-2" />
                        {isFirstTimeRegistration
                          ? passwordFaceSamples.length + 1 === REQUIRED_FACE_SAMPLES
                            ? "Capture & Save Face"
                            : "Capture Next Angle"
                          : "Verify Face"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {passwordChangeStep === "password_form" && faceVerified && (
              <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-center gap-2 text-primary bg-primary/10 p-3 rounded-lg">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">Face verified successfully</span>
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

        {/* Change Face - moved here from below */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCircle className="w-5 h-5" />
              Change Admin Face
            </CardTitle>
            <CardDescription>Update your registered face for password recovery and security verification</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {faceChangeStep === "idle" && (
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-1">
                  <Label className="font-medium">Admin Face Data</Label>
                  <p className="text-sm text-muted-foreground">
                    Update your registered face. You need to verify your current face first.
                  </p>
                </div>
                <Button onClick={handleStartFaceChange}>
                  <RefreshCcw className="w-4 h-4 mr-2" />
                  Change Face
                </Button>
              </div>
            )}

            {faceChangeStep === "verify_old" && (
              <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-center gap-2 text-amber-600 bg-amber-50 dark:bg-amber-950 p-3 rounded-lg">
                  <Shield className="w-5 h-5" />
                  <span className="text-sm font-medium">Step 1: Verify your current face</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Look at the camera and verify your identity to proceed with face change.
                </p>
                
                <div className="relative aspect-video bg-black rounded-lg overflow-hidden max-w-md mx-auto">
                  <video
                    ref={faceVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={faceCanvasRef} className="hidden" />
                  
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-56 border-2 border-dashed border-primary/50 rounded-full" />
                  </div>
                </div>

                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={cancelFaceChange}>
                    Cancel
                  </Button>
                  <Button onClick={verifyOldFace} disabled={isVerifyingOldFace}>
                    {isVerifyingOldFace ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Verifying...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 mr-2" />
                        Verify My Face
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {faceChangeStep === "capture_new" && oldFaceVerified && (
              <div className="space-y-4 p-4 border rounded-lg">
                <div className="flex items-center gap-2 text-primary bg-primary/10 p-3 rounded-lg">
                  <CheckCircle2 className="w-5 h-5" />
                  <span className="text-sm font-medium">Step 2: Capture your new face</span>
                </div>
                <p className="text-sm text-muted-foreground">
                  Your identity has been verified. Capture {REQUIRED_FACE_SAMPLES} angles for your new face. {getFaceSamplePrompt(newFaceSamples.length)}
                </p>
                <p className="text-xs text-muted-foreground text-center">
                  Sample {Math.min(newFaceSamples.length + 1, REQUIRED_FACE_SAMPLES)} of {REQUIRED_FACE_SAMPLES}
                </p>
                
                <div className="relative aspect-video bg-black rounded-lg overflow-hidden max-w-md mx-auto">
                  <video
                    ref={faceVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <canvas ref={faceCanvasRef} className="hidden" />
                  
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="w-48 h-56 border-2 border-dashed border-green-500/50 rounded-full" />
                  </div>
                </div>

                <div className="flex gap-2 justify-center">
                  <Button variant="outline" onClick={cancelFaceChange}>
                    Cancel
                  </Button>
                  <Button onClick={captureAndSaveNewFace} disabled={isSavingNewFace}>
                    {isSavingNewFace ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      <>
                        <Camera className="w-4 h-4 mr-2" />
                        {newFaceSamples.length + 1 === REQUIRED_FACE_SAMPLES ? "Save New Face" : "Capture Next Angle"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Multi-Store Management */}
        <MultiStoreManagement storeId={storeId} />

        {/* Install App Section */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="w-5 h-5" />
              Download MENUfy App
            </CardTitle>
            <CardDescription>
              Install MENUfy on your device for quick one-click access. Works on Windows, Mac, Android and iOS.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isInstalled ? (
              <div className="flex items-center gap-2 text-green-600 font-medium">
                <CheckCircle2 className="w-5 h-5" />
                MENUfy is installed on your device
              </div>
            ) : (
              <>
                <Button
                  onClick={async () => {
                    if (canInstall) {
                      const accepted = await promptInstall();
                      if (accepted) {
                        toast({ title: "MENUfy installed successfully!", description: "You can now launch MENUfy from your home screen or desktop." });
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
                  Tap the menu (⋮) → tap "Add to Home screen" → tap Add.
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

      </div>
        </TabsContent>

        {/* Tab 2: Digital Menu */}
        <TabsContent value="digital-menu">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Menu Access Control */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5" />
              Digital Menu Access Control
            </CardTitle>
            <CardDescription>Control how and when customers can access your digital menu</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Operating Hours */}
            <div className="p-4 border rounded-lg space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-500" />
                <Label className="font-medium flex items-center gap-1.5">
                  Menu Operating Hours
                  {!isPro && <Lock className="w-3.5 h-3.5 text-muted-foreground" />}
                </Label>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="open_time" className="text-sm text-muted-foreground">Opening Time</Label>
                  <Input
                    id="open_time"
                    type="time"
                    value={settings.menu_open_time}
                    onChange={(e) => handleChange("menu_open_time", e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="close_time" className="text-sm text-muted-foreground">Closing Time</Label>
                  <Input
                    id="close_time"
                    type="time"
                    value={settings.menu_close_time}
                    onChange={(e) => handleChange("menu_close_time", e.target.value)}
                  />
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Leave empty for 24/7 access. Menu will be blocked outside these hours.
              </p>
              {settings.menu_open_time && settings.menu_close_time && (
                <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 dark:bg-blue-950 p-2 rounded">
                  <Clock className="w-3 h-3" />
                  <span>Menu accessible from {settings.menu_open_time} to {settings.menu_close_time}</span>
                </div>
              )}
            </div>

            {/* Access Type */}
            <RadioGroup
              value={settings.menu_access_type}
              onValueChange={(value) => handleChange("menu_access_type", value)}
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
                    Anyone with the menu link can access it from anywhere. Best for delivery and online orders.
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
                    Menu only accessible within a specified radius of your restaurant. Best for dine-in only.
                  </p>
                  {settings.menu_access_type === "location_based" && (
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
                          Paste your restaurant's Google Maps link. Coordinates will be auto-extracted.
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
                          value={settings.menu_access_radius}
                          onChange={(e) => handleChange("menu_access_radius", parseFloat(e.target.value) || 2)}
                          className="max-w-[150px]"
                        />
                        <p className="text-xs text-muted-foreground">
                          Customers must be within {settings.menu_access_radius}km to access the menu.
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

            </RadioGroup>
          </CardContent>
        </Card>

        {/* Digital Menu Theme */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Digital Menu Theme
            </CardTitle>
            <CardDescription>Customize the look of your digital menu for customers</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6">
              {/* Left: Theme Preset + Swap Colors */}
              <div className="space-y-4">
                <div className="space-y-3">
                  <Label>Theme Preset</Label>
                  <p className="text-xs text-muted-foreground">Select the theme style for your digital menu</p>
                  {!isPro && (
                    <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Premium themes require a <strong>Pro Plan</strong>. Upgrade to unlock all themes.</span>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <button type="button" onClick={() => { handleChange("menu_theme", "default"); handleChange("menu_bg_color", "#001635"); handleChange("menu_primary_color", "#c12534"); }}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border-2 transition-all ${settings.menu_theme === "default" ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-muted-foreground/40"}`}>
                      <div className="relative group">
                        <div className="flex rounded-md overflow-hidden w-16 h-10 border border-border">
                          <div className="w-1/2 h-full" style={{ backgroundColor: "#001635" }} />
                          <div className="w-1/2 h-full" style={{ backgroundColor: "#c12534" }} />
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
                            handleChange("menu_theme", theme.key);
                            handleChange("menu_bg_color", theme.bg);
                            handleChange("menu_primary_color", theme.primary);
                          }}
                          className={`relative flex flex-col items-center gap-1.5 p-2 rounded-lg border-2 transition-all ${
                            settings.menu_theme === theme.key ? "border-primary ring-2 ring-primary/20" : "border-border hover:border-muted-foreground/40"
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

                {(settings.menu_theme === "default" || settings.menu_theme === "comic" || settings.menu_theme === "minimal" || settings.menu_theme === "elegant" || settings.menu_theme === "coffee" || settings.menu_theme === "fresh" || settings.menu_theme === "cloud") && (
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
                      checked={settings.menu_colors_swapped}
                      onCheckedChange={(checked) => handleChange("menu_colors_swapped", checked)}
                    />
                  </div>
                )}

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => setPreviewTheme(settings.menu_theme)}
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
                <p className="text-xs text-muted-foreground">Preview of how your digital menu will look</p>
                <div className="w-[280px]">
                  <ThemePreview
                    theme={settings.menu_theme}
                    storeName={settings.name}
                    swapped={settings.menu_colors_swapped}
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
              theme={previewTheme || settings.menu_theme}
              storeName={settings.name}
              swapped={settings.menu_colors_swapped}
              onApply={() => {
                if (previewTheme) {
                  const themeMap: Record<string, { bg: string; primary: string }> = {
                    default: { bg: "#001635", primary: "#c12534" },
                    comic: { bg: "#FFF9C4", primary: "#FF1744" },
                    minimal: { bg: "#FFFFFF", primary: "#111111" },
                    elegant: { bg: "#FFFDF7", primary: "#D4AF37" },
                    coffee: { bg: "#ddc4a6", primary: "#703424" },
                    fresh: { bg: "#134230", primary: "#fff6d5" },
                    cloud: { bg: "#F5F0E8", primary: "#7CB9E8" },
                  };
                  const t = themeMap[previewTheme] || themeMap.default;
                  handleChange("menu_theme", previewTheme);
                  handleChange("menu_bg_color", t.bg);
                  handleChange("menu_primary_color", t.primary);
                }
              }}
            />
        </TabsContent>

        {/* Tab 3: Modules */}
        <TabsContent value="modules">
      <div className="grid gap-6 md:grid-cols-2">
        {/* Kitchen Display Settings */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ChefHat className="w-5 h-5" />
              Kitchen Display System
            </CardTitle>
            <CardDescription>Enable or disable the Kitchen Display System (KDS) for order management</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Enable Kitchen Display</Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, a Kitchen tab will appear in the navigation where kitchen staff can view and manage incoming orders in real-time.
                </p>
              </div>
              <Switch
                checked={settings.kitchen_display_enabled}
                onCheckedChange={(checked) => {
                  if (!isPro && checked) {
                    showProFeatureDialog("Kitchen Display System");
                    return;
                  }
                  handleChange("kitchen_display_enabled", checked);
                  onKitchenSettingChange?.(checked);
                }}
              />
            </div>
            {settings.kitchen_display_enabled && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Kitchen Display is active. The Kitchen tab will appear in the sidebar after saving.</span>
              </div>
            )}
          </CardContent>
        </Card>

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


        {/* Customer Billing & WhatsApp */}
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Phone className="w-5 h-5" />
              Customer Details & WhatsApp Billing
            </CardTitle>
            <CardDescription>Collect customer information and send bills via WhatsApp</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Require Customer Details</Label>
                <p className="text-sm text-muted-foreground">
                  When enabled, customer name and phone number will be required for all orders (POS & Digital Menu).
                </p>
              </div>
              <Switch
                checked={settings.require_customer_details}
                onCheckedChange={(checked) => {
                  if (!isPro && checked) {
                    showProFeatureDialog("Customer Details Collection");
                    return;
                  }
                  handleChange("require_customer_details", checked);
                  onCustomerSettingChange?.(checked);
                }}
              />
            </div>

            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <Label className="font-medium">Enable WhatsApp Billing</Label>
                <p className="text-sm text-muted-foreground">
                  Show "Send Bill to WhatsApp" button after order completion. Opens WhatsApp with a pre-filled bill message.
                </p>
              </div>
              <Switch
                checked={settings.whatsapp_bill_enabled}
                onCheckedChange={(checked) => {
                  if (!isPro && checked) {
                    showProFeatureDialog("WhatsApp Billing");
                    return;
                  }
                  handleChange("whatsapp_bill_enabled", checked);
                }}
              />
            </div>

            {settings.whatsapp_bill_enabled && (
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

            {settings.require_customer_details && (
              <div className="flex items-center gap-2 text-xs text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
                <CheckCircle2 className="w-4 h-4" />
                <span>Customer details will be required on POS and Digital Menu. A Customers tab will appear in the sidebar.</span>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Food Aggregators */}
        <FoodAggregatorsCard storeId={storeId} />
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
            <CardDescription>Share password-protected links for Menu, Inventory, Orders, and Kitchen Display with your staff</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <SharedLinkBlock
              icon={<UtensilsCrossed className="w-4 h-4 text-primary" />}
              label="Menu Management Link"
              passwordField="menu_link_password"
              password={settings.menu_link_password}
              onChange={handleChange}
              linkPath={`/shared/menu/${storeId}`}
              toast={toast}
            />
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
            {settings.kitchen_display_enabled ? (
              <SharedLinkBlock
                icon={<ChefHat className="w-4 h-4 text-primary" />}
                label="Kitchen Display Link"
                passwordField="kitchen_link_password"
                password={settings.kitchen_link_password}
                onChange={handleChange}
                linkPath={`/shared/kitchen/${storeId}`}
                toast={toast}
              />
            ) : (
              <div className="p-4 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/30">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <ChefHat className="w-4 h-4" />
                  <span>Kitchen Display Link — Enable the Kitchen Display System in Modules tab to configure this link.</span>
                </div>
              </div>
            )}

            <div className="relative">
              {!isPro && (
                <div className="absolute inset-0 z-10 bg-background/60 backdrop-blur-[1px] rounded-lg flex flex-col items-center justify-center gap-2 cursor-pointer" onClick={() => {
                  setUpgradeFeatureName("Reservation Management Link");
                  setShowUpgradeDialog(true);
                }}>
                  <Lock className="w-5 h-5 text-muted-foreground" />
                  <span className="text-sm font-medium text-muted-foreground">Upgrade to Pro to access this</span>
                </div>
              )}
              <SharedLinkBlock
                icon={<CalendarDays className="w-4 h-4 text-primary" />}
                label="Reservation Management Link"
                passwordField="reservation_link_password"
                password={settings.reservation_link_password}
                onChange={handleChange}
                linkPath={`/shared/reservations/${storeId}`}
                toast={toast}
              />
            </div>
          </CardContent>
        </Card>
      </div>
        </TabsContent>

        {/* Tab 5: Subscription History */}
        <TabsContent value="subscription">
          <SubscriptionHistoryTab storeId={storeId} storeName={settings.name} storeCreatedAt={storeCreatedAt} />
        </TabsContent>


      </Tabs>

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
    </>
  );
};
