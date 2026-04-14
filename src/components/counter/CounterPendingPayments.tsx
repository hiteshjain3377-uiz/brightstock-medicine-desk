import { useState, useEffect } from "react";
import { Wallet, Smartphone, CreditCard, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { format } from "date-fns";
import { useCurrency } from "@/contexts/CurrencyContext";

interface CounterPendingPaymentsProps {
  storeId: string;
  counterName: string;
}

export const CounterPendingPayments = ({ storeId, counterName }: CounterPendingPaymentsProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  const { toast } = useToast();
  const today = new Date().toISOString().split("T")[0];
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);

  useEffect(() => {
    fetchPendingPayments();

    const channel = supabase
      .channel(`counter-pending-${counterName}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `store_id=eq.${storeId}`
      }, () => {
        fetchPendingPayments();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [storeId, counterName]);

  const fetchPendingPayments = async () => {
    const { data } = await supabase
      .from("orders")
      .select("*")
      .eq("store_id", storeId)
      .gte("created_at", `${today}T00:00:00`)
      .in("status", ["pending", "accepted", "preparing", "ready", "served", "completed"])
      .neq("payment_status", "paid")
      .order("created_at", { ascending: false });
    const filtered = (data || []).filter(o => !o.counter_name || o.counter_name === counterName);
    setPendingOrders(filtered);
  };

  const handlePayment = async (orderId: string, method: string) => {
    const { error } = await supabase
      .from("orders")
      .update({ payment_method: method, payment_status: "paid", counter_name: counterName })
      .eq("id", orderId);
    if (error) {
      toast({ title: "Error updating payment", variant: "destructive" });
    } else {
      toast({ title: `Payment recorded as ${method}` });
    }
  };

  if (pendingOrders.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <Clock className="w-12 h-12 text-muted-foreground/40 mb-3" />
        <p className="text-lg font-medium text-muted-foreground">No pending payments</p>
        <p className="text-sm text-muted-foreground/70">All orders have been paid</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Badge className="bg-orange-500/20 text-orange-500 border-orange-500/30">
            {pendingOrders.length} pending
          </Badge>
        </div>
        <p className="text-sm font-medium">
          Total: {currencySymbol}{pendingOrders.reduce((sum, o) => sum + (o.total_amount || 0), 0).toLocaleString()}
        </p>
      </div>

      {pendingOrders.map(order => (
        <Card key={order.id}>
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">{order.order_number}</span>
                <Badge variant="outline" className="text-xs">{order.order_type?.replace("_", " ")}</Badge>
              </div>
              <span className="text-xs text-muted-foreground">{format(new Date(order.created_at), "h:mm a")}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold">{currencySymbol}{(order.total_amount || 0).toLocaleString()}</span>
              <div className="flex gap-1">
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "cash")}>
                  <Wallet className="w-3 h-3 mr-1" /> Cash
                </Button>
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "upi")}>
                  <Smartphone className="w-3 h-3 mr-1" /> UPI
                </Button>
                <Button size="sm" variant="outline" onClick={() => handlePayment(order.id, "card")}>
                  <CreditCard className="w-3 h-3 mr-1" /> Card
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
