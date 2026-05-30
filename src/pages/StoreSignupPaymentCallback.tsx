import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, Check, AlertTriangle, Copy, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

type State =
  | { kind: "loading" }
  | { kind: "pending"; status: string }
  | { kind: "paid"; storeName?: string; accessCode?: string; password?: string; alreadyActivated?: boolean }
  | { kind: "error"; message: string };

const PaymentCallback = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const pendingId = params.get("pending_id") || "";
  const [state, setState] = useState<State>({ kind: "loading" });
  const [showPassword, setShowPassword] = useState(false);
  const polledOnceRef = useRef(false);
  const verifyAttemptsRef = useRef(0);

  const verify = async () => {
    if (!pendingId) {
      setState({ kind: "error", message: "Missing payment reference." });
      return;
    }
    const cachedResult = sessionStorage.getItem(`menufy-payment-result-${pendingId}`);
    if (cachedResult) {
      try {
        const parsed = JSON.parse(cachedResult);
        if (parsed?.paid || parsed?.status === "paid") {
          setState({
            kind: "paid",
            storeName: parsed.storeName,
            accessCode: parsed.accessCode,
            password: parsed.password,
            alreadyActivated: !!parsed.alreadyActivated,
          });
          return;
        }
      } catch {
        sessionStorage.removeItem(`menufy-payment-result-${pendingId}`);
      }
    }
    try {
      verifyAttemptsRef.current += 1;
      const { data, error } = await edgeClient.functions.invoke(
        "finalize-store-payment",
        { body: { pendingId } },
      );
      if (error) {
        if (verifyAttemptsRef.current < 8) {
          setState({ kind: "pending", status: "verifying" });
        } else {
          setState({ kind: "error", message: error.message || "Verification failed" });
        }
        return;
      }
      if (data?.paid || data?.alreadyActivated || data?.status === "paid") {
        setState({
          kind: "paid",
          storeName: data.storeName,
          accessCode: data.accessCode,
          password: data.password,
          alreadyActivated: !!data.alreadyActivated,
        });
        return;
      }
      const status = data?.status || "pending";
      if (["failed", "cancelled", "expired"].includes(status)) {
        setState({ kind: "error", message: "Payment failed or was not received. Please retry the payment." });
        return;
      }
      setState({ kind: "pending", status });
    } catch (err) {
      if (verifyAttemptsRef.current < 8) {
        setState({ kind: "pending", status: "verifying" });
      } else {
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "Unable to verify payment",
        });
      }
    }
  };

  useEffect(() => {
    if (polledOnceRef.current) return;
    polledOnceRef.current = true;
    verify();
    // Poll while pending — payment may be in flight when user lands here.
    const interval = setInterval(() => {
      setState((s) => {
        if (s.kind === "pending") verify();
        return s;
      });
    }, 4000);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingId]);

  const copy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: `${label} copied!` });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md bg-card border border-border rounded-xl p-8 shadow-sm">
        {state.kind === "loading" && (
          <div className="flex flex-col items-center text-center space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <h2 className="text-xl font-bold">Verifying your payment…</h2>
            <p className="text-muted-foreground text-sm">
              This usually takes a few seconds. Please don't close this window.
            </p>
          </div>
        )}

        {state.kind === "pending" && (
          <div className="flex flex-col items-center text-center space-y-4">
            <Loader2 className="w-10 h-10 animate-spin text-primary" />
            <h2 className="text-xl font-bold">Waiting for payment confirmation…</h2>
            <p className="text-muted-foreground text-sm">
              If you've completed the payment, this page will update automatically. You can also
              refresh this page in a minute.
            </p>
            <Button variant="outline" onClick={verify}>
              Check Again
            </Button>
          </div>
        )}

        {state.kind === "paid" && (
          <div className="space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto ring-2 ring-green-500/30 mb-4">
                <Check className="w-8 h-8 text-green-500" />
              </div>
              <h2 className="text-2xl font-bold mb-2">
                {state.alreadyActivated ? "Store Already Activated" : "Payment Successful!"}
              </h2>
              <p className="text-muted-foreground text-sm">
                {state.alreadyActivated
                  ? "Your store is already active. Check your email for the login credentials we sent earlier."
                  : `${state.storeName || "Your store"} is ready. Save these credentials — you'll need them to log in.`}
              </p>
            </div>

            {state.accessCode && state.password && (
              <div className="p-4 bg-muted rounded-lg space-y-3">
                <div>
                  <Label className="text-xs text-muted-foreground">Access Code</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-lg font-mono font-bold tracking-widest">
                      {state.accessCode}
                    </code>
                    <Button variant="ghost" size="sm" onClick={() => copy(state.accessCode!, "Access Code")}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground">Password</Label>
                  <div className="flex items-center gap-2 mt-1">
                    <code className="flex-1 text-lg font-mono font-bold">
                      {showPassword ? state.password : "••••••••••"}
                    </code>
                    <Button variant="ghost" size="sm" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => copy(state.password!, "Password")}>
                      <Copy className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {state.accessCode && (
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
            )}

            <Button className="w-full" onClick={() => navigate("/admin/login")}>
              Go to Login
            </Button>
          </div>
        )}

        {state.kind === "error" && (
          <div className="flex flex-col items-center text-center space-y-4">
            <div className="w-14 h-14 bg-destructive/10 rounded-full flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-destructive" />
            </div>
            <h2 className="text-xl font-bold">We hit a snag</h2>
            <p className="text-muted-foreground text-sm">{state.message}</p>
            <div className="flex gap-2 w-full">
              <Button variant="outline" className="flex-1" onClick={verify}>
                Retry
              </Button>
              <Button className="flex-1" onClick={() => navigate("/store-signup")}>
                Back to Signup
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentCallback;
