import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  deleteInventoryPurchase,
  formatINR,
  inDateRange,
  listInventoryPurchases,
  listVendors,
  purchaseTotal,
  round2,
  saveInventoryPurchase,
  todayISO,
  type ExpenseVendor,
  type InventoryPurchase,
} from "@/lib/local-expenses";

interface PurchaseForm {
  purchase_date: string;
  item_name: string;
  quantity: string;
  unit_cost: string;
  vendor_id: string; // "none" = no vendor
  invoice_number: string;
}

const NO_VENDOR = "none";

const blankForm = (): PurchaseForm => ({
  purchase_date: todayISO(),
  item_name: "",
  quantity: "",
  unit_cost: "",
  vendor_id: NO_VENDOR,
  invoice_number: "",
});

export function ExpensesInventory({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<InventoryPurchase[]>([]);
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [form, setForm] = useState<PurchaseForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    const [purchases, vendorList] = await Promise.all([listInventoryPurchases(storeId), listVendors(storeId)]);
    setRows(purchases);
    setVendors(vendorList);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const visible = useMemo(() => rows.filter((r) => inDateRange(r.purchase_date, from, to)), [rows, from, to]);
  const totalSpend = useMemo(() => round2(visible.reduce((sum, r) => sum + purchaseTotal(r), 0)), [visible]);
  const totalUnits = useMemo(() => round2(visible.reduce((sum, r) => sum + r.quantity, 0)), [visible]);

  const qtyNum = Number(form.quantity) || 0;
  const costNum = Number(form.unit_cost) || 0;
  const liveLineTotal = round2(qtyNum * costNum);

  const update = (key: keyof PurchaseForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const resetForm = () => {
    setForm(blankForm());
    setEditingId(null);
  };

  const startEdit = (r: InventoryPurchase) => {
    setEditingId(r.id);
    setForm({
      purchase_date: r.purchase_date,
      item_name: r.item_name,
      quantity: String(r.quantity),
      unit_cost: String(r.unit_cost),
      vendor_id: r.vendor_id ?? NO_VENDOR,
      invoice_number: r.invoice_number,
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const quantity = Number(form.quantity);
    const unitCost = Number(form.unit_cost);
    const problem = !form.purchase_date
      ? "Pick a date."
      : !form.item_name.trim()
        ? "Enter the item name."
        : !(quantity > 0)
          ? "Enter a quantity greater than zero."
          : !(unitCost >= 0) || form.unit_cost.trim() === ""
            ? "Enter a unit cost."
            : "";
    if (problem) {
      toast({ title: "Check the purchase", description: problem, variant: "destructive" });
      return;
    }
    const vendor = vendors.find((v) => v.id === form.vendor_id);
    setSaving(true);
    try {
      await saveInventoryPurchase(
        storeId,
        {
          purchase_date: form.purchase_date,
          item_name: form.item_name.trim(),
          quantity: round2(quantity),
          unit_cost: round2(unitCost),
          vendor_id: vendor ? vendor.id : null,
          vendor_name: vendor ? vendor.name : "",
          invoice_number: form.invoice_number.trim(),
        },
        editingId ?? undefined,
      );
      toast({ title: editingId ? "Purchase updated" : "Purchase added" });
      resetForm();
      await refresh();
    } catch (err) {
      toast({ title: "Could not save purchase", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: InventoryPurchase) => {
    if (!window.confirm("Delete this stock purchase?")) return;
    await deleteInventoryPurchase(storeId, r.id);
    if (editingId === r.id) resetForm();
    toast({ title: "Purchase deleted" });
    await refresh();
  };

  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit stock purchase" : "Add stock purchase"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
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
              <Label htmlFor="inv-item">Item</Label>
              <Input
                id="inv-item"
                placeholder="Item purchased"
                className="w-full text-base"
                value={form.item_name}
                onChange={(e) => update("item_name", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="inv-vendor">Vendor</Label>
              <Select value={form.vendor_id} onValueChange={(v) => update("vendor_id", v)}>
                <SelectTrigger id="inv-vendor" className="w-full text-base">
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
              <Label htmlFor="inv-qty">Quantity</Label>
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
              <Label htmlFor="inv-cost">Unit cost (₹)</Label>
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
              <Label htmlFor="inv-invoice">Invoice number</Label>
              <Input
                id="inv-invoice"
                placeholder="Optional"
                className="w-full text-base"
                value={form.invoice_number}
                onChange={(e) => update("invoice_number", e.target.value)}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
              <span className="text-sm text-muted-foreground">Line total: {formatINR(liveLineTotal)}</span>
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={saving}>
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Add purchase"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" onClick={resetForm}>
                  <X className="mr-2 h-4 w-4" />
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="min-w-0 space-y-4 pt-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="inv-filter-from">From</Label>
              <Input
                id="inv-filter-from"
                type="date"
                className="w-full text-base"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="inv-filter-to">To</Label>
              <Input
                id="inv-filter-to"
                type="date"
                className="w-full text-base"
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={!from && !to}
              onClick={() => {
                setFrom("");
                setTo("");
              }}
            >
              Clear dates
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">
              {visible.length} purchases, {totalUnits} units
            </span>
            <span className="font-semibold">Total: {formatINR(totalSpend)}</span>
          </div>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No stock purchases yet.</p>
          ) : (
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
                    <TableCell className="whitespace-nowrap text-right">{formatINR(purchaseTotal(r))}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" aria-label="Edit purchase" onClick={() => startEdit(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Delete purchase" onClick={() => handleDelete(r)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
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
}
