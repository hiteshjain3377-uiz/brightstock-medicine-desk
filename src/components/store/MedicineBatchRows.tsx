import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableHeader, TableHead, TableRow, TableBody, TableCell } from "@/components/ui/table";
import { Plus } from "lucide-react";
import { batchesFromRow, isActiveBatch } from "@/lib/medicine-batches";
import { formatExpiryDate, daysUntilExpiry } from "@/lib/inventory-expiry";
export function MedicineBatchRows({ item, currency, onAdd }: { item: Record<string, any>; currency: string; onAdd: () => void }) {
  const batches = batchesFromRow(item);
  return <div className="space-y-2"><div className="flex justify-between items-center"><h4 className="font-medium">Batches · {item.name}</h4><Button variant="outline" size="sm" onClick={onAdd}><Plus className="h-4 w-4 mr-1" />Add Stock</Button></div><div className="overflow-x-auto"><Table><TableHeader><TableRow>{["Batch", "MFG", "Expiry", "Base units", "MRP", "Purchase Rate", "Supplier", "Status"].map(v => <TableHead key={v}>{v}</TableHead>)}</TableRow></TableHeader><TableBody>{batches.map(b => {
    const expired = (daysUntilExpiry(b.expiry_date) ?? 0) < 0;
    const status = b.qty === 0 ? "Depleted" : expired ? "Expired" : !isActiveBatch(b) ? "Quarantined / written off" : "Active";
    return <TableRow key={b.id}><TableCell>{b.batch_number}</TableCell><TableCell>{formatExpiryDate(b.manufacture_date)}</TableCell><TableCell>{formatExpiryDate(b.expiry_date)}</TableCell><TableCell>{b.qty}</TableCell><TableCell>{currency}{b.mrp ?? item.price} / {b.price_units ?? item.packaging?.units_per_pack ?? 1} units{b.mrp == null && <span className="block text-xs text-muted-foreground">Legacy price fallback</span>}</TableCell><TableCell>{b.purchase_rate == null ? "—" : `${currency}${b.purchase_rate}`}</TableCell><TableCell>{b.supplier || "—"}</TableCell><TableCell><Badge variant={expired || !isActiveBatch(b) ? "destructive" : "secondary"}>{status}</Badge></TableCell></TableRow>;
  })}</TableBody></Table></div></div>;
}