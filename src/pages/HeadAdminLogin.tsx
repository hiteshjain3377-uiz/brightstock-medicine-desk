import { useState } from "react";
import { SOFTWARE_LOGO_URL as salezyLogo } from "@/lib/brand";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import BrandFooter from "@/components/BrandFooter";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { HeadAdminForgotPasswordDialog } from "@/components/admin/HeadAdminForgotPasswordDialog";
import { saveHeadAdminCreds } from "@/lib/head-admin-session";

const HeadAdminLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [accessCode, setAccessCode] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const { data, error } = await edgeClient.functions.invoke("verify-head-admin-login", {
        body: {
          accessCode: accessCode.trim(),
          password: password.trim(),
        },
      });

      if (error) {
        toast({ title: "Error", description: "Could not verify credentials.", variant: "destructive" });
        setIsLoading(false);
        return;
      }

      if (!data?.valid && data?.reason === "access_code") {
        toast({ title: "Invalid Access Code", description: "The access code is incorrect.", variant: "destructive" });
        setIsLoading(false);
        return;
      }

      if (!data?.valid && data?.reason === "password") {
        toast({ title: "Invalid Password", description: "The password is incorrect.", variant: "destructive" });
        setIsLoading(false);
        return;
      }

      if (!data?.valid) {
        if(data?.reason==='credentials') {
          toast({title:'Invalid credentials',description:'The Head Admin access code or password is incorrect.',variant:'destructive'});
          setIsLoading(false);
          return;
        }
        toast({ title: "Error", description: "Could not verify credentials.", variant: "destructive" });
        setIsLoading(false);
        return;
      }

      saveHeadAdminCreds({ accessCode: accessCode.trim(), password: password.trim() });
      toast({ title: "Access Granted", description: "Redirecting to dashboard..." });
      setTimeout(() => navigate("/head-admin/dashboard"), 500);
    } catch {
      toast({ title: "Error", description: "An error occurred. Please try again.", variant: "destructive" });
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="flex items-center justify-between px-8 py-6">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
      </header>

      <main className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <img src={salezyLogo} alt="MEDIco Local by Bisionn" className="h-12 mx-auto mb-4" />
            <h2 className="text-xl font-medium text-foreground mb-2">Head Admin</h2>
            <p className="text-muted-foreground text-sm">Enter your credentials to continue</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="access-code" className="text-muted-foreground text-sm">Access Code</Label>
              <Input
                id="access-code"
                type="password"
                placeholder="••••••••••••"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                className="h-12 bg-card border-border text-foreground placeholder:text-muted-foreground"
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-muted-foreground text-sm">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 bg-card border-border text-foreground placeholder:text-muted-foreground"
                required
              />
            </div>

            <Button type="submit" variant="hero" className="w-full h-12" disabled={isLoading}>
              {isLoading ? "Verifying..." : "Continue"}
            </Button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => setForgotOpen(true)}
                className="text-sm text-muted-foreground hover:text-foreground underline-offset-4 hover:underline transition-colors"
              >
                Forgot password?
              </button>
            </div>
          </form>
        </div>
      </main>

      <HeadAdminForgotPasswordDialog open={forgotOpen} onOpenChange={setForgotOpen} />
      <BrandFooter />
    </div>
  );
};

export default HeadAdminLogin;
