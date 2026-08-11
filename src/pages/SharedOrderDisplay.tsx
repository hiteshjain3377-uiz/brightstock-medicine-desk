import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "@/lib/supabase";
import { Lock, MonitorPlay, ChefHat, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useStoreHold } from "@/hooks/useStoreHold";
import { StoreHoldOverlay } from "@/components/shared/StoreHoldOverlay";
import { getCatalogThemePalette } from "@/lib/catalog-theme-palette";

interface StoreRow {
  name: string;
  tagline: string | null;
  catalog_theme: string | null;
  catalog_colors_swapped: boolean | null;
  catalog_primary_color: string | null;
  catalog_bg_color: string | null;
  order_display_link_password?: string | null;
}

interface OrderRow {
  id: string;
  order_number: string;
  status: string;
  created_at: string;
  store_tables?: { table_number: string } | null;
}

const SharedOrderDisplay = () => {
  const { storeId } = useParams<{ storeId: string }>();
  const { isOnHold, holdStartedAt } = useStoreHold(storeId);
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
        { event: "*", schema: "public", table: "SALEzy_orders", filter: `store_id=eq.${storeId}` },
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
      .from("SALEzy_stores")
      .select(
        "name, tagline, catalog_theme, catalog_colors_swapped, catalog_primary_color, catalog_bg_color, order_display_link_password"
      )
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
      .from("SALEzy_orders")
      .select("id, order_number, status, created_at, SALEzy_store_tables(table_number)")
      .eq("store_id", storeId!)
      .in("status", ["accepted", "preparing", "ready"])
      .gte("created_at", `${today}T00:00:00`)
      .order("created_at", { ascending: true });
    if (data) {
      setOrders(
        data.map((o: any) => ({
          ...o,
          store_tables: o.SALEzy_store_tables,
        }))
      );
    }
  };

  const palette = getCatalogThemePalette(
    store?.catalog_theme,
    store?.catalog_colors_swapped,
    {
      primary: store?.catalog_primary_color,
      bg: store?.catalog_bg_color,
    }
  );

  if (isLoading || checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (isOnHold) {
    return <StoreHoldOverlay storeName={store?.name} holdStartedAt={holdStartedAt} />;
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

  if (requiresPassword && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background p-4">
        <Card className="max-w-sm w-full">
          <CardContent className="pt-6 space-y-6">
            <div className="text-center">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-primary" />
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
                {passwordError && <p className="text-sm text-primary">{passwordError}</p>}
              </div>
              <Button className="w-full" onClick={handlePasswordSubmit}>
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
      className="flex flex-col items-center justify-center px-4 py-6 md:py-8 transition-transform"
      style={{
        backgroundColor: highlight ? palette.accent : palette.surface,
        color: highlight ? palette.accentFg : palette.fg,
        border: `2px solid ${highlight ? palette.accent : palette.border}`,
        borderRadius: palette.rounded,
        boxShadow: highlight ? palette.shadow : "none",
        fontFamily: palette.displayFont,
      }}
    >
      <span
        className="text-3xl md:text-5xl lg:text-6xl font-extrabold tracking-tight tabular-nums"
        style={{ color: highlight ? palette.accentFg : palette.primary }}
      >
        {o.order_number}
      </span>
      {o.store_tables?.table_number && (
        <span
          className="mt-2 text-xs md:text-sm uppercase tracking-wider"
          style={{ color: highlight ? palette.accentFg : palette.fgMuted, fontFamily: palette.bodyFont }}
        >
          Table {o.store_tables.table_number}
        </span>
      )}
    </div>
  );

  const sectionTitle = (icon: React.ReactNode, label: string, count: number) => (
    <div
      className="flex items-center justify-between px-4 md:px-6 py-3 md:py-4 mb-4"
      style={{
        backgroundColor: palette.surfaceAlt,
        borderRadius: palette.rounded,
        color: palette.fg,
        fontFamily: palette.displayFont,
      }}
    >
      <div className="flex items-center gap-3">
        <span
          className="w-9 h-9 md:w-10 md:h-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: palette.primary, color: palette.primaryFg }}
        >
          {icon}
        </span>
        <h2 className="text-lg md:text-2xl font-bold uppercase tracking-wide">{label}</h2>
      </div>
      <span
        className="text-2xl md:text-3xl font-extrabold tabular-nums"
        style={{ color: palette.primary }}
      >
        {count}
      </span>
    </div>
  );

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: palette.shellBg,
        color: palette.fg,
        fontFamily: palette.bodyFont,
      }}
    >
      {/* Header */}
      <div
        className="px-4 md:px-8 py-5 md:py-7 border-b"
        style={{
          backgroundColor: palette.primary,
          color: palette.primaryFg,
          borderColor: palette.border,
        }}
      >
        <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-3 md:gap-4">
            <div
              className="w-11 h-11 md:w-14 md:h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: `${palette.primaryFg}22` }}
            >
              <MonitorPlay className="w-6 h-6 md:w-7 md:h-7" />
            </div>
            <div>
              <h1
                className="text-xl md:text-3xl font-extrabold tracking-tight uppercase"
                style={{ fontFamily: palette.displayFont }}
              >
                {store?.name}
              </h1>
              <p className="text-xs md:text-sm opacity-80 uppercase tracking-widest">
                Order Display
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] md:text-xs uppercase tracking-widest opacity-70">
              Current Time
            </p>
            <p
              className="text-2xl md:text-4xl font-extrabold tabular-nums"
              style={{ fontFamily: palette.displayFont }}
            >
              {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 md:py-10 grid gap-6 md:gap-10 md:grid-cols-2">
        {/* Preparing */}
        <section>
          {sectionTitle(<ChefHat className="w-5 h-5" />, "Preparing", preparing.length)}
          {preparing.length === 0 ? (
            <div
              className="text-center py-12 md:py-16 text-sm md:text-base"
              style={{
                color: palette.fgMuted,
                border: `1px dashed ${palette.border}`,
                borderRadius: palette.rounded,
              }}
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
          {sectionTitle(<CheckCircle2 className="w-5 h-5" />, "Ready to Collect", ready.length)}
          {ready.length === 0 ? (
            <div
              className="text-center py-12 md:py-16 text-sm md:text-base"
              style={{
                color: palette.fgMuted,
                border: `1px dashed ${palette.border}`,
                borderRadius: palette.rounded,
              }}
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

      {/* Footer */}
      <div
        className="text-center py-4 text-[10px] md:text-xs uppercase tracking-widest"
        style={{ color: palette.fgMuted }}
      >
        Auto-refreshes in real time
      </div>
    </div>
  );
};

export default SharedOrderDisplay;
