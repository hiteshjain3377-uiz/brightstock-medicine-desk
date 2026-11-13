import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Search, Store, Calendar, UserPlus, Loader2, Building, IndianRupee, Download } from "lucide-react";
import { format } from "date-fns";
import QuickDateFilter from "./QuickDateFilter";
import { exportSheetsToExcel } from "@/lib/excel";

interface StoreRecord {
  id: string;
  name: string;
  owner_name: string;
  email: string;
  status: string;
  created_at: string;
  contact_number: string | null;
  whatsapp_number: string | null;
  owner_contact_number: string | null;
  owner_whatsapp_number: string | null;
  owner_email: string | null;
  second_owner_name: string | null;
  second_owner_email: string | null;
  second_owner_contact_number: string | null;
  second_owner_whatsapp_number: string | null;
  source: "registration" | "admin";
}

const StoreDirectory = () => {
  const { toast } = useToast();
  const [stores, setStores] = useState<StoreRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [dateRange, setDateRange] = useState<{ from: Date | undefined; to: Date | undefined }>({ from: undefined, to: undefined });
  const [totalRevenue, setTotalRevenue] = useState(0);

  useEffect(() => {
    fetchStores();
    fetchRevenue();
  }, []);

  const fetchRevenue = async () => {
    const { data } = await supabase
      .from("medico_store_subscriptions")
      .select("amount, payment_status")
      .in("payment_status", ["completed", "paid"]);
    
    const revenue = (data || []).reduce((sum, s) => sum + (s.amount || 0), 0);
    setTotalRevenue(revenue);
  };

  const fetchStores = async () => {
    setLoading(true);

    const { data: allStores } = await supabase
      .from("medico_stores")
      .select("id, name, owner_name, email, status, created_at, contact_number, whatsapp_number, owner_email, owner_contact_number, owner_whatsapp_number, second_owner_name, second_owner_email, second_owner_contact_number, second_owner_whatsapp_number")
      .order("created_at", { ascending: false });

    const { data: registrations } = await supabase
      .from("medico_store_registration_requests")
      .select("created_store_id");

    const registeredStoreIds = new Set(
      (registrations || [])
        .filter((r) => r.created_store_id)
        .map((r) => r.created_store_id)
    );

    const enriched: StoreRecord[] = (allStores || []).map((s) => ({
      ...s,
      source: registeredStoreIds.has(s.id) ? "registration" : "admin",
    }));

    setStores(enriched);
    setLoading(false);
  };

  const filtered = stores.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.owner_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.email.toLowerCase().includes(searchQuery.toLowerCase());
    const storeDate = new Date(s.created_at);
    const matchesDate =
      (!dateRange.from || storeDate >= dateRange.from) &&
      (!dateRange.to || storeDate <= dateRange.to);
    return matchesSearch && matchesDate;
  });

  const totalStores = filtered.length;
  const fromRegistration = filtered.filter((s) => s.source === "registration").length;
  const fromAdmin = filtered.filter((s) => s.source === "admin").length;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-500/20 text-green-500 border-green-500/30">Active</Badge>;
      case "frozen":
        return <Badge className="bg-red-500/20 text-red-400 border-red-500/30">Frozen</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const getSourceBadge = (source: "registration" | "admin") => {
    if (source === "registration") {
      return (
        <Badge variant="outline" className="text-[11px] bg-blue-500/10 text-blue-500 border-blue-500/20">
          <UserPlus className="w-3 h-3 mr-1" />
          Create Store
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[11px] bg-amber-500/10 text-amber-600 border-amber-500/20">
        <Building className="w-3 h-3 mr-1" />
        Add Store
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">Store Management</h1>
          <p className="text-muted-foreground text-sm mt-1">Manage all stores and generate access codes</p>
        </div>
        <Button
          onClick={() => {
            const storeExportData = filtered.map(s => ({
              "Store Name": s.name, "Store Email": s.email,
              "Store Contact Number": maskPhoneNumber(s.contact_number), "Store WhatsApp Number": maskPhoneNumber(s.whatsapp_number),
              "Owner Name": s.owner_name, "Owner Email": s.owner_email ?? "",
              "Owner Contact Number": maskPhoneNumber(s.owner_contact_number), "Owner WhatsApp Number": maskPhoneNumber(s.owner_whatsapp_number),
              "Second Owner Name": s.second_owner_name ?? "", "Second Owner Email": s.second_owner_email ?? "",
              "Second Owner Contact": maskPhoneNumber(s.second_owner_contact_number), "Second Owner WhatsApp": maskPhoneNumber(s.second_owner_whatsapp_number),
              "Status": s.status, "Source": s.source === "registration" ? "Create Store" : "Add Store",
              "Created At": format(new Date(s.created_at), "dd MMM yyyy, hh:mm a"),
            }));
            exportSheetsToExcel([{
              name: "Store Directory",
              data: storeExportData,
              cols: Array(15).fill({ wch: 22 }),
            }], `store_directory_${format(new Date(), "ddMMyyyy_HHmm")}.xlsx`);
          }}
          variant="outline"
          className="gap-2 w-full sm:w-auto"
        >
          <Download className="h-4 w-4" /> Export Excel
        </Button>
      </div>

      {/* Quick Date Filter */}
      <div className="bg-card border border-border rounded-xl p-3">
        <QuickDateFilter onDateChange={setDateRange} />
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Store className="w-4 h-4 text-primary" />
            <span className="text-xs text-muted-foreground">Total Stores</span>
          </div>
          <p className="text-xl font-bold text-foreground">{totalStores}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <UserPlus className="w-4 h-4 text-blue-500" />
            <span className="text-xs text-muted-foreground">Via Create Store</span>
          </div>
          <p className="text-xl font-bold text-foreground">{fromRegistration}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Building className="w-4 h-4 text-amber-500" />
            <span className="text-xs text-muted-foreground">Via Add Store</span>
          </div>
          <p className="text-xl font-bold text-foreground">{fromAdmin}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <IndianRupee className="w-4 h-4 text-green-500" />
            <span className="text-xs text-muted-foreground">Total Revenue</span>
          </div>
          <p className="text-xl font-bold text-foreground">₹{totalRevenue.toLocaleString("en-IN")}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by store name, owner, or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10 bg-background"
          />
        </div>
      </div>

      {/* Store List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <Store className="w-12 h-12 mx-auto mb-3 opacity-30" />
          <p>No stores found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-foreground truncate">{s.name}</h3>
                        {getStatusBadge(s.status)}
                        {getSourceBadge(s.source)}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Owner: {s.owner_name} • {s.email}
                      </p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {format(new Date(s.created_at), "dd MMM yyyy, hh:mm a")}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default StoreDirectory;
