import { useState, useEffect } from "react";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";
import { useNavigate } from "react-router-dom";
import { Store, ArrowLeft, Key, Loader2, Lock, Eye, EyeOff, CreditCard, Check, Crown, AlertCircle, Gift, Clock, Plus, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { issueOrderStaffSession } from "@/lib/order-staff-session";
import { saveStoreSession } from "@/lib/medicolocal-store-session";
import { rememberLoginPassword } from "@/lib/desktop-unlock-cache";
import { activateStoreIfMainPlanActive, getActiveMainSubscription } from "@/lib/store-subscription-status";

import { ForgotPasswordDialog } from "@/components/admin/ForgotPasswordDialog";

import ForgotAccessCodeDialog from "@/components/admin/ForgotAccessCodeDialog";
import { format, addMonths, differenceInDays } from "date-fns";

interface StoreData {
  id: string;
  name: string;
  email: string;
  status: string;
  access_code: string;
  admin_password: string | null;
  created_at: string;
}

interface Subscription {
  id: string;
  plan_type: string;
  start_date: string;
  end_date: string | null;
  payment_status: string;
  amount: number;
}

import { FREE_TRIAL_MONTHS } from "@/lib/subscription-plans";
import { useDbPlans } from "@/hooks/useDbPlans";

const AdminLogin = () => {
  const { allPlans } = useDbPlans();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  const [storeCode, setStoreCode] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false);
  
  // Subscription state
  const [authenticatedStore, setAuthenticatedStore] = useState<StoreData | null>(null);
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [subscriptionStatus, setSubscriptionStatus] = useState<{
    active: boolean;
    daysLeft: number | null;
    isFreeTrial: boolean;
  } | null>(null);
  const [isCheckingSubscription, setIsCheckingSubscription] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<typeof allPlans[0] | null>(null);
  const [upiTransactionId, setUpiTransactionId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [showForgotAccessCodeDialog, setShowForgotAccessCodeDialog] = useState(false);

  // Check if already logged in on mount
  useEffect(() => {
    const checkExistingSession = async () => {
      const storedStore = localStorage.getItem("currentStore");
      if (storedStore) {
        try {
          const store = JSON.parse(storedStore);
          // Verify store still exists and is active
          const { data, error } = await supabase
            .from("medico_stores")
            .select("id, name, status")
            .eq("id", store.id)
            .maybeSingle();
          
          if (data && data.status !== "frozen") {
            const activeMainSubscription = await getActiveMainSubscription(data.id);
            navigate(activeMainSubscription ? "/admin/dashboard" : "/subscription");
            return;
          } else if (data && data.status === "frozen") {
            const activeMainSubscription = await activateStoreIfMainPlanActive(data.id);
            if (activeMainSubscription) {
              navigate("/admin/dashboard");
              return;
            }
            // Frozen store - redirect to subscription page
            navigate("/subscription");
            return;
          } else {
            // Store not found - clear session
            localStorage.removeItem("currentStore");
          }
        } catch {
          localStorage.removeItem("currentStore");
        }
      }
      setIsCheckingSession(false);
    };

    checkExistingSession();
  }, [navigate]);

  const checkSubscription = async (store: StoreData) => {
    setIsCheckingSubscription(true);

    const activeSub = await getActiveMainSubscription(store.id);

    if (activeSub) {
      await activateStoreIfMainPlanActive(store.id);
      setSubscription(activeSub);
      const endDate = activeSub.end_date ? new Date(activeSub.end_date) : null;
      const today = new Date();
      const daysLeft = endDate ? differenceInDays(endDate, today) : null;

      setSubscriptionStatus({
        active: daysLeft === null || daysLeft >= 0,
        daysLeft: daysLeft !== null && daysLeft >= 0 ? daysLeft : 0,
        isFreeTrial: activeSub.amount === 0,
      });
      setIsCheckingSubscription(false);
      return;
    }

    setSubscription(null);
    // Store creation alone is not a subscription or a trial.
    setSubscriptionStatus({
      active: false,
      daysLeft: 0,
      isFreeTrial: false,
    });

    setIsCheckingSubscription(false);
  };

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!storeCode.trim()) {
      toast({
        title: "Enter store code",
        description: "Please enter your store access code.",
        variant: "destructive",
      });
      return;
    }

    if (!password.trim()) {
      toast({
        title: "Enter password",
        description: "Please enter your password.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    // The server checks code and password against this software's stores only.
    const { data: result, error } = await supabase.functions.invoke("verify-store-login", {
      body: { accessCode: storeCode.trim(), password },
    });
    const store = result?.valid ? ({ ...result.store, admin_password: null } as StoreData) : null;
    if (error || !store) {
      setIsLoading(false);
      const unavailable = !!error || result?.reason === "service_unavailable";
      toast({
        title: unavailable ? "Sign-in unavailable" : "Invalid access code or password",
        description: unavailable ? "Please check your internet connection and try again." : "Please check your store access code and password.",
        variant: "destructive",
      });
      return;
    }

    // Authorize sensitive order actions once, at sign-in, on the server.
    saveStoreSession(result.session);
    // Desktop only: the verified password opens this computer's pharmacy data, so no second password is asked.
    await rememberLoginPassword(store.id, password).catch(() => undefined);
    // Order-deletion proofs are not offered in MEDIco Local yet; sign-in continues without one.
    try { await issueOrderStaffSession(store.id, "admin", password); } catch { /* not available in Local */ }
    // Store authenticated, now check subscription
    setAuthenticatedStore(store);
    setIsLoading(false);
    await checkSubscription(store);
  };

  const proceedToDashboard = () => {
    if (!authenticatedStore) return;
    
    toast({
      title: `Welcome to ${authenticatedStore.name}!`,
      description: "Redirecting to dashboard...",
    });

    localStorage.setItem("currentStore", JSON.stringify(authenticatedStore));
    setTimeout(() => navigate("/admin/dashboard"), 500);
  };

  const handleSelectPlan = (plan: typeof allPlans[0]) => {
    setSelectedPlan(plan);
    setShowPaymentDialog(true);
  };

  const handleSubmitPayment = async () => {
    if (!selectedPlan || !upiTransactionId.trim() || !authenticatedStore) {
      toast({
        title: "Transaction ID required",
        description: "Please enter your UPI transaction ID after payment.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    const startDate = subscription?.end_date ? new Date(subscription.end_date) : new Date();
    const endDate = addMonths(startDate, selectedPlan.duration);

    const { error } = await supabase
      .from("medico_store_subscriptions")
      .insert({
        store_id: authenticatedStore.id,
        plan_type: selectedPlan.id,
        amount: selectedPlan.price,
        start_date: startDate.toISOString(),
        end_date: endDate.toISOString(),
        payment_status: "pending",
        upi_transaction_id: upiTransactionId,
      });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to submit payment. Please try again.",
        variant: "destructive",
      });
      setIsSubmitting(false);
      return;
    }

    toast({
      title: "Payment submitted!",
      description: "Your subscription will be activated once payment is verified by Super Admin.",
    });

    setShowPaymentDialog(false);
    setSelectedPlan(null);
    setUpiTransactionId("");
    setIsSubmitting(false);
    // Refresh subscription status
    await checkSubscription(authenticatedStore);
  };

  // Show loading while checking session
  if (isCheckingSession) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Show subscription check screen after authentication
  if (authenticatedStore && subscriptionStatus !== null) {
    // If subscription is active, auto-redirect to dashboard
    if (subscriptionStatus.active) {
      localStorage.setItem("currentStore", JSON.stringify(authenticatedStore));
      navigate("/admin/dashboard");
      return (
        <div className="min-h-screen bg-background flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      );
    }

    // Subscription expired or frozen - redirect to subscription page
    localStorage.setItem("currentStore", JSON.stringify(authenticatedStore));
    navigate("/subscription");
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  // Loading subscription check
  if (isCheckingSubscription) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Checking subscription status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">

      {/* Header */}
      <header className="relative z-10 flex items-center justify-between px-3 py-4 sm:px-8 sm:py-6">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-start justify-center px-5 pb-10 sm:items-center sm:px-6">
        <div className="w-full max-w-md min-w-0 animate-fade-in">
          <div className="text-center mb-8">
            <img src={salezyLogo} alt="MEDIco Local by Bisionn" className="h-14 max-w-full mx-auto mb-5" />
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground mb-2">Store Admin</h1>
            <p className="text-base text-muted-foreground">
              Enter your credentials to continue
            </p>
          </div>

          <form onSubmit={handleCodeSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="storeCode" className="text-base font-medium text-foreground">Store Access Code</Label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="storeCode"
                  type="text"
                  placeholder="ENTER YOUR STORE CODE"
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value.toUpperCase())}
                  className="h-14 w-full min-w-0 rounded-xl bg-card border-border focus:border-primary pl-12 text-base font-mono tracking-normal sm:tracking-widest uppercase placeholder:tracking-normal sm:placeholder:tracking-widest placeholder:text-muted-foreground/60"
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-base font-medium text-foreground">Password</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-14 w-full min-w-0 rounded-xl bg-card border-border focus:border-primary pl-12 pr-12 text-base"
                  required
                  disabled={isLoading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <Button type="submit" variant="hero" size="xl" className="w-full h-14 rounded-xl text-lg font-semibold shadow-lg shadow-primary/20" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Access Dashboard"
              )}
            </Button>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => setForgotPasswordOpen(true)}
                className="whitespace-nowrap text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                Forgot Password
              </button>
              <span className="hidden text-muted-foreground sm:inline">|</span>
              <button
                type="button"
                onClick={() => setShowForgotAccessCodeDialog(true)}
                className="whitespace-nowrap text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                Forgot Access Code
              </button>
            </div>
          </form>

          <div className="mt-8 pt-6 border-t border-border">
            <p className="text-center text-sm text-muted-foreground mb-4">
              Don't have a store yet?
            </p>
            <Button 
              variant="outline" 
              className="w-full h-12 gap-2 rounded-xl text-base font-semibold"
              onClick={() => navigate("/create-store")}
            >
              <Plus className="w-4 h-4" />
              Create Your Store
            </Button>
          </div>
        </div>
      </main>

      {/* Forgot Password Dialog */}
      <ForgotPasswordDialog
        open={forgotPasswordOpen}
        onOpenChange={setForgotPasswordOpen}
      />

      {/* Forgot Access Code Dialog */}
      <ForgotAccessCodeDialog
        open={showForgotAccessCodeDialog}
        onOpenChange={setShowForgotAccessCodeDialog}
      />

    </div>
  );
};

export default AdminLogin;
