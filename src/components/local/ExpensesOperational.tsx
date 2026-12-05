import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { format } from "date-fns";
import { DatePresetDropdown } from "@/components/store/DatePresetDropdown";
import { QuickVendorDialog } from "@/components/local/QuickVendorDialog";
import { ExpensesAnalytics } from "@/components/local/ExpensesAnalytics";
import { ExpensesVendors } from "@/components/local/ExpensesVendors";
import { PnlStatement } from "@/components/accountancy/PnlStatement";
import { BalanceSheet } from "@/components/accountancy/BalanceSheet";
import { GstReports } from "@/components/accountancy/GstReports";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { BarChart3, Briefcase, CalendarClock, CheckCircle2, Download, Pencil, Plus, Receipt, Save, Scale, Search, Trash2, Truck, X, type LucideIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  GSTIN_PATTERN,
  OPERATIONAL_CATEGORIES,
  OPERATIONAL_CATEGORY_GROUPS,
  PAYMENT_MODES,
  RECURRENCE_OPTIONS,
  deleteOperationalExpense,
  formatINR,
  inDateRange,
  listOperationalExpenses,
  listVendors,
  periodRange,
  round2,
  saveOperationalExpense,
  todayISO,
  type ExpensePeriod,
  type ExpenseVendor,
  type OperationalExpense,
} from "@/lib/local-expenses";

interface ExpenseForm {
  expense_date: string;
  amount: string;
  category: string;
  note: string; // description
  payee: string; // vendor / payee
  payment_mode: string;
  invoice_number: string;
  invoice_date: string;
  gstin: string;
  has_gst_bill: boolean;
  gst_rate: string;
  tax_amount: string;
  is_recurring: boolean;
  recurrence: string;
  is_reimbursable: boolean;
  receipt_url: string;
  notes: string;
}

const blankForm = (): ExpenseForm => ({
  expense_date: todayISO(),
  amount: "",
  category: "",
  note: "",
  payee: "",
  payment_mode: "Cash",
  invoice_number: "",
  invoice_date: "",
  gstin: "",
  has_gst_bill: false,
  gst_rate: "0",
  tax_amount: "",
  is_recurring: false,
  recurrence: "monthly",
  is_reimbursable: false,
  receipt_url: "",
  notes: "",
});

interface PendingRecurring {
  key: string;
  latest: OperationalExpense;
  dueDate: string;
}

/** Next due date (YYYY-MM-DD): one month, quarter or year after the last posting. */
function nextDueDate(lastDate: string, recurrence: string): string {
  const months = recurrence === "yearly" ? 12 : recurrence === "quarterly" ? 3 : 1;
  const [y, m, d] = lastDate.split("-").map(Number);
  const next = new Date(y, m - 1 + months, d);
  const pad = (v: number) => String(v).padStart(2, "0");
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}`;
}

/** Labelled block of the Add Expense form. Fields sit on one grid: 2 columns on desktop, 1 on phones. */
function FormSection({
  title,
  children,
  cols = "sm:grid-cols-2",
}: {
  title: string;
  children: ReactNode;
  cols?: string;
}) {
  return (
    <section className="min-w-0 space-y-3 rounded-lg border border-border p-4">
      <h4 className="text-sm font-semibold">{title}</h4>
      <div className={`grid grid-cols-1 gap-x-4 gap-y-4 ${cols}`}>{children}</div>
    </section>
  );
}

type ExpenseSubTab = "expenses" | "analytics" | "vendors" | "accountancy" | "gst";

const EXPENSE_SUB_TABS: { value: ExpenseSubTab; label: string; icon: LucideIcon }[] = [
  { value: "expenses", label: "Expenses", icon: Briefcase },
  { value: "analytics", label: "Analytics", icon: BarChart3 },
  { value: "vendors", label: "Vendors", icon: Truck },
  { value: "accountancy", label: "Accountancy", icon: Scale },
  { value: "gst", label: "GST", icon: Receipt },
];

export function ExpensesOperational({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<OperationalExpense[]>([]);
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [form, setForm] = useState<ExpenseForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [vendorDialogOpen, setVendorDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<OperationalExpense | null>(null);
  const [period, setPeriod] = useState<ExpensePeriod>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [approveAmounts, setApproveAmounts] = useState<Record<string, string>>({});
  const [subTab, setSubTab] = useState<ExpenseSubTab>("expenses");

  const refresh = async () => {
    const [expenses, vendorList] = await Promise.all([listOperationalExpenses(storeId), listVendors(storeId)]);
    setRows(expenses);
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
        if (!inDateRange(r.expense_date, rangeFrom, rangeTo)) return false;
        if (categoryFilter !== "all" && r.category !== categoryFilter) return false;
        const q = search.trim().toLowerCase();
        return !q || [r.note, r.payee, r.category, r.invoice_number].some((v) => (v || "").toLowerCase().includes(q));
      }),
    [rows, rangeFrom, rangeTo, categoryFilter, search],
  );
  const filteredTotal = useMemo(() => round2(visible.reduce((sum, r) => sum + r.amount, 0)), [visible]);

  // Recurring series whose next period has arrived. Approving posts that period as a new entry.
  const pendingRecurring = useMemo<PendingRecurring[]>(() => {
    const series = new Map<string, OperationalExpense[]>();
    for (const r of rows) {
      if (!r.is_recurring) continue;
      const key = [r.category, (r.payee || "").toLowerCase(), (r.note || "").toLowerCase(), r.recurrence || "monthly"].join("||");
      series.set(key, [...(series.get(key) ?? []), r]);
    }
    const pending: PendingRecurring[] = [];
    series.forEach((arr, key) => {
      const latest = arr.reduce((a, b) => (b.expense_date > a.expense_date ? b : a));
      const dueDate = nextDueDate(latest.expense_date, latest.recurrence || "monthly");
      if (dueDate <= today) pending.push({ key, latest, dueDate });
    });
    return pending.sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [rows, today]);

  const kpis = useMemo(() => {
    const month = today.slice(0, 7);
    let todayTotal = 0;
    let monthTotal = 0;
    let total = 0;
    for (const r of rows) {
      total += r.amount;
      if (r.expense_date === today) todayTotal += r.amount;
      if (r.expense_date.startsWith(month)) monthTotal += r.amount;
    }
    return { todayTotal: round2(todayTotal), monthTotal: round2(monthTotal), total: round2(total) };
  }, [rows, today]);

  const update = <K extends keyof ExpenseForm>(key: K, value: ExpenseForm[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const openCreate = () => {
    setEditingId(null);
    setForm(blankForm());
    setDialogOpen(true);
  };

  const openEdit = (r: OperationalExpense) => {
    setEditingId(r.id);
    setForm({
      expense_date: r.expense_date,
      amount: String(r.amount),
      category: r.category,
      note: r.note ?? "",
      payee: r.payee ?? "",
      payment_mode: r.payment_mode || "Cash",
      invoice_number: r.invoice_number ?? "",
      invoice_date: r.invoice_date ?? "",
      gstin: r.gstin ?? "",
      has_gst_bill: !!r.has_gst_bill,
      gst_rate: String(r.gst_rate ?? 0),
      tax_amount: r.tax_amount != null ? String(r.tax_amount) : "",
      is_recurring: !!r.is_recurring,
      recurrence: r.recurrence || "monthly",
      is_reimbursable: !!r.is_reimbursable,
      receipt_url: r.receipt_url ?? "",
      notes: r.notes ?? "",
    });
    setDialogOpen(true);
  };

  const approvePending = async (p: PendingRecurring) => {
    const amount = Number(approveAmounts[p.key] ?? p.latest.amount);
    if (!(amount > 0)) {
      toast({ title: "Enter an amount greater than zero.", variant: "destructive" });
      return;
    }
    try {
      await saveOperationalExpense(storeId, {
        expense_date: p.dueDate,
        category: p.latest.category,
        amount: round2(amount),
        payee: p.latest.payee ?? "",
        payment_mode: p.latest.payment_mode || "Cash",
        note: p.latest.note ?? "",
        invoice_number: "",
        invoice_date: "",
        gstin: "",
        has_gst_bill: false,
        gst_rate: 0,
        tax_amount: 0,
        is_recurring: true,
        recurrence: p.latest.recurrence || "monthly",
        is_reimbursable: false,
        receipt_url: "",
        notes: "",
      });
      setApproveAmounts((m) => {
        const next = { ...m };
        delete next[p.key];
        return next;
      });
      toast({ title: "Recurring expense approved" });
      await refresh();
    } catch (err) {
      toast({ title: "Could not approve expense", description: String(err), variant: "destructive" });
    }
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const gstin = form.gstin.trim().toUpperCase();
    const basicsProblem = !form.expense_date
      ? "Pick a date."
      : !form.category
        ? "Choose a category."
        : !(amount > 0)
          ? "Enter an amount greater than zero."
          : "";
    const gstinProblem = gstin && !GSTIN_PATTERN.test(gstin) ? "GSTIN must be a valid 15-character GSTIN." : "";
    if (basicsProblem || gstinProblem) {
      toast({ title: "Check the expense", description: basicsProblem || gstinProblem, variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      await saveOperationalExpense(
        storeId,
        {
          expense_date: form.expense_date,
          category: form.category,
          amount: round2(amount),
          payee: form.payee.trim(),
          payment_mode: form.payment_mode,
          note: form.note.trim(),
          invoice_number: form.invoice_number.trim(),
          invoice_date: form.invoice_date,
          gstin,
          has_gst_bill: form.has_gst_bill,
          gst_rate: Number(form.gst_rate) || 0,
          tax_amount: round2(Number(form.tax_amount) || 0),
          is_recurring: form.is_recurring,
          recurrence: form.is_recurring ? form.recurrence : "",
          is_reimbursable: form.is_reimbursable,
          receipt_url: form.receipt_url.trim(),
          notes: form.notes.trim(),
        },
        editingId ?? undefined,
      );
      toast({ title: editingId ? "Expense updated" : "Expense added" });
      setDialogOpen(false);
      setEditingId(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not save expense", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteOperationalExpense(storeId, deleteTarget.id);
      toast({ title: "Expense deleted" });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not delete expense", description: String(err), variant: "destructive" });
    }
  };

  const exportExcel = () => {
    if (visible.length === 0) {
      toast({ title: "Nothing to export", description: "No expenses in this period." });
      return;
    }
    exportSheetsToExcel(
      [
        {
          name: "Operational Expenses",
          data: visible.map((r) => ({
            Date: r.expense_date,
            Category: r.category,
            "Vendor / Payee": r.payee || "",
            Description: r.note || "",
            "Payment Mode": r.payment_mode,
            "Invoice No": r.invoice_number ?? "",
            GSTIN: r.gstin ?? "",
            "Tax Amount": r.tax_amount ?? 0,
            Amount: r.amount,
          })),
          cols: [
            { wch: 12 },
            { wch: 28 },
            { wch: 24 },
            { wch: 30 },
            { wch: 14 },
            { wch: 16 },
            { wch: 18 },
            { wch: 12 },
            { wch: 12 },
          ],
        },
      ],
      `operational-expenses-${today}`,
    );
  };

  return (
    <div className="min-w-0 space-y-4">
      <div data-admin-page-header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">Operational Expenses</h2>
          <p className="text-sm text-muted-foreground">Track and manage business expenses</p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="mr-2 h-4 w-4" />
          Add Expense
        </Button>
      </div>

      <Tabs value={subTab} onValueChange={(v) => setSubTab(v as ExpenseSubTab)} className="hidden w-full min-w-0 md:block">
        <TabsList className={PILL_TABS_LIST + " max-w-full"}>
          {EXPENSE_SUB_TABS.map((t) => (
            <TabsTrigger key={t.value} value={t.value} className={PILL_TAB_TRIGGER + " items-center gap-2"}>
              <t.icon className="h-4 w-4" />
              {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="w-full min-w-0 space-y-1.5 md:hidden">
        <Label>Section</Label>
        <Select value={subTab} onValueChange={(v) => setSubTab(v as ExpenseSubTab)}>
          <SelectTrigger aria-label="Choose a section" className="h-11 w-full text-base">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EXPENSE_SUB_TABS.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                <span className="flex items-center gap-2">
                  <t.icon className="h-4 w-4" />
                  {t.label}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {subTab === "analytics" && <ExpensesAnalytics rows={rows} />}
      {subTab === "vendors" && <ExpensesVendors storeId={storeId} />}
      {subTab === "accountancy" && (
        <div className="min-w-0 space-y-6">
          <PnlStatement storeId={storeId} />
          <BalanceSheet storeId={storeId} />
        </div>
      )}
      {subTab === "gst" && <GstReports storeId={storeId} />}

      <div className={subTab !== "expenses" ? "hidden" : "min-w-0 space-y-4"}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Today", value: formatINR(kpis.todayTotal), hint: undefined as string | undefined },
          { label: "This Month", value: formatINR(kpis.monthTotal), hint: undefined },
          { label: "Total", value: formatINR(kpis.total), hint: undefined },
          { label: "Filtered", value: formatINR(filteredTotal), hint: `${visible.length} entries` },
        ].map((card) => (
          <Card key={card.label} className="min-w-0">
            <CardContent className="space-y-1 p-4">
              <p className="text-sm text-muted-foreground">{card.label}</p>
              <p className="break-words text-xl font-bold">{card.value}</p>
              {card.hint && <p className="text-xs text-muted-foreground">{card.hint}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      {pendingRecurring.length > 0 && (
        <Card className="min-w-0 border-primary/40 bg-primary/5">
          <CardContent className="min-w-0 space-y-3 pt-6">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <CalendarClock className="h-4 w-4 text-primary" />
              Pending recurring approvals
              <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">{pendingRecurring.length}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              These recurring expenses are due this period. Approve to post them (edit the amount if needed).
            </p>
            {pendingRecurring.map((p) => (
              <div
                key={p.key}
                className="flex min-w-0 flex-col gap-3 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="break-words text-sm font-medium">{p.latest.category}</p>
                  <p className="break-words text-xs text-muted-foreground">
                    {p.latest.payee ? `${p.latest.payee} · ` : ""}
                    {p.latest.recurrence || "monthly"} · Due {p.dueDate} · Last posted {p.latest.expense_date}
                  </p>
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <Input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    aria-label="Amount to approve"
                    className="w-full text-base sm:w-32"
                    value={approveAmounts[p.key] ?? String(p.latest.amount)}
                    onChange={(e) => setApproveAmounts((m) => ({ ...m, [p.key]: e.target.value }))}
                  />
                  <Button onClick={() => approvePending(p)} className="shrink-0">
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Approve
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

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
              <Label>Category</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="h-11 w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All categories</SelectItem>
                  {OPERATIONAL_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="op-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="op-search"
                  placeholder="Description, payee, category or invoice..."
                  aria-label="Search expenses"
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
            <p className="py-6 text-center text-sm text-muted-foreground">No operational expenses in this period.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Vendor / Payee</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead>Invoice</TableHead>
                    <TableHead className="text-right">Base Amount</TableHead>
                    <TableHead className="text-right">GST Amount</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap">{r.expense_date}</TableCell>
                      <TableCell className="break-words">{r.category}</TableCell>
                      <TableCell className="break-words">
                        {r.payee || "-"}
                        {r.note && <span className="block text-xs text-muted-foreground">{r.note}</span>}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{r.payment_mode}</TableCell>
                      <TableCell className="break-words">{r.invoice_number || "-"}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">{formatINR(r.amount - (r.tax_amount ?? 0))}</TableCell>
                      <TableCell className="whitespace-nowrap text-right text-muted-foreground">
                        {r.tax_amount ? formatINR(r.tax_amount) : "-"}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(r.amount)}</TableCell>
                      <TableCell className="whitespace-nowrap text-right">
                        <Button variant="ghost" size="icon" aria-label="Edit expense" onClick={() => openEdit(r)}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Delete expense"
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

      </div>

      <datalist id="op-vendor-options">
        {vendors.map((v) => (
          <option key={v.id} value={v.name} />
        ))}
      </datalist>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Expense" : "Add Expense"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="min-w-0">
            <div className="space-y-4">
              <FormSection title="Expense details">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-expense-date">Date</Label>
                  <Input
                    id="op-expense-date"
                    type="date"
                    className="h-11 w-full text-base"
                    value={form.expense_date}
                    onChange={(e) => update("expense_date", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label>Category *</Label>
                  <Select value={form.category} onValueChange={(v) => update("category", v)}>
                    <SelectTrigger className="h-11 w-full text-base">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {OPERATIONAL_CATEGORY_GROUPS.map((g) => (
                        <SelectGroup key={g.label}>
                          <SelectLabel>{g.label}</SelectLabel>
                          {g.items.map((c) => (
                            <SelectItem key={c} value={c}>
                              {c}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="min-w-0 space-y-1.5 sm:col-span-2">
                  <Label htmlFor="op-expense-note">Description</Label>
                  <Textarea
                    id="op-expense-note"
                    rows={3}
                    placeholder="What was this expense for?"
                    className="w-full text-base"
                    value={form.note}
                    onChange={(e) => update("note", e.target.value)}
                  />
                </div>
              </FormSection>

              <FormSection title="Vendor & payment">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label htmlFor="op-expense-payee">Vendor / Payee</Label>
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
                  <Input
                    id="op-expense-payee"
                    list="op-vendor-options"
                    placeholder="Who was paid"
                    className="h-11 w-full text-base"
                    value={form.payee}
                    onChange={(e) => update("payee", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label>Payment mode</Label>
                  <Select value={form.payment_mode} onValueChange={(v) => update("payment_mode", v)}>
                    <SelectTrigger className="h-11 w-full text-base">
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
                  <Label htmlFor="op-invoice-number">Invoice number</Label>
                  <Input
                    id="op-invoice-number"
                    placeholder="Optional"
                    className="h-11 w-full text-base"
                    value={form.invoice_number}
                    onChange={(e) => update("invoice_number", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-invoice-date">Invoice date</Label>
                  <Input
                    id="op-invoice-date"
                    type="date"
                    className="h-11 w-full text-base"
                    value={form.invoice_date}
                    onChange={(e) => update("invoice_date", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5 sm:col-span-2">
                  <Label htmlFor="op-gstin">GSTIN</Label>
                  <Input
                    id="op-gstin"
                    placeholder="15-character GSTIN (optional)"
                    maxLength={15}
                    className="h-11 w-full text-base uppercase"
                    value={form.gstin}
                    onChange={(e) => update("gstin", e.target.value)}
                  />
                </div>
              </FormSection>

              <FormSection title="Amounts & GST" cols="sm:grid-cols-3">
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-base-amount">Base amount (₹)</Label>
                  <Input
                    id="op-base-amount"
                    readOnly
                    tabIndex={-1}
                    className="h-11 w-full bg-muted text-base"
                    value={Math.max(0, (Number(form.amount) || 0) - (Number(form.tax_amount) || 0)).toFixed(2)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-tax-amount">GST amount (₹)</Label>
                  <Input
                    id="op-tax-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    className="h-11 w-full text-base"
                    value={form.tax_amount}
                    onChange={(e) => update("tax_amount", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-expense-amount">Total amount (₹) *</Label>
                  <Input
                    id="op-expense-amount"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                    className="h-11 w-full text-base"
                    value={form.amount}
                    onChange={(e) => update("amount", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5">
                  <Label htmlFor="op-gst-rate">GST rate (%)</Label>
                  <Input
                    id="op-gst-rate"
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    className="h-11 w-full text-base"
                    value={form.gst_rate}
                    onChange={(e) => update("gst_rate", e.target.value)}
                  />
                </div>
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border p-3 sm:col-span-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Has GST bill</p>
                    <p className="text-xs text-muted-foreground">Turn on when the bill shows GST</p>
                  </div>
                  <Switch
                    aria-label="Has GST bill"
                    checked={form.has_gst_bill}
                    onCheckedChange={(checked) => update("has_gst_bill", checked)}
                  />
                </div>
              </FormSection>

              <FormSection title="Options">
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border p-3 sm:col-span-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Recurring expense</p>
                    <p className="text-xs text-muted-foreground">Rent, subscriptions and other repeat costs</p>
                  </div>
                  <Switch
                    aria-label="Recurring expense"
                    checked={form.is_recurring}
                    onCheckedChange={(checked) => update("is_recurring", checked)}
                  />
                </div>
                {form.is_recurring && (
                  <div className="min-w-0 space-y-1.5">
                    <Label>Repeats</Label>
                    <Select value={form.recurrence} onValueChange={(v) => update("recurrence", v)}>
                      <SelectTrigger className="h-11 w-full text-base">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {RECURRENCE_OPTIONS.map((r) => (
                          <SelectItem key={r} value={r} className="capitalize">
                            {r}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-border p-3 sm:col-span-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">Reimbursable</p>
                    <p className="text-xs text-muted-foreground">Paid by staff and to be paid back</p>
                  </div>
                  <Switch
                    aria-label="Reimbursable"
                    checked={form.is_reimbursable}
                    onCheckedChange={(checked) => update("is_reimbursable", checked)}
                  />
                </div>
              </FormSection>

              <FormSection title="Receipt & notes">
                <div className="min-w-0 space-y-1.5 sm:col-span-2">
                  <Label htmlFor="op-receipt-url">Receipt link</Label>
                  <Input
                    id="op-receipt-url"
                    type="url"
                    placeholder="https://"
                    className="h-11 w-full text-base"
                    value={form.receipt_url}
                    onChange={(e) => update("receipt_url", e.target.value)}
                  />
                </div>
                <div className="min-w-0 space-y-1.5 sm:col-span-2">
                  <Label htmlFor="op-expense-notes">Notes</Label>
                  <Textarea
                    id="op-expense-notes"
                    rows={3}
                    placeholder="Internal notes"
                    className="w-full text-base"
                    value={form.notes}
                    onChange={(e) => update("notes", e.target.value)}
                  />
                </div>
              </FormSection>
            </div>

            <DialogFooter className="mt-6 flex-col gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                <X className="mr-2 h-4 w-4" />
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Save Expense"}
              </Button>
            </DialogFooter>
          </form>
          <QuickVendorDialog
            storeId={storeId}
            open={vendorDialogOpen}
            onOpenChange={setVendorDialogOpen}
            defaultType="operational"
            onSaved={async (v) => {
              await refresh();
              setForm((f) => ({ ...f, payee: v.name }));
            }}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this expense?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the expense from this device. This cannot be undone.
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
