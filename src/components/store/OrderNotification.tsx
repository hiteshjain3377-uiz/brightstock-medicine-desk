import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { Bell, X, Clock, CalendarDays } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useCurrency } from "@/hooks/useCurrency";

interface Order {
  id: string;
  order_number: string;
  customer_name: string | null;
  order_type: string;
  total_amount: number;
  created_at: string;
  online_platform: string | null;
  status: string;
}

interface Reservation {
  id: string;
  customer_name: string | null;
  customer_phone?: string | null;
  party_size: number;
  reservation_date: string;
  reservation_time: string;
  created_at: string;
  status?: string;
}

type NotificationItem =
  | { type: "order"; data: Order }
  | { type: "reservation"; data: Reservation };

interface OrderNotificationProps {
  storeId: string;
  onNavigateToOrders?: () => void;
  onNavigateToReservations?: () => void;
}

const requestNotificationPermission = async () => {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
};

const sendBrowserNotification = (title: string, body: string) => {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    const notif = new Notification(title, {
      body,
      icon: "/icons/favicon.png",
      tag: `${title}-${Date.now()}`,
    });
    setTimeout(() => notif.close(), 8000);
  } catch {
    // Silent fail
  }
};

export const OrderNotification = ({ storeId, onNavigateToOrders, onNavigateToReservations }: OrderNotificationProps) => {
  const cs = useCurrency(storeId);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isVisible, setIsVisible] = useState(false);
  const processedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    requestNotificationPermission();
  }, []);

  const playSound = useCallback((freq1 = 800, freq2 = 1000) => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq1;
      osc.type = "sine";
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.5);
      setTimeout(() => {
        const o2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        o2.connect(g2);
        g2.connect(ctx.destination);
        o2.frequency.value = freq2;
        o2.type = "sine";
        g2.gain.setValueAtTime(0.3, ctx.currentTime);
        g2.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        o2.start(ctx.currentTime);
        o2.stop(ctx.currentTime + 0.5);
      }, 200);
    } catch {
      // silent
    }
  }, []);

  const handleNewOrder = useCallback((order: Order) => {
    if (processedIdsRef.current.has(order.id)) return;
    processedIdsRef.current.add(order.id);
    setNotifications(prev => [{ type: "order", data: order }, ...prev.slice(0, 4)]);
    setIsVisible(true);
    playSound(800, 1000);
    sendBrowserNotification(
      `🛒 New Order #${order.order_number}`,
      `${order.order_type.replace("_", " ")} — ${cs}${order.total_amount.toLocaleString()}${order.customer_name ? ` from ${order.customer_name}` : ""}`
    );
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => !(n.type === "order" && n.data.id === order.id)));
    }, 10000);
  }, [playSound, cs]);

  const handleNewReservation = useCallback((res: Reservation) => {
    if (processedIdsRef.current.has(res.id)) return;
    processedIdsRef.current.add(res.id);
    setNotifications(prev => [{ type: "reservation", data: res }, ...prev.slice(0, 4)]);
    setIsVisible(true);
    playSound(660, 880);
    sendBrowserNotification(
      `📅 New Reservation`,
      `${res.customer_name || "Guest"} — ${res.party_size} guest(s) on ${res.reservation_date} at ${res.reservation_time}`
    );
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => !(n.type === "reservation" && n.data.id === res.id)));
    }, 10000);
  }, [playSound]);

  const dismissNotification = (id: string) => {
    setNotifications(prev => prev.filter(n => n.data.id !== id));
  };

  const dismissAll = () => {
    setNotifications([]);
    setIsVisible(false);
  };

  useEffect(() => {
    if (!storeId) return;

    const orderChannel = supabase
      .channel(`new-orders-${storeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "medico_orders", filter: `store_id=eq.${storeId}` }, (payload) => {
        const newOrder = payload.new as Order;
        if (newOrder.status === "pending") handleNewOrder(newOrder);
      })
      .subscribe();

    const reservationChannel = supabase
      .channel(`new-reservations-${storeId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "medico_table_reservations", filter: `store_id=eq.${storeId}` }, (payload) => {
        handleNewReservation(payload.new as Reservation);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(orderChannel);
      supabase.removeChannel(reservationChannel);
    };
  }, [storeId, handleNewOrder, handleNewReservation]);

  useEffect(() => {
    if (notifications.length === 0) setIsVisible(false);
  }, [notifications]);

  if (!isVisible || notifications.length === 0) return null;

  const getOrderTypeBadge = (orderType: string, platform?: string | null) => {
    if (platform) {
      const colors: Record<string, string> = {
        amazon: "bg-red-500/20 text-red-600 border-red-500/30",
        flipkart: "bg-orange-500/20 text-orange-600 border-orange-500/30",
      };
      return <Badge className={cn("text-xs", colors[platform.toLowerCase()] || "bg-purple-500/20 text-purple-600")}>{platform}</Badge>;
    }
    const colors: Record<string, string> = {
      dine_in: "bg-blue-500/20 text-blue-600 border-blue-500/30",
      takeaway: "bg-amber-500/20 text-amber-600 border-amber-500/30",
      delivery: "bg-green-500/20 text-green-600 border-green-500/30",
    };
    return <Badge className={cn("text-xs", colors[orderType] || "bg-muted")}>{orderType.replace("_", " ")}</Badge>;
  };

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full animate-in slide-in-from-top-2 duration-300">
      {notifications.length > 1 && (
        <div className="flex justify-end px-1">
          <Button variant="ghost" size="sm" onClick={dismissAll} className="text-xs text-muted-foreground hover:text-foreground h-6">
            Dismiss all
          </Button>
        </div>
      )}

      {notifications.map((notif, index) => (
        <div
          key={notif.data.id}
          className={cn(
            "bg-card border border-border rounded-lg shadow-lg p-4 cursor-pointer hover:bg-muted/50 transition-all",
            "animate-in slide-in-from-right duration-300",
            index > 0 && "opacity-90"
          )}
          style={{ animationDelay: `${index * 50}ms` }}
          onClick={() => {
            dismissNotification(notif.data.id);
            if (notif.type === "order") onNavigateToOrders?.();
            else onNavigateToReservations?.();
          }}
        >
          {notif.type === "order" ? (
            <>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Bell className="w-5 h-5 text-primary animate-pulse" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm">New Order!</h4>
                    <button onClick={(e) => { e.stopPropagation(); dismissNotification(notif.data.id); }} className="text-muted-foreground hover:text-foreground p-1 rounded">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-mono text-sm font-bold text-primary">{notif.data.order_number}</span>
                    {getOrderTypeBadge(notif.data.order_type, notif.data.online_platform)}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {format(new Date(notif.data.created_at), "h:mm a")}
                    </div>
                    <span className="font-bold text-primary">{cs}{notif.data.total_amount.toLocaleString()}</span>
                  </div>
                  {notif.data.customer_name && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">{notif.data.customer_name}</p>
                  )}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-border">
                <p className="text-xs text-center text-muted-foreground">
                  Click to view order details
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <CalendarDays className="w-5 h-5 text-primary animate-pulse" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-sm">New Reservation!</h4>
                    <button onClick={(e) => { e.stopPropagation(); dismissNotification(notif.data.id); }} className="text-muted-foreground hover:text-foreground p-1 rounded">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-sm font-semibold">{notif.data.customer_name || "Guest"}</span>
                    <Badge className="text-xs bg-blue-500/20 text-blue-600 border-blue-500/30">
                      {notif.data.party_size} {notif.data.party_size === 1 ? "guest" : "guests"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      {notif.data.reservation_date} • {notif.data.reservation_time}
                    </div>
                  </div>
                  {notif.data.customer_phone && (
                    <p className="text-xs text-muted-foreground mt-1 truncate">{notif.data.customer_phone}</p>
                  )}
                </div>
              </div>
              <div className="mt-3 pt-2 border-t border-border">
                <p className="text-xs text-center text-muted-foreground">
                  Click to view reservation
                </p>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
};
