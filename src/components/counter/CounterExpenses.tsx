import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, Pencil, Trash2, Receipt } from "lucide-react";
import { format } from "date-fns";
import { supabase } from "@/lib/supabase";
import { insertRow, updateRow, deleteRow } from "@/lib/offline/writes";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/hooks/useCurrency";
import {
  CounterExpense,
  fetchCounterExpenses,
  fetchExpenseCategories,
  getDeviceKey,
} from "@/lib/counter-expenses";

interface Props {
  storeId: string;
  counterName: string;
  /** Business date (YYYY-MM-DD) the entries belong to. */
  businessDate: string;
  /** Report already saved/closed for this day — entries become read-only. */
  locked?: boolean;
  cashierName?: string;
  onChanged?: (rows: CounterExpense[]) => void;
}

export const CounterExpenses = ({
  storeId,
  counterName,
  businessDate,
  locked = false,
  cashierName,
  onChanged,
}: Props) => {
  const { toast } = useToast();
  const cs = useCurrency(storeId);
  const deviceKey = getDeviceKey();

  const [rows, setRows] = useState<CounterExpense[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CounterExpense | null>(null);
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const data = await fetchCounterExpenses({
      storeId,
      counterName,
      fromDate: businessDate,
      toDate: businessDate,
    });
    setRows(data);
    onChanged?.(data);
  };

  useEffect(() => {
    if (!storeId || !counterName || !businessDate) return;
    load();
    fetchExpenseCategories(storeId).then(setCategories);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId, counterName, businessDate]);

  const openAdd = () => {
    setEditing(null);
    setAmount("");
    setCategory(categories[0] || "");
    setNote("");
    setOpen(true);
  };

  const openEdit = (row: CounterExpense) => {
    setEditing(row);
    setAmount(String(row.amount));
    setCategory(row.category);
    setNote(row.note || "");
    setOpen(true);
  };

  const canModify = (row: CounterExpense) =>
    !locked && row.business_date === businessDate && row.created_by_key === deviceKey;

  const save = async () => {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    if (!category) {
      toast({ title: "Select a category", variant: "destructive" });
      return;
    }
    if (!note.trim()) {
      toast({ title: "Note is required", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      let queued = false;
      if (editing) {
        const res = await updateRow(
          storeId,
          "counter_expenses",
          editing.id,
          { amount: amt, category, note: note.trim() },
          { label: `Expense • ${category}` },
        );
        if (res.error) throw new Error(res.error);
        queued = res.queued;
      } else {
        const res = await insertRow(
          storeId,
          "counter_expenses",
          {
            store_id: storeId,
            counter_name: counterName,
            business_date: businessDate,
            amount: amt,
            category,
            note: note.trim(),
            cashier_name: cashierName || null,
            created_by_key: deviceKey,
            created_at: new Date().toISOString(),
          },
          `Expense • ${category}`,
        );
        if (res.error) throw new Error(res.error);
        queued = res.queued;
      }
      setOpen(false);
      await load();
      toast({
        title: editing ? "Expense updated" : "Expense added",
        description: queued ? "Saved on this device — it will upload when you're back online." : undefined,
      });
    } catch (e: any) {
      toast({ title: "Could not save expense", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (row: CounterExpense) => {
    const res = await deleteRow(storeId, "counter_expenses", row.id, `Expense • ${row.category}`);
    if (res.error) {
      toast({ title: "Could not delete", description: res.error, variant: "destructive" });
      return;
    }
    await load();
    toast({
      title: "Expense deleted",
      description: res.queued ? "Will sync once you're back online." : undefined,
    });
  };

  const total = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-lg flex items-center gap-2">
          <Receipt className="w-4 h-4" /> Today's Expenses
        </CardTitle>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{cs}{total.toFixed(2)} · {rows.length}</Badge>
          <Button size="sm" onClick={openAdd} disabled={locked}>
            <Plus className="w-4 h-4 mr-1" /> Add Expense
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No expenses recorded for this day.</p>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <div key={r.id} className="flex items-start justify-between gap-3 p-3 rounded-lg border">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{r.category}</span>
                    <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30">Cash</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground break-words">{r.note}</p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    {format(new Date(r.created_at), "hh:mm a")}
                    {r.cashier_name ? ` · ${r.cashier_name}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-bold text-red-600">-{cs}{Number(r.amount).toFixed(2)}</span>
                  {canModify(r) && (
                    <>
                      <Button variant="ghost" size="icon" onClick={() => openEdit(r)}>
                        <Pencil className="w-4 h-4" />
                      </Button>
                      <Button variant="ghost" size="icon" onClick={() => remove(r)}>
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
        {locked && (
          <p className="text-xs text-muted-foreground mt-3">
            Report saved for this day — expenses can no longer be changed.
          </p>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Edit Expense" : "Add Expense"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-2">
              <Label>Amount ({cs}) — paid in cash</Label>
              <Input
                inputMode="decimal"
                value={amount}
                placeholder="0"
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
              />
            </div>
            <div className="grid gap-2">
              <Label>Category</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                <SelectContent>
                  {categories.map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Note (required)</Label>
              <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was this for?" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Saving…" : "Save"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
