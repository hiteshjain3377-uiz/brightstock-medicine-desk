import { useState, useRef, useCallback, useEffect } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
import { useNavigate } from "react-router-dom";
import { Loader2, Store, Check, Sparkles, Camera, RefreshCw, AlertTriangle, Copy, Eye, EyeOff, ArrowLeft, Smartphone, Building2, CreditCard, Shield, IndianRupee, Mail, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { generateStoreAccessCode } from "@/lib/access-codes";
import { useDbPlans } from "@/hooks/useDbPlans";
import { STARTER_FEATURES, PRO_FEATURES } from "@/lib/subscription-plans";
import { syncStoreById } from "@/lib/superadmin-sync";
import { sendSubscriptionConfirmationEmail, buildPlanLabel, getPlanTierLabel } from "@/lib/subscription-email";
import { checkFaceUniqueness } from "@/lib/face-verification";

const DEFAULT_REGISTRATION_FEE = 789;

const INCLUDED_FEATURES = [
  "POS Billing",
  "Order Management",
  "Scan & QR Order",
  "Digital QR Menu",
  "Easy GST Billing",
  "Analytics Dashboard",
  "Inventory Management",
  "Store Assistant (AI)",
  "Multi-Store Management",
  "Promo Codes & Discounts",
  "Cash Register",
  "Settings & Customization",
  "Offline Mode Support",
  "3 Months Free Trial",
];


const CreateStore = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [step, setStep] = useState<"form" | "email-verify" | "plan" | "payment" | "face-capture" | "success">("form");
  const [registrationFee, setRegistrationFee] = useState(DEFAULT_REGISTRATION_FEE);

  useEffect(() => {
    const fetchFee = async () => {
      const { data } = await supabase
        .from("head_admin_settings")
        .select("id")
        .limit(1)
        .maybeSingle();
      // Registration fee is managed centrally; use default if not configured
    };
    fetchFee();
  }, []);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [isRegisteringFace, setIsRegisteringFace] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [emailOtp, setEmailOtp] = useState("");
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otpResendTimer, setOtpResendTimer] = useState(0);
  const [otpAttemptsRemaining, setOtpAttemptsRemaining] = useState(3);
  const [otpErrorMessage, setOtpErrorMessage] = useState<string | null>(null);
  const [otpLockedOut, setOtpLockedOut] = useState(false);
  const [otpExpirySeconds, setOtpExpirySeconds] = useState(0);
  const [otpExpired, setOtpExpired] = useState(false);

  const [createdAccessCode, setCreatedAccessCode] = useState("");
  const [createdPassword, setCreatedPassword] = useState("");
  const [createdStoreId, setCreatedStoreId] = useState("");

  const [storeName, setStoreName] = useState("");
  const [storeEmail, setStoreEmail] = useState("");
  const [storeContactNumber, setStoreContactNumber] = useState("");
  const [storeWhatsappNumber, setStoreWhatsappNumber] = useState("");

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
      .from("supported_countries")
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
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>("starter_3");
  const [promoCode, setPromoCode] = useState("");
  const [promoDiscount, setPromoDiscount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [isApplyingPromo, setIsApplyingPromo] = useState(false);
  const [appliedPromoId, setAppliedPromoId] = useState<string | null>(null);

  const { starterPlans, proPlans, getPlanById } = useDbPlans();
  const selectedPlan = selectedPlanId ? getPlanById(selectedPlanId) : null;
  const isFreeTrial = selectedPlan?.id === "starter_3";

  // Country-based currency & price adjustment
  const selectedCountry = supportedCountries.find((c: any) => c.id === selectedCountryId);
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
  const adjustedRegistrationFee = adjustPrice(registrationFee);
  const subtotal = adjustedRegistrationFee + planPrice;
  const totalAmount = Math.max(0, subtotal - promoDiscount);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
      setIsCameraActive(false);
    }
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setIsCameraActive(true);
      }
    } catch {
      toast({
        title: "Camera Error",
        description: "Could not access camera. Please allow camera permissions.",
        variant: "destructive"
      });
    }
  };

  const captureImage = () => {
    if (videoRef.current && canvasRef.current) {
      const canvas = canvasRef.current;
      const video = videoRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(video, 0, 0);
        const imageData = canvas.toDataURL("image/jpeg", 0.8);
        setCapturedImage(imageData);
        stopCamera();
      }
    }
  };

  const retryCapture = () => {
    setCapturedImage(null);
    startCamera();
  };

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

  // OTP resend cooldown timer
  useEffect(() => {
    if (otpResendTimer <= 0) return;
    const interval = setInterval(() => setOtpResendTimer((t) => Math.max(0, t - 1)), 1000);
    return () => clearInterval(interval);
  }, [otpResendTimer]);

  // OTP expiry countdown
  useEffect(() => {
    if (otpExpirySeconds <= 0) return;
    const interval = setInterval(() => {
      setOtpExpirySeconds((t) => {
        if (t <= 1) {
          setOtpExpired(true);
          setOtpErrorMessage("Code expired. Please request a new code.");
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [otpExpirySeconds]);

  const formatMmSs = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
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
    setIsSendingOtp(true);
    try {
      const { data, error } = await supabase.functions.invoke("send-store-otp", {
        body: {
          email: storeEmail.trim().toLowerCase(),
          storeId: "new-store",
          ownerName: ownerName.trim(),
        },
      });

      // Friendly rate-limit handling (Edge Function returns 429 in `data` shape via FunctionsHttpError)
      const payload: any = data ?? (error as any)?.context?.body ?? null;
      const reason = payload?.reason as string | undefined;

      if (reason === "cooldown" || reason === "rate_limited") {
        const retryAfter = Number(payload?.retryAfterSeconds) || 30;
        setOtpResendTimer(retryAfter);
        const friendly =
          reason === "cooldown"
            ? `Please wait ${retryAfter}s before requesting another code.`
            : `Too many requests. Try again in ${Math.ceil(retryAfter / 60)} minute(s).`;
        toast({ title: "Slow down", description: friendly, variant: "destructive" });
        setIsSendingOtp(false);
        return;
      }

      if (error) throw error;

      // Compute expiry (server returns expiresAt; default to 10 min)
      const expiresAt = payload?.expiresAt ? new Date(payload.expiresAt).getTime() : Date.now() + 10 * 60 * 1000;
      const expirySecs = Math.max(1, Math.floor((expiresAt - Date.now()) / 1000));

      setOtpSent(true);
      setOtpResendTimer(60);
      setOtpExpirySeconds(expirySecs);
      setOtpExpired(false);
      setOtpAttemptsRemaining(3);
      setOtpErrorMessage(null);
      setOtpLockedOut(false);
      setEmailOtp("");
      toast({ title: "Verification code sent!", description: `Check your email at ${storeEmail}` });
    } catch (error) {
      toast({ title: "Failed to send OTP", description: "Please try again.", variant: "destructive" });
    }
    setIsSendingOtp(false);
  };

  const handleVerifyOtp = async () => {
    if (otpExpired) {
      setOtpErrorMessage("Code expired. Please request a new code.");
      return;
    }
    if (emailOtp.length !== 6) {
      setOtpErrorMessage("Please enter all 6 digits.");
      return;
    }
    setIsVerifyingOtp(true);
    setOtpErrorMessage(null);
    try {
      const { data, error } = await supabase.functions.invoke("verify-store-otp", {
        body: { email: storeEmail.trim().toLowerCase(), otp: emailOtp },
      });
      if (error) throw error;
      if (data?.success) {
        setEmailVerified(true);
        setOtpErrorMessage(null);
        setOtpExpirySeconds(0);
        toast({ title: "Email verified!", description: "Your email has been verified successfully." });
        setStep("plan");
      } else {
        const reason = data?.reason as string | undefined;
        const remaining = typeof data?.attemptsRemaining === "number" ? data.attemptsRemaining : null;
        if (reason === "expired") {
          setOtpErrorMessage("Code expired. Please request a new code.");
          setOtpLockedOut(true);
          setOtpExpired(true);
          setOtpExpirySeconds(0);
        } else if (reason === "too_many_attempts") {
          setOtpErrorMessage("Too many attempts. Please request a new code.");
          setOtpLockedOut(true);
          setOtpAttemptsRemaining(0);
        } else if (reason === "not_found") {
          setOtpErrorMessage("No active code. Please request a new code.");
          setOtpLockedOut(true);
        } else {
          setOtpErrorMessage("Incorrect code. Please try again.");
          if (remaining !== null) setOtpAttemptsRemaining(remaining);
        }
        setEmailOtp("");
      }
    } catch (error) {
      setOtpErrorMessage("Verification failed. Please try again.");
    }
    setIsVerifyingOtp(false);
  };

  const handleProceedToEmailVerify = async () => {
    if (!validateForm()) return;
    if (emailVerified) {
      setStep("plan");
      return;
    }
    setStep("email-verify");
    setEmailOtp("");
    setOtpErrorMessage(null);
    setOtpLockedOut(false);
    setOtpAttemptsRemaining(3);
    setOtpExpired(false);
    setOtpExpirySeconds(0);
    await handleSendOtp();
  };

  const handleChangeEmail = () => {
    setStep("form");
    setEmailOtp("");
    setOtpErrorMessage(null);
    setOtpLockedOut(false);
    setOtpSent(false);
    setOtpResendTimer(0);
    setOtpExpirySeconds(0);
    setOtpExpired(false);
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

  const sendCongratulationsEmail = async (storeId: string, accessCode: string, password: string) => {
    try {
      await supabase.functions.invoke("send-notification-email", {
        body: {
          to: storeEmail.trim().toLowerCase(),
          subject: "🎉 Welcome to MENUfy — Your Store is Live!",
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
      .from("registration_promo_codes")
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

  const handleConfirmPayment = async () => {
    setIsProcessingPayment(true);

    try {
      const accessCode = await generateStoreAccessCode(storeName);
      const password = accessCode;

      const { data: newStore, error } = await supabase
        .from("stores")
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
        setIsProcessingPayment(false);
        return;
      }

      // Insert the subscription record for the selected plan
      if (selectedPlan) {
        const startDate = new Date();
        const endDate = new Date(startDate);
        endDate.setMonth(endDate.getMonth() + selectedPlan.duration);

        const { data: newSub } = await supabase
          .from("store_subscriptions")
          .insert({
            store_id: newStore.id,
            plan_type: selectedPlan.id,
            start_date: startDate.toISOString(),
            end_date: endDate.toISOString(),
            amount: isFreeTrial ? 0 : planPrice,
            payment_status: "completed",
            upi_transaction_id: null,
          })
          .select("id")
          .single();

        // Send subscription confirmation + e-bill (non-blocking)
        if (newSub?.id) {
          sendSubscriptionConfirmationEmail({
            subscriptionId: newSub.id,
            recipientEmail: storeEmail.trim().toLowerCase(),
            ownerName: ownerName.trim(),
            storeName: storeName.trim(),
            planLabel: buildPlanLabel(selectedPlan.id, selectedPlan.name),
            tierLabel: getPlanTierLabel(selectedPlan.id),
            durationMonths: selectedPlan.duration,
            startDate,
            endDate,
            amount: isFreeTrial ? 0 : planPrice,
            paymentMethod: isFreeTrial ? "Free Trial" : "Online",
            loginUrl: `${window.location.origin}/admin/login`,
          });
        }
      }

      void syncStoreById("head-admin", newStore.id);

      // Send branded welcome email to the store owner (non-blocking)
      void supabase.functions.invoke("send-transactional-email", {
        body: {
          templateName: "welcome",
          recipientEmail: storeEmail.trim().toLowerCase(),
          idempotencyKey: `welcome-${newStore.id}`,
          templateData: {
            name: ownerName.trim(),
            storeName: storeName.trim(),
            loginUrl: `${window.location.origin}/admin/login`,
          },
        },
      }).catch((err) => console.error("Welcome email enqueue failed:", err));

      await supabase.from("store_registration_requests").insert({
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
        registration_fee: registrationFee,
        payment_status: "pending",
        status: "approved",
        created_store_id: newStore.id,
      });

      if (appliedPromoId) {
        const { data: promoData } = await supabase
          .from("registration_promo_codes")
          .select("used_count")
          .eq("id", appliedPromoId)
          .single();
        if (promoData) {
          await supabase
            .from("registration_promo_codes")
            .update({ used_count: ((promoData as any).used_count || 0) + 1 })
            .eq("id", appliedPromoId);
        }
      }

      setCreatedAccessCode(accessCode);
      setCreatedPassword(password);
      setCreatedStoreId(newStore.id);
      setStep("face-capture");
      setIsProcessingPayment(false);

      // Send congratulations email
      void sendCongratulationsEmail(newStore.id, accessCode, password);

      toast({
        title: "Payment Received & Store Created!",
        description: "Now please register your face for account recovery.",
      });
    } catch (error) {
      toast({
        title: "Store creation failed",
        description: error instanceof Error ? error.message : "Unable to create your store. Please try again.",
        variant: "destructive",
      });
      setIsProcessingPayment(false);
    }
  };

  const handleRegisterFace = async () => {
    if (!capturedImage || !createdStoreId) return;

    setIsRegisteringFace(true);

    try {
      // Check face uniqueness before saving
      const uniquenessResult = await checkFaceUniqueness({
        newFaceImages: [capturedImage],
        excludeStoreId: createdStoreId,
      });

      if (!uniquenessResult.unique) {
        toast({
          title: "Face Already Registered",
          description: `This face is already registered to "${uniquenessResult.conflictStoreName}". Each store must have a unique admin face.`,
          variant: "destructive",
        });
        setIsRegisteringFace(false);
        return;
      }

      const { error } = await supabase
        .from("stores")
        .update({ admin_face_data: capturedImage })
        .eq("id", createdStoreId);

      if (error) throw error;

      void syncStoreById("head-admin", createdStoreId);

      toast({
        title: "Face Registered!",
        description: "Your face has been registered for account recovery.",
      });

      setStep("success");
    } catch (error) {
      console.error("Face registration error:", error);
      toast({
        title: "Registration Failed",
        description: "Failed to register face. You can do this later in settings.",
        variant: "destructive",
      });
      setStep("success");
    }

    setIsRegisteringFace(false);
    stopCamera();
  };

  const skipFaceRegistration = () => {
    toast({
      title: "Face Registration Skipped",
      description: "You can register your face later in settings.",
    });
    setStep("success");
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied to clipboard!` });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-background">
      <img
        src={menufyLogo}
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
            else if (step === "plan") setStep("form");
            else if (step === "email-verify") setStep("form");
            else navigate("/");
          }}
          className="gap-2 text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <ArrowLeft className="w-4 h-4" />
          {step === "payment" ? "Back to Plan" : step === "plan" ? "Back to Form" : step === "email-verify" ? "Back to Form" : "Back"}
        </Button>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-start justify-center px-6 py-8 overflow-y-auto">
        <div className="w-full max-w-2xl animate-fade-in bg-[#fff1f1] dark:bg-card rounded-2xl p-8">
          <canvas ref={canvasRef} className="hidden" />

          {step === "form" && (
            <>
              <div className="text-center mb-8">
                <img src={menufyLogo} alt="MENUfy by Bisionn" loading="eager" fetchPriority="high" decoding="async" className="h-12 mx-auto mb-4 " />
                <h1 className="text-3xl font-bold text-foreground mb-2">Create Your Store</h1>
                <p className="text-muted-foreground">
                  Register your business on MENUfy. Fill in the details below.
                </p>
              </div>

              <div className="pr-4">
                <div className="space-y-6">

                  {/* Store Information */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-base border-b border-border pb-2 text-foreground">Store Information</h3>

                    <div className="space-y-2">
                      <Label htmlFor="storeName" className="text-foreground">Store Name *</Label>
                      <Input id="storeName" placeholder="e.g., Morning Brew Cafe" value={storeName} onChange={(e) => setStoreName(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    {/* Country Selector */}
                    {supportedCountries.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-foreground flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" /> Country *</Label>
                        <Select value={selectedCountryId} onValueChange={setSelectedCountryId}>
                          <SelectTrigger className="bg-white dark:bg-muted border-border text-foreground">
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
                      <Label htmlFor="storeEmail" className="text-foreground">Store Email ID *</Label>
                      <Input id="storeEmail" type="email" placeholder="e.g., store@example.com" value={storeEmail} onChange={(e) => setStoreEmail(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="storeContactNumber" className="text-foreground">Store Contact Number</Label>
                      <Input id="storeContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={storeContactNumber} onChange={(e) => setStoreContactNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="storeWhatsappNumber" className="text-foreground">Store WhatsApp Number</Label>
                      <Input id="storeWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={storeWhatsappNumber} onChange={(e) => setStoreWhatsappNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>
                  </div>

                  {/* Owner Information */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-base border-b border-border pb-2 text-foreground">Owner Information</h3>

                    <div className="space-y-2">
                      <Label htmlFor="ownerName" className="text-foreground">Owner Name *</Label>
                      <Input id="ownerName" placeholder="e.g., John Doe" value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ownerEmail" className="text-foreground">Owner Email ID</Label>
                      <Input id="ownerEmail" type="email" placeholder="e.g., owner@example.com" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ownerContactNumber" className="text-foreground">Owner Contact Number</Label>
                      <Input id="ownerContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={ownerContactNumber} onChange={(e) => setOwnerContactNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="ownerWhatsappNumber" className="text-foreground">Owner WhatsApp Number</Label>
                      <Input id="ownerWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={ownerWhatsappNumber} onChange={(e) => setOwnerWhatsappNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>
                  </div>

                  {/* Second Owner Information */}
                  <div className="space-y-4">
                    <h3 className="font-semibold text-base border-b border-border pb-2 text-foreground">Second Owner Information (Optional)</h3>

                    <div className="space-y-2">
                      <Label htmlFor="secondOwnerName" className="text-foreground">Second Owner Name</Label>
                      <Input id="secondOwnerName" placeholder="e.g., Jane Doe" value={secondOwnerName} onChange={(e) => setSecondOwnerName(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="secondOwnerEmail" className="text-foreground">Second Owner Email ID</Label>
                      <Input id="secondOwnerEmail" type="email" placeholder="e.g., second@example.com" value={secondOwnerEmail} onChange={(e) => setSecondOwnerEmail(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="secondOwnerContactNumber" className="text-foreground">Second Owner Contact Number</Label>
                      <Input id="secondOwnerContactNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={secondOwnerContactNumber} onChange={(e) => setSecondOwnerContactNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="secondOwnerWhatsappNumber" className="text-foreground">Second Owner WhatsApp Number</Label>
                      <Input id="secondOwnerWhatsappNumber" type="tel" placeholder="e.g., +91 XXXXXX3210" value={secondOwnerWhatsappNumber} onChange={(e) => setSecondOwnerWhatsappNumber(e.target.value)} className="bg-white dark:bg-muted border-border text-foreground placeholder:text-muted-foreground/60" />
                    </div>
                  </div>

                  <div className="pt-2 pb-4">
                    <Button className="w-full" onClick={handleProceedToEmailVerify} disabled={isSubmitting}>
                      <ArrowLeft className="w-4 h-4 mr-2 rotate-180" />
                      Proceed to Plan Selection
                    </Button>
                  </div>
                </div>
              </div>
            </>
          )}

          {step === "email-verify" && (
            <div className="space-y-5 max-w-lg mx-auto">
              <div className="flex justify-center mb-2">
                <img src={menufyLogo} alt="MENUfy" loading="eager" fetchPriority="high" decoding="async" className="h-14 object-contain " />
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
                      value={emailOtp}
                      onChange={(v) => {
                        setEmailOtp(v);
                        if (otpErrorMessage) setOtpErrorMessage(null);
                      }}
                      disabled={otpLockedOut || otpExpired}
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

                  {/* Expiry countdown */}
                  {otpSent && !otpLockedOut && (
                    <div className="text-center">
                      {otpExpired ? (
                        <p className="text-destructive text-xs font-medium">
                          Code expired. Please request a new code.
                        </p>
                      ) : otpExpirySeconds > 0 ? (
                        <p className="text-muted-foreground text-xs">
                          Code expires in{" "}
                          <span className={`font-semibold tabular-nums ${otpExpirySeconds <= 60 ? "text-destructive" : "text-foreground"}`}>
                            {formatMmSs(otpExpirySeconds)}
                          </span>
                        </p>
                      ) : null}
                    </div>
                  )}

                  {otpErrorMessage && (
                    <div className="text-center">
                      <p className="text-destructive text-sm font-medium">{otpErrorMessage}</p>
                      {!otpLockedOut && otpAttemptsRemaining < 3 && otpAttemptsRemaining > 0 && (
                        <p className="text-muted-foreground text-xs mt-1">
                          {otpAttemptsRemaining} attempt{otpAttemptsRemaining === 1 ? "" : "s"} remaining
                        </p>
                      )}
                    </div>
                  )}

                  {!otpLockedOut && (
                    <Button
                      className="w-full h-11 text-base rounded-xl bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                      onClick={handleVerifyOtp}
                      disabled={isVerifyingOtp || emailOtp.length !== 6 || otpExpired}
                    >
                      {isVerifyingOtp ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Verifying...
                        </>
                      ) : otpExpired ? (
                        <>
                          <AlertTriangle className="w-4 h-4 mr-2" />
                          Code Expired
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
                      {otpResendTimer > 0 ? (
                        <span className="text-muted-foreground/60 cursor-not-allowed">
                          Resend in {otpResendTimer}s
                        </span>
                      ) : (
                        <button
                          onClick={handleSendOtp}
                          disabled={isSendingOtp}
                          className="text-primary hover:underline font-medium"
                        >
                          {isSendingOtp ? "Sending..." : "Resend Code"}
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
            <div className="space-y-5 max-w-lg mx-auto">
              <div className="flex justify-center mb-2">
                <img src={menufyLogo} alt="MENUfy" loading="eager" fetchPriority="high" decoding="async" className="h-14 object-contain " />
              </div>
              <div className="text-center mb-2">
                <h1 className="text-2xl font-bold text-foreground">Choose Your Plan</h1>
                <p className="text-muted-foreground text-sm mt-1">
                  Select a plan to start with, or continue with just the free trial.
                </p>
              </div>
              {/* Plan Selection */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4 space-y-4">


                  {/* Starter Plans */}
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Starter Plans</p>
                    <div className="grid gap-2">
                      {starterPlans.map((plan) => (
                        <button
                          key={plan.id}
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                            selectedPlanId === plan.id
                              ? "border-emerald-500 bg-emerald-500/10"
                              : "border-border bg-muted/50 hover:border-border"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === plan.id ? "border-emerald-500 bg-emerald-500" : "border-border"}`}>
                              {selectedPlanId === plan.id && <Check className="w-2.5 h-2.5 text-foreground" />}
                            </div>
                            <div>
                              <span className="text-sm font-semibold text-foreground">
                                Starter — {plan.duration} Months
                                {plan.duration === 3 && <span className="text-green-400 ml-1">(Free Trial)</span>}
                              </span>
                              <p className="text-xs text-muted-foreground">{plan.duration === 3 ? "Free" : `${cs}${adjustPrice(plan.perMonth)}/mo`}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            {plan.duration === 3 ? (
                              <Badge className="bg-green-500/20 text-green-400 border-green-500/30 text-xs">Free</Badge>
                            ) : (
                              <>
                                <span className="text-sm font-bold text-foreground">{cs}{adjustPrice(plan.price)}</span>
                                {plan.savingsPercent && (
                                  <p className="text-xs text-green-400">Save {plan.savingsPercent}%</p>
                                )}
                              </>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>


                  {/* Pro Plans */}
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Pro Plans</p>
                    <div className="grid gap-2">
                      {proPlans.map((plan) => (
                        <button
                          key={plan.id}
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`w-full flex items-center justify-between p-3 rounded-xl border-2 transition-all text-left ${
                            selectedPlanId === plan.id
                              ? "border-primary bg-primary/10"
                              : "border-border bg-muted/50 hover:border-border"
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${selectedPlanId === plan.id ? "border-primary bg-primary" : "border-border"}`}>
                              {selectedPlanId === plan.id && <Check className="w-2.5 h-2.5 text-foreground" />}
                            </div>
                            <div>
                              <span className="text-sm font-semibold text-foreground">Pro — {plan.duration} Months</span>
                              <p className="text-xs text-muted-foreground">{cs}{adjustPrice(plan.perMonth)}/mo • All features</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-sm font-bold text-foreground">{cs}{adjustPrice(plan.price)}</span>
                            {plan.savingsPercent && (
                              <p className="text-xs text-green-400">Save {plan.savingsPercent}%</p>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Features Included */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    {selectedPlan?.tier === "pro" ? "All Features Included" : "What's Included"}
                  </h4>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {INCLUDED_FEATURES.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 py-0.5">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 bg-green-500/20">
                          <Check className="w-2.5 h-2.5 text-green-400" />
                        </div>
                        <span className="text-xs text-foreground/80">{feature}</span>
                      </div>
                    ))}
                    {selectedPlan?.tier === "pro" && PRO_FEATURES.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 py-0.5">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 bg-primary/20">
                          <Check className="w-2.5 h-2.5 text-primary" />
                        </div>
                        <span className="text-xs text-foreground/80">{feature}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Button className="w-full h-11 text-base rounded-xl" onClick={handleProceedToCheckout}>
                Continue to Payment
              </Button>
            </div>
          )}

          {step === "payment" && (
            <div className="space-y-5 max-w-lg mx-auto">
              <div className="flex justify-center mb-2">
                <img src={menufyLogo} alt="MENUfy" loading="eager" fetchPriority="high" decoding="async" className="h-14 object-contain " />
              </div>
              <div className="text-center mb-2">
                <h1 className="text-2xl font-bold text-foreground">Complete Payment</h1>
                <p className="text-muted-foreground text-sm mt-1">
                  One-time registration fee for <span className="font-semibold text-foreground">{storeName}</span>
                </p>
              </div>

              {/* Features Included */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
                    {selectedPlan?.tier === "pro" ? "All Features Included" : "What's Included"}
                  </h4>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                    {INCLUDED_FEATURES.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 py-0.5">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 bg-green-500/20">
                          <Check className="w-2.5 h-2.5 text-green-400" />
                        </div>
                        <span className="text-xs text-foreground/80">{feature}</span>
                      </div>
                    ))}
                    {selectedPlan?.tier === "pro" && PRO_FEATURES.map((feature) => (
                      <div key={feature} className="flex items-center gap-2 py-0.5">
                        <div className="w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 bg-primary/20">
                          <Check className="w-2.5 h-2.5 text-primary" />
                        </div>
                        <span className="text-xs text-foreground/80">{feature}</span>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Promo Code */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4 space-y-3">
                  <h4 className="font-bold text-foreground text-sm">Have a Promo Code?</h4>
                  {promoApplied ? (
                    <div className="flex items-center justify-between p-2 rounded-lg bg-green-500/10 border border-green-500/30">
                      <div className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-green-400" />
                        <span className="text-sm font-mono font-bold text-green-400">{promoCode}</span>
                        <span className="text-xs text-green-400">(-{cs}{promoDiscount})</span>
                      </div>
                      <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-foreground" onClick={handleRemovePromo}>Remove</Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input
                        placeholder="Enter promo code"
                        value={promoCode}
                        onChange={e => setPromoCode(e.target.value.toUpperCase())}
                        className="bg-muted border-border text-foreground placeholder:text-muted-foreground/60 font-mono"
                      />
                      <Button variant="outline" onClick={handleApplyPromo} disabled={isApplyingPromo || !promoCode.trim()} className="border-border text-foreground hover:bg-muted shrink-0">
                        {isApplyingPromo ? "..." : "Apply"}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Order Summary */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4 space-y-3">
                  <h4 className="font-bold text-foreground text-sm">Order Summary</h4>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Store Registration Fee</span>
                      <span>{cs}{adjustedRegistrationFee}</span>
                    </div>
                    {selectedPlan && (
                      <div className="flex justify-between text-muted-foreground">
                        <span>{isFreeTrial ? "Starter Plan (3 months — Free Trial)" : `${selectedPlan.name} Plan (${selectedPlan.duration} months)`}</span>
                        <span>{isFreeTrial ? <span className="text-green-400">Free</span> : `${cs}${planPrice}`}</span>
                      </div>
                    )}
                    {promoDiscount > 0 && (
                      <div className="flex justify-between text-green-400 font-medium">
                        <span>Promo Discount</span>
                        <span>-{cs}{promoDiscount}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-border flex justify-between font-bold text-base text-foreground">
                      <span>Total</span>
                      <span className="text-green-400">{cs}{totalAmount}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Payment Method */}
              <Card className="border-border/30 bg-muted/50 backdrop-blur-sm">
                <CardContent className="p-4 space-y-4">
                  <h4 className="font-bold text-foreground text-sm">Payment Method</h4>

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
                            : "border-border bg-muted/50 text-muted-foreground hover:border-primary/30"
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        {label}
                      </button>
                    ))}
                  </div>

                  <p className="text-xs text-muted-foreground text-center">
                    You'll be redirected to complete payment securely
                  </p>

                  <Button
                    className="w-full h-11 text-base rounded-xl"
                    onClick={handleConfirmPayment}
                    disabled={isProcessingPayment}
                  >
                    {isProcessingPayment ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Creating Store...
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4 mr-1" />
                        Pay {cs}{totalAmount}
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
          )}

          {step === "face-capture" && (
            <div className="space-y-4">
              <div className="text-center mb-4">
                <h2 className="text-2xl font-bold text-foreground mb-2">Register Your Face</h2>
                <p className="text-muted-foreground text-sm">
                  Register your face for account recovery. This helps you retrieve your access code if you forget it.
                </p>
              </div>

              <div className="relative aspect-video bg-muted rounded-lg overflow-hidden">
                {!capturedImage ? (
                  <>
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${isCameraActive ? "" : "hidden"}`}
                    />
                    {!isCameraActive && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Button onClick={startCamera} variant="outline" className="gap-2">
                          <Camera className="w-4 h-4" />
                          Start Camera
                        </Button>
                      </div>
                    )}
                  </>
                ) : (
                  <img src={capturedImage} alt="Captured face" className="w-full h-full object-cover" />
                )}
              </div>

              <div className="flex gap-2">
                {isCameraActive && !capturedImage && (
                  <Button onClick={captureImage} className="flex-1 gap-2">
                    <Camera className="w-4 h-4" />
                    Capture
                  </Button>
                )}
                {capturedImage && (
                  <>
                    <Button onClick={retryCapture} variant="outline" className="flex-1 gap-2">
                      <RefreshCw className="w-4 h-4" />
                      Retry
                    </Button>
                    <Button onClick={handleRegisterFace} className="flex-1 gap-2" disabled={isRegisteringFace}>
                      {isRegisteringFace ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
                      Register Face
                    </Button>
                  </>
                )}
              </div>

              <Button variant="ghost" onClick={skipFaceRegistration} className="w-full text-muted-foreground">
                Skip for now
              </Button>
            </div>
          )}

          {step === "success" && (
            <div className="space-y-6">
              <div className="text-center">
                <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-green-500/30 mb-4">
                  <Check className="w-8 h-8 text-green-500" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Your Store is Ready!</h2>
                <p className="text-muted-foreground text-sm">
                  Save your credentials below. You'll need them to access your store dashboard.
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
                  <div className="flex gap-2 text-yellow-600 dark:text-yellow-400">
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                    <div className="text-sm">
                      <p className="font-medium">Important Notice</p>
                      <p className="text-yellow-600/80 dark:text-yellow-400/80 mt-1">
                        Please save these credentials securely. If lost, we cannot be held responsible.
                        You can use face verification to recover your access code if you registered your face.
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
      </main>
    </div>
  );
};

export default CreateStore;
