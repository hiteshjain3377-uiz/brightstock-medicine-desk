import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  deleteVendor,
  formatINR,
  listInventoryPurchases,
  listOperationalExpenses,
  listVendors,
  round2,
  saveVendor,
  vendorSpend,
  type ExpenseVendor,
  type InventoryPurchase,
  type OperationalExpense,
  type VendorSpend,
} from "@/lib/local-expenses";

interface VendorForm {
  name: string;
  phone: string;
  gstin: string;
  address: string;
}

const blankForm = (): VendorForm => ({ name: "", phone: "", gstin: "", address: "" });

const GSTIN_PATTERN = /^[0-9A-Z]{15}$/;

export function ExpensesVendors({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [spend, setSpend] = useState<Record<string, VendorSpend>>({});
  const [form, setForm] = useState<VendorForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    const [list, operational, purchases] = await Promise.all([
      listVendors(storeId),
      listOperationalExpenses(storeId),
      listInventoryPurchases(storeId),
    ]);
    setVendors(list);
    setSpend(vendorSpend(list, operational as OperationalExpense[], purchases as InventoryPurchase[]));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const grandTotal = useMemo(
    () => round2(Object.values(spend).reduce((sum, s) => sum + s.total, 0)),
    [spend],
  );

  const update = (key: keyof VendorForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const resetForm = () => {
    setForm(blankForm());
    setEditingId(null);
  };

  const startEdit = (v: ExpenseVendor) => {
    setEditingId(v.id);
    setForm({ name: v.name, phone: v.phone, gstin: v.gstin, address: v.address });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = form.name.trim();
    const gstin = form.gstin.trim().toUpperCase();
    const problem = !name
      ? "Enter the vendor name."
      : gstin && !GSTIN_PATTERN.test(gstin)
        ? "GSTIN must be 15 letters or digits."
        : "";
    if (problem) {
      toast({ title: "Check the vendor", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await saveVendor(
        storeId,
        { name, phone: form.phone.trim(), gstin, address: form.address.trim() },
        editingId ?? undefined,
      );
      toast({ title: editingId ? "Vendor updated" : "Vendor added" });
      resetForm();
      await refresh();
    } catch (err) {
      toast({ title: "Could not save vendor", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (v: ExpenseVendor) => {
    if (!window.confirm("Delete this vendor? Past entries keep the vendor name.")) return;
    await deleteVendor(storeId, v.id);
    if (editingId === v.id) resetForm();
    toast({ title: "Vendor deleted" });
    await refresh();
  };

  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{editingId ? "Edit vendor" : "Add vendor"}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="vendor-name">Vendor name</Label>
              <Input
                id="vendor-name"
                placeholder="Supplier or service provider"
                className="w-full text-base"
                value={form.name}
                onChange={(e) => update("name", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="vendor-phone">Phone</Label>
              <Input
                id="vendor-phone"
                type="tel"
                inputMode="tel"
                placeholder="Phone number"
                className="w-full text-base"
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="vendor-gstin">GSTIN</Label>
              <Input
                id="vendor-gstin"
                placeholder="15-character GSTIN (optional)"
                maxLength={15}
                className="w-full text-base uppercase"
                value={form.gstin}
                onChange={(e) => update("gstin", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5 sm:col-span-2">
              <Label htmlFor="vendor-address">Address</Label>
              <Textarea
                id="vendor-address"
                rows={2}
                placeholder="Street, city, state, PIN"
                className="w-full text-base"
                value={form.address}
                onChange={(e) => update("address", e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Add vendor"}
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
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
            <span className="text-muted-foreground">{vendors.length} vendors</span>
            <span className="font-semibold">Total spent: {formatINR(grandTotal)}</span>
          </div>

          {vendors.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No vendors added yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>GSTIN</TableHead>
                  <TableHead className="text-right">Total spent</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {vendors.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="break-words">
                      <span className="font-medium">{v.name}</span>
                      {v.address && <span className="block text-xs text-muted-foreground">{v.address}</span>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{v.phone || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap">{v.gstin || "-"}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      {formatINR(spend[v.id]?.total ?? 0)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" aria-label="Edit vendor" onClick={() => startEdit(v)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Delete vendor" onClick={() => handleDelete(v)}>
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
