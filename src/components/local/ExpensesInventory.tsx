import { useEffect, useMemo, useState, type FormEvent } from "react";
import { ArrowLeftRight, Clock, Download, Package, Pencil, Plus, Receipt, ReceiptText, Save, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { exportSheetsToExcel } from "@/lib/excel";
import {
  EXPENSE_PERIODS,
  deleteInventoryPurchase,
  formatINR,
  inDateRange,
  listInventoryPurchases,
  listVendors,
  periodRange,
  purchaseDues,
  purchaseTotal,
  round2,
  saveInventoryPurchase,
  todayISO,
  type ExpensePeriod,
  type ExpenseVendor,
  type InventoryPurchase,
} from "@/lib/local-expenses";
import { ExpensesStockItems } from "@/components/local/ExpensesStockItems";

interface PurchaseForm {
  purchase_date: string;
  item_name: string;
  quantity: string;
  unit_cost: string;
  vendor_id: string; // "none" = no vendor
  invoice_number: string;
  qty_mode: string; // "units" | "packs"
  amount_paid: string; // blank = fully paid
}

const NO_VENDOR = "none";

const blankForm = (): PurchaseForm => ({
  purchase_date: todayISO(),
  item_name: "",
  quantity: "",
  unit_cost: "",
  vendor_id: NO_VENDOR,
  invoice_number: "",
  qty_mode: "units",
  amount_paid: "",
});

export function ExpensesInventory({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<InventoryPurchase[]>([]);
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [form, setForm] = useState<PurchaseForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InventoryPurchase | null>(null);
  const [period, setPeriod] = useState<ExpensePeriod>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [search, setSearch] = useState("");

  const refresh = async () => {
    const [purchases, vendorList] = await Promise.all([listInventoryPurchases(storeId), listVendors(storeId)]);
    setRows(purchases);
    setVendors(vendorList);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const today = todayISO();
  const [rangeFrom, rangeTo] = periodRange(period, customFrom, customTo);

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (!inDateRange(r.purchase_date, rangeFrom, rangeTo)) return false;
        if (vendorFilter === NO_VENDOR && r.vendor_id) return false;
        if (vendorFilter !== "all" && vendorFilter !== NO_VENDOR && r.vendor_id !== vendorFilter) return false;
        const q = search.trim().toLowerCase();
        return !q || [r.item_name, r.vendor_name, r.invoice_number].some((v) => (v || "").toLowerCase().includes(q));
      }),
    [rows, rangeFrom, rangeTo, vendorFilter, search],
  );
  const totalSpend = useMemo(() => round2(visible.reduce((sum, r) => sum + purchaseTotal(r), 0)), [visible]);
  const totalUnits = useMemo(() => round2(visible.reduce((sum, r) => sum + r.quantity, 0)), [visible]);
  const totalDues = useMemo(() => round2(visible.reduce((sum, r) => sum + purchaseDues(r), 0)), [visible]);

  // Receipt History: purchases grouped by the invoice / receipt number they were saved with.
  const receipts = useMemo(() => {
    const map = new Map<
      string,
      { key: string; invoice: string; vendor: string; date: string; items: number; total: number }
    >();
    for (const r of rows) {
      const invoice = (r.invoice_number || "").trim();
      if (!invoice) continue;
      const key = `${invoice.toLowerCase()}|${r.vendor_id ?? r.vendor_name ?? ""}`;
      const entry = map.get(key) ?? {
        key,
        invoice,
        vendor: r.vendor_name || "-",
        date: r.purchase_date,
        items: 0,
        total: 0,
      };
      entry.items += 1;
      entry.total = round2(entry.total + purchaseTotal(r));
      if (r.purchase_date > entry.date) entry.date = r.purchase_date;
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [rows]);

  const qtyNum = Number(form.quantity) || 0;
  const costNum = Number(form.unit_cost) || 0;
  const liveLineTotal = round2(qtyNum * costNum);

  const update = (key: keyof PurchaseForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(blankForm());
    setDialogOpen(true);
  };

  const openEdit = (r: InventoryPurchase) => {
    setEditingId(r.id);
    setForm({
      purchase_date: r.purchase_date,
      item_name: r.item_name,
      quantity: String(r.quantity),
      unit_cost: String(r.unit_cost),
      vendor_id: r.vendor_id ?? NO_VENDOR,
      invoice_number: r.invoice_number,
      qty_mode: r.in_packs ? "packs" : "units",
      amount_paid: r.amount_paid == null ? "" : String(r.amount_paid),
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const quantity = Number(form.quantity);
    const unitCost = Number(form.unit_cost);
    const lineTotal = round2(quantity * unitCost);
    const paidAmount = form.amount_paid.trim() === "" ? lineTotal : Number(form.amount_paid);
    const problem = !form.purchase_date
      ? "Pick a date."
      : !form.item_name.trim()
        ? "Enter the item name."
        : !(quantity > 0)
          ? "Enter a quantity greater than zero."
          : form.unit_cost.trim() === "" || !(unitCost >= 0)
            ? "Enter a unit cost."
            : form.amount_paid.trim() !== "" && !(paidAmount >= 0 && paidAmount <= lineTotal)
              ? "Amount paid must be between 0 and the line total."
              : "";
    if (problem) {
      toast({ title: "Check the purchase", description: problem, variant: "destructive" });
      return;
    }
    const vendor = vendors.find((v) => v.id === form.vendor_id);
    setSaving(true);
    try {
      const saved = await saveInventoryPurchase(
        storeId,
        {
          purchase_date: form.purchase_date,
          item_name: form.item_name.trim(),
          quantity: round2(quantity),
          unit_cost: round2(unitCost),
          vendor_id: vendor ? vendor.id : null,
          vendor_name: vendor ? vendor.name : "",
          invoice_number: form.invoice_number.trim(),
          amount_paid: round2(paidAmount),
          in_packs: form.qty_mode === "packs",
        },
        editingId ?? undefined,
      );
      toast({
        title: editingId ? "Purchase updated" : "Purchase added",
        description: saved.stock_item_id
          ? "Stock updated for this item."
          : "No stock item has this name, so stock was not changed.",
      });
      setDialogOpen(false);
      setEditingId(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not save purchase", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteInventoryPurchase(storeId, deleteTarget.id);
      toast({ title: "Purchase deleted" });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not delete purchase", description: String(err), variant: "destructive" });
    }
  };

  const exportExcel = () => {
    if (visible.length === 0) {
      toast({ title: "Nothing to export", description: "No purchases in this period." });
      return;
    }
    exportSheetsToExcel(
      [
        {
          name: "Purchase Expenses",
          data: visible.map((r) => ({
            Date: r.purchase_date,
            Item: r.item_name,
            Quantity: r.quantity,
            "Unit Cost": r.unit_cost,
            Vendor: r.vendor_name || "",
            "Invoice No": r.invoice_number || "",
            Total: purchaseTotal(r),
          })),
          cols: [{ wch: 12 }, { wch: 30 }, { wch: 10 }, { wch: 12 }, { wch: 24 }, { wch: 16 }, { wch: 12 }],
        },
      ],
      `purchase-expenses-${today}`,
    );
  };

  const SUB_TABS = [
    { value: "stock", label: "Stock Items", icon: Package },
    { value: "purchases", label: "Purchase Expenses", icon: Receipt },
    { value: "movement", label: "Stock Movement", icon: ArrowLeftRight },
    { value: "receipts", label: "Receipt History", icon: ReceiptText },
    { value: "dead", label: "Dead / Slow-Moving Stock", icon: Clock },
  ] as const;

  return (
    <div className="min-w-0 space-y-4">
      <div>
        <h3 className="text-lg font-semibold tracking-tight">Inventory Expenses</h3>
        <p className="text-sm text-muted-foreground">Stock purchases, receipts and stock movement</p>
      </div>

      <Tabs defaultValue="stock" className="min-w-0">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          {SUB_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className="gap-2">
              <t.icon className="h-4 w-4" />
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="stock" className="mt-4 min-w-0">
          <ExpensesStockItems storeId={storeId} />
        </TabsContent>

        <TabsContent value="purchases" className="mt-4 min-w-0 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">Record what you bought for stock, with vendor and invoice</p>
            <Button onClick={openCreate} className="w-full sm:w-auto">
              <Plus className="mr-2 h-4 w-4" />
              Add Purchase
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Purchases", value: String(visible.length) },
              { label: "Units", value: String(totalUnits) },
              { label: "Total Spend", value: formatINR(totalSpend) },
              { label: "Dues", value: formatINR(totalDues) },
            ].map((card) => (
              <Card key={card.label} className="min-w-0">
                <CardContent className="space-y-1 p-4">
                  <p className="text-sm text-muted-foreground">{card.label}</p>
                  <p className="break-words text-xl font-bold">{card.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="min-w-0 space-y-4 pt-6">
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search item, vendor or invoice..."
                  aria-label="Search purchases"
                  className="w-full pl-9 text-base"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="min-w-0 space-y-1.5">
                  <Label>Period</Label>
                  <Select value={period} onValueChange={(v) => setPeriod(v as ExpensePeriod)}>
                    <SelectTrigger className="w-full text-base">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_PERIODS.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          {p.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {period === "custom" && (
                  <>
                    <div className="min-w-0 space-y-1.5">
                      <Label htmlFor="inv-filter-from">From</Label>
                      <Input
                        id="inv-filter-from"
                        type="date"
                        className="w-full text-base"
                        value={customFrom}
                        onChange={(e) => setCustomFrom(e.target.value)}
                      />
                    </div>
                    <div className="min-w-0 space-y-1.5">
                      <Label htmlFor="inv-filter-to">To</Label>
                      <Input
                        id="inv-filter-to"
                        type="date"
                        className="w-full text-base"
                        value={customTo}
                        onChange={(e) => setCustomTo(e.target.value)}
                      />
                    </div>
                  </>
                )}
                <div className="min-w-0 space-y-1.5">
                  <Label>Vendor</Label>
                  <Select value={vendorFilter} onValueChange={setVendorFilter}>
                    <SelectTrigger className="w-full text-base">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All vendors</SelectItem>
                      <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
                      {vendors.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                          {v.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="outline" onClick={exportExcel} className="w-full sm:w-auto">
                  <Download className="mr-2 h-4 w-4" />
                  Export Excel
                </Button>
              </div>

              {visible.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No purchase expenses in this period.</p>
              ) : (
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Item</TableHead>
                        <TableHead className="text-right">Qty</TableHead>
                        <TableHead className="text-right">Unit cost</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Invoice</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visible.map((r) => (
                        <TableRow key={r.id}>
                          <TableCell className="whitespace-nowrap">{r.purchase_date}</TableCell>
                          <TableCell className="break-words">{r.item_name}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">{r.quantity}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">{formatINR(r.unit_cost)}</TableCell>
                          <TableCell className="break-words">{r.vendor_name || "-"}</TableCell>
                          <TableCell className="break-words">{r.invoice_number || "-"}</TableCell>
                          <TableCell className="whitespace-nowrap text-right font-semibold">
                            {formatINR(purchaseTotal(r))}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right">
                            <Button variant="ghost" size="icon" aria-label="Edit purchase" onClick={() => openEdit(r)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete purchase"
                              onClick={() => setDeleteTarget(r)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movement" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <ArrowLeftRight className="h-8 w-8 text-muted-foreground opacity-50" />
              <p className="max-w-md text-sm text-muted-foreground">
                Stock movement transfers items between connected MEDIco branches. It is not available on the Local plan.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="receipts" className="mt-4">
          <Card>
            <CardContent className="min-w-0 space-y-4 pt-6">
              {receipts.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <ReceiptText className="h-8 w-8 text-muted-foreground opacity-50" />
                  <p className="max-w-md text-sm text-muted-foreground">
                    No receipts yet. Add an invoice number to a purchase and it appears here, grouped by receipt.
                  </p>
                </div>
              ) : (
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice</TableHead>
                        <TableHead>Latest date</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead className="text-right">Items</TableHead>
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {receipts.map((r) => (
                        <TableRow key={r.key}>
                          <TableCell className="break-words font-medium">{r.invoice}</TableCell>
                          <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                          <TableCell className="break-words">{r.vendor}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">{r.items}</TableCell>
                          <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(r.total)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dead" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
              <Clock className="h-8 w-8 text-muted-foreground opacity-50" />
              <p className="max-w-md text-sm text-muted-foreground">
                Dead and slow-moving stock is worked out from sales history. That report is not part of this Local
                expenses view yet.
              </p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Purchase" : "Add Purchase"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="min-w-0">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-date">Date</Label>
                <Input
                  id="inv-date"
                  type="date"
                  className="w-full text-base"
                  value={form.purchase_date}
                  onChange={(e) => update("purchase_date", e.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-item">Item *</Label>
                <Input
                  id="inv-item"
                  placeholder="Item purchased"
                  className="w-full text-base"
                  value={form.item_name}
                  onChange={(e) => update("item_name", e.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label>Vendor</Label>
                <Select value={form.vendor_id} onValueChange={(v) => update("vendor_id", v)}>
                  <SelectTrigger className="w-full text-base">
                    <SelectValue placeholder="Select vendor" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-invoice">Invoice number</Label>
                <Input
                  id="inv-invoice"
                  placeholder="Optional"
                  className="w-full text-base"
                  value={form.invoice_number}
                  onChange={(e) => update("invoice_number", e.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-qty">Quantity *</Label>
                <Input
                  id="inv-qty"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="0"
                  className="w-full text-base"
                  value={form.quantity}
                  onChange={(e) => update("quantity", e.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-cost">Unit cost (₹) *</Label>
                <Input
                  id="inv-cost"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className="w-full text-base"
                  value={form.unit_cost}
                  onChange={(e) => update("unit_cost", e.target.value)}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label>Quantity in</Label>
                <Select value={form.qty_mode} onValueChange={(v) => update("qty_mode", v)}>
                  <SelectTrigger className="w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="units">Units</SelectItem>
                    <SelectItem value="packs">Packs</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="inv-paid">Amount paid (₹)</Label>
                <Input
                  id="inv-paid"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="Blank = fully paid"
                  className="w-full text-base"
                  value={form.amount_paid}
                  onChange={(e) => update("amount_paid", e.target.value)}
                />
              </div>
              <p className="text-sm text-muted-foreground sm:col-span-2">Line total: {formatINR(liveLineTotal)}</p>
            </div>
            <DialogFooter className="mt-6 flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Add Purchase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this stock purchase?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the purchase from this device. This cannot be undone.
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
