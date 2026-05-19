import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { Lock, MonitorPlay, ChefHat, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import BrandFooter from "@/components/BrandFooter";

// Neutral MENUfy brand palette (does NOT follow store menu theme)
const MF = {
  brand: "#C62828",       // MENUfy red
  brandFg: "#FFFFFF",
  shellBg: "#F6F7F9",     // neutral page background
  surface: "#FFFFFF",
  surfaceAlt: "#F1F2F5",
  fg: "#0F172A",
  fgMuted: "#64748B",
  border: "#E5E7EB",
  accent: "#16A34A",      // ready / success green
  accentFg: "#FFFFFF",
};

interface StoreRow {
  name: string;
  tagline: string | null;
  order_display_link_password?: string | null;
}

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  cafe_tables?: { table_number: string } | null;
}

const SharedOrderDisplay = () => {
  const { storeId } = useParams<{ storeId: string }>();
  const { toast } = useToast();

  const [store, setStore] = useState<StoreRow | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [requiresPassword, setRequiresPassword] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    if (!storeId) return;
    loadStore();
  }, [storeId]);

  useEffect(() => {
    if (!isAuthenticated || !storeId) return;
    fetchOrders();
    const channel = supabase
      .channel("order-display-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "menufy_orders", filter: `store_id=eq.${storeId}` },
        () => fetchOrders()
      )
      .subscribe();
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => {
      supabase.removeChannel(channel);
      clearInterval(t);
    };
  }, [isAuthenticated, storeId]);

  const loadStore = async () => {
    const { data } = await supabase
      .from("menufy_stores")
      .select("name, tagline, order_display_link_password")
      .eq("id", storeId!)
      .single();

    if (!data) {
      setNotFound(true);
      setIsLoading(false);
      setCheckingAuth(false);
      return;
    }
    setStore(data as StoreRow);
    const pwd = (data as any).order_display_link_password;
    if (pwd) {
      setRequiresPassword(true);
      const sessionKey = `order_display_auth_${storeId}`;
      if (sessionStorage.getItem(sessionKey) === "true") setIsAuthenticated(true);
    } else {
      setIsAuthenticated(true);
    }
    setIsLoading(false);
    setCheckingAuth(false);
  };

  const handlePasswordSubmit = () => {
    if (!passwordInput.trim()) {
      setPasswordError("Please enter the password");
      return;
    }
    if (store?.order_display_link_password === passwordInput.trim()) {
      setIsAuthenticated(true);
      setPasswordError("");
      sessionStorage.setItem(`order_display_auth_${storeId}`, "true");
      toast({ title: "Access granted!" });
    } else {
      setPasswordError("Incorrect password. Please try again.");
    }
  };

  const fetchOrders = async () => {
    const today = new Date().toISOString().split("T")[0];
    const { data } = await supabase
      .from("menufy_orders")
      .select("id, order_number, status, created_at, menufy_cafe_tables(table_number)")
      .eq("store_id", storeId!)
      .in("status", ["accepted", "preparing", "ready"])
      .gte("created_at", `${today}T00:00:00`)
      .order("created_at", { ascending: true });
    if (data) {
      setOrders(
        data.map((o: any) => ({
          ...o,
          cafe_tables: o.menufy_cafe_tables,
        }))
      );
    }
  };

  if (isLoading || checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: MF.shellBg }}>
        <div className="animate-spin w-8 h-8 border-4 rounded-full" style={{ borderColor: MF.brand, borderTopColor: "transparent" }} />
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: MF.shellBg }}>
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <p className="text-xl font-bold text-destructive">Store not found</p>
            <p className="text-muted-foreground mt-2">This link may be invalid or expired.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (requiresPassword && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ backgroundColor: MF.shellBg }}>
        <Card className="max-w-sm w-full">
          <CardContent className="pt-6 space-y-6">
            <div className="text-center">
              <div
                className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
                style={{ backgroundColor: `${MF.brand}1A` }}
              >
                <Lock className="w-8 h-8" style={{ color: MF.brand }} />
              </div>
              <h2 className="text-xl font-bold">{store?.name}</h2>
              <p className="text-sm text-muted-foreground mt-1">Order Display</p>
              <p className="text-sm text-muted-foreground mt-3">Enter the password to continue</p>
            </div>
            <div className="space-y-3">
              <div className="grid gap-2">
                <Label htmlFor="order-display-password">Password</Label>
                <Input
                  id="order-display-password"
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
                {passwordError && <p className="text-sm text-destructive">{passwordError}</p>}
              </div>
              <Button
                className="w-full"
                onClick={handlePasswordSubmit}
                style={{ backgroundColor: MF.brand, color: MF.brandFg }}
              >
                <Lock className="w-4 h-4 mr-2" />
                Unlock Order Display
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const preparing = orders.filter((o) => o.status === "accepted" || o.status === "preparing");
  const ready = orders.filter((o) => o.status === "ready");

  const renderOrderTile = (o: OrderRow, highlight = false) => (
    <div
      key={o.id}
      className="flex flex-col items-center justify-center px-4 py-6 md:py-8 rounded-xl transition-transform"
      style={{
        backgroundColor: highlight ? MF.accent : MF.surface,
        color: highlight ? MF.accentFg : MF.fg,
        border: `2px solid ${highlight ? MF.accent : MF.border}`,
        boxShadow: highlight ? "0 6px 18px rgba(22,163,74,0.25)" : "0 1px 2px rgba(0,0,0,0.04)",
      }}
    >
      <span
        className="text-3xl md:text-5xl lg:text-6xl font-extrabold tracking-tight tabular-nums"
        style={{ color: highlight ? MF.accentFg : MF.brand }}
      >
        {o.order_number}
      </span>
      {o.cafe_tables?.table_number && (
        <span
          className="mt-2 text-xs md:text-sm uppercase tracking-wider"
          style={{ color: highlight ? MF.accentFg : MF.fgMuted }}
        >
          Table {o.cafe_tables.table_number}
        </span>
      )}
    </div>
  );

  const sectionTitle = (
    icon: React.ReactNode,
    label: string,
    count: number,
    accentColor: string
  ) => (
    <div
      className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 mb-4 rounded-xl"
      style={{ backgroundColor: MF.surfaceAlt, color: MF.fg }}
    >
      <div className="flex items-center gap-3">
        <span
          className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: accentColor, color: "#FFFFFF" }}
        >
          {icon}
        </span>
        <h2 className="text-lg md:text-2xl font-bold uppercase tracking-wide">{label}</h2>
      </div>
      <span
        className="text-2xl md:text-3xl font-extrabold tabular-nums"
        style={{ color: accentColor }}
      >
        {count}
      </span>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: MF.shellBg, color: MF.fg }}>
      {/* Header */}
      <div
        className="px-4 md:px-8 py-5 md:py-7"
        style={{ backgroundColor: MF.brand, color: MF.brandFg }}
      >
        <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-3 md:gap-4">
            <div
              className="w-11 h-11 md:w-14 md:h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: "rgba(255,255,255,0.18)" }}
            >
              <MonitorPlay className="w-6 h-6 md:w-7 md:h-7" />
            </div>
            <div>
              <h1 className="text-xl md:text-3xl font-extrabold tracking-tight uppercase">
                {store?.name}
              </h1>
              <p className="text-xs md:text-sm opacity-90 uppercase tracking-widest">
                Order Display
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] md:text-xs uppercase tracking-widest opacity-80">
              Current Time
            </p>
            <p className="text-2xl md:text-4xl font-extrabold tabular-nums">
              {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-8 py-6 md:py-10 grid gap-6 md:gap-10 md:grid-cols-2">
        {/* Preparing */}
        <section>
          {sectionTitle(<ChefHat className="w-5 h-5" />, "Preparing", preparing.length, MF.brand)}
          {preparing.length === 0 ? (
            <div
              className="text-center py-12 md:py-16 text-sm md:text-base rounded-xl"
              style={{ color: MF.fgMuted, border: `1px dashed ${MF.border}` }}
            >
              No orders being prepared
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4">
              {preparing.map((o) => renderOrderTile(o, false))}
            </div>
          )}
        </section>

        {/* Ready */}
        <section>
          {sectionTitle(<CheckCircle2 className="w-5 h-5" />, "Ready to Collect", ready.length, MF.accent)}
          {ready.length === 0 ? (
            <div
              className="text-center py-12 md:py-16 text-sm md:text-base rounded-xl"
              style={{ color: MF.fgMuted, border: `1px dashed ${MF.border}` }}
            >
              No orders ready yet
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 md:gap-4">
              {ready.map((o) => renderOrderTile(o, true))}
            </div>
          )}
        </section>
      </div>

      <div
        className="text-center py-3 text-[10px] md:text-xs uppercase tracking-widest"
        style={{ color: MF.fgMuted }}
      >
        Auto-refreshes in real time
      </div>

      <BrandFooter />
    </div>
  );
};

export default SharedOrderDisplay;
