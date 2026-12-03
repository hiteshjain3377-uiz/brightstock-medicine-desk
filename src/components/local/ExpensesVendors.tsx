import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, Eye, Pencil, Plus, Save, Search, Trash2, Users, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
  GSTIN_PATTERN,
  VENDOR_STATUSES,
  VENDOR_TYPES,
  deleteVendor,
  formatINR,
  listInventoryExpenseRows,
  listOperationalExpenses,
  listVendors,
  recordVendorPayment,
  round2,
  rowBelongsToVendor,
  saveVendor,
  todayISO,
  vendorSpend,
  type ExpenseVendor,
  type InventoryExpenseRow,
  type OperationalExpense,
  type VendorStatus,
} from "@/lib/local-expenses";

interface VendorForm {
  name: string;
  vendor_code: string;
  phone: string;
  email: string;
  gstin: string;
  vendor_type: string;
  address: string;
  status: VendorStatus;
}

const blankForm = (): VendorForm => ({
  name: "",
  vendor_code: "",
  phone: "",
  email: "",
  gstin: "",
  vendor_type: "",
  address: "",
  status: "active",
});

const toForm = (v: ExpenseVendor): VendorForm => ({
  name: v.name,
  vendor_code: v.vendor_code ?? "",
  phone: v.phone ?? "",
  email: v.email ?? "",
  gstin: v.gstin ?? "",
  vendor_type: v.vendor_type ?? "",
  address: v.address ?? "",
  status: v.status ?? "active",
});

const STATUS_CLASS: Record<VendorStatus, string> = {
  active: "bg-primary/10 text-primary",
  inactive: "bg-muted text-muted-foreground",
  blocked: "bg-destructive/10 text-destructive",
};

export function ExpensesVendors({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [operational, setOperational] = useState<OperationalExpense[]>([]);
  const [inventoryRows, setInventoryRows] = useState<InventoryExpenseRow[]>([]);
  const [linesVendor, setLinesVendor] = useState<ExpenseVendor | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | VendorStatus>("all");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<VendorForm>(blankForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseVendor | null>(null);
  const [duesFilter, setDuesFilter] = useState<"all" | "with" | "without">("all");
  const [payTarget, setPayTarget] = useState<{ vendor: ExpenseVendor; dues: number } | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [paying, setPaying] = useState(false);

  const refresh = async () => {
    const [list, ops, lines] = await Promise.all([
      listVendors(storeId),
      listOperationalExpenses(storeId),
      listInventoryExpenseRows(storeId),
    ]);
    setVendors(list);
    setOperational(ops);
    setInventoryRows(lines);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const rows = useMemo(() => {
    const spend = vendorSpend(vendors, operational, inventoryRows);
    const q = search.trim().toLowerCase();
    return vendors
      .map((v) => {
        const key = v.name.trim().toLowerCase();
        const entries =
          inventoryRows.filter((r) => rowBelongsToVendor(r, v)).length +
          operational.filter((e) => (e.payee || "").trim().toLowerCase() === key).length;
        return {
          vendor: v,
          status: (v.status ?? "active") as VendorStatus,
          total: spend[v.id]?.total ?? 0,
          dues: spend[v.id]?.dues ?? 0,
          entries,
        };
      })
      .filter((r) => statusFilter === "all" || r.status === statusFilter)
      .filter((r) => duesFilter === "all" || (duesFilter === "with" ? r.dues > 0 : r.dues <= 0))
      .filter(
        (r) =>
          !q ||
          [r.vendor.name, r.vendor.vendor_code ?? "", r.vendor.gstin ?? "", r.vendor.phone ?? ""].some((s) =>
            s.toLowerCase().includes(q),
          ),
      );
  }, [vendors, operational, inventoryRows, statusFilter, duesFilter, search]);

  const summary = useMemo(
    () => ({
      total: vendors.length,
      active: vendors.filter((v) => (v.status ?? "active") === "active").length,
      entries: rows.reduce((sum, r) => sum + r.entries, 0),
      spent: round2(rows.reduce((sum, r) => sum + r.total, 0)),
      dues: round2(rows.reduce((sum, r) => sum + r.dues, 0)),
    }),
    [vendors, rows],
  );

  const openCreate = () => {
    setEditingId(null);
    setForm(blankForm());
    setDialogOpen(true);
  };

  const openEdit = (v: ExpenseVendor) => {
    setEditingId(v.id);
    setForm(toForm(v));
    setDialogOpen(true);
  };

  const handleSave = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const name = form.name.trim();
    const gstin = form.gstin.trim().toUpperCase();
    const problem = !name
      ? "Enter the vendor name."
      : gstin && !GSTIN_PATTERN.test(gstin)
        ? "GSTIN must be a valid 15-character GSTIN."
        : "";
    if (problem) {
      toast({ title: "Check the vendor", description: problem, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await saveVendor(
        storeId,
        {
          name,
          vendor_code: form.vendor_code.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          gstin,
          vendor_type: form.vendor_type,
          address: form.address.trim(),
          status: form.status,
        },
        editingId ?? undefined,
      );
      toast({ title: editingId ? "Vendor updated" : "Vendor added" });
      setDialogOpen(false);
      setEditingId(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not save vendor", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (v: ExpenseVendor, status: VendorStatus) => {
    try {
      await saveVendor(storeId, { ...toForm(v), status }, v.id);
      toast({ title: "Status updated" });
      await refresh();
    } catch (err) {
      toast({ title: "Could not update status", description: String(err), variant: "destructive" });
    }
  };

  const openPay = (row: { vendor: ExpenseVendor; dues: number }) => {
    setPayTarget(row);
    setPayAmount(String(row.dues));
  };

  const confirmPayment = async () => {
    if (!payTarget) return;
    const amount = round2(Number(payAmount));
    if (!(amount > 0)) {
      toast({ title: "Enter an amount greater than zero.", variant: "destructive" });
      return;
    }
    if (amount > payTarget.dues + 0.005) {
      toast({ title: "Amount is more than the dues", description: `Dues are ${formatINR(payTarget.dues)}.`, variant: "destructive" });
      return;
    }
    setPaying(true);
    try {
      const applied = await recordVendorPayment(storeId, payTarget.vendor.id, amount);
      toast({ title: "Payment recorded", description: `${formatINR(applied)} applied to open purchases.` });
      setPayTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not record payment", description: String(err), variant: "destructive" });
    } finally {
      setPaying(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteVendor(storeId, deleteTarget.id);
      toast({ title: "Vendor deleted" });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not delete vendor", description: String(err), variant: "destructive" });
    }
  };

  const exportExcel = () => {
    if (rows.length === 0) {
      toast({ title: "Nothing to export", description: "No vendors match your filters." });
      return;
    }
    exportSheetsToExcel(
      [
        {
          name: "Vendors",
          data: rows.map(({ vendor: v, status, total, dues, entries }) => ({
            Code: v.vendor_code ?? "",
            Vendor: v.name,
            Type: VENDOR_TYPES.find((t) => t.value === v.vendor_type)?.label ?? "",
            Phone: v.phone ?? "",
            Email: v.email ?? "",
            GSTIN: v.gstin ?? "",
            Address: v.address ?? "",
            Status: status,
            Entries: entries,
            "Total Spent": total,
            Dues: dues,
          })),
          cols: [
            { wch: 12 },
            { wch: 26 },
            { wch: 24 },
            { wch: 14 },
            { wch: 24 },
            { wch: 18 },
            { wch: 30 },
            { wch: 10 },
            { wch: 9 },
            { wch: 12 },
            { wch: 12 },
          ],
        },
      ],
      `vendors-${todayISO()}`,
    );
  };

  const vendorLines = linesVendor ? inventoryRows.filter((r) => rowBelongsToVendor(r, linesVendor)) : [];

  return (
    <div className="min-w-0 space-y-4">
      <div data-admin-page-header>
        <h3 className="text-lg font-semibold tracking-tight">Vendors</h3>
        <p className="text-sm text-muted-foreground">Manage your suppliers and track spend per vendor</p>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: "Total Vendors", value: String(summary.total) },
          { label: "Active Vendors", value: String(summary.active) },
          { label: "Total Dues", value: formatINR(summary.dues) },
          { label: "Total Spent", value: formatINR(summary.spent) },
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
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4" />
              Vendor Directory
            </CardTitle>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button variant="outline" onClick={exportExcel} className="w-full sm:w-auto">
                <Download className="mr-2 h-4 w-4" />
                Export Excel
              </Button>
              <Button onClick={openCreate} className="w-full sm:w-auto">
                <Plus className="mr-2 h-4 w-4" />
                Add Vendor
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="min-w-0 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[200px_200px_1fr]">
            <div className="min-w-0 space-y-1.5">
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as "all" | VendorStatus)}>
                <SelectTrigger className="w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {VENDOR_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label>Dues</Label>
              <Select value={duesFilter} onValueChange={(v) => setDuesFilter(v as "all" | "with" | "without")}>
                <SelectTrigger className="w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All dues</SelectItem>
                  <SelectItem value="with">With dues</SelectItem>
                  <SelectItem value="without">No dues</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="relative min-w-0 space-y-1.5">
              <Label htmlFor="vendor-search">Search</Label>
              <Search className="pointer-events-none absolute bottom-2.5 left-3 h-4 w-4 text-muted-foreground" />
              <Input
                id="vendor-search"
                placeholder="Search name, code, GSTIN, phone"
                className="w-full pl-9 text-base"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {vendors.length === 0 ? (
            <div className="py-10 text-center text-muted-foreground">
              <Users className="mx-auto mb-2 h-8 w-8 opacity-40" />
              <p className="text-sm">No vendors yet.</p>
            </div>
          ) : rows.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No vendors match your filters.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Code</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>GSTIN</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Entries</TableHead>
                    <TableHead className="text-right">Total Spent</TableHead>
                    <TableHead className="text-right">Dues</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map(({ vendor: v, status, total, dues, entries }) => (
                    <TableRow key={v.id}>
                      <TableCell className="whitespace-nowrap font-mono text-xs">{v.vendor_code || "-"}</TableCell>
                      <TableCell className="break-words font-medium">{v.name}</TableCell>
                      <TableCell className="text-xs">
                        {VENDOR_TYPES.find((t) => t.value === v.vendor_type)?.label ?? "-"}
                      </TableCell>
                      <TableCell className="break-words text-xs">{v.phone || v.email || "-"}</TableCell>
                      <TableCell className="whitespace-nowrap font-mono text-xs uppercase">{v.gstin || "-"}</TableCell>
                      <TableCell>
                        <Select value={status} onValueChange={(s) => changeStatus(v, s as VendorStatus)}>
                          <SelectTrigger
                            aria-label={`Status for ${v.name}`}
                            className={`h-8 w-[120px] border-none px-2 text-sm shadow-none focus:ring-0 ${STATUS_CLASS[status]}`}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {VENDOR_STATUSES.map((s) => (
                              <SelectItem key={s.value} value={s.value}>
                                {s.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">{entries}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(total)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {dues > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-7 px-2 text-xs"
                              aria-label={`Pay dues to ${v.name}`}
                              onClick={() => openPay({ vendor: v, dues })}
                            >
                              <Wallet className="mr-1 h-3 w-3" />
                              Pay
                            </Button>
                          )}
                          <span className={dues > 0 ? "font-semibold text-destructive" : ""}>{formatINR(dues)}</span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <Button variant="ghost" size="icon" aria-label={`View purchases from ${v.name}`} onClick={() => setLinesVendor(v)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Edit vendor" onClick={() => openEdit(v)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" aria-label="Delete vendor" onClick={() => setDeleteTarget(v)}>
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

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Vendor" : "Add New Vendor"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="min-w-0">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="vendor-name">Vendor Name *</Label>
                <Input
                  id="vendor-name"
                  placeholder="e.g. Fresh Veggies Ltd"
                  className="w-full text-base"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="vendor-code">Vendor Code</Label>
                <Input
                  id="vendor-code"
                  placeholder="VND001"
                  className="w-full text-base"
                  value={form.vendor_code}
                  onChange={(e) => setForm((f) => ({ ...f, vendor_code: e.target.value }))}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="vendor-phone">Phone Number</Label>
                <Input
                  id="vendor-phone"
                  type="tel"
                  inputMode="tel"
                  placeholder="9876543210"
                  className="w-full text-base"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="vendor-email">Email</Label>
                <Input
                  id="vendor-email"
                  type="email"
                  placeholder="vendor@example.com"
                  className="w-full text-base"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="vendor-gstin">GSTIN</Label>
                <Input
                  id="vendor-gstin"
                  placeholder="27AAAAA0000A1Z5"
                  maxLength={15}
                  className="w-full text-base uppercase"
                  value={form.gstin}
                  onChange={(e) => setForm((f) => ({ ...f, gstin: e.target.value }))}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label>Vendor Type</Label>
                <Select value={form.vendor_type} onValueChange={(v) => setForm((f) => ({ ...f, vendor_type: v }))}>
                  <SelectTrigger className="w-full text-base">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    {VENDOR_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        {t.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5 sm:col-span-2">
                <Label htmlFor="vendor-address">Address</Label>
                <Textarea
                  id="vendor-address"
                  rows={3}
                  placeholder="Full billing address"
                  className="w-full text-base"
                  value={form.address}
                  onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                />
              </div>
            </div>
            <DialogFooter className="mt-6 flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                <Save className="mr-2 h-4 w-4" />
                {editingId ? "Update Vendor" : "Add Vendor"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!payTarget} onOpenChange={(open) => !open && setPayTarget(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Record Payment</DialogTitle>
          </DialogHeader>
          <div className="min-w-0 space-y-4">
            <p className="text-sm text-muted-foreground">
              {payTarget?.vendor.name} is owed {formatINR(payTarget?.dues ?? 0)}. The payment is applied to the oldest
              open purchases first.
            </p>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="vendor-pay-amount">Amount paid (₹)</Label>
              <Input
                id="vendor-pay-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                className="w-full text-base"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="mt-6 flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={() => setPayTarget(null)}>
              <X className="mr-2 h-4 w-4" />
              Cancel
            </Button>
            <Button type="button" onClick={confirmPayment} disabled={paying}>
              <Wallet className="mr-2 h-4 w-4" />
              Record Payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!linesVendor} onOpenChange={(open) => !open && setLinesVendor(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Purchases from {linesVendor?.name}</DialogTitle>
          </DialogHeader>
          {vendorLines.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No purchases from this vendor yet.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Source</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Base</TableHead>
                    <TableHead className="text-right">GST</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Due</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vendorLines.map((r) => (
                    <TableRow key={r.key}>
                      <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {r.source === "medicine" ? "Add Medicine" : "Inventory Purchase"}
                      </TableCell>
                      <TableCell className="min-w-[10rem] break-words">{r.item}</TableCell>
                      <TableCell className="break-words text-xs">{r.reference || "-"}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">{formatINR(r.base)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">{formatINR(r.gst)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(r.total)}</TableCell>
                      <TableCell className={`whitespace-nowrap text-right ${r.due > 0 ? "font-semibold text-destructive" : ""}`}>
                        {formatINR(r.due)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this vendor?</AlertDialogTitle>
            <AlertDialogDescription>
              Past entries keep the vendor name. This cannot be undone.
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
