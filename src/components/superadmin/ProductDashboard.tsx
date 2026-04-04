import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Store, Users, CheckCircle2, AlertTriangle, AlertCircle, Clock,
  MessageSquare, Target, Percent, Building, IndianRupee, CirclePause,
  Workflow, Search, X, RefreshCw, Copy, Check
} from "lucide-react";
import { getTicketKpis, TicketKpiRecord } from "@/components/superadmin/ticket-kpi";
import { getQueryKpis, QueryKpiRecord } from "@/components/superadmin/query-kpi";
import { useToast } from "@/hooks/use-toast";

interface ProductDashboardProps {
  productSlug: string;
  productName: string;
}

interface SyncedStore {
  id: string;
  name: string;
  owner_name: string | null;
  email: string | null;
  status: string | null;
  store_code: string | null;
  plan_type: string | null;
  contact_number: string | null;
  address: string | null;
  city: string | null;
  created_at: string | null;
  synced_at: string | null;
}

const ProductDashboard = ({ productSlug, productName }: ProductDashboardProps) => {
  const { toast } = useToast();
  const [stores, setStores] = useState<SyncedStore[]>([]);
  const [tickets, setTickets] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAll = async () => {
    setLoading(true);
    const [storesRes, ticketsRes, leadsRes, subsRes, txRes] = await Promise.all([
      supabase.from("synced_stores").select("*").eq("product_slug", productSlug),
      supabase.from("synced_tickets").select("*").eq("product_slug", productSlug),
      supabase.from("synced_leads" as any).select("*").eq("product_slug", productSlug),
      supabase.from("synced_subscriptions" as any).select("*").eq("product_slug", productSlug),
      supabase.from("synced_transactions").select("*").eq("product_slug", productSlug),
    ]);
    setStores((storesRes.data as SyncedStore[] | null) ?? []);
    setTickets(ticketsRes.data ?? []);
    setLeads(leadsRes.data ?? []);
    setSubscriptions(subsRes.data ?? []);
    setTransactions(txRes.data ?? []);
    setLoading(false);
  };

  useEffect(() => {
    fetchAll();

    const channel = supabase
      .channel(`product-dashboard-${productSlug}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_stores' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_tickets' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_leads' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_subscriptions' }, () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'synced_transactions' }, () => fetchAll())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [productSlug]);

  const currencyFormatter = useMemo(() => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }), []);

  const ticketKpis = useMemo(() => {
    const mapped: TicketKpiRecord[] = tickets.map((t: any) => ({
      status: t.status || "open",
      created_at: t.created_at || new Date().toISOString(),
    }));
    return getTicketKpis(mapped);
  }, [tickets]);

  const queryKpis = useMemo(() => {
    const mapped: QueryKpiRecord[] = leads.map((l: any) => ({
      lifecycle_state: l.lifecycle_state || l.status || "active",
      lead_stage: l.lead_stage || l.stage || "fresh",
      created_at: l.created_at || new Date().toISOString(),
      first_contacted_at: l.first_contacted_at || null,
    }));
    return getQueryKpis(mapped);
  }, [leads]);

  const totalRevenue = useMemo(() => {
    return transactions.reduce((sum: number, t: any) => sum + Number(t.amount || 0), 0);
  }, [transactions]);

  const getPlanLabel = (planType: string) => {
    if (!planType) return "Unknown";
    if (planType.startsWith("pro_")) return "Pro";
    if (planType.startsWith("growth_")) return "Growth";
    return "Starter";
  };

  const planCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    stores.forEach((s) => {
      const label = getPlanLabel(s.plan_type || "");
      counts[label] = (counts[label] ?? 0) + 1;
    });
    return counts;
  }, [stores]);

  const filteredStores = stores.filter((s) => {
    const q = searchQuery.toLowerCase();
    return !q ||
      s.name.toLowerCase().includes(q) ||
      (s.owner_name || "").toLowerCase().includes(q) ||
      (s.email || "").toLowerCase().includes(q) ||
      (s.store_code || "").toLowerCase().includes(q);
  });

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
    toast({ title: "Copied!", description: "Store code copied to clipboard." });
  };

  const KpiCard = ({ label, value, sub, icon: Icon, accent }: { label: string; value: string | number; sub?: string; icon: any; accent?: string }) => (
    <div className="rounded-2xl border border-border/70 bg-card px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
          <p className={`mt-1 text-xl font-bold ${accent ?? "text-foreground"}`}>{value}</p>
          {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{productName} Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Product-specific metrics synced from {productName}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchAll}>
          <RefreshCw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Ticket stats */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Ticket stats overview</Badge>
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={ticketKpis.total} icon={Users} />
        <KpiCard label="Resolved" value={ticketKpis.resolved} icon={CheckCircle2} />
        <KpiCard label="Delayed" value={ticketKpis.overdue} icon={AlertTriangle} accent={ticketKpis.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Delayed %" value={`${ticketKpis.delayedPct}%`} icon={Percent} accent={ticketKpis.delayedPct > 20 ? "text-destructive" : undefined} />
        <KpiCard label="Open" value={ticketKpis.open} icon={AlertCircle} />
        <KpiCard label="In Progress" value={ticketKpis.inProgress} icon={Clock} />
      </div>

      {/* Lead stats */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Lead stats overview</Badge>
      </div>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Assigned" value={queryKpis.total} icon={MessageSquare} />
        <KpiCard label="Converted" value={queryKpis.converted} sub={`${queryKpis.conversionPct}% conversion`} icon={Target} accent={queryKpis.converted > 0 ? "text-green-600" : undefined} />
        <KpiCard label="Conversion %" value={`${queryKpis.conversionPct}%`} icon={Percent} />
        <KpiCard label="Delayed" value={queryKpis.overdue} icon={AlertTriangle} accent={queryKpis.overdue > 0 ? "text-destructive" : undefined} />
        <KpiCard label="Active" value={queryKpis.active} icon={Workflow} />
        <KpiCard label="Hold" value={queryKpis.hold} icon={CirclePause} />
      </div>

      {/* Performance overview */}
      <div className="space-y-1.5">
        <Badge variant="outline" className="text-[10px]">Performance overview</Badge>
      </div>
      <div className="mb-5 grid gap-3 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Total Stores" value={stores.length} icon={Store} />
        <KpiCard label="Total Revenue" value={currencyFormatter.format(totalRevenue)} icon={IndianRupee} />
        <KpiCard label="Subscriptions" value={subscriptions.length} icon={CheckCircle2} />
        <KpiCard label="Starter" value={planCounts["Starter"] ?? 0} icon={Store} />
        <KpiCard label="Growth" value={planCounts["Growth"] ?? 0} icon={Store} />
        <KpiCard label="Pro" value={planCounts["Pro"] ?? 0} icon={Store} />
      </div>

      {/* Store list */}
      <div className="bg-card border border-border rounded-xl overflow-hidden">
        <div className="p-4 sm:p-6 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h2 className="text-lg font-semibold text-foreground">
              All Stores ({filteredStores.length})
            </h2>
            <div className="relative w-full sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search stores..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10 bg-background"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {filteredStores.length === 0 ? (
          <div className="p-12 text-center">
            <Store className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground">
              {searchQuery ? "No stores found matching your criteria." : "No synced stores yet for this product."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredStores.map((store) => (
              <div key={store.id} className="p-4 sm:p-6 hover:bg-muted/50 transition-colors">
                <div className="flex items-start sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 sm:gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-secondary rounded-lg flex items-center justify-center shrink-0">
                      <Store className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold text-foreground text-sm sm:text-base truncate">{store.name}</h3>
                        <Badge variant="secondary" className="bg-green-500/20 text-green-400 border-green-500/30 text-[10px]">
                          {store.status || "active"}
                        </Badge>
                      </div>
                      <p className="text-xs sm:text-sm text-muted-foreground truncate">
                        {store.owner_name || "—"} • {store.email || "—"}
                      </p>
                      {store.city && (
                        <p className="text-xs text-muted-foreground">{store.city}</p>
                      )}
                    </div>
                  </div>
                  {store.store_code && (
                    <div className="hidden sm:block text-right">
                      <p className="text-sm text-muted-foreground">Store Code</p>
                      <div className="flex items-center gap-2">
                        <code className="text-primary font-mono font-bold">{store.store_code}</code>
                        <button onClick={() => handleCopyCode(store.store_code!)} className="p-1 hover:bg-muted rounded transition-colors">
                          {copiedCode === store.store_code ? (
                            <Check className="w-4 h-4 text-green-500" />
                          ) : (
                            <Copy className="w-4 h-4 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductDashboard;
