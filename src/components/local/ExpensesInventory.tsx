import { useEffect, useMemo, useState, type FormEvent } from "react";
import { format } from "date-fns";
import { DatePresetDropdown } from "@/components/store/DatePresetDropdown";
import { QuickVendorDialog } from "@/components/local/QuickVendorDialog";
import { Calendar, CalendarDays, Download, Filter, Pencil, Plus, Save, Search, Trash2, Wallet, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  listInventoryExpenseRows,
  listInventoryPurchases,
  listVendors,
  periodRange,
  round2,
  saveInventoryPurchase,
  todayISO,
  type ExpensePeriod,
  type ExpenseVendor,
  type InventoryExpenseRow,
  type InventoryPurchase,
} from "@/lib/local-expenses";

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

function sumTotal(list: InventoryExpenseRow[]): number {
  return round2(list.reduce((sum, r) => sum + r.total, 0));
}

export function ExpensesInventory({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<InventoryExpenseRow[]>([]);
  const [purchases, setPurchases] = useState<InventoryPurchase[]>([]);
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [form, setForm] = useState<PurchaseForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<InventoryExpenseRow | null>(null);
  const [period, setPeriod] = useState<ExpensePeriod>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [search, setSearch] = useState("");

  const refresh = async () => {
    const [expenseRows, purchaseList, vendorList] = await Promise.all([
      listInventoryExpenseRows(storeId),
      listInventoryPurchases(storeId),
      listVendors(storeId),
    ]);
    setRows(expenseRows);
    setPurchases(purchaseList);
    setVendors(vendorList);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const today = todayISO();
  const monthPrefix = today.slice(0, 7);
  const [rangeFrom, rangeTo] = periodRange(period, customFrom, customTo);

  // Vendors are matched by name, so Add Medicine rows (which store only the name) filter too.
  const selectedVendorName =
    vendorFilter === "all" || vendorFilter === NO_VENDOR
      ? ""
      : (vendors.find((v) => v.id === vendorFilter)?.name ?? "").trim().toLowerCase();

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (!inDateRange(r.date, rangeFrom, rangeTo)) return false;
        const vendorKey = r.vendor_name.trim().toLowerCase();
        if (vendorFilter === NO_VENDOR && vendorKey) return false;
        if (vendorFilter !== "all" && vendorFilter !== NO_VENDOR && (!selectedVendorName || vendorKey !== selectedVendorName)) return false;
        const q = search.trim().toLowerCase();
        return !q || [r.item, r.vendor_name, r.reference].some((v) => (v || "").toLowerCase().includes(q));
      }),
    [rows, rangeFrom, rangeTo, vendorFilter, selectedVendorName, search],
  );
  const filteredTotal = useMemo(() => sumTotal(visible), [visible]);
  const todayTotal = useMemo(() => sumTotal(rows.filter((r) => r.date === today)), [rows, today]);
  const monthTotal = useMemo(() => sumTotal(rows.filter((r) => r.date.startsWith(monthPrefix))), [rows, monthPrefix]);
  const allTotal = useMemo(() => sumTotal(rows), [rows]);

  const qtyNum = Number(form.quantity) || 0;
  const costNum = Number(form.unit_cost) || 0;
  const liveLineTotal = round2(qtyNum * costNum);

  const update = (key: keyof PurchaseForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(blankForm());
    setDialogOpen(true);
  };

  const openEdit = (r: InventoryExpenseRow) => {
    const p = purchases.find((x) => x.id === r.id);
    if (!p) return;
    setEditingId(p.id);
    setForm({
      purchase_date: p.purchase_date,
      item_name: p.item_name,
      quantity: String(p.quantity),
      unit_cost: String(p.unit_cost),
      vendor_id: p.vendor_id ?? NO_VENDOR,
      invoice_number: p.invoice_number,
      qty_mode: p.in_packs ? "packs" : "units",
      amount_paid: p.amount_paid == null ? "" : String(p.amount_paid),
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
          name: "Inventory Expenses",
          data: visible.map((r) => ({
            Date: r.date,
            Category: "Inventory Purchase",
            Description: r.item,
            Vendor: r.vendor_name || "",
            "Invoice / Receipt No": r.reference || "",
            Method: r.method,
            "GST %": r.gst_rate ?? "",
            "Base Amount": r.base,
            "GST Amount": r.gst,
            "Total Amount": r.total,
          })),
          cols: [
            { wch: 12 },
            { wch: 20 },
            { wch: 36 },
            { wch: 24 },
            { wch: 18 },
            { wch: 10 },
            { wch: 8 },
            { wch: 14 },
            { wch: 12 },
            { wch: 14 },
          ],
        },
      ],
      `inventory-expenses-${today}`,
    );
  };

  const summaryCards = [
    { label: "Today", value: formatINR(todayTotal), icon: CalendarDays, badge: null },
    { label: "This Month", value: formatINR(monthTotal), icon: Calendar, badge: null },
    { label: "All Time", value: formatINR(allTotal), icon: Wallet, badge: null },
    { label: "Filtered", value: formatINR(filteredTotal), icon: Filter, badge: String(visible.length) },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold tracking-tight">Inventory Expenses</h3>
          <p className="text-sm text-muted-foreground">Track inventory purchase spend, including medicines added with Add Medicine</p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Add Purchase
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.label} className="min-w-0">
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                {card.badge !== null ? (
                  <Badge variant="secondary">{card.badge}</Badge>
                ) : (
                  <card.icon className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <p className="break-words text-xl font-bold">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="min-w-0 space-y-4 pt-6">
          <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="min-w-0 space-y-1.5">
              <Label>Period</Label>
              <DatePresetDropdown
                className="sm:w-full"
                options={EXPENSE_PERIODS.filter((p) => p.value !== "custom").map((p) => ({ key: p.value, label: p.label }))}
                activeKey={period}
                triggerLabel={
                  period === "custom" && customFrom && customTo
                    ? `${customFrom} - ${customTo}`
                    : (EXPENSE_PERIODS.find((p) => p.value === period)?.label ?? "Today")
                }
                onSelect={(k) => setPeriod(k as ExpensePeriod)}
                custom={{
                  from: customFrom ? new Date(`${customFrom}T00:00:00`) : new Date(),
                  to: customTo ? new Date(`${customTo}T00:00:00`) : new Date(),
                  onApply: (f, t) => {
                    setCustomFrom(format(f, "yyyy-MM-dd"));
                    setCustomTo(format(t, "yyyy-MM-dd"));
                    setPeriod("custom");
                  },
                }}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label>Vendor</Label>
              <Select value={vendorFilter} onValueChange={setVendorFilter}>
                <SelectTrigger className="h-11 w-full text-base">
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
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="inv-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="inv-search"
                  placeholder="Item, vendor or invoice..."
                  aria-label="Search purchases"
                  className="h-11 w-full pl-9 text-base"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
            <Button variant="outline" onClick={exportExcel} className="h-11 w-full">
              <Download className="mr-2 h-4 w-4" />
              Export Excel
            </Button>
          </div>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No inventory expenses in this period.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>GST</TableHead>
                    <TableHead className="text-right">Base Amount</TableHead>
                    <TableHead className="text-right">GST Amount</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Badge variant="secondary">Inventory Purchase</Badge>
                      </TableCell>
                      <TableCell className="min-w-[12rem] break-words">
                        <span>{r.item}</span>
                        {r.reference && <span className="block text-xs text-muted-foreground">Ref: {r.reference}</span>}
                      </TableCell>
                      <TableCell className="break-words">{r.vendor_name || "-"}</TableCell>
                      <TableCell className="whitespace-nowrap">{r.method}</TableCell>
                      <TableCell className="whitespace-nowrap">{r.gst_rate == null ? "-" : `${r.gst_rate}%`}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">{formatINR(r.base)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right text-muted-foreground">{formatINR(r.gst)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(r.total)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        {r.source === "purchase" ? (
                          <>
                            <Button variant="ghost" size="icon" aria-label="Edit purchase" onClick={() => openEdit(r)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" aria-label="Delete purchase" onClick={() => setDeleteTarget(r)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </>
                        ) : (
                          <span className="text-xs text-muted-foreground">Add Medicine</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Purchase" : "Add Purchase"}</DialogTitle>
            <p className="text-sm text-muted-foreground">
              For restocking medicines that already exist. To add a new medicine with its vendor and payment, use Add Medicine in the Inventory tab.
            </p>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="min-w-0 space-y-6">
            <section className="min-w-0 space-y-3">
              <h4 className="text-sm font-semibold text-muted-foreground">Purchase details</h4>
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="inv-date">Date</Label>
                  <Input
                    id="inv-date"
                    type="date"
                    className="h-11 w-full text-base"
                    value={form.purchase_date}
                    onChange={(e) => update("purchase_date", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="inv-item">Item *</Label>
                  <Input
                    id="inv-item"
                    placeholder="Item purchased"
                    className="h-11 w-full text-base"
                    value={form.item_name}
                    onChange={(e) => update("item_name", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label>Vendor</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-auto px-2 py-1 text-primary"
                      onClick={() => setVendorDialogOpen(true)}
                    >
                      <Plus className="mr-1 h-3.5 w-3.5" />
                      Add vendor
                    </Button>
                  </div>
                  <Select value={form.vendor_id} onValueChange={(v) => update("vendor_id", v)}>
                    <SelectTrigger className="h-11 w-full text-base">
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
                    className="h-11 w-full text-base"
                    value={form.invoice_number}
                    onChange={(e) => update("invoice_number", e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className="min-w-0 space-y-3">
              <h4 className="text-sm font-semibold text-muted-foreground">Quantity and cost</h4>
              <div className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="inv-qty">Quantity *</Label>
                  <Input
                    id="inv-qty"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="h-11 w-full text-base"
                    value={form.quantity}
                    onChange={(e) => update("quantity", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label>Quantity in</Label>
                  <Select value={form.qty_mode} onValueChange={(v) => update("qty_mode", v)}>
                    <SelectTrigger className="h-11 w-full text-base">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="units">Units</SelectItem>
                      <SelectItem value="packs">Packs</SelectItem>
                    </SelectContent>
                  </Select>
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
                    className="h-11 w-full text-base"
                    value={form.unit_cost}
                    onChange={(e) => update("unit_cost", e.target.value)}
                  />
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
                    className="h-11 w-full text-base"
                    value={form.amount_paid}
                    onChange={(e) => update("amount_paid", e.target.value)}
                  />
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-sm">
                <span className="text-muted-foreground">Line total</span>
                <span className="font-semibold">{formatINR(liveLineTotal)}</span>
              </div>
            </section>

            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => setDialogOpen(false)}>
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button type="submit" disabled={saving} className="w-full sm:w-auto">
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Add Purchase"}
              </Button>
            </DialogFooter>
          </form>
          <QuickVendorDialog
            storeId={storeId}
            open={vendorDialogOpen}
            onOpenChange={setVendorDialogOpen}
            defaultType="inventory"
            onSaved={async (v) => {
              await refresh();
              setForm((f) => ({ ...f, vendor_id: v.id }));
            }}
          />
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
