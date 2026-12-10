import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, CheckCircle2, XCircle, MailMinus, ArrowLeft } from "lucide-react";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

type State =
  | { status: "loading" }
  | { status: "valid" }
  | { status: "already" }
  | { status: "invalid"; message: string }
  | { status: "submitting" }
  | { status: "done" }
  | { status: "error"; message: string };

const Unsubscribe = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const token = params.get("token");
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    document.title = "Unsubscribe — MEDIco Local";
    if (!token) {
      setState({ status: "invalid", message: "Missing unsubscribe token." });
      return;
    }
    (async () => {
      try {
        const res = await fetch(
          `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe?token=${encodeURIComponent(token)}`,
          { headers: { apikey: SUPABASE_ANON_KEY } }
        );
        const data = await res.json();
        if (!res.ok) {
          setState({ status: "invalid", message: data?.error || "Invalid or expired link." });
          return;
        }
        if (data?.valid === false && data?.reason === "already_unsubscribed") {
          setState({ status: "already" });
          return;
        }
        if (data?.valid) {
          setState({ status: "valid" });
          return;
        }
        setState({ status: "invalid", message: "Invalid response from server." });
      } catch {
        setState({ status: "error", message: "Could not reach the server. Please try again." });
      }
    })();
  }, [token]);

  const handleConfirm = async () => {
    if (!token) return;
    setState({ status: "submitting" });
    try {
      const res = await fetch(
        `${SUPABASE_URL}/functions/v1/handle-email-unsubscribe`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            apikey: SUPABASE_ANON_KEY,
          },
          body: JSON.stringify({ token }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setState({ status: "error", message: data?.error || "Failed to unsubscribe." });
        return;
      }
      if (data?.success || data?.reason === "already_unsubscribed") {
        setState({ status: "done" });
        return;
      }
      setState({ status: "error", message: "Unexpected response." });
    } catch {
      setState({ status: "error", message: "Network error. Please try again." });
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md mb-6">
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => navigate(-1)} 
          className="hover:bg-muted group transition-colors -ml-3"
        >
          <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" />
          Back
        </Button>
      </div>
      <Card className="w-full max-w-md shadow-card">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
            <MailMinus className="w-6 h-6 text-primary" />
          </div>
          <CardTitle className="text-2xl">Email Preferences</CardTitle>
          <CardDescription>Manage your subscription to MEDIco Local emails</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {state.status === "loading" && (
            <div className="flex flex-col items-center gap-3 py-6 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
              <p className="text-sm">Verifying your link…</p>
            </div>
          )}

          {state.status === "valid" && (
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground text-center">
                Are you sure you want to unsubscribe? You'll stop receiving app emails from MEDIco Local.
              </p>
              <Button onClick={handleConfirm} className="w-full" size="lg">
                Confirm Unsubscribe
              </Button>
            </div>
          )}

          {state.status === "submitting" && (
            <div className="flex flex-col items-center gap-3 py-6 text-muted-foreground">
              <Loader2 className="w-6 h-6 animate-spin" />
              <p className="text-sm">Processing…</p>
            </div>
          )}

          {state.status === "done" && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-primary" />
              <h3 className="font-semibold">You've been unsubscribed</h3>
              <p className="text-sm text-muted-foreground">
                You'll no longer receive app emails. You can re-subscribe anytime from your account settings.
              </p>
            </div>
          )}

          {state.status === "already" && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <CheckCircle2 className="w-10 h-10 text-primary" />
              <h3 className="font-semibold">Already unsubscribed</h3>
              <p className="text-sm text-muted-foreground">
                This email address has already been unsubscribed.
              </p>
            </div>
          )}

          {(state.status === "invalid" || state.status === "error") && (
            <div className="flex flex-col items-center gap-3 py-4 text-center">
              <XCircle className="w-10 h-10 text-primary" />
              <h3 className="font-semibold">Something went wrong</h3>
              <p className="text-sm text-muted-foreground">{state.message}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </main>
  );
};

export default Unsubscribe;
