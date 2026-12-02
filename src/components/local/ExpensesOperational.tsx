import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Pencil, Plus, Save, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  OPERATIONAL_CATEGORIES,
  PAYMENT_MODES,
  deleteOperationalExpense,
  formatINR,
  inDateRange,
  listOperationalExpenses,
  round2,
  saveOperationalExpense,
  todayISO,
  type OperationalExpense,
} from "@/lib/local-expenses";

interface ExpenseForm {
  expense_date: string;
  category: string;
  amount: string;
  payee: string;
  payment_mode: string;
  note: string;
}

const blankForm = (): ExpenseForm => ({
  expense_date: todayISO(),
  category: "",
  amount: "",
  payee: "",
  payment_mode: "Cash",
  note: "",
});

export function ExpensesOperational({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<OperationalExpense[]>([]);
  const [form, setForm] = useState<ExpenseForm>(blankForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = async () => {
    setRows(await listOperationalExpenses(storeId));
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const visible = useMemo(() => rows.filter((r) => inDateRange(r.expense_date, from, to)), [rows, from, to]);
  const total = useMemo(() => round2(visible.reduce((sum, r) => sum + r.amount, 0)), [visible]);

  const update = (key: keyof ExpenseForm, value: string) => setForm((f) => ({ ...f, [key]: value }));

  const resetForm = () => {
    setForm(blankForm());
    setEditingId(null);
  };

  const startEdit = (r: OperationalExpense) => {
    setEditingId(r.id);
    setForm({
      expense_date: r.expense_date,
      category: r.category,
      amount: String(r.amount),
      payee: r.payee,
      payment_mode: r.payment_mode,
      note: r.note,
    });
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const problem = !form.expense_date
      ? "Pick a date."
      : !form.category
        ? "Choose a category."
        : !(amount > 0)
          ? "Enter an amount greater than zero."
          : "";
    if (problem) {
      toast({ title: "Check the expense", description: problem, variant: "destructive" });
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
        },
        editingId ?? undefined,
      );
      toast({ title: editingId ? "Expense updated" : "Expense added" });
      resetForm();
      await refresh();
    } catch (err) {
      toast({ title: "Could not save expense", description: String(err), variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (r: OperationalExpense) => {
    if (!window.confirm("Delete this expense?")) return;
    await deleteOperationalExpense(storeId, r.id);
    if (editingId === r.id) resetForm();
    toast({ title: "Expense deleted" });
    await refresh();
  };

  return (
    <div className="min-w-0 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId ? "Edit operational expense" : "Add operational expense"}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="op-expense-date">Date</Label>
              <Input
                id="op-expense-date"
                type="date"
                className="w-full text-base"
                value={form.expense_date}
                onChange={(e) => update("expense_date", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => update("category", v)}>
                <SelectTrigger className="w-full text-base">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {OPERATIONAL_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="op-expense-amount">Amount (₹)</Label>
              <Input
                id="op-expense-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="0.00"
                className="w-full text-base"
                value={form.amount}
                onChange={(e) => update("amount", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="op-expense-payee">Payee</Label>
              <Input
                id="op-expense-payee"
                placeholder="Who was paid"
                className="w-full text-base"
                value={form.payee}
                onChange={(e) => update("payee", e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label>Payment mode</Label>
              <Select value={form.payment_mode} onValueChange={(v) => update("payment_mode", v)}>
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
            <div className="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="op-expense-note">Note</Label>
              <Textarea
                id="op-expense-note"
                rows={2}
                placeholder="Optional details"
                className="w-full text-base"
                value={form.note}
                onChange={(e) => update("note", e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={saving}>
                {editingId ? <Save className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}
                {editingId ? "Save changes" : "Add expense"}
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
              <Label htmlFor="op-filter-from">From</Label>
              <Input
                id="op-filter-from"
                type="date"
                className="w-full text-base"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="op-filter-to">To</Label>
              <Input
                id="op-filter-to"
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
            <span className="text-muted-foreground">{visible.length} entries in range</span>
            <span className="font-semibold">Total: {formatINR(total)}</span>
          </div>

          {visible.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">No operational expenses yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Payee</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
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
                    <TableCell className="whitespace-nowrap text-right">{formatINR(r.amount)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <Button variant="ghost" size="icon" aria-label="Edit expense" onClick={() => startEdit(r)}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" aria-label="Delete expense" onClick={() => handleDelete(r)}>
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
