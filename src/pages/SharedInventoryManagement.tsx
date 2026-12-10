import { SOFTWARE_LOGO_URL } from "@/lib/brand";
import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { InventoryManagement } from "@/components/store/InventoryManagement";
import { Lock, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useStoreHold } from "@/hooks/useStoreHold";
import { StoreHoldOverlay } from "@/components/shared/StoreHoldOverlay";
import { useSubscriptionTier } from "@/hooks/useSubscriptionTier";

const SharedInventoryManagement = () => {
  const { storeId } = useParams<{ storeId: string }>();
  const { hasFeature, isLoading: tierLoading } = useSubscriptionTier(storeId || null);
  const { isOnHold, holdStartedAt } = useStoreHold(storeId);
  const { toast } = useToast();

  const [storeName, setStoreName] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    if (storeId) {
      loadStore();
      checkPassword();
    }
  }, [storeId]);

  const loadStore = async () => {
    const { data: store } = await supabase
      .from("medico_stores")
      .select("name")
      .eq("id", storeId!)
      .single();

    if (!store) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }
    setStoreName(store.name);
    setIsLoading(false);
  };

  const checkPassword = async () => {
    setCheckingAuth(true);
    const { data } = await supabase
      .from("medico_stores")
      .select("inventory_link_password")
      .eq("id", storeId!)
      .single();

    if (data && (data as any).inventory_link_password) {
      setRequiresPassword(true);
      const sessionKey = `inventory_auth_${storeId}`;
      if (sessionStorage.getItem(sessionKey) === "true") {
        setIsAuthenticated(true);
      }
    } else {
      setIsAuthenticated(true);
    }
    setCheckingAuth(false);
  };

  const handlePasswordSubmit = async () => {
    if (!passwordInput.trim()) {
      setPasswordError("Please enter the password");
      return;
    }

    const { data } = await supabase
      .from("medico_stores")
      .select("inventory_link_password")
      .eq("id", storeId!)
      .single();

    if (data && (data as any).inventory_link_password === passwordInput.trim()) {
      setIsAuthenticated(true);
      setPasswordError("");
      sessionStorage.setItem(`inventory_auth_${storeId}`, "true");
      toast({ title: "Access granted!" });
    } else {
      setPasswordError("Incorrect password. Please try again.");
    }
  };

  if (isLoading || checkingAuth || tierLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <p className="text-xl font-bold text-primary">Store not found</p>
            <p className="text-muted-foreground mt-2">This link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isOnHold) {
    return <StoreHoldOverlay storeName={storeName} holdStartedAt={holdStartedAt} />;
  }

  if (!hasFeature("Store Manager App")) return <p className="p-6 text-muted-foreground">Staff access links require an active Starter or Pro subscription.</p>;

  if (requiresPassword && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-sm w-full">
          <CardContent className="pt-6 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-primary" />
              </div>
              <h2 className="text-xl font-bold">{storeName}</h2>
              <p className="text-sm text-muted-foreground mt-1">Inventory Management</p>
              <p className="text-sm text-muted-foreground mt-3">Enter the password to continue</p>
            </div>

            <div className="space-y-3">
              <div className="grid gap-2">
                <Label htmlFor="inventory-password">Password</Label>
                <Input
                  id="inventory-password"
                  type="password"
                  placeholder="Enter password"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    setPasswordError("");
                  }}
                  onKeyDown={(e) => e.key === "Enter" && handlePasswordSubmit()}
                  autoFocus
                />
                {passwordError && (
                  <p className="text-sm text-primary">{passwordError}</p>
                )}
              </div>
              <Button className="w-full" onClick={handlePasswordSubmit}>
                <Lock className="w-4 h-4 mr-2" />
                Unlock Inventory
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f5f5f5' }}>
      <div className="border-b border-border bg-card px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Package className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="font-bold text-lg">{storeName}</h1>
              <p className="text-xs text-muted-foreground">Inventory Management</p>
            </div>
          </div>
          <img src={SOFTWARE_LOGO_URL} alt="MEDIco Local" className="h-7 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        </div>
      </div>
      <div className="p-4 md:p-6">
        <InventoryManagement storeId={storeId!} />
      </div>
    </div>
  );
};

export default SharedInventoryManagement;
