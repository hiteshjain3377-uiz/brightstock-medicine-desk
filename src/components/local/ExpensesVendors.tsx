import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Download, Eye, History, Pencil, Plus, ReceiptText, Save, Search, Trash2, Users, Wallet, X } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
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
  PAYMENT_MODES,
  listVendorSettlements,
  type VendorSettlement,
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
  preferred_payment_method: string;
  bank_name: string;
  bank_account_number: string;
  bank_ifsc: string;
  bank_account_holder: string;
  upi_id: string;
  credit_limit: string;
  opening_balance: string;
  rating: string;
  contract_start_date: string;
  contract_end_date: string;
  lead_time_days: string;
  default_tax_rate: string;
}

const EXTRA_BLANK = {
  preferred_payment_method: "upi",
  bank_name: "",
  bank_account_number: "",
  bank_ifsc: "",
  bank_account_holder: "",
  upi_id: "",
  credit_limit: "0",
  opening_balance: "0",
  rating: "0",
  contract_start_date: "",
  contract_end_date: "",
  lead_time_days: "0",
  default_tax_rate: "0",
};

const numText = (n: number | undefined) => String(n ?? 0);

const blankForm = (): VendorForm => ({
  ...EXTRA_BLANK,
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
  preferred_payment_method: v.preferred_payment_method ?? "upi",
  bank_name: v.bank_name ?? "",
  bank_account_number: v.bank_account_number ?? "",
  bank_ifsc: v.bank_ifsc ?? "",
  bank_account_holder: v.bank_account_holder ?? "",
  upi_id: v.upi_id ?? "",
  credit_limit: numText(v.credit_limit),
  opening_balance: numText(v.opening_balance),
  rating: numText(v.rating),
  contract_start_date: v.contract_start_date ?? "",
  contract_end_date: v.contract_end_date ?? "",
  lead_time_days: numText(v.lead_time_days),
  default_tax_rate: numText(v.default_tax_rate),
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
  const [payMethod, setPayMethod] = useState("Cash");
  const [settlements, setSettlements] = useState<VendorSettlement[]>([]);
  const [settlementSearch, setSettlementSearch] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [txVendor, setTxVendor] = useState("all");
  const [txDue, setTxDue] = useState<"all" | "due" | "paid">("all");

  const refresh = async () => {
    const [list, ops, lines, setl] = await Promise.all([
      listVendors(storeId),
      listOperationalExpenses(storeId),
      listInventoryExpenseRows(storeId),
      listVendorSettlements(storeId),
    ]);
    setSettlements(setl);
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

  // KPI cards describe the whole vendor list, not the table filters.
  const summary = useMemo(() => {
    const spend = vendorSpend(vendors, operational, inventoryRows);
    const all = vendors.map((v) => ({
      v,
      total: spend[v.id]?.total ?? 0,
      dues: spend[v.id]?.dues ?? 0,
      entries:
        inventoryRows.filter((r) => rowBelongsToVendor(r, v)).length +
        operational.filter((e) => (e.payee || "").trim().toLowerCase() === v.name.trim().toLowerCase()).length,
    }));
    return {
      total: vendors.length,
      active: vendors.filter((v) => (v.status ?? "active") === "active").length,
      entries: all.reduce((s, r) => s + r.entries, 0),
      spent: round2(all.reduce((s, r) => s + r.total, 0)),
      dues: round2(all.reduce((s, r) => s + r.dues, 0)),
      withDues: all.filter((r) => r.dues > 0).length,
    };
  }, [vendors, operational, inventoryRows]);

  const filteredSettlements = useMemo(() => {
    const q = settlementSearch.trim().toLowerCase();
    return settlements.filter(
      (s) =>
        !q ||
        [s.vendor_name, s.description, s.method].some((x) => (x || "").toLowerCase().includes(q)),
    );
  }, [settlements, settlementSearch]);

  // Vendor transactions: every purchase line plus every payment to a known vendor.
  const transactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return inventoryRows
      .map((r) => {
        const owner = vendors.find((v) => rowBelongsToVendor(r, v));
        return { r, vendorName: owner?.name ?? r.vendor_name, vendorId: owner?.id ?? "" };
      })
      .filter((t) => t.vendorName)
      .filter((t) => txVendor === "all" || t.vendorId === txVendor)
      .filter((t) => txDue === "all" || (txDue === "due" ? t.r.due > 0 : t.r.due <= 0))
      .filter(
        (t) =>
          !q || [t.vendorName, t.r.item, t.r.reference].some((x) => (x || "").toLowerCase().includes(q)),
      );
  }, [inventoryRows, vendors, txSearch, txVendor, txDue]);

  const txTotals = useMemo(() => {
    const amount = transactions.reduce((s, t) => s + t.r.total, 0);
    const due = transactions.reduce((s, t) => s + t.r.due, 0);
    return { count: transactions.length, amount: round2(amount), paid: round2(amount - due), due: round2(due) };
  }, [transactions]);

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
          preferred_payment_method: form.preferred_payment_method,
          bank_name: form.bank_name.trim(),
          bank_account_number: form.bank_account_number.trim(),
          bank_ifsc: form.bank_ifsc.trim().toUpperCase(),
          bank_account_holder: form.bank_account_holder.trim(),
          upi_id: form.upi_id.trim(),
          credit_limit: Number(form.credit_limit) || 0,
          opening_balance: Number(form.opening_balance) || 0,
          rating: Math.min(5, Math.max(0, Number(form.rating) || 0)),
          contract_start_date: form.contract_start_date,
          contract_end_date: form.contract_end_date,
          lead_time_days: Number(form.lead_time_days) || 0,
          default_tax_rate: Number(form.default_tax_rate) || 0,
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
      await saveVendor(storeId, { ...v, status }, v.id);
      toast({ title: "Status updated" });
      await refresh();
    } catch (err) {
      toast({ title: "Could not update status", description: String(err), variant: "destructive" });
    }
  };

  const openPay = (row: { vendor: ExpenseVendor; dues: number }) => {
    setPayTarget(row);
    setPayMethod("Cash");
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
      const applied = await recordVendorPayment(storeId, payTarget.vendor.id, amount, payMethod);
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

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {[
          { label: "Total Vendors", value: String(summary.total), danger: false },
          { label: "Active Vendors", value: String(summary.active), danger: false },
          { label: "Total Expense Entries", value: String(summary.entries), danger: false },
          { label: "Total Spent", value: formatINR(summary.spent), danger: false },
          { label: "Total Dues", value: formatINR(summary.dues), danger: summary.dues > 0 },
          { label: "Vendors With Dues", value: String(summary.withDues), danger: summary.withDues > 0 },
        ].map((card) => (
          <Card key={card.label} className="min-w-0">
            <CardContent className="space-y-1 p-4">
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className={`break-words text-xl font-bold ${card.danger ? "text-destructive" : ""}`}>{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Tabs defaultValue="directory" className="min-w-0 space-y-4">
        <TabsList className={PILL_TABS_LIST}>
          <TabsTrigger value="directory" className={PILL_TAB_TRIGGER + " gap-2"}>
            <Users className="h-4 w-4" /> Vendor Directory
          </TabsTrigger>
          <TabsTrigger value="settlements" className={PILL_TAB_TRIGGER + " gap-2"}>
            <History className="h-4 w-4" /> Settlement History
          </TabsTrigger>
          <TabsTrigger value="transactions" className={PILL_TAB_TRIGGER + " gap-2"}>
            <ReceiptText className="h-4 w-4" /> Vendor Transactions
          </TabsTrigger>
        </TabsList>

        <TabsContent value="settlements" className="min-w-0">
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <CardTitle className="text-base">Vendor Settlement History</CardTitle>
                <Input
                  placeholder="Search vendor, method..."
                  className="w-full text-base sm:w-72"
                  value={settlementSearch}
                  onChange={(e) => setSettlementSearch(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent className="min-w-0">
              {filteredSettlements.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No settlements recorded yet.</p>
              ) : (
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Method</TableHead>
                        <TableHead className="text-right">Amount Paid</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredSettlements.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell className="whitespace-nowrap">{s.settled_date}</TableCell>
                          <TableCell className="break-words font-medium">{s.vendor_name}</TableCell>
                          <TableCell className="min-w-[10rem] break-words text-xs text-muted-foreground">{s.description}</TableCell>
                          <TableCell>
                            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">{s.method}</span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(s.amount)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="transactions" className="min-w-0 space-y-4">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: "Transactions", value: String(txTotals.count), danger: false },
              { label: "Total Amount", value: formatINR(txTotals.amount), danger: false },
              { label: "Total Paid", value: formatINR(txTotals.paid), danger: false },
              { label: "Outstanding Dues", value: formatINR(txTotals.due), danger: txTotals.due > 0 },
            ].map((c) => (
              <Card key={c.label} className="min-w-0">
                <CardContent className="space-y-1 p-4">
                  <p className="text-sm text-muted-foreground">{c.label}</p>
                  <p className={`break-words text-xl font-bold ${c.danger ? "text-destructive" : ""}`}>{c.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ReceiptText className="h-4 w-4" /> Vendor Transaction History
              </CardTitle>
            </CardHeader>
            <CardContent className="min-w-0 space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Input
                  placeholder="Search vendor, item, reference..."
                  className="w-full text-base"
                  value={txSearch}
                  onChange={(e) => setTxSearch(e.target.value)}
                />
                <Select value={txVendor} onValueChange={setTxVendor}>
                  <SelectTrigger className="w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All vendors</SelectItem>
                    {vendors.map((v) => (
                      <SelectItem key={v.id} value={v.id}>
                        {v.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={txDue} onValueChange={(v) => setTxDue(v as "all" | "due" | "paid")}>
                  <SelectTrigger className="w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All</SelectItem>
                    <SelectItem value="due">With dues</SelectItem>
                    <SelectItem value="paid">Fully paid</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {transactions.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No transactions found.</p>
              ) : (
                <div className="min-w-0 max-w-full overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Payment</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="text-right">Paid</TableHead>
                        <TableHead className="text-right">Due</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {transactions.map(({ r, vendorName }) => (
                        <TableRow key={r.key}>
                          <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                          <TableCell className="break-words font-medium">{vendorName}</TableCell>
                          <TableCell className="min-w-[10rem] break-words">{r.item}</TableCell>
                          <TableCell className="text-xs">{r.method}</TableCell>
                          <TableCell className="whitespace-nowrap text-xs">
                            {r.source === "medicine" ? "Add Medicine" : "Inventory"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-right">{formatINR(r.total)}</TableCell>
                          <TableCell className="whitespace-nowrap text-right">{formatINR(r.total - r.due)}</TableCell>
                          <TableCell className={`whitespace-nowrap text-right ${r.due > 0 ? "font-semibold text-destructive" : ""}`}>
                            {r.due > 0 ? formatINR(r.due) : "-"}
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

        <TabsContent value="directory" className="min-w-0">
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
        </TabsContent>
      </Tabs>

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
              <div className="min-w-0 space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm((f) => ({ ...f, status: v as VendorStatus }))}>
                  <SelectTrigger className="w-full text-base">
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
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label>Preferred Payment Method</Label>
                <Select
                  value={form.preferred_payment_method}
                  onValueChange={(v) => setForm((f) => ({ ...f, preferred_payment_method: v }))}
                >
                  <SelectTrigger className="w-full text-base">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_MODES.map((m) => (
                      <SelectItem key={m} value={m.toLowerCase()}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {(
                [
                  ["upi_id", "UPI ID", "text", "name@bank"],
                  ["bank_name", "Bank Name", "text", ""],
                  ["bank_account_holder", "Account Holder", "text", ""],
                  ["bank_account_number", "Account Number", "text", ""],
                  ["bank_ifsc", "IFSC Code", "text", "SBIN0001234"],
                  ["credit_limit", "Credit Limit (₹)", "number", ""],
                  ["opening_balance", "Opening Balance (₹)", "number", ""],
                  ["rating", "Rating (0-5)", "number", ""],
                  ["lead_time_days", "Lead Time (days)", "number", ""],
                  ["default_tax_rate", "Default Tax Rate (%)", "number", ""],
                  ["contract_start_date", "Contract Start", "date", ""],
                  ["contract_end_date", "Contract End", "date", ""],
                ] as const
              ).map(([key, label, type, ph]) => (
                <div key={key} className="min-w-0 space-y-1.5">
                  <Label htmlFor={`vendor-${key}`}>{label}</Label>
                  <Input
                    id={`vendor-${key}`}
                    type={type}
                    inputMode={type === "number" ? "decimal" : undefined}
                    placeholder={ph}
                    className="w-full text-base"
                    value={form[key]}
                    onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                  />
                </div>
              ))}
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
              <Label>Payment method</Label>
              <Select value={payMethod} onValueChange={setPayMethod}>
                <SelectTrigger className="w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_MODES.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
