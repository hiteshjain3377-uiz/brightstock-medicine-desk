import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { batchExpiryAlerts, BATCH_EXPIRY_ALERT_DAYS, type BatchAlert } from "@/lib/medicine-batches";
import { expiryLabel, formatExpiryDate } from "@/lib/inventory-expiry";

/** Admin notification for medicine batches expiring within 90 days or already expired. Refreshes every 5 minutes. */
export function ExpiryAlertsBell({ storeId, onOpenInventory }: { storeId: string; onOpenInventory: () => void }) {
  const [alerts, setAlerts] = useState<BatchAlert[]>([]);
  useEffect(() => {
    let alive = true;
    const load = async () => {
      const { data, error } = await (supabase.from("medico_catalog_items") as any).select("id, name, medicine_batches").eq("store_id", storeId);
      if (alive && !error) setAlerts(batchExpiryAlerts(data || []));
    };
    void load();
    const t = window.setInterval(load, 300_000);
    return () => { alive = false; window.clearInterval(t); };
  }, [storeId]);
  const expired = alerts.filter(a => a.days < 0).length;
  return <Popover><PopoverTrigger asChild>
    <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:bg-muted hover:text-foreground" aria-label="Expiry alerts" title="Expiry alerts">
      <CalendarClock className="h-5 w-5" />
      {alerts.length > 0 && <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-destructive text-destructive-foreground text-[10px] flex items-center justify-center px-1">{alerts.length}</span>}
    </Button>
  </PopoverTrigger><PopoverContent align="end" className="w-80 max-w-[calc(100vw-2rem)] p-0">
    <div className="p-3 border-b border-border">
      <h2 className="font-medium text-sm">Expiry alerts</h2>
      <p className="text-xs text-muted-foreground">{alerts.length ? `${expired} expired · ${alerts.length - expired} expiring within ${BATCH_EXPIRY_ALERT_DAYS} days` : `No batches expire within ${BATCH_EXPIRY_ALERT_DAYS} days.`}</p>
    </div>
    {alerts.length > 0 && <ul className="max-h-80 overflow-y-auto divide-y divide-border">
      {alerts.map((a, i) => <li key={`${a.itemId}-${i}`} className="p-3 text-sm">
        <p className="font-medium break-words">{a.name}</p>
        <p className="text-xs text-muted-foreground">Batch {a.batch_number} · {formatExpiryDate(a.expiry_date)} · Qty {a.qty}</p>
        <p className={`text-xs font-medium ${a.days < 0 ? "text-destructive" : "text-primary"}`}>{expiryLabel(a.expiry_date)}</p>
      </li>)}
    </ul>}
    {alerts.length > 0 && <div className="p-2 border-t border-border"><Button size="sm" variant="outline" className="w-full" onClick={onOpenInventory}>View in Inventory</Button></div>}
  </PopoverContent></Popover>;
}
