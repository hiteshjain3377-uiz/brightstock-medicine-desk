import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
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
import { ADDON_CATALOG } from "@/lib/subscription-plans";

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
  type: "subscription" | "registration" | "addon";
}


const TransactionHistory = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });

  useEffect(() => {
    fetchTransactions();

    const channel = supabase
      .channel("transaction-history-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_store_subscriptions" }, () => {
        fetchTransactions();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_store_registration_requests" }, () => {
        fetchTransactions();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "medico_store_addon_subscriptions" }, () => {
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
      { data: addons, error: addonError },
    ] = await Promise.all([
      supabase
        .from("medico_store_subscriptions")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("medico_store_registration_requests")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("medico_store_addon_subscriptions" as any)
        .select("*")
        .order("created_at", { ascending: false }),
    ]);

    if (subError) console.error("Error fetching subscriptions:", subError);
    if (regError) console.error("Error fetching registrations:", regError);
    if (addonError) console.error("Error fetching addons:", addonError);

    const subStoreIds = [...new Set([
      ...(subscriptions || []).map((s) => s.store_id),
      ...((addons as any[]) || []).map((a) => a.store_id),
    ].filter(Boolean))];

    const { data: stores } = subStoreIds.length > 0
      ? await supabase.from("medico_stores").select("id, name, email").in("id", subStoreIds)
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

    const addonTransactions: Transaction[] = ((addons as any[]) || []).map((a) => {
      const store = storeMap.get(a.store_id);
      const meta = ADDON_CATALOG.find((x) => x.key === a.addon_key);
      return {
        id: a.id,
        store_id: a.store_id,
        plan_type: meta?.name || a.addon_key,
        amount: Number(a.amount) || 0,
        payment_status: a.payment_status,
        upi_transaction_id: a.upi_transaction_id,
        start_date: a.start_date,
        end_date: a.end_date,
        created_at: a.created_at,
        store_name: store?.name || "Unknown Store",
        store_email: store?.email || "",
        type: "addon" as const,
      };
    });

    setTransactions([...subTransactions, ...regTransactions, ...addonTransactions]);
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

  const totalApprovedRevenue = filteredTransactions
    .filter((t) => isApproved(t.payment_status))
    .reduce((sum, t) => sum + t.amount, 0);

  const revenueByMonth = useMemo(() => {
    const map: Record<string, number> = {};
    filteredTransactions
      .filter((t) => isApproved(t.payment_status))
      .forEach((t) => {
        const key = format(new Date(t.created_at), "MMM yyyy");
        map[key] = (map[key] || 0) + t.amount;
      });
    return Object.entries(map)
      .map(([month, amount]) => ({ month, amount }))
      .slice(-6);
  }, [filteredTransactions]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Transaction History</h1>
          <p className="text-muted-foreground text-sm sm:text-base mt-1">All subscription and registration transactions</p>
        </div>
      </div>

      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card border rounded-xl p-4">
          <div className="text-sm text-muted-foreground">Total Revenue</div>
          <div className="text-2xl font-bold text-foreground">₹{totalApprovedRevenue.toLocaleString()}</div>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="text-sm text-muted-foreground">Total Transactions</div>
          <div className="text-2xl font-bold text-foreground">{filteredTransactions.length}</div>
        </div>
        <div className="bg-card border rounded-xl p-4">
          <div className="text-sm text-muted-foreground">Approved</div>
          <div className="text-2xl font-bold text-foreground">{filteredTransactions.filter((t) => isApproved(t.payment_status)).length}</div>
        </div>
      </div>

      {revenueByMonth.length > 0 && (
        <div className="bg-card border rounded-xl p-4">
          <h3 className="text-sm font-medium mb-3">Revenue Trend</h3>
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueByMonth}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} className="text-muted-foreground" />
                <YAxis tick={{ fontSize: 11 }} className="text-muted-foreground" />
                <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px', color: 'hsl(var(--foreground))' }} />
                <Line type="monotone" dataKey="amount" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 items-center">
        <div className="relative flex-1 min-w-[200px]">
          <Input placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="pl-8" />
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[130px]"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" size="sm" onClick={() => setSortOrder((o) => (o === "desc" ? "asc" : "desc"))}>
          <ArrowUpDown className="h-4 w-4 mr-1" /> {sortOrder === "desc" ? "Newest" : "Oldest"}
        </Button>
      </div>

      <div className="space-y-2">
        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Loading...</div>
        ) : filteredTransactions.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No transactions found</div>
        ) : (
          filteredTransactions.map((t) => (
            <div key={t.id} className="bg-card border rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Store className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="font-medium text-sm truncate">{t.store_name}</span>
                  <Badge variant="outline" className="text-[10px] shrink-0">{t.type === "registration" ? "Registration" : t.type === "addon" ? "Add-on" : "Subscription"}</Badge>
                </div>
                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2">
                  <Calendar className="w-3 h-3" />
                  {format(new Date(t.created_at), "MMM dd, yyyy")}
                  <span>•</span>
                  <span>{t.plan_type}</span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Badge className={isApproved(t.payment_status) ? "bg-green-500/20 text-green-600" : isRejected(t.payment_status) ? "bg-red-500/20 text-red-500" : "bg-yellow-500/20 text-yellow-600"}>
                  {t.payment_status}
                </Badge>
                <span className="font-bold text-foreground whitespace-nowrap">₹{t.amount.toLocaleString()}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default TransactionHistory;