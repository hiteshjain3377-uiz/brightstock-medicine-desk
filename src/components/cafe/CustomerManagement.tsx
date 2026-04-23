import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Users, Phone, ShoppingCart, RefreshCcw, Stamp, MessageCircle } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { getCurrencyIcon } from "@/lib/currency-icons";
import { maskPhoneNumber } from "@/lib/phone-mask";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCurrency } from "@/hooks/useCurrency";

interface Customer {
  name: string;
  phone: string;
  total_orders: number;
  total_spent: number;
  stamps: number;
}

interface CustomerManagementProps {
  storeId: string;
}

export const CustomerManagement = ({ storeId }: CustomerManagementProps) => {
  const cs = useCurrency(storeId);
  const CurrencyIcon = getCurrencyIcon(cs);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [storeName, setStoreName] = useState<string>("");
  const [stampsRequired, setStampsRequired] = useState<number>(10);
  const [rewardLabel, setRewardLabel] = useState<string>("");

  useEffect(() => {
    fetchCustomers();
    fetchStoreMeta();
  }, [storeId]);

  const fetchStoreMeta = async () => {
    try {
      const [storeRes, settingsRes] = await Promise.all([
        supabase.from("stores").select("name").eq("id", storeId).maybeSingle(),
        supabase
          .from("stamp_settings")
          .select("stamps_required, reward_type, reward_value, reward_label, reward_max_discount")
          .eq("store_id", storeId)
          .maybeSingle(),
      ]);
      if (storeRes.data?.name) setStoreName(storeRes.data.name);
      if (settingsRes.data) {
        setStampsRequired(Number(settingsRes.data.stamps_required) || 10);
        const s: any = settingsRes.data;
        let label = s.reward_label || "";
        if (!label) {
          if (s.reward_type === "percentage") label = `${s.reward_value}% off`;
          else if (s.reward_type === "flat") label = `flat discount`;
          else if (s.reward_type === "free_item") label = `a free item`;
        }
        setRewardLabel(label);
      }
    } catch (e) {
      console.error("Error fetching store meta:", e);
    }
  };

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      // Aggregate customer data from orders + stamps in parallel
      const [ordersRes, stampsRes] = await Promise.all([
        supabase
          .from("orders")
          .select("customer_name, customer_phone, total_amount, payment_status")
          .eq("store_id", storeId)
          .not("customer_phone", "is", null)
          .neq("customer_phone", ""),
        supabase
          .from("customer_stamps")
          .select("customer_phone, stamps")
          .eq("store_id", storeId),
      ]);

      if (ordersRes.error) throw ordersRes.error;
      if (stampsRes.error) throw stampsRes.error;

      const stampsMap = new Map<string, number>();
      (stampsRes.data || []).forEach((s) => {
        if (s.customer_phone) stampsMap.set(s.customer_phone, Number(s.stamps) || 0);
      });

      // Group by phone number
      const customerMap = new Map<string, Customer>();
      (ordersRes.data || []).forEach((order) => {
        if (!order.customer_phone) return;
        const phone = order.customer_phone;
        const existing = customerMap.get(phone);
        if (existing) {
          existing.total_orders += 1;
          existing.total_spent += order.payment_status === "paid" ? Number(order.total_amount) : 0;
          // Use most recent name
          if (order.customer_name) existing.name = order.customer_name;
        } else {
          customerMap.set(phone, {
            name: order.customer_name || "Unknown",
            phone,
            total_orders: 1,
            total_spent: order.payment_status === "paid" ? Number(order.total_amount) : 0,
            stamps: stampsMap.get(phone) || 0,
          });
        }
      });

      // Apply latest stamps for existing entries (in case stamp customer wasn't first added)
      customerMap.forEach((c, phone) => {
        c.stamps = stampsMap.get(phone) || 0;
      });

      const sorted = Array.from(customerMap.values()).sort((a, b) => b.total_spent - a.total_spent);
      setCustomers(sorted);
    } catch (error) {
      console.error("Error fetching customers:", error);
    } finally {
      setLoading(false);
    }
  };

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.phone.includes(searchQuery)
  );

  const sendStampReminder = (c: Customer) => {
    const phone = c.phone.replace(/[^0-9]/g, "");
    if (!phone) {
      toast({ title: "No phone number", description: "Cannot send reminder.", variant: "destructive" });
      return;
    }
    const fullPhone = phone.startsWith("91") ? phone : `91${phone}`;
    const remaining = Math.max(stampsRequired - c.stamps, 0);
    const brand = storeName || "us";
    const rewardText = rewardLabel ? ` and unlock *${rewardLabel}* 🎁` : "";

    let message = "";
    if (c.stamps <= 0) {
      message =
        `Hey ${c.name} 👋,\n\n` +
        `It's been a while! 💛 Visit *${brand}* and start earning stamps on your next order.\n` +
        `Collect *${stampsRequired} stamps*${rewardText}.\n\n` +
        `⏳ Hurry up — your reward is waiting! ✨`;
    } else if (remaining === 0) {
      message =
        `Hey ${c.name} 🎉,\n\n` +
        `You've earned *${c.stamps}/${stampsRequired} stamps* at *${brand}*!\n` +
        `Your reward${rewardText ? ` (${rewardLabel})` : ""} is ready to claim 🎁\n\n` +
        `⏳ Hurry up and visit us before it expires! ✨`;
    } else {
      message =
        `Hey ${c.name} 👋,\n\n` +
        `You're at *${c.stamps}/${stampsRequired} stamps* at *${brand}*! 🌟\n` +
        `Just *${remaining} more ${remaining === 1 ? "stamp" : "stamps"}* to go${rewardText}.\n\n` +
        `⏳ Hurry up — visit us soon and complete your card! 🚀`;
    }

    window.location.href = `whatsapp://send?phone=${fullPhone}&text=${encodeURIComponent(message)}`;
    toast({ title: "Opening WhatsApp", description: `Reminder ready for ${c.name}` });
  };

  const totalCustomers = customers.length;
  const repeatCustomers = customers.filter((c) => c.total_orders > 1).length;
  const totalRevenue = customers.reduce((sum, c) => sum + c.total_spent, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Customers</h2>
          <p className="text-muted-foreground">Customer data from orders</p>
        </div>
        <Button variant="outline" size="sm" onClick={fetchCustomers}>
          <RefreshCcw className="w-4 h-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <Users className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{totalCustomers}</p>
                <p className="text-xs text-muted-foreground">Total Customers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <RefreshCcw className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{repeatCustomers}</p>
                <p className="text-xs text-muted-foreground">Repeat Customers</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                <CurrencyIcon className="w-5 h-5 text-primary" />
              </div>
              <div>
                <p className="text-2xl font-bold">{cs}{totalRevenue.toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">Total Revenue</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-12 text-muted-foreground">
              <Users className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p>No customers found</p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Customer Name</TableHead>
                  <TableHead>Phone Number</TableHead>
                  <TableHead className="text-center">Orders</TableHead>
                  <TableHead className="text-center">Stamps</TableHead>
                  <TableHead className="text-right">Total Spent</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                  <TableHead className="text-center">Reminder</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((customer) => (
                  <TableRow key={customer.phone}>
                    <TableCell className="font-medium">{customer.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-muted-foreground" />
                        +91 {customer.phone}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{customer.total_orders}</TableCell>
                    <TableCell className="text-center">
                      <div className="inline-flex items-center gap-1">
                        <Stamp className="w-3 h-3 text-primary" />
                        <span className="font-medium">{customer.stamps}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-medium">{cs}{customer.total_spent.toLocaleString()}</TableCell>
                    <TableCell className="text-center">
                      {customer.total_orders > 1 ? (
                        <Badge className="bg-primary/10 text-primary border-0">Repeat</Badge>
                      ) : (
                        <Badge variant="secondary">New</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1.5 border-emerald-500/30 text-emerald-600 hover:bg-emerald-500/10 hover:text-emerald-600 dark:text-emerald-400"
                        onClick={() => sendStampReminder(customer)}
                        title="Send WhatsApp stamp reminder"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Remind</span>
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
