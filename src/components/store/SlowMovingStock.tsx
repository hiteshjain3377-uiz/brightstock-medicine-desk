import { useEffect, useMemo, useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { fetchPharmacyOrders, fetchManufacturerCatalog } from "@/lib/pharmacy-report-data";
import { slowMovingStock, type PharmacyItem, type PharmacyOrder } from "@/lib/pharmacy-reports";
import { formatStock, packagingFromRow } from "@/lib/medicine-packaging";

export function SlowMovingStock({ storeId, items }: { storeId: string; items: PharmacyItem[] }) {
  const [days, setDays] = useState<30 | 60 | 90>(30);
  const [orders, setOrders] = useState<PharmacyOrder[]>([]);
  const [catalog, setCatalog] = useState<PharmacyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [search, setSearch] = useState("");
  useEffect(() => {
    let active = true;
    const load = () => {
      setLoading(true); setFailed(false);
      Promise.all([fetchPharmacyOrders(storeId), fetchManufacturerCatalog(storeId)]).then(([rows, medicines]) => { if (active) { setOrders(rows); setCatalog(medicines); } })
        .catch(() => { if (active) setFailed(true); }).finally(() => { if (active) setLoading(false); });
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("online", load);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("online", load); };
  }, [storeId, retry]);
  const rows = useMemo(() => {
    const current = new Map(items.map(item => [item.id, item]));
    return slowMovingStock(catalog.map(item => ({ ...item, ...current.get(item.id) })), orders, days);
  }, [catalog, items, orders, days]);
  const visible = rows.filter(item => `${item.name} ${item.manufacturer ?? item.brand ?? ""} ${item.rack_location ?? ""}`.toLowerCase().includes(search.toLowerCase()));
  return <section className="space-y-4 min-w-0" aria-label="Dead / Slow-Moving Stock">
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
      <div><h3 className="text-lg font-semibold">Dead / Slow-Moving Stock</h3><p className="text-sm text-muted-foreground mt-1">No sales for {days}+ days · {loading || failed ? "—" : rows.length} medicines in stock</p></div>
      <Tabs value={String(days)} onValueChange={value => setDays(Number(value) as 30 | 60 | 90)} className="w-full min-w-0 sm:w-auto"><TabsList aria-label="No-sales period" className={PILL_TABS_LIST + " w-auto max-w-full"}>{[30, 60, 90].map(value => <TabsTrigger key={value} value={String(value)} className={PILL_TAB_TRIGGER}>{value} days</TabsTrigger>)}</TabsList></Tabs>
    </div>
    <div className="relative max-w-md"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search slow-moving medicines" placeholder="Search medicines, manufacturer or rack…" className="pl-9" value={search} onChange={event => setSearch(event.target.value)} /></div>
    {loading ? <p role="status" className="py-12 text-center text-muted-foreground">Loading sales history…</p>
      : failed ? <div className="py-8 space-y-3"><p className="text-sm text-destructive">Sales history is unavailable. Stock inactivity cannot be confirmed.</p><Button variant="outline" size="sm" onClick={() => setRetry(value => value + 1)}><RefreshCw className="h-4 w-4 mr-2" />Retry</Button></div>
      : <div className="border border-border rounded-lg overflow-hidden"><Table>
        <TableHeader><TableRow><TableHead>Medicine Name</TableHead><TableHead>Manufacturer</TableHead><TableHead>Rack</TableHead><TableHead>Stock</TableHead><TableHead>Last Sale</TableHead><TableHead className="text-right">Days Without Sales</TableHead></TableRow></TableHeader>
        <TableBody>{visible.map(item => <TableRow key={item.id}><TableCell className="font-medium min-w-44 whitespace-normal break-words">{item.name}</TableCell><TableCell>{item.manufacturer || item.brand || "—"}</TableCell><TableCell>{item.rack_location || "—"}</TableCell><TableCell className="whitespace-nowrap">{formatStock(Number(item.stock), packagingFromRow((item as any).packaging ?? item))}</TableCell><TableCell className="whitespace-nowrap">{item.lastSale ? new Date(item.lastSale).toLocaleDateString() : "Never sold"}</TableCell><TableCell className="text-right font-medium">{item.inactiveDays}</TableCell></TableRow>)}
          {visible.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-12 text-muted-foreground">{search ? "No matching medicines" : `No medicines unsold for ${days}+ days`}</TableCell></TableRow>}
        </TableBody>
      </Table></div>}
  </section>;
}