import { getRazorpayBranding } from "@/lib/razorpay-branding";
import { useState, useEffect, useRef } from "react";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";
import { useNavigate } from "react-router-dom";
import { Loader2, Store, Check, Sparkles, Camera, RefreshCw, AlertTriangle, Copy, Eye, EyeOff, ArrowLeft, Smartphone, Building2, CreditCard, Shield, IndianRupee, Mail, Globe, Puzzle, MessageSquare, Gift, Crown, Wallet, Play, Info, ShieldAlert, Users, Server, Headphones, Ban } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const ADDON_VIDEOS: Record<AddonKey, { src: string; title: string; poster: string }> = {
  whatsapp_bill: { src: "/videos/whatsapp-bill-sharing.mp4", title: "WhatsApp Bill Sharing — Demo", poster: "/videos/whatsapp-bill-sharing-thumb.jpg" },
  loyalty_card: { src: "/videos/loyalty-card.mp4", title: "Loyalty Card — Demo", poster: "/videos/loyalty-card-thumb.jpg" },
  membership: { src: "/videos/membership-card.mp4", title: "Membership — Demo", poster: "/videos/membership-thumb.jpg" },
  virtual_wallet: { src: "/videos/virtual-wallet.mp4", title: "Virtual Wallet — Demo", poster: "/videos/virtual-wallet-thumb.jpg" },
};
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { generateStoreAccessCode } from "@/lib/access-codes";
import { normalizeCountryStates, storeRegistrationDetails } from "@/lib/store-registration-details";
import { useDbPlans } from "@/hooks/useDbPlans";
import { STARTER_FEATURES, PRO_FEATURES, ADDON_CATALOG, canSelectSignupAddons, type AddonKey } from "@/lib/subscription-plans";
import { syncStoreById } from "@/lib/superadmin-sync";
import { enableStoreAddonFeatures } from "@/lib/addon-activation";

import { useEmailOtp } from "@/hooks/useEmailOtp";
import { OtpStatusIndicator } from "@/components/shared/OtpStatusIndicator";
import bisionnLogo from "@/assets/bisionn-footer-logo-new.png.asset.json";
import onionLogoAsset from "@/assets/onion-logo.png.asset.json";
import { Link } from "react-router-dom";

const DEFAULT_REGISTRATION_FEE = 789;

const INCLUDED_FEATURES = [
  "POS & Barcode Scanner Billing",
  "Barcode Generation & Label Printing",
  "Inventory & Stock Tracking",
  "Item-level GST Billing",
  "Sales Analytics & Reports",
  "Promo Codes & Default Discounts",
  "Customer Returns & Refunds",
  "Customer Dues (Khata) Management",
  "Multi-Store Management",
  "Bargain Price",
  "Cash Register",
  "Settings & Customization",
  "Offline Mode Support",
  "3 Months Free Trial",
];


const StoreSignup = () => {
  const navigate = useNavigate();
  const { toast } = useToast();

  const [step, setStep] = useState<"form" | "email-verify" | "plan" | "payment" | "link-sent" | "success">("form");
  const [paymentLinkUrl, setPaymentLinkUrl] = useState<string>("");
  const [pendingPaymentId, setPendingPaymentId] = useState<string>("");
  const [isSendingLink, setIsSendingLink] = useState(false);
  const [registrationFee, setRegistrationFee] = useState(DEFAULT_REGISTRATION_FEE);
  const [showRegFeeInfo, setShowRegFeeInfo] = useState(false);
  const [includeRegistrationFee, setIncludeRegistrationFee] = useState(true);
  const [gstPercent, setGstPercent] = useState<number>(0);

  useEffect(() => {
    const fetchFee = async () => {
      const { data } = await supabase
        .from("medico_head_admin_settings")
        .select("registration_fee, subscription_gst_percent")
        .limit(1)
        .maybeSingle();
      if (data && (data as any).registration_fee != null) {
        setRegistrationFee(Number((data as any).registration_fee));
      }
      if (data && (data as any).subscription_gst_percent != null) {
        setGstPercent(Number((data as any).subscription_gst_percent));
      }
    };
    fetchFee();
  }, []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  // Centralized OTP state machine (countdown, cooldown, attempts, lockout, 429 handling)
  const otp = useEmailOtp();
  const emailVerified = otp.status === "verified";

  const [createdAccessCode, setCreatedAccessCode] = useState("");
  const [createdPassword, setCreatedPassword] = useState("");
  const [createdStoreId, setCreatedStoreId] = useState("");

  const [storeName, setStoreName] = useState("");
  const [storeEmail, setStoreEmail] = useState("");
  const [storeContactNumber, setStoreContactNumber] = useState("");
  const [storeWhatsappNumber, setStoreWhatsappNumber] = useState("");
  const [storeGstNumber, setStoreGstNumber] = useState("");
  const [storeState, setStoreState] = useState("");

  const [ownerName, setOwnerName] = useState("");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [ownerContactNumber, setOwnerContactNumber] = useState("");
  const [ownerWhatsappNumber, setOwnerWhatsappNumber] = useState("");

  const [secondOwnerName, setSecondOwnerName] = useState("");
  const [secondOwnerEmail, setSecondOwnerEmail] = useState("");
  const [secondOwnerContactNumber, setSecondOwnerContactNumber] = useState("");
  const [secondOwnerWhatsappNumber, setSecondOwnerWhatsappNumber] = useState("");

  // Country selection
  const [supportedCountries, setSupportedCountries] = useState<any[]>([]);
  const [selectedCountryId, setSelectedCountryId] = useState<string>("");

  useEffect(() => {
    supabase
      .from("medico_supported_countries")
      .select("*")
      .eq("is_active", true)
      .order("country_name")
      .then(({ data }) => {
        if (data && data.length > 0) {
          setSupportedCountries(data);
          const india = data.find((c: any) => c.country_code === "IN");
          setSelectedCountryId(india?.id || data[0].id);
        }
      });
  }, []);

  const [paymentMethod, setPaymentMethod] = useState<"upi" | "netbanking" | "card">("upi");
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  // Synchronous lock — guards against rapid double-clicks before React flushes state
  const paymentLockRef = useRef(false);
  const FREE_TRIAL_PLAN_ID = "starter_3_trial";
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(FREE_TRIAL_PLAN_ID);
  const [addonPlans, setAddonPlans] = useState<Array<{ id: string; addon_key: string; price: number; duration_months: number }>>([]);
  const [selectedAddons, setSelectedAddons] = useState<Set<string>>(new Set());

  useEffect(() => {
    supabase
      .from("medico_addon_plans" as any)
      .select("id, addon_key, price, duration_months, is_active")
      .eq("is_active", true)
      .eq("duration_months", 12)
      .then(({ data }) => {
        if (data) setAddonPlans(data as any);
      });
  }, []);

  const addonsAllowed = canSelectSignupAddons(selectedPlanId);

  const toggleAddon = (key: string) => {
    if (!addonsAllowed) return;
    setSelectedAddons((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  // Clear selections whenever the user leaves a Pro signup plan
  useEffect(() => {
    if (!addonsAllowed) {
      setSelectedAddons((prev) => (prev.size === 0 ? prev : new Set()));
    }
  }, [addonsAllowed]);
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [appliedPromoId, setAppliedPromoId] = useState<string | null>(null);

  const { starterPlans, proPlans, localPlans, getPlanById } = useDbPlans();
  const [videoAddon, setVideoAddon] = useState<AddonKey | null>(null);
  const isFreeTrial = selectedPlanId === FREE_TRIAL_PLAN_ID;
  const freeTrialPlan = {
    id: FREE_TRIAL_PLAN_ID,
    tier: "starter" as const,
    name: "Starter",
    duration: 3 as const,
    price: 0,
    perMonth: 0,
    savings: null,
    savingsPercent: null,
    popular: false,
  };
  const selectedPlan = isFreeTrial
    ? freeTrialPlan
    : selectedPlanId
    ? getPlanById(selectedPlanId)
    : null;

  // Country-based currency & price adjustment
  const selectedCountry = supportedCountries.find((c: any) => c.id === selectedCountryId);
  const countryStates = normalizeCountryStates(selectedCountry?.states);
  const changeCountry = (id: string) => { setSelectedCountryId(id); setStoreState(""); };
  const cs = selectedCountry?.currency_symbol || "₹";

  const adjustPrice = (basePrice: number) => {
    if (!selectedCountry) return basePrice;
    const stepUp = selectedCountry.price_step_up_percentage || 0;
    const stepDown = selectedCountry.price_step_down_percentage || 0;
    if (stepUp > 0) return Math.round(basePrice * (1 + stepUp / 100));
    if (stepDown > 0) return Math.round(basePrice * (1 - stepDown / 100));
    return basePrice;
  };

  const planPrice = isFreeTrial ? 0 : adjustPrice(selectedPlan?.price || 0);
  const adjustedRegistrationFee = includeRegistrationFee ? adjustPrice(registrationFee) : 0;
  const selectedAddonPlans = addonsAllowed ? addonPlans.filter((p) => selectedAddons.has(p.addon_key)) : [];
  const addonsTotal = selectedAddonPlans.reduce((sum, p) => sum + adjustPrice(p.price), 0);
  const subtotal = adjustedRegistrationFee + planPrice + addonsTotal;
  const subtotalAfterDiscount = Math.max(0, subtotal - promoDiscount);
  const gstAmount = Math.round(subtotalAfterDiscount * gstPercent) / 100;
  const totalAmount = Math.round((subtotalAfterDiscount + gstAmount) * 100) / 100;

  const validateForm = () => {
    if (!storeName.trim()) {
      toast({ title: "Store name is required", variant: "destructive" });
      return false;
    }
    if (!storeEmail.trim()) {
      toast({ title: "Store email is required", variant: "destructive" });
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(storeEmail.trim())) {
      toast({ title: "Please enter a valid store email address", variant: "destructive" });
      return false;
    }
    if (!ownerName.trim()) {
      toast({ title: "Owner name is required", variant: "destructive" });
      return false;
    }
    return true;
  };

  const handleSendOtp = async () => {
    if (!storeEmail.trim()) {
      toast({ title: "Email is required", variant: "destructive" });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(storeEmail.trim())) {
      toast({ title: "Please enter a valid email address", variant: "destructive" });
      return;
    }

    const ok = await otp.sendOtp({
      email: storeEmail.trim().toLowerCase(),
      storeId: "new-store",
      ownerName: ownerName.trim(),
    });

    if (ok) {
      toast({ title: "Verification code sent!", description: `Check your email at ${storeEmail}` });
    }
  };

  const handleVerifyOtp = async () => {
    const result = await otp.verifyOtp();
    if (result.success) {
      toast({ title: "Email verified!", description: "Your email has been verified successfully." });
      setStep("plan");
    }
  };

  const handleProceedToEmailVerify = async () => {
    if (!validateForm()) return;
    if (emailVerified) {
      setStep("plan");
      return;
    }
    setStep("email-verify");
    await handleSendOtp();
  };

  const handleChangeEmail = () => {
    setStep("form");
    otp.reset();
  };

  // Mask email like "ra***@gmail.com"
  const getMaskedEmail = (email: string) => {
    const trimmed = email.trim();
    const at = trimmed.indexOf("@");
    if (at < 1) return trimmed;
    const local = trimmed.slice(0, at);
    const domain = trimmed.slice(at);
    const visible = local.slice(0, Math.min(2, local.length));
    return `${visible}${"*".repeat(Math.max(3, local.length - visible.length))}${domain}`;
  };

  const handleProceedToPayment = () => {
    if (!validateForm()) return;
    setStep("plan");
  };

  const handleProceedToCheckout = () => {
    setStep("payment");
  };

  const handleSendPaymentLink = async () => {
    if (isSendingLink) return;

    // Free trial / zero amount — no payment link, create store directly.
    if (totalAmount <= 0) {
      setIsSendingLink(true);
      try {
        await createStoreAfterPayment(null);
      } finally {
        setIsSendingLink(false);
      }
      return;
    }

    setIsSendingLink(true);
    try {
      const country = supportedCountries.find((c: any) => c.id === selectedCountryId);
      const signupData = {
        storeName: storeName.trim(),
        storeEmail: storeEmail.trim().toLowerCase(),
        storeContactNumber: storeContactNumber.trim() || null,
        storeWhatsappNumber: storeWhatsappNumber.trim() || null,
        ...storeRegistrationDetails(storeGstNumber, storeState),
        ownerName: ownerName.trim(),
        ownerEmail: ownerEmail.trim().toLowerCase() || null,
        ownerContactNumber: ownerContactNumber.trim() || null,
        ownerWhatsappNumber: ownerWhatsappNumber.trim() || null,
        secondOwnerName: secondOwnerName.trim() || null,
        secondOwnerEmail: secondOwnerEmail.trim().toLowerCase() || null,
        secondOwnerContactNumber: secondOwnerContactNumber.trim() || null,
        secondOwnerWhatsappNumber: secondOwnerWhatsappNumber.trim() || null,
        emailVerified,
        country: country
          ? {
              country_name: country.country_name,
              country_code: country.country_code,
              currency_code: country.currency_code,
              currency_symbol: country.currency_symbol,
            }
          : null,
        selectedPlan: selectedPlan
          ? {
              id: isFreeTrial ? "starter_3" : selectedPlan.id,
              name: selectedPlan.name,
              duration: selectedPlan.duration,
              price: selectedPlan.price,
            }
          : null,
        planPrice,
        selectedAddonPlans: selectedAddonPlans.map((p) => ({
          id: p.id,
          addon_key: p.addon_key,
          price: p.price,
          adjustedPrice: adjustPrice(p.price),
          duration_months: p.duration_months,
        })),
        registrationFee: includeRegistrationFee ? registrationFee : 0,
        totalAmount,
        appliedPromoId,
        callbackOrigin: window.location.origin,
      };

      const { data, error } = await edgeClient.functions.invoke(
        "create-store-payment-link",
        {
          body: {
            amount: totalAmount,
            currency: "INR",
            storeEmail: storeEmail.trim().toLowerCase(),
            ownerName: ownerName.trim(),
            ownerContact: ownerContactNumber.trim() || storeContactNumber.trim() || "",
            description: `${selectedPlan?.name || "MEDIco"} — Store Registration`,
            callbackOrigin: window.location.origin,
            signupData,
          },
        },
      );

      if (error || !data?.pendingId) {
        console.error("Payment link error:", error, data);
        toast({
          title: "Payment email not sent",
          description: (data as any)?.error || error?.message || "Please try again.",
          variant: "destructive",
        });
        return;
      }

      setPendingPaymentId(data.pendingId);
      setPaymentLinkUrl(data.shortUrl);
      setStep("link-sent");
      toast({
        title: "Payment link sent!",
        description: `Check ${storeEmail.trim().toLowerCase()} for the secure MEDIco payment request.`,
      });
    } catch (err) {
      console.error("handleSendPaymentLink exception:", err);
      toast({
        title: "Payment link failed",
        description: err instanceof Error ? err.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSendingLink(false);
    }
  };

  const sendCongratulationsEmail = async (storeId: string, accessCode: string, password: string) => {
    try {
      await edgeClient.functions.invoke("send-notification-email", {
        body: {
          to: storeEmail.trim().toLowerCase(),
          subject: "🎉 Welcome to MEDIco — Your Store is Live!",
          employeeName: ownerName.trim() || storeName.trim(),
          type: "store_created",
          details: {
            storeName: storeName.trim(),
            accessCode: accessCode,
            password: password,
          },
        },
      });
      console.log("Congratulations email sent");
    } catch (error) {
      console.error("Failed to send congratulations email:", error);
    }
  };

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setIsApplyingPromo(true);
    const { data, error } = await supabase
      .from("medico_registration_promo_codes")
      .select("*")
      .eq("code", promoCode.trim().toUpperCase())
      .eq("is_active", true)
      .single();

    if (error || !data) {
      toast({ title: "Invalid promo code", description: "This code doesn't exist or is inactive.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    const promo = data as any;
    if (promo.applies_to === "subscription") {
      toast({ title: "Invalid code", description: "This code is only for subscriptions.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }
    if (promo.usage_limit && promo.used_count >= promo.usage_limit) {
      toast({ title: "Code expired", description: "This promo code has reached its usage limit.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }
    if (promo.valid_until && new Date(promo.valid_until) < new Date()) {
      toast({ title: "Code expired", description: "This promo code has expired.", variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    let discount = 0;
    const orderTotal = registrationFee + planPrice;
    if (promo.min_order_value && orderTotal < promo.min_order_value) {
      toast({ title: "Minimum not met", description: `Minimum order value is ₹${promo.min_order_value}`, variant: "destructive" });
      setIsApplyingPromo(false);
      return;
    }

    if (promo.discount_type === "percentage") {
      discount = (orderTotal * promo.discount_value) / 100;
      if (promo.max_discount) discount = Math.min(discount, promo.max_discount);
    } else {
      discount = promo.discount_value;
    }

    setPromoDiscount(Math.min(discount, orderTotal));
    setPromoApplied(true);
    setAppliedPromoId(promo.id);
    toast({ title: "Promo code applied!", description: `You saved ₹${Math.min(discount, orderTotal)}` });
    setIsApplyingPromo(false);
  };

  const handleRemovePromo = () => {
    setPromoCode("");
    setPromoDiscount(0);
    setPromoApplied(false);
    setAppliedPromoId(null);
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const createStoreAfterPayment = async (paymentInfo: { paymentId: string | null; orderId: string | null } | null) => {
    try {
      const accessCode = await generateStoreAccessCode(storeName);
      const password = accessCode;

      const { data: newStore, error } = await supabase
        .from("medico_stores")
        .insert({
          name: storeName.trim(),
          email: storeEmail.trim().toLowerCase(),
          access_code: accessCode,
          admin_password: password,
          owner_name: ownerName.trim(),
          owner_email: ownerEmail.trim().toLowerCase() || null,
          owner_contact_number: ownerContactNumber.trim() || null,
          owner_whatsapp_number: ownerWhatsappNumber.trim() || null,
          contact_number: storeContactNumber.trim() || null,
          business_whatsapp_number: storeWhatsappNumber.trim() || null,
          ...storeRegistrationDetails(storeGstNumber, storeState),
          second_owner_name: secondOwnerName.trim() || null,
          second_owner_email: secondOwnerEmail.trim().toLowerCase() || null,
          second_owner_contact_number: secondOwnerContactNumber.trim() || null,
          second_owner_whatsapp_number: secondOwnerWhatsappNumber.trim() || null,
          status: "active",
          email_verified: emailVerified,
          email_verified_at: emailVerified ? new Date().toISOString() : null,
          ...((() => {
            const sc = supportedCountries.find((c: any) => c.id === selectedCountryId);
            return sc ? {
              country_name: sc.country_name,
              address_country: sc.country_name,
              country_code: sc.country_code,
              currency: sc.currency_code,
              currency_symbol: sc.currency_symbol,
              currency_code: sc.currency_code,
            } : {};
          })()),
        })
        .select()
        .single();

      if (error) {
        console.error("Store creation error:", error);
        toast({
          title: "Store creation failed",
          description: "Unable to create your store. Please try again.",
          variant: "destructive",
        });
        paymentLockRef.current = false;
        setIsProcessingPayment(false);
        return;
      }

      // Insert the subscription record for the selected plan
      if (selectedPlan) {
        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + selectedPlan.duration);

        const { data: newSub } = await supabase
          .from("medico_store_subscriptions")
          .insert({
            store_id: newStore.id,
            plan_type: isFreeTrial ? "starter_3" : selectedPlan.id,
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            amount: isFreeTrial ? 0 : planPrice,
            payment_status: isFreeTrial ? "completed" : "completed",
            upi_transaction_id: paymentInfo?.paymentId ?? null,
          })
          .select("id")
          .single();

        // Both creation emails are dispatched together from persisted store data below.
        if (!newSub?.id) console.error("Store subscription was not created; email confirmation cannot be sent.");
      }

      // Activate selected optional add-ons for the new store
      if (selectedAddonPlans.length > 0) {
        const addonStart = new Date();
        const addonRows = selectedAddonPlans.map((p) => {
          const addonEnd = new Date(addonStart);
          addonEnd.setMonth(addonEnd.getMonth() + p.duration_months);
          return {
            store_id: newStore.id,
            addon_key: p.addon_key,
            addon_plan_id: p.id,
            amount: adjustPrice(p.price),
            start_date: addonStart.toISOString(),
            end_date: addonEnd.toISOString(),
            payment_status: "completed",
            upi_transaction_id: paymentInfo?.paymentId ?? null,
          };
        });
        const { error: addonErr } = await supabase
          .from("medico_store_addon_subscriptions" as any)
          .insert(addonRows);
        if (addonErr) console.error("Add-on activation failed:", addonErr);
        else await enableStoreAddonFeatures(newStore.id, selectedAddonPlans.map((p) => p.addon_key as AddonKey));
      }

      void syncStoreById("head-admin", newStore.id);

      // The store event sends both congratulations and the subscription e-bill.
      await edgeClient.functions.invoke("send-transactional-email", {
        body: {
          templateName: "welcome",
          recipientEmail: storeEmail.trim().toLowerCase(),
          idempotencyKey: `welcome-${newStore.id}`,
          templateData: {
            name: ownerName.trim(),
            storeName: storeName.trim(),
            loginUrl: `${window.location.origin}/admin/login`,
            accessCode,
            password,
          },
        },
      }).then(({ data, error }) => {
        if (error || data?.success === false) {
          console.error("Store creation emails failed:", error || data);
          toast({ title: "Store created", description: "Your store is ready, but confirmation emails could not be sent. Please contact us.", variant: "destructive" });
        }
      }).catch((err) => console.error("Store creation emails failed:", err));

      await supabase.from("medico_store_registration_requests").insert({
        store_name: storeName.trim(),
        owner_name: ownerName.trim(),
        owner_email: ownerEmail.trim().toLowerCase() || storeEmail.trim().toLowerCase(),
        owner_phone: ownerContactNumber.trim() || null,
        owner_contact_number: ownerContactNumber.trim() || null,
        owner_whatsapp_number: ownerWhatsappNumber.trim() || null,
        store_email: storeEmail.trim().toLowerCase(),
        store_contact_number: storeContactNumber.trim() || null,
        store_whatsapp_number: storeWhatsappNumber.trim() || null,
        second_owner_name: secondOwnerName.trim() || null,
        second_owner_email: secondOwnerEmail.trim().toLowerCase() || null,
        second_owner_contact_number: secondOwnerContactNumber.trim() || null,
        second_owner_whatsapp_number: secondOwnerWhatsappNumber.trim() || null,
        registration_fee: includeRegistrationFee ? registrationFee : 0,
        payment_status: isFreeTrial ? "pending" : "completed",
        status: "approved",
        created_store_id: newStore.id,
      });

      if (appliedPromoId) {
        const { data: promoData } = await supabase
          .from("medico_registration_promo_codes")
          .select("used_count")
          .eq("id", appliedPromoId)
          .single();
        if (promoData) {
          await supabase
            .from("medico_registration_promo_codes")
            .update({ used_count: ((promoData as any).used_count || 0) + 1 })
            .eq("id", appliedPromoId);
        }
      }

      setCreatedAccessCode(accessCode);
      setCreatedPassword(password);
      setCreatedStoreId(newStore.id);
      setStep("success");
      paymentLockRef.current = false;
      setIsProcessingPayment(false);

      // Send congratulations email
      void sendCongratulationsEmail(newStore.id, accessCode, password);

      toast({
        title: "Payment Received & Store Created!",
        description: "Your store is ready. Save your credentials below.",
      });
    } catch (error) {
      toast({
        title: "Store creation failed",
        description: error instanceof Error ? error.message : "Unable to create your store. Please try again.",
        variant: "destructive",
      });
      paymentLockRef.current = false;
      setIsProcessingPayment(false);
    }
  };

  const handleConfirmPayment = async () => {
    // Synchronous lock — blocks rapid double-clicks before React re-renders
    if (paymentLockRef.current || isProcessingPayment) return;
    paymentLockRef.current = true;
    setPaymentError(null);
    setIsProcessingPayment(true);

    const failPayment = (title: string, description: string) => {
      toast({ title, description, variant: "destructive" });
      setPaymentError(description);
      paymentLockRef.current = false;
      setIsProcessingPayment(false);
    };

    // Free trial / zero total — no Razorpay needed
    if (totalAmount <= 0) {
      await createStoreAfterPayment(null);
      return;
    }

    try {
      const scriptOk = await loadRazorpayScript();
      if (!scriptOk) {
        failPayment(
          "Payment unavailable",
          "Could not load the payment gateway. Please check your connection and try again.",
        );
        return;
      }

      // Use a temporary identifier — the real store is created only after verification
      const tempStoreRef = `pending_${Date.now()}`;

      const { data: orderData, error: orderError } = await edgeClient.functions.invoke(
        "razorpay-create-order",
        {
          body: {
            amount: totalAmount,
            currency: "INR",
            planId: selectedPlan?.id ?? "unknown",
            storeId: tempStoreRef,
            notes: { storeName: storeName.trim(), ownerEmail: storeEmail.trim().toLowerCase() },
          },
        },
      );

      if (orderError || !orderData?.orderId) {
        console.error("Razorpay order error:", orderError, orderData);
        failPayment(
          "Payment setup failed",
          (orderData as any)?.error || orderError?.message || "Could not initialize payment. Please try again.",
        );
        return;
      }

      const rzp = new (window as any).Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.orderId,
        ...getRazorpayBranding(paymentMethod),
        description: `${selectedPlan?.name || "Subscription"} — Store Registration`,
        prefill: {
          name: ownerName.trim(),
          email: storeEmail.trim().toLowerCase(),
          contact: ownerContactNumber.trim() || storeContactNumber.trim() || "",
        },
        modal: {
          ondismiss: () => {
            failPayment(
              "Payment cancelled",
              "Your store has not been created. Tap “Try payment again” to retry — your details are saved.",
            );
          },
        },
        handler: async (response: any) => {
          try {
            const { data: verifyData, error: verifyError } = await edgeClient.functions.invoke(
              "razorpay-verify-payment",
              {
                body: {
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                  storeId: tempStoreRef,
                  planId: selectedPlan?.id ?? "unknown",
                  amount: totalAmount,
                  durationMonths: selectedPlan?.duration ?? 1,
                  startDateIso: new Date().toISOString(),
                  skipSubscriptionInsert: true,
                },
              },
            );

            if (verifyError || !verifyData?.verified) {
              console.error("Verification failed:", verifyError, verifyData);
              failPayment(
                "Payment verification failed",
                "We couldn't verify your payment. If money was deducted, contact support — otherwise tap “Try payment again”.",
              );
              return;
            }

            setPaymentError(null);
            await createStoreAfterPayment({
              paymentId: response.razorpay_payment_id,
              orderId: response.razorpay_order_id,
            });
          } catch (err) {
            console.error("Post-payment error:", err);
            failPayment(
              "Something went wrong",
              err instanceof Error ? err.message : "Please try again or contact support.",
            );
          }
        },
      });

      rzp.on("payment.failed", (resp: any) => {
        console.error("Razorpay payment failed:", resp?.error);
        failPayment(
          "Payment failed",
          resp?.error?.description || "Payment could not be completed. Please try again.",
        );
      });

      rzp.open();
    } catch (err) {
      console.error("handleConfirmPayment error:", err);
      failPayment(
        "Payment error",
        err instanceof Error ? err.message : "Unable to start payment.",
      );
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard!` });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <img
        src={salezyLogo}
        alt=""
        aria-hidden="true"
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className="hidden"
      />

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-8 py-6">
        <Button
          variant="ghost"
          onClick={() => {
            if (step === "payment") setStep("plan");
            else if (step === "link-sent") setStep("plan");
            else if (step === "plan") setStep("form");
            else if (step === "email-verify") setStep("form");
            else navigate("/");
          }}
          className="gap-2 text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <ArrowLeft className="w-4 h-4" />
          {step === "payment" || step === "link-sent" ? "Back to Plan" : step === "plan" ? "Back to Form" : step === "email-verify" ? "Back to Form" : "Back"}
        </Button>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 px-6 py-8 overflow-y-auto">
        {step === "form" ? (
          <div className="w-full max-w-6xl mx-auto animate-fade-in">
            {/* Page header */}
            <div className="text-center mb-8">
              <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">Create Your Store</h1>
              <p className="text-muted-foreground mt-2">
                Register your business on MEDIco in a few simple steps.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* LEFT — form sections */}
              <div className="lg:col-span-2 space-y-5">
                {/* Store Information */}
                <Card className="border border-border">
                  <CardContent className="p-6 space-y-5">
                    <div className="flex items-center gap-2 pb-3 border-b border-border">
                      <Store className="w-4 h-4 text-primary" />
                      <h3 className="font-semibold text-base text-foreground">Store Information</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="storeName">Store Name *</Label>
                        <Input id="storeName" placeholder="e.g., Morning Brew Store" value={storeName} onChange={(e) => setStoreName(e.target.value)} />
                      </div>
                      {supportedCountries.length > 0 && (
                        <div className="space-y-2">
                          <Label className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> Country *</Label>
                          <Select value={selectedCountryId} onValueChange={changeCountry}>
                            <SelectTrigger aria-label="Country">
                              <SelectValue placeholder="Select Country" />
                            </SelectTrigger>
                            <SelectContent>
                              {supportedCountries.map((c: any) => (
                                <SelectItem key={c.id} value={c.id}>
                                  {c.currency_symbol} {c.country_name} ({c.currency_code})
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}
                      <div className="space-y-2">
                        <Label htmlFor="storeState">State</Label>
                        <Select value={storeState} onValueChange={setStoreState} disabled={countryStates.length === 0}>
                          <SelectTrigger id="storeState" aria-label="State"><SelectValue placeholder={countryStates.length ? "Select State" : "No states configured"} /></SelectTrigger>
                          <SelectContent>{countryStates.map((state) => <SelectItem key={state} value={state}>{state}</SelectItem>)}</SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storeGstNumber">Store GST No.</Label>
                        <Input id="storeGstNumber" value={storeGstNumber} onChange={(e) => setStoreGstNumber(e.target.value.toUpperCase())} maxLength={15} placeholder="GST registration number" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storeEmail">Store Email ID *</Label>
                        <Input id="storeEmail" type="email" placeholder="e.g., store@example.com" value={storeEmail} onChange={(e) => setStoreEmail(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="storeContactNumber">Store Contact Number</Label>
                        <Input id="storeContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={storeContactNumber} onChange={(e) => setStoreContactNumber(e.target.value)} />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <Label htmlFor="storeWhatsappNumber">Store WhatsApp Number</Label>
                        <Input id="storeWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={storeWhatsappNumber} onChange={(e) => setStoreWhatsappNumber(e.target.value)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Owner Information */}
                <Card className="border border-border">
                  <CardContent className="p-6 space-y-5">
                    <div className="flex items-center gap-2 pb-3 border-b border-border">
                      <Building2 className="w-4 h-4 text-primary" />
                      <h3 className="font-semibold text-base text-foreground">Owner Information</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="ownerName">Owner Name *</Label>
                        <Input id="ownerName" placeholder="e.g., John Doe" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ownerEmail">Owner Email ID</Label>
                        <Input id="ownerEmail" type="email" placeholder="e.g., owner@example.com" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ownerContactNumber">Owner Contact Number</Label>
                        <Input id="ownerContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={ownerContactNumber} onChange={(e) => setOwnerContactNumber(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="ownerWhatsappNumber">Owner WhatsApp Number</Label>
                        <Input id="ownerWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={ownerWhatsappNumber} onChange={(e) => setOwnerWhatsappNumber(e.target.value)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Second Owner */}
                <Card className="border border-border">
                  <CardContent className="p-6 space-y-5">
                    <div className="flex items-center justify-between pb-3 border-b border-border">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-muted-foreground" />
                        <h3 className="font-semibold text-base text-foreground">Second Owner</h3>
                      </div>
                      <span className="text-xs text-muted-foreground">Optional</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="secondOwnerName">Second Owner Name</Label>
                        <Input id="secondOwnerName" placeholder="e.g., Jane Doe" value={secondOwnerName} onChange={(e) => setSecondOwnerName(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="secondOwnerEmail">Second Owner Email ID</Label>
                        <Input id="secondOwnerEmail" type="email" placeholder="e.g., second@example.com" value={secondOwnerEmail} onChange={(e) => setSecondOwnerEmail(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="secondOwnerContactNumber">Second Owner Contact Number</Label>
                        <Input id="secondOwnerContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={secondOwnerContactNumber} onChange={(e) => setSecondOwnerContactNumber(e.target.value)} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="secondOwnerWhatsappNumber">Second Owner WhatsApp Number</Label>
                        <Input id="secondOwnerWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={secondOwnerWhatsappNumber} onChange={(e) => setSecondOwnerWhatsappNumber(e.target.value)} />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* RIGHT — sticky summary */}
              <div className="lg:col-span-1">
                <Card className="border border-border lg:sticky lg:top-6">
                  <CardContent className="p-6 space-y-5">
                    <div className="flex justify-center pb-2">
                      <img src={salezyLogo} alt="MEDIco by Bisionn" className="h-12 w-auto" />
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs font-semibold text-muted-foreground tracking-wider uppercase">What you get</div>
                      <ul className="space-y-2">
                        {INCLUDED_FEATURES.slice(0, 8).map((f) => (
                          <li key={f} className="flex items-start gap-2 text-sm text-foreground">
                            <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="border-t border-border pt-4 space-y-2">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Shield className="w-3.5 h-3.5" /> Secure signup
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Mail className="w-3.5 h-3.5" /> Email verification required
                      </div>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Sparkles className="w-3.5 h-3.5" /> 3-Month Free Trial included
                      </div>
                    </div>

                    <Button className="w-full" size="lg" onClick={handleProceedToEmailVerify} disabled={isSubmitting}>
                      Continue to Email Verification
                    </Button>

                    <div className="text-center text-xs text-muted-foreground">
                      Already have a store?{" "}
                      <button
                        type="button"
                        onClick={() => navigate("/admin/login")}
                        className="text-primary hover:underline font-medium"
                      >
                        Access in
                      </button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-6xl mx-auto animate-fade-in flex flex-col">
            <></>

          {step === "email-verify" && (
            <div className="space-y-5 max-w-lg mx-auto">
              <div className="flex justify-center mb-2">
                <img src={salezyLogo} alt="MEDIco" loading="eager" fetchPriority="high" decoding="async" className="h-14 object-contain " />
              </div>
              <div className="text-center mb-4">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-primary/30 mb-4">
                  <Mail className="w-8 h-8 text-primary" />
                </div>
                <h1 className="text-2xl font-bold text-foreground">Verify Your Email</h1>
                <p className="text-muted-foreground text-sm mt-2">
                  We sent a 6-digit code to{" "}
                  <span className="text-foreground font-semibold">{getMaskedEmail(storeEmail)}</span>.
                  Enter it below to continue.
                </p>
              </div>

              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-6 space-y-5">
                  <div className="flex justify-center">
                    <InputOTP
                      maxLength={6}
                      value={otp.code}
                      onChange={(v) => otp.setCode(v)}
                      disabled={otp.lockedOut || otp.expired}
                    >
                      <InputOTPGroup className="gap-2">
                        <InputOTPSlot index={0} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                        <InputOTPSlot index={1} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                        <InputOTPSlot index={2} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                        <InputOTPSlot index={3} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                        <InputOTPSlot index={4} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                        <InputOTPSlot index={5} className="bg-background border-border text-foreground text-xl font-semibold w-12 h-14 rounded-lg first:rounded-l-lg last:rounded-r-lg border" />
                      </InputOTPGroup>
                    </InputOTP>
                  </div>

                  <OtpStatusIndicator otp={otp} variant="stacked" />

                  {otp.errorMessage && (
                    <div className="text-center">
                      <p className="text-primary text-sm font-medium">{otp.errorMessage}</p>
                    </div>
                  )}

                  {otp.needsNewCode ? (
                    <Button
                      className="w-full h-11 text-base rounded-xl"
                      variant="outline"
                      onClick={handleSendOtp}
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
                          <RefreshCw className="w-4 h-4 mr-2" />
                          Request a new code
                        </>
                      )}
                    </Button>
                  ) : (
                    <Button
                      className="w-full h-11 text-base rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground"
                      onClick={handleVerifyOtp}
                      disabled={otp.verifyDisabled}
                    >
                      {otp.isVerifying ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Verifying...
                        </>
                      ) : otp.expired ? (
                        <>
                          <AlertTriangle className="w-4 h-4 mr-2" />
                          Code Expired
                        </>
                      ) : otp.attemptsRemaining === 0 ? (
                        <>
                          <AlertTriangle className="w-4 h-4 mr-2" />
                          No attempts left
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4 mr-2" />
                          Verify & Continue
                        </>
                      )}
                    </Button>
                  )}

                  <div className="text-center">
                    <p className="text-muted-foreground text-sm">
                      Didn't receive the code?{" "}
                      {otp.resendCooldown > 0 ? (
                        <span className="text-muted-foreground/60 cursor-not-allowed">
                          Resend in {otp.resendCooldown}s
                        </span>
                      ) : (
                        <button
                          onClick={handleSendOtp}
                          disabled={otp.isSending}
                          className="text-primary hover:underline font-medium"
                        >
                          {otp.isSending ? "Sending..." : "Resend Code"}
                        </button>
                      )}
                    </p>
                  </div>

                  <div className="text-center pt-2 border-t border-border/40">
                    <button
                      onClick={handleChangeEmail}
                      className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Change Email
                    </button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {step === "plan" && (
            <div className="w-full">
              <div className="text-center mb-8">
                <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">Choose Your Plan</h1>
                <p className="text-muted-foreground mt-2">
                  Select a plan to start with, or continue with just the free trial.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT — plan options */}
                <div className="lg:col-span-2 space-y-5">
                  {/* Optional Add-ons (moved above plan) */}
                  {addonPlans.length > 0 && (
                    <Card className="border border-border">
                      <CardContent className="p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-semibold text-foreground">Optional Add-ons</p>
                          <span className="text-xs text-muted-foreground">12-month plan</span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Sold separately — power up your store with these add-ons.
                        </p>
                        {!addonsAllowed && (
                          <p className="text-xs text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-md px-3 py-2">
                            Add-ons are not available on Starter plans (including the free trial) or Local (desktop) plans. Choose a Pro plan to enable add-ons.
                          </p>
                        )}
                        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${!addonsAllowed ? "opacity-50 pointer-events-none" : ""}`}>
                          {ADDON_CATALOG.map((addon) => {
                            const plan = addonPlans.find((p) => p.addon_key === addon.key);
                            if (!plan) return null;
                            const isSelected = addonsAllowed && selectedAddons.has(addon.key);
                            const video = ADDON_VIDEOS[addon.key];
                            return (
                              <div
                                key={addon.key}
                                className={`p-3 rounded-xl border-2 transition-all ${
                                  isSelected
                                    ? "border-primary bg-primary/5"
                                    : "border-border bg-background hover:border-primary/40"
                                }`}
                              >
                                {video && (
                                  <button
                                    type="button"
                                    onClick={() => setVideoAddon(addon.key)}
                                    className="relative w-full aspect-video rounded-lg overflow-hidden bg-muted mb-3 group"
                                  >
                                    <img
                                      src={video.poster}
                                      alt={addon.name}
                                      className="w-full h-full object-cover"
                                      loading="lazy"
                                    />
                                    <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover:bg-black/30 transition">
                                      <div className="w-9 h-9 rounded-full bg-background/90 flex items-center justify-center shadow">
                                        <Play className="w-4 h-4 text-primary fill-primary ml-0.5" />
                                      </div>
                                    </div>
                                  </button>
                                )}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  disabled={!addonsAllowed}
                                  onClick={() => toggleAddon(addon.key)}
                                  aria-pressed={isSelected}
                                  className="block h-auto w-full whitespace-normal p-0 text-left hover:bg-transparent disabled:opacity-100"
                                >
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <h5 className="text-sm font-semibold text-foreground">{addon.name}</h5>
                                    {isSelected && (
                                      <Badge className="bg-primary text-primary-foreground text-[9px] px-1.5 py-0 h-4 hover:bg-primary">Selected</Badge>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-muted-foreground mt-1 line-clamp-2">{addon.description}</p>
                                  <p className="text-sm font-bold text-foreground mt-2">
                                    {cs}{adjustPrice(plan.price).toLocaleString()}
                                    <span className="text-[10px] font-normal text-muted-foreground"> /12mo</span>
                                  </p>
                                </Button>
                              </div>
                            );
                          })}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <Card className="border border-border">
                    <CardContent className="p-6 space-y-5">
                      {/* Starter Plans */}
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Starter Plans</p>
                        <div className="grid gap-2">
                          {/* Free Trial option (3 months, no charge) */}
                          <button
                            key={FREE_TRIAL_PLAN_ID}
                            onClick={() => setSelectedPlanId(FREE_TRIAL_PLAN_ID)}
                            className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                              selectedPlanId === FREE_TRIAL_PLAN_ID
                                ? "border-emerald-500 bg-emerald-500/10"
                                : "border-border bg-background hover:border-emerald-500/40"
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === FREE_TRIAL_PLAN_ID ? "border-emerald-500 bg-emerald-500" : "border-border"}`}>
                                {selectedPlanId === FREE_TRIAL_PLAN_ID && <Check className="w-2.5 h-2.5 text-white" />}
                              </div>
                              <div>
                                <span className="text-sm font-semibold text-foreground">
                                  Starter — 3 Months <span className="text-emerald-600 ml-1">(Free Trial)</span>
                                </span>
                                <p className="text-xs text-muted-foreground">Free</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30 text-xs">Free</Badge>
                            </div>
                          </button>
                          {starterPlans.map((plan) => (
                            <button
                              key={plan.id}
                              onClick={() => setSelectedPlanId(plan.id)}
                              className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                                selectedPlanId === plan.id
                                  ? "border-emerald-500 bg-emerald-500/10"
                                  : "border-border bg-background hover:border-emerald-500/40"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === plan.id ? "border-emerald-500 bg-emerald-500" : "border-border"}`}>
                                  {selectedPlanId === plan.id && <Check className="w-2.5 h-2.5 text-white" />}
                                </div>
                                <div>
                                  <span className="text-sm font-semibold text-foreground">
                                    Starter — {plan.duration} Months
                                  </span>
                                  <p className="text-xs text-muted-foreground">{cs}{adjustPrice(plan.perMonth)}/mo</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-sm font-bold text-foreground">{cs}{adjustPrice(plan.price)}</span>
                                {plan.savingsPercent && (
                                  <p className="text-xs text-emerald-600">Save {plan.savingsPercent}%</p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Pro Plans */}
                      <div>
                        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Pro Plans</p>
                        <div className="grid gap-2">
                          {proPlans.map((plan) => (
                            <button
                              key={plan.id}
                              onClick={() => setSelectedPlanId(plan.id)}
                              className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                                selectedPlanId === plan.id
                                  ? "border-primary bg-primary/10"
                                  : "border-border bg-background hover:border-primary/40"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === plan.id ? "border-primary bg-primary" : "border-border"}`}>
                                  {selectedPlanId === plan.id && <Check className="w-2.5 h-2.5 text-primary-foreground" />}
                                </div>
                                <div>
                                  <span className="text-sm font-semibold text-foreground">Pro — {plan.duration} Months</span>
                                  <p className="text-xs text-muted-foreground">{cs}{adjustPrice(plan.perMonth)}/mo • All features</p>
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="text-sm font-bold text-foreground">{cs}{adjustPrice(plan.price)}</span>
                                {plan.savingsPercent && (
                                  <p className="text-xs text-emerald-600">Save {plan.savingsPercent}%</p>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Local Plans */}
                      {localPlans.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Local Plans</p>
                          <div className="grid gap-2">
                            {localPlans.map((plan) => (
                              <button
                                key={plan.id}
                                onClick={() => setSelectedPlanId(plan.id)}
                                className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                                  selectedPlanId === plan.id
                                    ? "border-blue-500 bg-blue-500/10"
                                    : "border-border bg-background hover:border-blue-500/40"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === plan.id ? "border-blue-500 bg-blue-500" : "border-border"}`}>
                                    {selectedPlanId === plan.id && <Check className="w-2.5 h-2.5 text-white" />}
                                  </div>
                                  <div>
                                    <span className="text-sm font-semibold text-foreground">Local — {plan.duration} Months</span>
                                    <p className="text-xs text-muted-foreground">{cs}{adjustPrice(plan.perMonth)}/mo • Desktop app</p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <span className="text-sm font-bold text-foreground">{cs}{adjustPrice(plan.price)}</span>
                                  {plan.savingsPercent && (
                                    <p className="text-xs text-emerald-600">Save {plan.savingsPercent}%</p>
                                  )}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>


                {/* RIGHT — sticky summary */}
                <div className="lg:col-span-1">
                  <Card className="border border-border lg:sticky lg:top-6">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex justify-center pb-2">
                        <img src={salezyLogo} alt="MEDIco by Bisionn" className="h-12 w-auto" />
                      </div>

                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                          {selectedPlan?.tier === "pro" ? "All Features Included" : "What's Included"}
                        </h4>
                        <div className="grid grid-cols-1 gap-y-2">
                          {INCLUDED_FEATURES.slice(0, 8).map((feature) => (
                            <div key={feature} className="flex items-center gap-2">
                              <Check className="w-4 h-4 text-primary flex-shrink-0" />
                              <span className="text-sm text-foreground">{feature}</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Mini order summary */}
                      <div className="border-t border-border pt-4 space-y-1.5 text-sm">
                        <div className="flex items-center justify-between gap-2 pb-1">
                          <div className="flex items-center gap-2">
                            <Switch
                              id="reg-fee-toggle"
                              checked={includeRegistrationFee}
                              onCheckedChange={setIncludeRegistrationFee}
                            />
                            <Label htmlFor="reg-fee-toggle" className="text-xs text-muted-foreground cursor-pointer">
                              Include registration fee (optional)
                            </Label>
                          </div>
                        </div>
                        {includeRegistrationFee && (
                          <div className="flex justify-between text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                              Registration
                              <button
                                type="button"
                                onClick={() => setShowRegFeeInfo(true)}
                                className="text-muted-foreground hover:text-primary transition-colors"
                                aria-label="Why is there a registration fee?"
                              >
                                <Info className="h-3.5 w-3.5" />
                              </button>
                            </span>
                            <span>{cs}{adjustedRegistrationFee}</span>
                          </div>
                        )}
                        {selectedPlan && (
                          <div className="flex justify-between text-muted-foreground">
                            <span>{isFreeTrial ? "Starter (Free Trial)" : `${selectedPlan.name} (${selectedPlan.duration} mo)`}</span>
                            <span>{isFreeTrial ? <span className="text-emerald-600">Free</span> : `${cs}${planPrice}`}</span>
                          </div>
                        )}
                        {selectedAddonPlans.map((p) => {
                          const def = ADDON_CATALOG.find((a) => a.key === p.addon_key);
                          return (
                            <div key={p.addon_key} className="flex justify-between text-muted-foreground">
                              <span>+ {def?.name || p.addon_key}</span>
                              <span>{cs}{adjustPrice(p.price)}</span>
                            </div>
                          );
                        })}
                        <div className="pt-2 border-t border-border flex justify-between text-muted-foreground">
                          <span>Subtotal</span>
                          <span>{cs}{subtotalAfterDiscount.toFixed(2)}</span>
                        </div>
                        {gstPercent > 0 && (
                          <div className="flex justify-between text-muted-foreground">
                            <span>GST ({gstPercent}%)</span>
                            <span>{cs}{gstAmount.toFixed(2)}</span>
                          </div>
                        )}
                        <div className="pt-2 border-t border-border flex justify-between font-bold text-foreground">
                          <span>Grand Total</span>
                          <span className="text-primary">{cs}{totalAmount.toFixed(2)}</span>
                        </div>
                      </div>

                      <Button
                        className="w-full"
                        size="lg"
                        onClick={handleSendPaymentLink}
                        disabled={isSendingLink}
                      >
                        {isSendingLink ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            {totalAmount <= 0 ? "Creating store..." : "Sending payment link..."}
                          </>
                        ) : totalAmount <= 0 ? (
                          "Activate Free Trial"
                        ) : (
                          <>
                            <Mail className="w-4 h-4 mr-2" />
                            Send Payment Link to Email
                          </>
                        )}
                      </Button>
                      {totalAmount > 0 && (
                        <p className="text-xs text-muted-foreground text-center mt-2">
                          We'll email a secure Razorpay payment link for {cs}{totalAmount.toFixed(2)} to{" "}
                          <span className="font-medium text-foreground">
                            {storeEmail || "your store email"}
                          </span>
                          . Your store activates automatically after payment.
                        </p>
                      )}

                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {step === "payment" && (
            <div className="w-full">
              <div className="text-center mb-8">
                <h1 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">Complete Payment</h1>
                <p className="text-muted-foreground mt-2">
                  One-time registration fee for <span className="font-semibold text-foreground">{storeName}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* LEFT — features + promo */}
                <div className="lg:col-span-2 space-y-5">
                  {/* Features Included */}
                  <Card className="border border-border">
                    <CardContent className="p-6">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-4">
                        {selectedPlan?.tier === "pro" ? "All Features Included" : "What's Included"}
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                        {INCLUDED_FEATURES.map((feature) => (
                          <div key={feature} className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                            <span className="text-sm text-foreground">{feature}</span>
                          </div>
                        ))}
                        {selectedPlan?.tier === "pro" && PRO_FEATURES.map((feature) => (
                          <div key={feature} className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-primary flex-shrink-0" />
                            <span className="text-sm text-foreground">{feature}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>

                  {/* Promo Code */}
                  <Card className="border border-border">
                    <CardContent className="p-6 space-y-3">
                      <h4 className="font-semibold text-foreground text-sm">Have a Promo Code?</h4>
                      {promoApplied ? (
                        <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                          <div className="flex items-center gap-2">
                            <Check className="w-4 h-4 text-emerald-600" />
                            <span className="text-sm font-mono font-bold text-emerald-700 dark:text-emerald-400">{promoCode}</span>
                            <span className="text-xs text-emerald-600">(-{cs}{promoDiscount})</span>
                          </div>
                          <Button variant="ghost" size="sm" className="text-xs" onClick={handleRemovePromo}>Remove</Button>
                        </div>
                      ) : (
                        <div className="flex gap-2">
                          <Input
                            placeholder="Enter promo code"
                            value={promoCode}
                            onChange={e => setPromoCode(e.target.value.toUpperCase())}
                            className="font-mono"
                          />
                          <Button variant="outline" onClick={handleApplyPromo} disabled={isApplyingPromo || !promoCode.trim()} className="shrink-0">
                            {isApplyingPromo ? "..." : "Apply"}
                          </Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* RIGHT — sticky order summary + payment */}
                <div className="lg:col-span-1">
                  <Card className="border border-border lg:sticky lg:top-6">
                    <CardContent className="p-6 space-y-5">
                      <div className="flex justify-center pb-2">
                        <img src={salezyLogo} alt="MEDIco by Bisionn" className="h-12 w-auto" />
                      </div>

                      <div>
                        <h4 className="font-semibold text-foreground text-sm mb-3">Order Summary</h4>
                        <div className="space-y-2 text-sm">
                          {includeRegistrationFee && (
                            <div className="flex justify-between text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                Store Registration Fee
                                <button
                                  type="button"
                                  onClick={() => setShowRegFeeInfo(true)}
                                  className="text-muted-foreground hover:text-primary transition-colors"
                                  aria-label="Why is there a registration fee?"
                                >
                                  <Info className="h-3.5 w-3.5" />
                                </button>
                              </span>
                              <span>{cs}{adjustedRegistrationFee}</span>
                            </div>
                          )}
                          {selectedPlan && (
                            <div className="flex justify-between text-muted-foreground">
                              <span>{isFreeTrial ? "Starter (3 mo — Free Trial)" : `${selectedPlan.name} (${selectedPlan.duration} mo)`}</span>
                              <span>{isFreeTrial ? <span className="text-emerald-600">Free</span> : `${cs}${planPrice}`}</span>
                            </div>
                          )}
                          {selectedAddonPlans.map((p) => {
                            const def = ADDON_CATALOG.find((a) => a.key === p.addon_key);
                            return (
                              <div key={p.addon_key} className="flex justify-between text-muted-foreground">
                                <span>+ {def?.name || p.addon_key}</span>
                                <span>{cs}{adjustPrice(p.price)}</span>
                              </div>
                            );
                          })}
                          {promoDiscount > 0 && (
                            <div className="flex justify-between text-emerald-600 font-medium">
                              <span>Promo Discount</span>
                              <span>-{cs}{promoDiscount}</span>
                            </div>
                          )}
                          <div className="pt-2 border-t border-border flex justify-between text-muted-foreground">
                            <span>Subtotal</span>
                            <span>{cs}{subtotalAfterDiscount.toFixed(2)}</span>
                          </div>
                          {gstPercent > 0 && (
                            <div className="flex justify-between text-muted-foreground">
                              <span>GST ({gstPercent}%)</span>
                              <span>{cs}{gstAmount.toFixed(2)}</span>
                            </div>
                          )}
                          <div className="pt-2 border-t border-border flex justify-between font-bold text-base text-foreground">
                            <span>Grand Total</span>
                            <span className="text-primary">{cs}{totalAmount.toFixed(2)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="border-t border-border pt-4">
                        <h4 className="font-semibold text-foreground text-sm mb-3">Payment Method</h4>
                        <div className="grid grid-cols-3 gap-2">
                          {([
                            { id: "upi" as const, label: "UPI", icon: Smartphone },
                            { id: "netbanking" as const, label: "Net Banking", icon: Building2 },
                            { id: "card" as const, label: "Card", icon: CreditCard },
                          ]).map(({ id, label, icon: Icon }) => (
                            <button
                              key={id}
                              onClick={() => setPaymentMethod(id)}
                              className={`flex flex-col items-center gap-1 p-3 rounded-xl border-2 text-xs font-semibold transition-all ${
                                paymentMethod === id
                                  ? "border-primary bg-primary/10 text-primary"
                                  : "border-border bg-background text-muted-foreground hover:border-primary/40"
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                              {label}
                            </button>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground text-center mt-3">
                          You'll be redirected to complete payment securely
                        </p>
                      </div>

                      {paymentError && !isProcessingPayment && (
                        <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-primary">Payment didn't go through</p>
                              <p className="text-[11px] text-muted-foreground leading-snug">{paymentError}</p>
                              <p className="text-[11px] text-muted-foreground/80">Your store details are saved — just retry below.</p>
                            </div>
                          </div>
                        </div>
                      )}

                      <Button
                        className="w-full"
                        size="lg"
                        onClick={handleConfirmPayment}
                        disabled={isProcessingPayment}
                        variant={paymentError ? "destructive" : "default"}
                      >
                        {isProcessingPayment ? (
                          <>
                            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                            Processing...
                          </>
                        ) : paymentError ? (
                          <>
                            <RefreshCw className="w-4 h-4 mr-2" />
                            Try payment again — {cs}{totalAmount.toFixed(2)}
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4 mr-2" />
                            Pay {cs}{totalAmount.toFixed(2)}
                          </>
                        )}
                      </Button>

                      <div className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground/60">
                        <Shield className="w-3.5 h-3.5" />
                        <span>Secure payment • Instant store activation</span>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {step === "link-sent" && (
            <div className="space-y-6 max-w-xl mx-auto">
              <div className="text-center">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-primary/30 mb-4">
                  <Mail className="w-8 h-8 text-primary" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Payment Link Sent!</h2>
                <p className="text-muted-foreground text-sm">
                  We've emailed a secure MEDIco payment request to{" "}
                  <span className="font-semibold text-foreground">
                    {storeEmail.trim().toLowerCase()}
                  </span>
                  .
                </p>
              </div>

              <div className="p-4 rounded-lg border border-border bg-muted/40 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Amount</span>
                  <span className="font-bold text-primary">{cs}{totalAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plan</span>
                  <span className="font-medium">
                    {selectedPlan?.name} ({selectedPlan?.duration} mo)
                  </span>
                </div>
              </div>

              <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                <div className="flex gap-2 text-yellow-700 dark:text-yellow-400 text-sm">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium">Next steps</p>
                    <p className="text-yellow-700/80 dark:text-yellow-400/80 mt-1">
                      Open the email from MEDIco, complete the payment, and your store will be
                      created &amp; activated automatically. You'll be redirected back to claim
                      your access code.
                    </p>
                  </div>
                </div>
              </div>

              {paymentLinkUrl && (
                <Button asChild className="w-full" size="lg">
                  <a href={paymentLinkUrl} target="_blank" rel="noopener noreferrer">
                    <CreditCard className="w-4 h-4 mr-2" />
                    Open Payment Link
                  </a>
                </Button>
              )}

              <Button
                variant="outline"
                className="w-full"
                onClick={() => setStep("plan")}
              >
                Back to Plans
              </Button>
            </div>
          )}

          {step === "success" && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-green-500/30 mb-4">
                  <Check className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Payment Successful!</h2>
                <p className="text-muted-foreground text-sm">
                  {storeName || "Your store"} is ready. Save these credentials — you'll need them to log in.
                </p>
              </div>

              <div className="space-y-4">
                <div className="p-4 bg-muted rounded-lg space-y-3">
                  <div>
                    <Label className="text-xs text-muted-foreground">Access Code</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <code className="flex-1 text-lg font-mono font-bold tracking-widest">{createdAccessCode}</code>
                      <Button variant="ghost" size="sm" onClick={() => copyToClipboard(createdAccessCode, "Access Code")}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                  <div>
                    <Label className="text-xs text-muted-foreground">Password</Label>
                    <div className="flex items-center gap-2 mt-1">
                      <code className="flex-1 text-lg font-mono font-bold">{showPassword ? createdPassword : "••••••••••"}</code>
                      <Button variant="ghost" size="sm" onClick={() => setShowPassword(!showPassword)}>
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => copyToClipboard(createdPassword, "Password")}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </div>

                <div className="p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
                  <div className="flex gap-2 text-yellow-700 dark:text-yellow-400 text-sm">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium">Important</p>
                      <p className="text-yellow-700/80 dark:text-yellow-400/80 mt-1">
                        We've also emailed these to you. Please save them securely.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <Button className="w-full" onClick={() => navigate("/admin/login")}>
                Go to Login
              </Button>
            </div>
          )}
          </div>
        )}
      </main>
      <footer className="relative z-10 bg-primary py-6 px-4">
        <div className="w-full px-4 md:px-8 flex flex-col sm:flex-row items-center sm:justify-between gap-6 sm:gap-4 md:gap-8">
          
          {/* Left Section - Copyright and Policy Links */}
          <div className="flex flex-col items-center sm:items-start text-center sm:text-left">
            <p className="mb-1 text-white/80 text-[10px] sm:text-[11px] md:text-sm">
              © 2025 MEDIco.
            </p>
            <div className="flex items-center gap-x-2 text-[10px] sm:text-[11px] md:text-sm whitespace-nowrap">
              <span className="text-white/40">•</span>
              <Link to="/privacy" className="text-white/85 hover:text-white transition-colors">Privacy</Link>
              <span className="text-white/40">•</span>
              <Link to="/terms" className="text-white/85 hover:text-white transition-colors">Terms</Link>
              <span className="text-white/40">•</span>
              <Link to="/refund" className="text-white/85 hover:text-white transition-colors">Cancellation & Refund</Link>
            </div>
          </div>

          {/* Center Section - Bisionn Logo and Powered By */}
          <div className="flex flex-col items-center order-first sm:order-none">
            <img
              src={bisionnLogo.url}
              alt="Bisionn logo"
              className="h-7 w-auto object-contain sm:h-10 md:h-12 mb-1.5"
            />
            <span className="text-[8px] sm:text-[9px] md:text-[11px] font-black uppercase tracking-[0.2em] text-white">
              POWERED BY BISIONN
            </span>
          </div>

          {/* Right Section - Designed and Developed */}
          <div className="flex flex-col items-center">
            <span className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.25em] text-white">
              DESIGNED AND DEVELOPED
            </span>
            <div className="flex flex-col items-center">
              <img 
                src={onionLogoAsset.url} 
                alt="Onion Logo" 
                className="h-6 sm:h-7 md:h-10 w-auto opacity-100 transition-opacity my-1" 
              />
              <span className="text-[8px] sm:text-[9px] md:text-[10px] font-normal uppercase tracking-widest text-primary-foreground/40">
                BY BLEU CAPITAL
              </span>
            </div>
          </div>
          
        </div>
      </footer>

      <Dialog open={!!videoAddon} onOpenChange={(o) => !o && setVideoAddon(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{videoAddon ? ADDON_VIDEOS[videoAddon].title : ""}</DialogTitle>
          </DialogHeader>
          {videoAddon && (
            <video
              src={ADDON_VIDEOS[videoAddon].src}
              poster={ADDON_VIDEOS[videoAddon].poster}
              controls
              autoPlay
              playsInline
              className="w-full rounded-lg bg-black"
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Registration Fee Info Dialog */}
      <Dialog open={showRegFeeInfo} onOpenChange={setShowRegFeeInfo}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-primary" />
              Why is there a Registration Fee?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <p className="text-muted-foreground">
              MEDIco charges a small one-time registration fee to keep the platform safe, reliable
              and sustainable for genuine store owners. Here's exactly where it goes and why
              it matters:
            </p>

            <div className="space-y-3">
              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <ShieldAlert className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Prevents Free-Plan Abuse</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Without a small barrier, bad actors create unlimited free trial accounts to
                    bypass plan limits. The fee ensures only serious businesses sign up.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <Users className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Stops Duplicate / Fake Stores</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Blocks the same person from spinning up multiple identical stores to game
                    referral bonuses, promo codes, or trial extensions.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <Ban className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Discourages Spam & Malicious Use</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Protects the platform from bots, phishing attempts, fraudulent catalogs and any
                    kind of misuse or violent / illegal content being uploaded.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <Server className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Covers Onboarding Infrastructure</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Provisions your dedicated store database, secure storage, SMS / email
                    verification, QR codes and digital catalog hosting on day one.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <Headphones className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Funds Setup Support</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    Helps us provide free onboarding assistance, KYC verification and live chat
                    support so your store is up and running quickly.
                  </p>
                </div>
              </div>

              <div className="flex gap-3 p-3 rounded-lg border border-border bg-muted/30">
                <Check className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">One-Time Only</p>
                  <p className="text-muted-foreground text-xs mt-1">
                    This fee is charged only once per store at signup. It is never repeated on
                    plan renewals or add-on purchases.
                  </p>
                </div>
              </div>
            </div>

            <p className="text-xs text-muted-foreground border-t border-border pt-3">
              Accounts found violating our fair-use policy (duplicate stores, fake KYC, abusive
              content, etc.) may be suspended without refund as per our Terms of Service.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default StoreSignup;
