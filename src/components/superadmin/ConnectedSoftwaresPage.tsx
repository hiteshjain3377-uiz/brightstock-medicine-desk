import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ExternalLink, Store, Ticket, Users, CreditCard, Plug, Clock, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ProductCard {
  id: string;
  product_name: string;
  product_slug: string;
  is_active: boolean;
  dashboard_url: string | null;
  last_sync_at: string | null;
  created_at: string;
  brand_color: string | null;
}

interface ProductStats {
  stores: number;
  tickets: number;
  leads: number;
  subscriptions: number;
}

const ConnectedSoftwaresPage = () => {
  const { toast } = useToast();
  const [products, setProducts] = useState<ProductCard[]>([]);
  const [stats, setStats] = useState<Record<string, ProductStats>>({});
  const [totals, setTotals] = useState({ products: 0, stores: 0, tickets: 0, leads: 0 });
  const [isLoading, setIsLoading] = useState(true);

  const fetchData = async () => {
    setIsLoading(true);

    const [productsRes, storesRes, ticketsRes, leadsRes, subsRes] = await Promise.all([
      supabase.from("connected_products").select("id, product_name, product_slug, is_active, dashboard_url, last_sync_at, created_at, brand_color").eq("is_active", true).order("created_at"),
      supabase.from("synced_stores").select("product_slug"),
      supabase.from("synced_tickets").select("product_slug"),
      supabase.from("synced_leads").select("product_slug"),
      supabase.from("synced_subscriptions").select("product_slug"),
    ]);

    const activeProducts = (productsRes.data as unknown as ProductCard[]) ?? [];
    setProducts(activeProducts);

    // Build per-product stats
    const perProduct: Record<string, ProductStats> = {};
    activeProducts.forEach(p => {
      perProduct[p.product_slug] = { stores: 0, tickets: 0, leads: 0, subscriptions: 0 };
    });

    (storesRes.data as any[] ?? []).forEach((r: any) => {
      if (perProduct[r.product_slug]) perProduct[r.product_slug].stores++;
    });
    (ticketsRes.data as any[] ?? []).forEach((r: any) => {
      if (perProduct[r.product_slug]) perProduct[r.product_slug].tickets++;
    });
    (leadsRes.data as any[] ?? []).forEach((r: any) => {
      if (perProduct[r.product_slug]) perProduct[r.product_slug].leads++;
    });
    (subsRes.data as any[] ?? []).forEach((r: any) => {
      if (perProduct[r.product_slug]) perProduct[r.product_slug].subscriptions++;
    });

    setStats(perProduct);
    setTotals({
      products: activeProducts.length,
      stores: (storesRes.data ?? []).length,
      tickets: (ticketsRes.data ?? []).length,
      leads: (leadsRes.data ?? []).length,
    });

    setIsLoading(false);
  };

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel("connected-softwares-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "connected_products" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_stores" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_tickets" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_leads" }, () => fetchData())
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_subscriptions" }, () => fetchData())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  const summaryCards = [
    { label: "Total Connected", value: totals.products, icon: Plug, color: "text-primary" },
    { label: "Total Stores", value: totals.stores, icon: Store, color: "text-blue-500" },
    { label: "Total Tickets", value: totals.tickets, icon: Ticket, color: "text-orange-500" },
    { label: "Total Leads", value: totals.leads, icon: Users, color: "text-teal-500" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Connected Softwares</h1>
        <p className="text-muted-foreground text-sm mt-1">Click on any software to open its HeadAdmin dashboard</p>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {summaryCards.map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-3 text-center">
              <Icon className={cn("w-4 h-4 mx-auto mb-1", color)} />
              <div className="text-xl font-bold text-foreground">{value}</div>
              <div className="text-[10px] text-muted-foreground">{label}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Product Cards Grid */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading...</div>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Plug className="w-12 h-12 mx-auto mb-4 text-muted-foreground/50" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No softwares connected yet</h3>
            <p className="text-muted-foreground text-sm">Go to Integrations to connect your first software.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {products.map((product) => {
            const ps = stats[product.product_slug] || { stores: 0, tickets: 0, leads: 0, subscriptions: 0 };
            return (
              <Card key={product.id} className="flex flex-col" style={{ borderTopColor: product.brand_color || '#E53935', borderTopWidth: '3px' }}>
                <CardContent className="p-5 flex flex-col flex-1">
                  {/* Header */}
                  <div className="flex items-start justify-between mb-3">
                    <h3 className="text-xl font-bold text-foreground">{product.product_name}</h3>
                    <Badge variant="default" className="bg-green-500/15 text-green-600 border-green-500/30 hover:bg-green-500/20">
                      Active
                    </Badge>
                  </div>

                  {/* Slug */}
                  <p className="text-xs text-muted-foreground mb-2">
                    Slug: <span className="font-mono">{product.product_slug}</span>
                  </p>

                  {/* Last sync */}
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-4">
                    <Clock className="w-3 h-3" />
                    {product.last_sync_at
                      ? `Last sync: ${format(new Date(product.last_sync_at), "dd MMM yyyy, HH:mm")}`
                      : "No sync yet"}
                  </div>

                  {/* Quick Stats */}
                  <div className="grid grid-cols-4 gap-2 mb-4">
                    {[
                      { label: "Stores", value: ps.stores, icon: Store, color: "text-blue-500" },
                      { label: "Tickets", value: ps.tickets, icon: Ticket, color: "text-orange-500" },
                      { label: "Leads", value: ps.leads, icon: Users, color: "text-teal-500" },
                      { label: "Subs", value: ps.subscriptions, icon: CreditCard, color: "text-purple-500" },
                    ].map(({ label, value, icon: Icon, color }) => (
                      <div key={label} className="flex flex-col items-center bg-muted/50 rounded-md p-2">
                        <Icon className={cn("w-3.5 h-3.5 mb-0.5", color)} />
                        <span className="text-sm font-semibold text-foreground">{value}</span>
                        <span className="text-[9px] text-muted-foreground">{label}</span>
                      </div>
                    ))}
                  </div>

                  {/* Open Dashboard Button */}
                  <div className="mt-auto">
                    {product.dashboard_url ? (
                      <Button
                        variant="hero"
                        className="w-full gap-2"
                        onClick={() => window.open(product.dashboard_url!, "_blank", "noopener,noreferrer")}
                      >
                        <ExternalLink className="w-4 h-4" />
                        Open Dashboard
                      </Button>
                    ) : (
                      <div className="flex items-start gap-2 p-3 rounded-lg bg-muted/50 border border-border">
                        <AlertCircle className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
                        <p className="text-xs text-muted-foreground">
                          No dashboard URL set. Edit in Integrations to add the URL.
                        </p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ConnectedSoftwaresPage;
