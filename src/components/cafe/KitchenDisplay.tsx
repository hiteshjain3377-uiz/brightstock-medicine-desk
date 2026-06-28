import { useState, useEffect } from "react";
import { 
  ChefHat, Clock, CheckCircle, AlertCircle, RefreshCw, 
  Utensils, Coffee, Truck, Timer, Play, Check
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format, differenceInMinutes } from "date-fns";

interface KitchenDisplayProps {
  storeId: string;
}

interface Order {
  id: string;
  order_number: string;
  order_type: string;
  status: string;
  created_at: string;
  special_instructions: string | null;
  token_number: number | null;
  cafe_tables?: { table_number: string } | null;
}

const formatToken = (n: number | null | undefined) =>
  n == null ? "" : `T-${String(n).padStart(3, "0")}`;

interface OrderItem {
  id: string;
  order_id: string;
  menu_item_id?: string | null;
  item_name: string;
  quantity: number;
  modifiers: any;
  special_instructions: string | null;
  status: string;
}

const normalizeKitchenText = (value: string | null | undefined) =>
  (value || "").trim().replace(/\s+/g, " ").toLowerCase();

const INVENTORY_CATEGORY_NAMES = new Set([
  "inventory",
  "raw material",
  "raw materials",
  "stock",
  "stocks",
  "supplies",
  "ingredients",
]);

const isInventoryOnlyMenuRow = (item: any, categoryName?: string) => {
  const normalizedCategory = normalizeKitchenText(categoryName);
  const description = normalizeKitchenText(item?.description);

  return (
    INVENTORY_CATEGORY_NAMES.has(normalizedCategory) ||
    description.includes("[expense:")
  );
};

export const KitchenDisplay = ({ storeId }: KitchenDisplayProps) => {
  const { toast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderItems, setOrderItems] = useState<Record<string, OrderItem[]>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    fetchOrders();
    
    // Realtime subscription
    const channel = supabase
      .channel('kitchen-orders-realtime')
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'menufy_orders',
        filter: `store_id=eq.${storeId}`
      }, () => {
        fetchOrders();
      })
      .on('postgres_changes', { 
        event: '*', 
        schema: 'public', 
        table: 'menufy_order_items'
      }, () => {
        fetchOrders();
      })
      .subscribe();

    // Update current time every minute for elapsed time
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 60000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(timer);
    };
  }, [storeId]);

  const fetchOrders = async () => {
    setIsLoading(true);
    // Use IST-based "today" window so orders placed late evening UTC don't drop off
    const now = new Date();
    const istNow = new Date(now.getTime() + (5.5 * 60 - now.getTimezoneOffset()) * 60000);
    const istDate = istNow.toISOString().split('T')[0];
    // Convert IST midnight back to UTC ISO for the query
    const sinceUtc = new Date(`${istDate}T00:00:00+05:30`).toISOString();

    // Fetch active kitchen orders (no embedded join — host FK may not exist)
    const { data: ordersData, error } = await supabase
      .from("menufy_orders")
      .select("*")
      .eq("store_id", storeId)
      .in("status", ["accepted", "kot_sent", "preparing", "ready"])
      .gte("created_at", sinceUtc)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("[KitchenDisplay] fetch orders failed", error);
      setIsLoading(false);
      return;
    }

    if (ordersData) {
      // Fetch related tables separately
      const tableIds = Array.from(new Set(ordersData.map((o: any) => o.table_id).filter(Boolean)));
      let tableMap: Record<string, string> = {};
      if (tableIds.length > 0) {
        const { data: tableRows } = await supabase
          .from("menufy_cafe_tables")
          .select("id, table_number")
          .in("id", tableIds);
        (tableRows || []).forEach((t: any) => { tableMap[t.id] = t.table_number; });
      }

      const enriched = ordersData.map((o: any) => ({
        ...o,
        cafe_tables: o.table_id && tableMap[o.table_id]
          ? { table_number: tableMap[o.table_id] }
          : null,
      }));
      const orderIds = ordersData.map((o: any) => o.id);
      let groupedItems: Record<string, OrderItem[]> = {};

      if (orderIds.length > 0) {
        const { data: itemsData } = await supabase
          .from("menufy_order_items")
          .select("*")
          .in("order_id", orderIds);

        if (itemsData && itemsData.length > 0) {
          // Filter out inventory-only rows, not every stock-tracked menu item.
          // Many real dishes also have stock tracking enabled; those must still
          // go to KDS. Inventory-only rows are detected by raw/inventory category
          // names or expense-backed descriptions created from stock purchases.
          const menuItemIds = Array.from(
            new Set(itemsData.map((i: any) => i.menu_item_id).filter(Boolean))
          );
          const inventoryItemIds = new Set<string>();
          if (menuItemIds.length > 0) {
            const { data: menuRows } = await supabase
              .from("menufy_menu_items")
              .select("id, category_id, description")
              .in("id", menuItemIds);

            const categoryIds = Array.from(new Set((menuRows || []).map((m: any) => m.category_id).filter(Boolean)));
            let categoryMap: Record<string, string> = {};
            if (categoryIds.length > 0) {
              const { data: categoryRows } = await supabase
                .from("menufy_menu_categories")
                .select("id, name")
                .in("id", categoryIds);
              (categoryRows || []).forEach((c: any) => { categoryMap[c.id] = c.name; });
            }

            (menuRows || []).forEach((m: any) => {
              if (isInventoryOnlyMenuRow(m, categoryMap[m.category_id])) {
                inventoryItemIds.add(m.id);
              }
            });
          }

          const kitchenItems = itemsData.filter(
            (i: any) => !i.menu_item_id || !inventoryItemIds.has(i.menu_item_id)
          );
          kitchenItems.forEach((item: any) => {
            if (!groupedItems[item.order_id]) groupedItems[item.order_id] = [];
            groupedItems[item.order_id].push(item);
          });
        }
      }

      // Single state update — hide orders with no kitchen items (prevents flicker).
      const visibleOrders = enriched.filter(
        (o: any) => (groupedItems[o.id]?.length || 0) > 0
      );
      setOrders(visibleOrders);
      setOrderItems(groupedItems);
    }
    setIsLoading(false);
  };

  const updateOrderStatus = async (orderId: string, newStatus: string) => {
    const { error } = await supabase
      .from("menufy_orders")
      .update({ status: newStatus })
      .eq("id", orderId);
    
    if (error) {
      toast({ title: "Error updating order", variant: "destructive" });
      return;
    }
    
    setOrders(orders.map(o => o.id === orderId ? { ...o, status: newStatus } : o));
    toast({ title: `Order marked as ${newStatus}` });
  };

  const updateItemStatus = async (itemId: string, orderId: string, newStatus: string) => {
    const { error } = await supabase
      .from("menufy_order_items")
      .update({ status: newStatus })
      .eq("id", itemId);
    
    if (error) {
      toast({ title: "Error updating item", variant: "destructive" });
      return;
    }
    
    // Update local state
    setOrderItems(prev => ({
      ...prev,
      [orderId]: prev[orderId]?.map(item => 
        item.id === itemId ? { ...item, status: newStatus } : item
      ) || []
    }));

    // Check if all items are completed, then mark order as ready
    const currentItems = orderItems[orderId] || [];
    const allCompleted = currentItems.every(item => 
      item.id === itemId ? newStatus === "completed" : item.status === "completed"
    );
    
    if (allCompleted) {
      updateOrderStatus(orderId, "ready");
    }
  };

  const getOrderTypeIcon = (type: string) => {
    switch (type) {
      case "dine_in": return <Utensils className="w-4 h-4" />;
      case "takeaway": return <Coffee className="w-4 h-4" />;
      case "delivery": return <Truck className="w-4 h-4" />;
      default: return null;
    }
  };

  const getElapsedTime = (createdAt: string) => {
    const minutes = differenceInMinutes(currentTime, new Date(createdAt));
    if (minutes < 60) return `${minutes}m`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  };

  const getElapsedColor = (createdAt: string) => {
    const minutes = differenceInMinutes(currentTime, new Date(createdAt));
    if (minutes <= 10) return "text-green-500";
    if (minutes <= 20) return "text-yellow-500";
    return "text-red-500";
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "accepted":
      case "kot_sent":
        return <Badge className="bg-orange-subtle text-orange-subtle-foreground border-orange-subtle">NEW</Badge>;
      case "preparing":
        return <Badge className="bg-blue-subtle text-blue-subtle-foreground border-blue-subtle">PREPARING</Badge>;
      case "ready":
        return <Badge className="bg-green-500 text-white border-green-600">READY</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getItemStatusStyle = (status: string) => {
    switch (status) {
      case "completed":
        return "line-through text-muted-foreground bg-green-subtle/50";
      case "preparing":
        return "bg-blue-subtle/50 border-blue-subtle";
      default:
        return "bg-card";
    }
  };

  // Group orders by status
  const newOrders = orders.filter(o => o.status === "accepted" || o.status === "kot_sent");
  const preparingOrders = orders.filter(o => o.status === "preparing");
  const readyOrders = orders.filter(o => o.status === "ready");

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Header - Mobile Optimized */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold">
            Kitchen Display
          </h2>
          <p className="text-xs md:text-sm text-muted-foreground">Real-time order tracking</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Current Time</p>
            <p className="text-lg md:text-xl font-mono font-bold">{format(currentTime, 'HH:mm')}</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchOrders} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="ml-1.5 hidden sm:inline">Refresh</span>
          </Button>
        </div>
      </div>

      {/* Stats Bar - Mobile Optimized */}
      <div className="grid grid-cols-3 gap-2 md:gap-4">
        <Card className="bg-orange-subtle/50 border-orange-subtle">
          <CardContent className="py-2 md:py-4 px-2 md:px-4">
            <div className="flex flex-col md:flex-row items-center md:justify-between gap-1">
              <div className="text-center md:text-left">
                <p className="text-[10px] md:text-sm text-orange-subtle-foreground">New</p>
                <p className="text-xl md:text-3xl font-bold text-orange-subtle-foreground">{newOrders.length}</p>
              </div>
              <AlertCircle className="w-5 h-5 md:w-8 md:h-8 text-orange-subtle-foreground hidden md:block" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-blue-subtle/50 border-blue-subtle">
          <CardContent className="py-2 md:py-4 px-2 md:px-4">
            <div className="flex flex-col md:flex-row items-center md:justify-between gap-1">
              <div className="text-center md:text-left">
                <p className="text-[10px] md:text-sm text-blue-subtle-foreground">Preparing</p>
                <p className="text-xl md:text-3xl font-bold text-blue-subtle-foreground">{preparingOrders.length}</p>
              </div>
              <Timer className="w-5 h-5 md:w-8 md:h-8 text-blue-subtle-foreground hidden md:block" />
            </div>
          </CardContent>
        </Card>
        <Card className="bg-green-subtle/50 border-green-subtle">
          <CardContent className="py-2 md:py-4 px-2 md:px-4">
            <div className="flex flex-col md:flex-row items-center md:justify-between gap-1">
              <div className="text-center md:text-left">
                <p className="text-[10px] md:text-sm text-green-subtle-foreground">Ready</p>
                <p className="text-xl md:text-3xl font-bold text-green-subtle-foreground">{readyOrders.length}</p>
              </div>
              <CheckCircle className="w-5 h-5 md:w-8 md:h-8 text-green-subtle-foreground hidden md:block" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Orders Grid - Mobile Optimized */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
        {orders.length === 0 ? (
          <div className="col-span-full text-center py-8 md:py-12 text-muted-foreground">
            <ChefHat className="w-10 h-10 md:w-12 md:h-12 mx-auto mb-3 md:mb-4 opacity-50" />
            <p className="text-sm md:text-base">No active orders in kitchen</p>
          </div>
        ) : (
          orders.map(order => {
            const items = orderItems[order.id] || [];
            const completedItems = items.filter(i => i.status === "completed").length;
            
            return (
              <Card
                key={order.id}
                className={`relative overflow-hidden ${
                  order.status === "accepted" || order.status === "kot_sent" ? "border-orange-subtle animate-pulse" :
                  order.status === "preparing" ? "border-blue-subtle" :
                  "ring-2 ring-green-500 border-green-500 shadow-lg shadow-green-500/20"
                }`}
              >
                {/* Token band — most important visual */}
                {order.token_number != null && (
                  <div className={`flex items-center justify-between px-3 md:px-6 py-1.5 ${
                    order.status === "ready" ? "bg-green-500 text-white" : "bg-primary text-primary-foreground"
                  }`}>
                    <span className="text-[10px] md:text-xs uppercase tracking-wider opacity-90">Token</span>
                    <span className="font-mono font-extrabold text-xl md:text-3xl leading-none">
                      {formatToken(order.token_number)}
                    </span>
                  </div>
                )}

                {/* Order Header - Mobile Optimized */}
                <CardHeader className="pb-2 px-3 md:px-6 pt-3 md:pt-6">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="flex items-center gap-1.5 md:gap-2">
                        {getOrderTypeIcon(order.order_type)}
                        <CardTitle className="font-mono text-base md:text-lg">{order.order_number}</CardTitle>
                      </div>
                      {order.cafe_tables?.table_number && (
                        <Badge variant="outline" className="mt-1 text-[10px] md:text-xs">
                          Table {order.cafe_tables.table_number}
                        </Badge>
                      )}
                    </div>
                    <div className="text-right">
                      {getStatusBadge(order.status)}
                      <div className={`flex items-center gap-1 mt-1 text-xs md:text-sm font-mono ${getElapsedColor(order.created_at)}`}>
                        <Clock className="w-3 h-3" />
                        {getElapsedTime(order.created_at)}
                      </div>
                    </div>
                  </div>
                </CardHeader>

                {/* Order Items - Mobile Optimized */}
                <CardContent className="space-y-2 px-3 md:px-6 pb-3 md:pb-6">
                  <div className="text-[10px] md:text-xs text-muted-foreground mb-2">
                    {completedItems}/{items.length} items completed
                  </div>
                  
                  {items.map(item => (
                    <div 
                      key={item.id}
                      className={`p-2 rounded-lg border flex items-center justify-between gap-2 ${getItemStatusStyle(item.status)}`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 md:gap-2">
                          <span className="font-bold text-primary text-sm md:text-base">{item.quantity}x</span>
                          <span className={`text-sm md:text-base truncate ${item.status === "completed" ? "line-through" : ""}`}>
                            {item.item_name}
                          </span>
                        </div>
                        {item.modifiers && Object.keys(item.modifiers).length > 0 && (
                          <p className="text-[10px] md:text-xs text-muted-foreground ml-5 md:ml-6 truncate">
                            {Array.isArray(item.modifiers) 
                              ? item.modifiers.map((m: any) => m.name).join(", ")
                              : JSON.stringify(item.modifiers)
                            }
                          </p>
                        )}
                        {item.special_instructions && (
                          <p className="text-[10px] md:text-xs text-yellow-500 ml-5 md:ml-6 truncate">
                            Note: {item.special_instructions}
                          </p>
                        )}
                      </div>
                      {item.status !== "completed" && (
                        <Button
                          size="sm"
                          variant={item.status === "preparing" ? "default" : "outline"}
                          className="h-8 w-8 p-0 shrink-0"
                          onClick={() => updateItemStatus(
                            item.id, 
                            order.id, 
                            item.status === "pending" ? "preparing" : "completed"
                          )}
                        >
                          {item.status === "pending" ? (
                            <Play className="w-3.5 h-3.5" />
                          ) : (
                            <Check className="w-3.5 h-3.5" />
                          )}
                        </Button>
                      )}
                      {item.status === "completed" && (
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      )}
                    </div>
                  ))}

                  {order.special_instructions && (
                    <div className="p-2 bg-yellow-500/10 rounded-lg text-xs md:text-sm">
                      <span className="font-medium text-yellow-500">Order Note:</span>{" "}
                      {order.special_instructions}
                    </div>
                  )}

                  {/* Action Buttons - Mobile Optimized */}
                  <div className="flex gap-2 pt-2">
                    {(order.status === "accepted" || order.status === "kot_sent") && (
                      <Button 
                        className="flex-1 bg-blue-500 hover:bg-blue-600 h-9 md:h-10 text-xs md:text-sm"
                        onClick={() => updateOrderStatus(order.id, "preparing")}
                      >
                        <Play className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1" />
                        Start
                      </Button>
                    )}
                    {order.status === "preparing" && (
                      <Button 
                        className="flex-1 bg-green-500 hover:bg-green-600 h-9 md:h-10 text-xs md:text-sm"
                        onClick={() => updateOrderStatus(order.id, "ready")}
                      >
                        <CheckCircle className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1" />
                        Ready
                      </Button>
                    )}
                    {order.status === "ready" && (
                      <Button 
                        className="flex-1 h-9 md:h-10 text-xs md:text-sm"
                        variant="outline"
                        onClick={() => updateOrderStatus(order.id, "served")}
                      >
                        <Check className="w-3.5 h-3.5 md:w-4 md:h-4 mr-1" />
                        Served
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

export default KitchenDisplay;
