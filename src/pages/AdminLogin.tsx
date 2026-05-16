import { useState, useEffect } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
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
            .from("menufy_stores")
            .select("id, name, status")
            .eq("id", store.id)
            .maybeSingle();
          
          if (data && data.status !== "frozen") {
            // Valid session - redirect to dashboard
            navigate("/admin/dashboard");
            return;
          } else if (data && data.status === "frozen") {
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

    // Check for existing subscription
    const { data: subs } = await supabase
      .from("menufy_store_subscriptions")
      .select("*")
      .eq("store_id", store.id)
      .eq("payment_status", "completed")
      .order("created_at", { ascending: false });

    let activeSub: Subscription | null = null;

    if (subs && subs.length > 0) {
      // Find active subscription (completed payment only)
      activeSub = subs.find(s => {
        if (!s.end_date) return true;
        return new Date(s.end_date) > new Date();
      }) || null;
    }

    if (activeSub) {
      setSubscription(activeSub);
      const endDate = activeSub.end_date ? new Date(activeSub.end_date) : null;
      const today = new Date();
      const daysLeft = endDate ? differenceInDays(endDate, today) : null;
      
      setSubscriptionStatus({
        active: daysLeft === null || daysLeft >= 0,
        daysLeft: daysLeft !== null && daysLeft >= 0 ? daysLeft : 0,
        isFreeTrial: activeSub.plan_type === "3_months" && activeSub.amount === 0,
      });
      setIsCheckingSubscription(false);
      return;
    }

    // No active subscription - check if eligible for free trial (3 months)
    const storeCreated = new Date(store.created_at);
    const freeTrialEnd = addMonths(storeCreated, FREE_TRIAL_MONTHS);
    const now = new Date();

    if (now < freeTrialEnd) {
      // Still in free trial period - create free trial subscription
      const { data: newSub, error } = await supabase
        .from("menufy_store_subscriptions")
        .insert({
          store_id: store.id,
          plan_type: "3_months",
          amount: 0,
          start_date: storeCreated.toISOString(),
          end_date: freeTrialEnd.toISOString(),
          payment_status: "completed",
        })
        .select()
        .single();

      if (!error && newSub) {
        setSubscription(newSub);
        const daysLeft = differenceInDays(freeTrialEnd, now);
        setSubscriptionStatus({
          active: true,
          daysLeft,
          isFreeTrial: true,
        });
        setIsCheckingSubscription(false);
        return;
      } else if (error) {
        console.error("Failed to create free trial:", error);
      }
    }
    
    // Trial expired and no subscription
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

    // Look up store by access code
    const { data: store, error } = await supabase
      .from("menufy_stores")
      .select("id, name, email, status, access_code, admin_password, created_at")
      .eq("access_code", storeCode.toUpperCase())
      .maybeSingle();

    if (error || !store) {
      setIsLoading(false);
      toast({
        title: "Invalid store code",
        description: "Please check your access code and try again.",
        variant: "destructive",
      });
      return;
    }

    // If store is frozen, allow login but redirect to subscription page
    // (handled after authentication via checkSubscription)

    // Verify password (default is access_code if not set)
    const expectedPassword = store.admin_password || store.access_code;
    if (password !== expectedPassword) {
      setIsLoading(false);
      toast({
        title: "Invalid password",
        description: "The password is incorrect. Please try again.",
        variant: "destructive",
      });
      return;
    }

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
      .from("menufy_store_subscriptions")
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
      <header className="relative z-10 flex items-center justify-between px-8 py-6">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-md animate-fade-in">
          <div className="text-center mb-8">
            <img src={menufyLogo} alt="MENUfy by Bisionn" className="h-12 mx-auto mb-4" />
            <h1 className="text-3xl font-bold text-foreground mb-2">Store Admin</h1>
            <p className="text-muted-foreground">
              Enter your credentials to continue
            </p>
          </div>

          <form onSubmit={handleCodeSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="storeCode">Store Access Code</Label>
              <div className="relative">
                <Key className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="storeCode"
                  type="text"
                  placeholder="ENTER YOUR STORE CODE"
                  value={storeCode}
                  onChange={(e) => setStoreCode(e.target.value.toUpperCase())}
                  className="h-14 bg-card border-border focus:border-primary pl-12 text-base font-mono tracking-widest uppercase placeholder:tracking-widest placeholder:text-muted-foreground/60"
                  required
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-14 bg-card border-border focus:border-primary pl-12 pr-12 text-lg"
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

            <Button type="submit" variant="hero" size="xl" className="w-full" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  Verifying...
                </>
              ) : (
                "Access Dashboard"
              )}
            </Button>

            <div className="flex gap-4 justify-center">
              <button
                type="button"
                onClick={() => setForgotPasswordOpen(true)}
                className="text-sm text-muted-foreground hover:text-primary transition-colors"
              >
                Forgot Password
              </button>
              <span className="text-muted-foreground">|</span>
              <button
                type="button"
                onClick={() => setShowForgotAccessCodeDialog(true)}
                className="text-sm text-muted-foreground hover:text-primary transition-colors"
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
              className="w-full gap-2"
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
