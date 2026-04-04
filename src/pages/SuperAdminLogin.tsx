import { useState, useEffect } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import BrandFooter from "@/components/BrandFooter";

import { supabase } from "@/integrations/supabase/client";
import SuperAdminForgotPasswordDialog from "@/components/superadmin/SuperAdminForgotPasswordDialog";

const SuperAdminLogin = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [accessCode, setAccessCode] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const handleCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      // Fetch super admin settings from database
      const { data: settings, error } = await supabase
        .from("super_admin_settings")
        .select("access_code, password")
        .single();

      if (error) {
        console.error("Error fetching settings:", error);
        toast({
          title: "Error",
          description: "Could not verify credentials. Please try again.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      // Verify access code and password
      if (accessCode !== settings.access_code) {
        toast({
          title: "Invalid Access Code",
          description: "The access code is incorrect.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      if (password !== settings.password) {
        toast({
          title: "Invalid Password",
          description: "The password is incorrect.",
          variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      toast({
        title: "Access Granted",
        description: "Redirecting to dashboard..."
      });
      setTimeout(() => navigate("/super-admin/dashboard"), 500);
    } catch (error) {
      console.error("Login error:", error);
      toast({
        title: "Error",
        description: "An error occurred. Please try again.",
        variant: "destructive"
      });
    }
    setIsLoading(false);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-6">
        <Button variant="ghost" onClick={() => navigate("/")} className="gap-2">
          <ArrowLeft className="w-4 h-4" />
          Back
        </Button>
        
      </header>

      {/* Main content */}
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="w-full max-w-sm">
          <div className="text-center mb-10">
            <img src={menufyLogo} alt="MENUfy by Bisionn" className="h-12 mx-auto mb-4" />
            <h2 className="text-xl font-medium text-foreground mb-2">Super Admin</h2>
            <p className="text-muted-foreground text-sm">
              Enter your credentials to continue
            </p>
          </div>

          <form onSubmit={handleCodeSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="access-code" className="text-muted-foreground text-sm">
                Access Code
              </Label>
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
              <Label htmlFor="password" className="text-muted-foreground text-sm">
                Password
              </Label>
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

            <button
              type="button"
              onClick={() => setShowForgotPassword(true)}
              className="w-full text-center text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              Forgot Password?
            </button>
          </form>
        </div>
      </main>

      <BrandFooter />

      <SuperAdminForgotPasswordDialog
        open={showForgotPassword}
        onOpenChange={setShowForgotPassword}
      />
    </div>
  );
};

export default SuperAdminLogin;
