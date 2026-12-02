import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, Download, PackageCheck, PackageX, Pencil, Plus, Search, Trash2, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { exportSheetsToExcel } from "@/lib/excel";
import { ExpensesAddItem } from "@/components/local/ExpensesAddItem";
import {
  STOCK_CATEGORIES,
  STOCK_STATUS_OPTIONS,
  deleteStockItem,
  filterStockItems,
  formatINR,
  formatStockLabel,
  listStockItems,
  saveStockItem,
  stockStatus,
  stockTotals,
  todayISO,
  type StockFilter,
  type StockItem,
} from "@/lib/local-expenses";

export function ExpensesStockItems({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [items, setItems] = useState<StockItem[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState<StockFilter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StockItem | null>(null);

  const refresh = async () => {
    setItems(await listStockItems(storeId));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const visible = useMemo(() => filterStockItems(items, { search, category, status }), [items, search, category, status]);
  const visibleTotals = useMemo(() => stockTotals(visible), [visible]);
  const overall = useMemo(() => stockTotals(items), [items]);
  const alertItems = useMemo(() => items.filter((it) => stockStatus(it) !== "in"), [items]);

  const statCards: { label: string; value: number; icon: LucideIcon }[] = [
    { label: "Total Items", value: overall.count, icon: Boxes },
    { label: "In Stock", value: overall.inStock, icon: PackageCheck },
    { label: "Low Stock", value: overall.low, icon: AlertTriangle },
    { label: "Out of Stock", value: overall.out, icon: PackageX },
  ];

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (it: StockItem) => {
    setEditing(it);
    setFormOpen(true);
  };

  const toggleAvailable = async (it: StockItem, value: boolean) => {
    try {
      await saveStockItem(storeId, { ...it, is_available: value }, it.id);
      await refresh();
    } catch (err) {
      toast({ title: "Could not update item", description: String(err), variant: "destructive" });
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStockItem(storeId, deleteTarget.id);
      toast({ title: "Item deleted" });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not delete item", description: String(err), variant: "destructive" });
    }
  };

  const exportExcel = () => {
    if (visible.length === 0) {
      toast({ title: "Nothing to export", description: "No items match the current filters." });
      return;
    }
    exportSheetsToExcel(
      [
        {
          name: "Stock Items",
          data: visible.map((it) => ({
            Item: it.name,
            Category: it.category,
            Manufacturer: it.manufacturer,
            "Rack / Location": it.rack_location,
            Stock: formatStockLabel(it),
            "Stock (base units)": it.stock,
            Cost: it.cost_price,
            Selling: it.selling_price,
            MRP: it.mrp,
            "GST %": it.gst_rate,
            Batch: it.batch_number,
            Expiry: it.expiry_date,
            SKU: it.sku,
            Barcode: it.barcode,
            Available: it.is_available ? "Yes" : "No",
          })),
          cols: [
            { wch: 30 },
            { wch: 16 },
            { wch: 22 },
            { wch: 14 },
            { wch: 22 },
            { wch: 16 },
            { wch: 10 },
            { wch: 10 },
            { wch: 10 },
            { wch: 8 },
            { wch: 14 },
            { wch: 12 },
            { wch: 14 },
            { wch: 16 },
            { wch: 10 },
          ],
        },
      ],
      `stock-items-${todayISO()}`,
    );
  };

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Everything you stock, with prices, batch and expiry. Saved on this device.
        </p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button variant="outline" onClick={exportExcel} className="w-full sm:w-auto">
            <Download className="mr-2 h-4 w-4" />
            Export Excel
          </Button>
          <Button onClick={openCreate} className="w-full sm:w-auto">
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </div>
      </div>

      {alertItems.length > 0 && (
        <div className="flex min-w-0 items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-4">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
          <div className="min-w-0 space-y-2">
            <p className="text-sm font-medium">
              Low Stock Alert: {alertItems.length} {alertItems.length === 1 ? "item" : "items"} at or below the alert level
            </p>
            <div className="flex flex-wrap gap-1.5">
              {alertItems.slice(0, 8).map((it) => (
                <Badge key={it.id} variant="outline" className="max-w-full whitespace-normal break-words">
                  {it.name}
                </Badge>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statCards.map((card) => (
          <Card key={card.label} className="min-w-0">
            <CardContent className="flex min-w-0 items-center gap-3 p-4">
              <card.icon className="h-5 w-5 shrink-0 text-muted-foreground" />
              <div className="min-w-0">
                <p className="text-xl font-bold">{card.value}</p>
                <p className="text-xs text-muted-foreground">{card.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="min-w-0 space-y-4 pt-6">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto]">
            <div className="relative min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search items by name, SKU, batch or barcode..."
                className="w-full pl-9 text-base"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search stock items"
              />
            </div>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="w-full text-base md:w-48" aria-label="Filter by category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {STOCK_CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => setStatus(v as StockFilter)}>
              <SelectTrigger className="w-full text-base md:w-44" aria-label="Filter by stock">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STOCK_STATUS_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center">
              <Boxes className="h-8 w-8 text-muted-foreground opacity-50" />
              <p className="max-w-md text-sm text-muted-foreground">
                No stock items yet. Click Add Item to create the first one.
              </p>
            </div>
          ) : visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No items match your search or filters.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead className="text-right">Cost</TableHead>
                    <TableHead className="text-right">Selling</TableHead>
                    <TableHead className="text-right">GST %</TableHead>
                    <TableHead>Stock</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((it) => {
                    const s = stockStatus(it);
                    return (
                      <TableRow
                        key={it.id}
                        className={s === "out" ? "bg-destructive/10" : s === "low" ? "bg-destructive/5" : undefined}
                      >
                        <TableCell className="min-w-[10rem] max-w-[16rem]">
                          <p className="break-words font-medium">{it.name}</p>
                          {(it.manufacturer || it.rack_location) && (
                            <p className="break-words text-xs text-muted-foreground">
                              {[it.manufacturer, it.rack_location && `Rack ${it.rack_location}`].filter(Boolean).join(" · ")}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="whitespace-normal break-words">
                            {it.category}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">{formatINR(it.cost_price)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">{formatINR(it.selling_price)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          {it.gst_rate ? `${it.gst_rate}%` : "-"}
                        </TableCell>
                        <TableCell className="min-w-[8rem]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="break-words text-sm">{formatStockLabel(it)}</span>
                            {s === "out" && <Badge variant="destructive">Out</Badge>}
                            {s === "low" && <Badge variant="secondary">Low</Badge>}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={it.is_available}
                            onCheckedChange={(v) => toggleAvailable(it, v)}
                            aria-label={`Available for sale: ${it.name}`}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          <Button variant="ghost" size="icon" aria-label="Edit item" onClick={() => openEdit(it)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button variant="ghost" size="icon" aria-label="Delete item" onClick={() => setDeleteTarget(it)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow className="font-semibold">
                    <TableCell colSpan={2}>Totals ({visibleTotals.count} items)</TableCell>
                    <TableCell className="whitespace-nowrap text-right">{formatINR(visibleTotals.costValue)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">{formatINR(visibleTotals.sellingValue)}</TableCell>
                    <TableCell />
                    <TableCell className="whitespace-nowrap">
                      {visibleTotals.inStock + visibleTotals.low} in stock
                    </TableCell>
                    <TableCell />
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ExpensesAddItem
        storeId={storeId}
        open={formOpen}
        onOpenChange={setFormOpen}
        item={editing}
        onSaved={refresh}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this stock item?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget ? `"${deleteTarget.name}" will be removed from this device. This cannot be undone.` : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
