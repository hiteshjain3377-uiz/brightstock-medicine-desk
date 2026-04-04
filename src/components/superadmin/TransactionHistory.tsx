import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Search, ArrowUpDown, Download, IndianRupee, Calendar, Store, CreditCard, Filter, TrendingUp } from "lucide-react";
import { format, subDays, startOfDay } from "date-fns";
import QuickDateFilter from "./QuickDateFilter";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { useSoftwareColors } from "@/hooks/useSoftwareColors";
import { SoftwareBadge } from "./SoftwareBadge";

interface Transaction {
  id: string;
  store_id: string;
  plan_type: string;
  amount: number;
  payment_status: string;
  upi_transaction_id: string | null;
  start_date: string;
  end_date: string | null;
  created_at: string;
  store_name?: string;
  store_email?: string;
  type: "subscription" | "registration" | "synced";
  product_slug?: string;
}

const TransactionHistory = () => {
  const { colors: softwareColors, getColor } = useSoftwareColors();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });

  useEffect(() => {
    fetchTransactions();

    // Subscribe to realtime changes on synced_transactions for live updates
    const channel = supabase
      .channel("transaction-history-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "synced_transactions" }, () => {
        fetchTransactions();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "store_subscriptions" }, () => {
        fetchTransactions();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "store_registration_requests" }, () => {
        fetchTransactions();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchTransactions = async () => {
    setLoading(true);

    const [
      { data: subscriptions, error: subError },
      { data: registrations, error: regError },
      { data: syncedTransactions, error: syncedError },
    ] = await Promise.all([
      supabase
        .from("store_subscriptions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("store_registration_requests")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("synced_transactions" as any)
        .select("external_transaction_id, external_store_id, store_name, amount, transaction_type, payment_method, payment_status, transaction_date, created_at, synced_at, product_slug")
        .order("synced_at", { ascending: false }),
    ]);

    if (subError) console.error("Error fetching subscriptions:", subError);
    if (regError) console.error("Error fetching registrations:", regError);
    if (syncedError) console.error("Error fetching synced transactions:", syncedError);

    // Fetch store names for subscriptions
    const subStoreIds = [...new Set((subscriptions || []).map((s) => s.store_id))];
    const { data: stores } = subStoreIds.length > 0
      ? await supabase.from("stores").select("id, name, email").in("id", subStoreIds)
      : { data: [] };

    const storeMap = new Map((stores || []).map((s) => [s.id, s]));

    const subTransactions: Transaction[] = (subscriptions || []).map((sub) => {
      const store = storeMap.get(sub.store_id);
      return {
        ...sub,
        store_name: store?.name || "Unknown Store",
        store_email: store?.email || "",
        type: "subscription" as const,
      };
    });

    const regTransactions: Transaction[] = (registrations || []).map((reg) => ({
      id: reg.id,
      store_id: reg.created_store_id || "",
      plan_type: "Registration Fee",
      amount: reg.registration_fee,
      payment_status: reg.payment_status,
      upi_transaction_id: reg.upi_transaction_id,
      start_date: reg.created_at,
      end_date: null,
      created_at: reg.created_at,
      store_name: reg.store_name,
      store_email: reg.owner_email,
      type: "registration" as const,
    }));

    // Build a lookup map from synced_stores for transactions with missing store_name
    const syncedTxList = ((syncedTransactions as any[]) || []);
    const missingNameStoreIds = [
      ...new Set(
        syncedTxList
          .filter((tx) => !tx.store_name && tx.external_store_id)
          .map((tx) => tx.external_store_id)
      ),
    ];

    let syncedStoreNameMap = new Map<string, string>();
    if (missingNameStoreIds.length > 0) {
      const { data: syncedStoresData } = await supabase
        .from("synced_stores" as any)
        .select("external_store_id, name")
        .in("external_store_id", missingNameStoreIds);
      if (syncedStoresData) {
        syncedStoreNameMap = new Map(
          (syncedStoresData as any[]).map((s: any) => [s.external_store_id, s.name])
        );
      }
    }

    const remoteTransactions: Transaction[] = (syncedTxList.map((tx) => ({
      id: tx.external_transaction_id || tx.id,
      store_id: tx.external_store_id || "",
      plan_type: tx.transaction_type || "Synced Transaction",
      amount: Number(tx.amount || 0),
      payment_status: tx.payment_status || "pending",
      upi_transaction_id: tx.payment_method || null,
      start_date: tx.transaction_date || tx.synced_at || tx.created_at,
      end_date: null,
      created_at: tx.transaction_date || tx.synced_at || tx.created_at,
      store_name: tx.store_name || syncedStoreNameMap.get(tx.external_store_id) || "Unknown Store",
      store_email: "",
      type: "synced" as const,
      product_slug: tx.product_slug,
    })) as Transaction[]);

    setTransactions([...subTransactions, ...regTransactions, ...remoteTransactions]);
    setLoading(false);
  };

  const isApproved = (status: string) => ["approved", "completed", "paid"].includes(status);
  const isRejected = (status: string) => ["rejected", "cancelled"].includes(status);

  const filteredTransactions = transactions
    .filter((t) => {
      const matchesSearch =
        (t.store_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.store_email || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.upi_transaction_id || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.plan_type || "").toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === "all" || 
        (statusFilter === "approved" ? isApproved(t.payment_status) :
         statusFilter === "rejected" ? isRejected(t.payment_status) :
         t.payment_status === statusFilter);
      const txDate = new Date(t.created_at);
      const matchesDate =
        (!dateRange.from || txDate >= dateRange.from) &&
        (!dateRange.to || txDate <= dateRange.to);
      return matchesSearch && matchesStatus && matchesDate;
    })
    .sort((a, b) => {
      const dateA = new Date(a.created_at).getTime();
      const dateB = new Date(b.created_at).getTime();
      return sortOrder === "desc" ? dateB - dateA : dateA - dateB;
    });

  const totalRevenue = filteredTransactions
    .filter((t) => isApproved(t.payment_status))
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const pendingRevenue = filteredTransactions
    .filter((t) => t.payment_status === "pending")
    .reduce((sum, t) => sum + Number(t.amount || 0), 0);

  const totalApproved = filteredTransactions.filter((t) => isApproved(t.payment_status)).length;
  const totalPending = filteredTransactions.filter((t) => t.payment_status === "pending").length;
  const totalRejected = filteredTransactions.filter((t) => isRejected(t.payment_status)).length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "approved":
      case "completed":
      case "paid":
        return <Badge className="bg-green-500/20 text-green-400 border-green-500/30">Approved</Badge>;
      case "pending":
        return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30">Pending</Badge>;
      case "rejected":
      case "cancelled":
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Rejected</Badge>;
      case "synced":
        return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30">Synced</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const exportToCSV = () => {
    const headers = ["Date", "Store", "Email", "Plan", "Amount", "Status", "UPI Transaction ID"];
    const rows = filteredTransactions.map((t) => [
      format(new Date(t.created_at), "dd/MM/yyyy HH:mm"),
      t.store_name,
      t.store_email,
      t.plan_type,
      t.amount,
      t.payment_status,
      t.upi_transaction_id || "-",
    ]);

    const csvContent = [headers, ...rows].map((row) => row.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transactions-${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Transaction History</h1>
          <p className="text-muted-foreground text-sm mt-1">All subscription &amp; registration payments from stores</p>
        </div>
        <Button variant="outline" className="gap-2 w-full sm:w-auto" onClick={exportToCSV}>
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Quick Date Filter */}
      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <IndianRupee className="w-4 h-4 text-green-400" />
            <span className="text-xs text-muted-foreground">Total Revenue</span>
          </div>
          <p className="text-xl font-bold text-foreground">₹{totalRevenue.toLocaleString("en-IN")}</p>
          <p className="text-xs text-muted-foreground mt-1">{totalApproved} approved</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <CreditCard className="w-4 h-4 text-yellow-400" />
            <span className="text-xs text-muted-foreground">Pending</span>
          </div>
          <p className="text-xl font-bold text-foreground">₹{pendingRevenue.toLocaleString("en-IN")}</p>
          <p className="text-xs text-muted-foreground mt-1">{totalPending} pending</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Store className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Total Transactions</span>
          </div>
          <p className="text-xl font-bold text-foreground">{filteredTransactions.length}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Calendar className="w-4 h-4 text-red-400" />
            <span className="text-xs text-muted-foreground">Rejected</span>
          </div>
          <p className="text-xl font-bold text-foreground">{totalRejected}</p>
        </div>
      </div>

      {/* Daily Transaction Value Line Chart — per software */}
      {(() => {
        // Get unique product_slugs from synced transactions
        const slugs = [...new Set(
          filteredTransactions
            .filter(t => t.type === "synced" && t.product_slug)
            .map(t => t.product_slug!)
        )];
        // If no synced data, show local as single line
        const hasLocal = filteredTransactions.some(t => t.type !== "synced");
        const allSeries = hasLocal ? ["local", ...slugs] : slugs;

        const dailyData = [];
        for (let i = 29; i >= 0; i--) {
          const day = startOfDay(subDays(new Date(), i));
          const dayStr = format(day, 'yyyy-MM-dd');
          const row: Record<string, any> = { date: format(day, 'dd MMM') };

          allSeries.forEach(series => {
            row[series] = filteredTransactions
              .filter(t => isApproved(t.payment_status))
              .filter(t => {
                if (series === "local") return t.type !== "synced";
                return t.type === "synced" && t.product_slug === series;
              })
              .filter(t => format(startOfDay(new Date(t.created_at)), 'yyyy-MM-dd') === dayStr)
              .reduce((sum, t) => sum + Number(t.amount || 0), 0);
          });

          dailyData.push(row);
        }

        return (
          <div className="bg-card border border-border rounded-xl p-4">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" />
                <h3 className="font-semibold text-foreground text-sm">Daily Transaction Value (Last 30 Days)</h3>
              </div>
              {/* Legend */}
              <div className="flex items-center gap-3 flex-wrap">
                {allSeries.map(series => (
                  <div key={series} className="flex items-center gap-1.5 text-xs">
                    <div
                      className="w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: series === "local" ? "hsl(var(--primary))" : getColor(series) }}
                    />
                    <span className="text-muted-foreground">
                      {series === "local"
                        ? "Local"
                        : softwareColors.find(c => c.slug === series)?.name || series}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={dailyData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" interval={4} />
                  <YAxis tick={{ fontSize: 10 }} className="text-muted-foreground" allowDecimals={false}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v/1000).toFixed(0)}k` : v}`} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                      color: 'hsl(var(--foreground))',
                      fontSize: '12px',
                    }}
                    formatter={(value: number, name: string) => [
                      `₹${value.toLocaleString('en-IN')}`,
                      name === "local" ? "Local" : softwareColors.find(c => c.slug === name)?.name || name,
                    ]}
                  />
                  {allSeries.map(series => (
                    <Line
                      key={series}
                      type="monotone"
                      dataKey={series}
                      stroke={series === "local" ? "hsl(var(--primary))" : getColor(series)}
                      strokeWidth={2.5}
                      dot={false}
                      activeDot={{ r: 4 }}
                      name={series}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        );
      })()}


      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by store, email, UPI ID, or plan..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-background"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-[160px] bg-background">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
            <SelectItem value="synced">Synced</SelectItem>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setSortOrder(sortOrder === "desc" ? "asc" : "desc")}
          title={sortOrder === "desc" ? "Newest first" : "Oldest first"}
        >
          <ArrowUpDown className="w-4 h-4" />
        </Button>
      </div>

      {/* Transaction List */}
      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading transactions...</div>
      ) : filteredTransactions.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <CreditCard className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No transactions found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTransactions.map((t) => (
            <div
              key={t.id}
              className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-foreground truncate">{t.store_name}</h3>
                    {getStatusBadge(t.payment_status)}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{t.store_email}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {format(new Date(t.created_at), "dd MMM yyyy, hh:mm a")}
                    </span>
                    <span className="bg-muted px-2 py-0.5 rounded text-foreground font-medium">
                      {t.plan_type}
                    </span>
                    {t.type === "registration" && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0">Store Registration</Badge>
                    )}
                    {t.type === "synced" && t.product_slug && (
                      <SoftwareBadge slug={t.product_slug} />
                    )}
                    {t.upi_transaction_id && (
                      <span className="truncate max-w-[200px]">
                        {t.type === "synced" ? `Method: ${t.upi_transaction_id}` : `UPI: ${t.upi_transaction_id}`}
                      </span>
                    )}
                  </div>
                  {t.type === "subscription" && t.start_date && (
                    <div className="text-xs text-muted-foreground mt-1">
                      Period: {format(new Date(t.start_date), "dd MMM yyyy")}
                      {t.end_date ? ` → ${format(new Date(t.end_date), "dd MMM yyyy")}` : ""}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-foreground">₹{Number(t.amount).toLocaleString("en-IN")}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TransactionHistory;
