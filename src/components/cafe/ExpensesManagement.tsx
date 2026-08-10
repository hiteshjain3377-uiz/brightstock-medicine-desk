import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fireAddonEvent } from "@/lib/addon-webhooks";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, Receipt, Wallet, TrendingDown } from "lucide-react";
import { format } from "date-fns";

interface ExpenseRow {
  id: string;
  expense_date: string;
  amount: number;
  category: string;
  description: string;
  vendor_name: string | null;
  payment_method: string | null;
  has_gst_bill: boolean;
  gst_rate: number;
  receipt_url: string | null;
  created_at: string;
}

const CATEGORIES = [
  "Rent", "Salaries", "Utilities", "Raw Materials", "Marketing",
  "Equipment", "Maintenance", "Transport", "Taxes", "Other",
];

const PAYMENT_METHODS = ["Cash", "UPI", "Card", "Bank Transfer", "Cheque"];

export function ExpensesManagement({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<ExpenseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    expense_date: format(new Date(), "yyyy-MM-dd"),
    amount: "",
    category: CATEGORIES[0],
    description: "",
    vendor_name: "",
    payment_method: "Cash",
    has_gst_bill: false,
    gst_rate: "0",
  });

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("SALEzy_expenses")
      .select("*")
      .eq("store_id", storeId)
      .order("expense_date", { ascending: false })
      .limit(500);
    if (error) {
      toast({ title: "Failed to load expenses", description: error.message, variant: "destructive" });
    } else {
      setRows((data ?? []) as ExpenseRow[]);
    }
    setLoading(false);
  };

  useEffect(() => { if (storeId) load(); /* eslint-disable-line */ }, [storeId]);

  const totals = useMemo(() => {
    const today = format(new Date(), "yyyy-MM-dd");
    const thisMonth = today.slice(0, 7);
    let totalAll = 0, totalToday = 0, totalMonth = 0;
    for (const r of rows) {
      const amt = Number(r.amount) || 0;
      totalAll += amt;
      if (r.expense_date === today) totalToday += amt;
      if (r.expense_date.startsWith(thisMonth)) totalMonth += amt;
    }
    return { totalAll, totalToday, totalMonth };
  }, [rows]);

  const reset = () => setForm({
    expense_date: format(new Date(), "yyyy-MM-dd"),
    amount: "",
    category: CATEGORIES[0],
    description: "",
    vendor_name: "",
    payment_method: "Cash",
    has_gst_bill: false,
    gst_rate: "0",
  });

  const onSubmit = async () => {
    const amount = Number(form.amount);
    if (!amount || amount <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    if (!form.description.trim()) {
      toast({ title: "Description is required", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    const { data, error } = await supabase
      .from("SALEzy_expenses")
      .insert({
        store_id: storeId,
        expense_date: form.expense_date,
        amount,
        category: form.category,
        description: form.description.trim(),
        vendor_name: form.vendor_name.trim() || null,
        payment_method: form.payment_method || null,
        has_gst_bill: form.has_gst_bill,
        gst_rate: Number(form.gst_rate) || 0,
      })
      .select()
      .single();
    setSubmitting(false);
    if (error || !data) {
      toast({ title: "Failed to add expense", description: error?.message, variant: "destructive" });
      return;
    }
    // Push to connected add-ons (Accountancy / Ledger / Payroll).
    void fireAddonEvent(storeId, "expense.created", {
      expense_id: data.id,
      expense_date: data.expense_date,
      amount: data.amount,
      category: data.category,
      description: data.description,
      vendor_name: data.vendor_name,
      payment_method: data.payment_method,
      has_gst_bill: data.has_gst_bill,
      gst_rate: data.gst_rate,
      receipt_url: data.receipt_url,
      created_at: data.created_at,
    });
    toast({ title: "Expense added" });
    setRows((prev) => [data as ExpenseRow, ...prev]);
    reset();
    setOpen(false);
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this expense?")) return;
    const { error } = await supabase.from("SALEzy_expenses").delete().eq("id", id);
    if (error) {
      toast({ title: "Failed to delete", description: error.message, variant: "destructive" });
      return;
    }
    setRows((prev) => prev.filter((r) => r.id !== id));
    toast({ title: "Expense deleted" });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-bold">Expenses</h2>
          <p className="text-sm text-muted-foreground">Track and manage business expenses</p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button><Plus className="h-4 w-4 mr-2" /> Add Expense</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>Add Expense</DialogTitle></DialogHeader>
            <div className="grid gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Date</Label>
                  <Input type="date" value={form.expense_date}
                    onChange={(e) => setForm({ ...form, expense_date: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Amount</Label>
                  <Input type="number" min="0" step="0.01" value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1">
                <Label>Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea rows={2} value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label>Vendor</Label>
                  <Input value={form.vendor_name}
                    onChange={(e) => setForm({ ...form, vendor_name: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label>Payment Method</Label>
                  <Select value={form.payment_method} onValueChange={(v) => setForm({ ...form, payment_method: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PAYMENT_METHODS.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="flex items-center justify-between rounded-md border p-3">
                <div>
                  <Label className="text-sm">GST Bill</Label>
                  <p className="text-xs text-muted-foreground">Has a GST invoice</p>
                </div>
                <Switch checked={form.has_gst_bill}
                  onCheckedChange={(v) => setForm({ ...form, has_gst_bill: v })} />
              </div>
              {form.has_gst_bill && (
                <div className="space-y-1">
                  <Label>GST Rate (%)</Label>
                  <Input type="number" min="0" step="0.01" value={form.gst_rate}
                    onChange={(e) => setForm({ ...form, gst_rate: e.target.value })} />
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button onClick={onSubmit} disabled={submitting}>
                {submitting ? "Saving..." : "Save Expense"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm text-muted-foreground">Today</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">₹{totals.totalToday.toFixed(2)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm text-muted-foreground">This Month</CardTitle>
            <TrendingDown className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">₹{totals.totalMonth.toFixed(2)}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm text-muted-foreground">All Time</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent><div className="text-2xl font-bold">₹{totals.totalAll.toFixed(2)}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Recent Expenses</CardTitle></CardHeader>
        <CardContent className="overflow-x-auto">
          {loading ? (
            <div className="py-8 text-center text-sm text-muted-foreground">Loading...</div>
          ) : rows.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">No expenses yet.</div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>GST</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.expense_date}</TableCell>
                    <TableCell><Badge variant="secondary">{r.category}</Badge></TableCell>
                    <TableCell className="max-w-[260px] truncate" title={r.description}>{r.description}</TableCell>
                    <TableCell>{r.vendor_name || "—"}</TableCell>
                    <TableCell>{r.payment_method || "—"}</TableCell>
                    <TableCell>{r.has_gst_bill ? `${r.gst_rate}%` : "—"}</TableCell>
                    <TableCell className="text-right font-medium">₹{Number(r.amount).toFixed(2)}</TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" onClick={() => onDelete(r.id)}>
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
