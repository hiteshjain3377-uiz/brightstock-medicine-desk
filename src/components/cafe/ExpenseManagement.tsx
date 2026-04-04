import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays } from "date-fns";
import {
  CalendarIcon, RefreshCw, Plus, Trash2, Edit2,
  Building, ShoppingCart, Share2, TrendingDown,
  Wallet, PieChart, BarChart3, ArrowDown, ArrowUp, Download
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currencies";
import * as XLSX from "xlsx";

interface ExpenseManagementProps {
  storeId: string;
}

type DateRange = { from: Date; to: Date };

const FIXED_EXPENSE_CATEGORIES = [
  "Rent", "Salary / Wages", "Electricity / Utilities",
  "Insurance", "License / Permits", "Marketing / Ads", "Maintenance / Repairs",
];

const DAILY_EXPENSE_CATEGORIES = [
  "Purchase / Raw Materials", "Gas / Fuel", "Packaging",
  "Transport / Delivery", "Miscellaneous",
];

const CATEGORY_COLORS: Record<string, string> = {
  "Rent": "bg-blue-500",
  "Salary / Wages": "bg-indigo-500",
  "Electricity / Utilities": "bg-yellow-500",
  "Insurance": "bg-teal-500",
  "License / Permits": "bg-cyan-500",
  "Marketing / Ads": "bg-pink-500",
  "Maintenance / Repairs": "bg-orange-500",
  "Purchase / Raw Materials": "bg-red-500",
  "Gas / Fuel": "bg-amber-600",
  "Packaging": "bg-violet-500",
  "Transport / Delivery": "bg-emerald-500",
  "Miscellaneous": "bg-gray-500",
};

export const ExpenseManagement = ({ storeId }: ExpenseManagementProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState("INR");
  const [dateRange, setDateRange] = useState<DateRange>({ from: new Date(), to: new Date() });
  const [activePreset, setActivePreset] = useState<string>("today");
  const [expenses, setExpenses] = useState<any[]>([]);

  // Expense form
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [expenseType, setExpenseType] = useState<"fixed" | "daily">("daily");
  const [expenseForm, setExpenseForm] = useState({
    description: "", category: "Purchase / Raw Materials", amount: "",
    vendor_name: "", payment_method: "cash",
    expense_date: format(new Date(), "yyyy-MM-dd"),
    has_gst_bill: false, gst_rate: "0",
  });

  const currencySymbol = getCurrencySymbol(currency);

  useEffect(() => { fetchData(); fetchCurrency(); }, [storeId, dateRange]);

  const fetchCurrency = async () => {
    const { data } = await supabase.from("stores").select("currency").eq("id", storeId).single();
    if (data?.currency) setCurrency(data.currency);
  };

  const fetchData = async () => {
    setLoading(true);
    const fromStr = format(dateRange.from, "yyyy-MM-dd");
    const toStr = format(dateRange.to, "yyyy-MM-dd");
    
    // Fetch all fixed expenses (no date filter) and daily expenses (with date filter)
    const [fixedRes, dailyRes] = await Promise.all([
      supabase
        .from("expenses")
        .select("*")
        .eq("store_id", storeId)
        .in("category", FIXED_EXPENSE_CATEGORIES)
        .order("expense_date", { ascending: false }),
      supabase
        .from("expenses")
        .select("*")
        .eq("store_id", storeId)
        .not("category", "in", `(${FIXED_EXPENSE_CATEGORIES.map(c => `"${c}"`).join(",")})`)
        .gte("expense_date", fromStr)
        .lte("expense_date", toStr)
        .order("expense_date", { ascending: false }),
    ]);
    
    setExpenses([...(fixedRes.data || []), ...(dailyRes.data || [])]);
    setLoading(false);
  };

  // Computed
  const fixedExpenses = useMemo(() => expenses.filter(e => FIXED_EXPENSE_CATEGORIES.includes(e.category)), [expenses]);
  const dailyExpenses = useMemo(() => expenses.filter(e => !FIXED_EXPENSE_CATEGORIES.includes(e.category)), [expenses]);
  const totalAll = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const totalFixed = useMemo(() => fixedExpenses.reduce((s, e) => s + e.amount, 0), [fixedExpenses]);
  const totalDaily = useMemo(() => dailyExpenses.reduce((s, e) => s + e.amount, 0), [dailyExpenses]);

  const expensesByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const paymentMethodSplit = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => {
      const method = e.payment_method || "cash";
      map[method] = (map[method] || 0) + e.amount;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const topCategory = expensesByCategory[0];
  const avgDailyExpense = totalDaily > 0 && dailyExpenses.length > 0 ? totalDaily / dailyExpenses.length : 0;

  const setPresetRange = (preset: string) => {
    const now = new Date();
    setActivePreset(preset);
    switch (preset) {
      case "today": setDateRange({ from: now, to: now }); break;
      case "week": setDateRange({ from: subDays(now, 7), to: now }); break;
      case "month": setDateRange({ from: startOfMonth(now), to: endOfMonth(now) }); break;
      case "year": setDateRange({ from: startOfYear(now), to: endOfYear(now) }); break;
    }
  };

  const formatAmount = (amount: number) => `${currencySymbol}${Math.abs(amount).toFixed(2)}`;

  // CRUD
  const resetExpenseForm = () => {
    setExpenseForm({ description: "", category: expenseType === "fixed" ? "Rent" : "Purchase / Raw Materials", amount: "", vendor_name: "", payment_method: "cash", expense_date: format(new Date(), "yyyy-MM-dd"), has_gst_bill: false, gst_rate: "0" });
    setEditingExpense(null);
  };

  const openAddExpense = (type: "fixed" | "daily") => {
    setExpenseType(type);
    setExpenseForm({ description: "", category: type === "fixed" ? "Rent" : "Purchase / Raw Materials", amount: "", vendor_name: "", payment_method: "cash", expense_date: format(new Date(), "yyyy-MM-dd"), has_gst_bill: false, gst_rate: "0" });
    setEditingExpense(null);
    setExpenseDialogOpen(true);
  };

  const handleSaveExpense = async () => {
    if (!expenseForm.description || !expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      toast({ title: "Please fill required fields", variant: "destructive" }); return;
    }
    const payload = {
      store_id: storeId, description: expenseForm.description, category: expenseForm.category,
      amount: parseFloat(expenseForm.amount), vendor_name: expenseForm.vendor_name || null,
      payment_method: expenseForm.payment_method, expense_date: expenseForm.expense_date,
      has_gst_bill: parseFloat(expenseForm.gst_rate) > 0, gst_rate: parseFloat(expenseForm.gst_rate),
    };
    if (editingExpense) {
      const { error } = await supabase.from("expenses").update(payload).eq("id", editingExpense.id);
      if (error) { toast({ title: "Error updating expense", variant: "destructive" }); return; }
      toast({ title: "Expense updated" });
    } else {
      const { error } = await supabase.from("expenses").insert(payload);
      if (error) { toast({ title: "Error adding expense", variant: "destructive" }); return; }
      toast({ title: "Expense added" });
    }
    setExpenseDialogOpen(false); resetExpenseForm(); fetchData();
  };

  const handleDeleteExpense = async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) { toast({ title: "Error deleting expense", variant: "destructive" }); return; }
    toast({ title: "Expense deleted" }); fetchData();
  };

  const openEditExpense = (e: any) => {
    setEditingExpense(e);
    setExpenseType(FIXED_EXPENSE_CATEGORIES.includes(e.category) ? "fixed" : "daily");
    setExpenseForm({
      description: e.description, category: e.category, amount: String(e.amount),
      vendor_name: e.vendor_name || "", payment_method: e.payment_method || "cash",
      expense_date: e.expense_date, has_gst_bill: e.has_gst_bill ?? false,
      gst_rate: String(e.gst_rate ?? 0),
    });
    setExpenseDialogOpen(true);
  };

  const shareExpenses = async () => {
    const link = `${window.location.origin}/shared/accounting/${storeId}?tab=expenses`;
    if (navigator.share) {
      try { await navigator.share({ text: `📊 Expenses\n${link}`, url: link }); return; } catch {}
    }
    try { await navigator.clipboard.writeText(link); toast({ title: "Link copied!" }); } catch { toast({ title: "Could not share", variant: "destructive" }); }
  };

  const exportFixedExpenses = () => {
    const data = fixedExpenses.map(e => ({
      Date: format(new Date(e.expense_date), "dd-MM-yyyy"),
      Category: e.category, Description: e.description,
      Vendor: e.vendor_name || "", Payment: e.payment_method || "",
      "GST Rate": `${e.gst_rate || 0}%`, Amount: e.amount,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Fixed Expenses");
    XLSX.writeFile(wb, `Fixed_Expenses_${format(new Date(), "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "Fixed expenses downloaded." });
  };

  const exportDailyExpenses = () => {
    const data = dailyExpenses.map(e => ({
      Date: format(new Date(e.expense_date), "dd-MM-yyyy"),
      Category: e.category, Description: e.description,
      Vendor: e.vendor_name || "", Payment: e.payment_method || "",
      "GST Rate": `${e.gst_rate || 0}%`, Amount: e.amount,
    }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), "Daily Expenses");
    XLSX.writeFile(wb, `Daily_Expenses_${format(dateRange.from, "dd_MMM")}_to_${format(dateRange.to, "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "Daily expenses downloaded." });
  };

  const ExpenseTable = ({ items, emptyMsg }: { items: any[]; emptyMsg: string }) => (
    <div className="rounded-lg border overflow-auto max-h-[400px]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Date</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead className="w-20">Payment</TableHead>
            <TableHead className="w-20 text-center">GST</TableHead>
            <TableHead className="text-right w-24">Amount</TableHead>
            <TableHead className="w-20">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{emptyMsg}</TableCell></TableRow>
          ) : items.map(e => (
            <TableRow key={e.id}>
              <TableCell className="text-xs">{format(new Date(e.expense_date), "dd MMM yy")}</TableCell>
              <TableCell><Badge variant="secondary" className="text-xs">{e.category}</Badge></TableCell>
              <TableCell className="text-sm">{e.description}</TableCell>
              <TableCell className="text-xs text-muted-foreground">{e.vendor_name || "-"}</TableCell>
              <TableCell><Badge variant="outline" className="text-xs capitalize">{e.payment_method || "cash"}</Badge></TableCell>
              <TableCell className="text-center">{e.gst_rate > 0 ? <Badge className="bg-green-100 text-green-800 text-xs">{e.gst_rate}%</Badge> : <span className="text-xs text-muted-foreground">0%</span>}</TableCell>
              <TableCell className="text-right text-sm font-medium text-destructive">{formatAmount(e.amount)}</TableCell>
              <TableCell>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditExpense(e)}><Edit2 className="w-3 h-3" /></Button>
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteExpense(e.id)}><Trash2 className="w-3 h-3" /></Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        {items.length > 0 && (
          <TableFooter>
            <TableRow>
              <TableCell colSpan={6} className="font-semibold">Total</TableCell>
              <TableCell className="text-right font-bold text-destructive">{formatAmount(items.reduce((s, e) => s + e.amount, 0))}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        )}
      </Table>
    </div>
  );

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Expense Dialog */}
      <Dialog open={expenseDialogOpen} onOpenChange={(open) => { setExpenseDialogOpen(open); if (!open) resetExpenseForm(); }}>
        <DialogContent aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>{editingExpense ? "Edit Expense" : `Add ${expenseType === "fixed" ? "Fixed" : "Daily"} Expense`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category *</Label>
                <Select value={expenseForm.category} onValueChange={v => setExpenseForm(p => ({ ...p, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {(expenseType === "fixed" ? FIXED_EXPENSE_CATEGORIES : DAILY_EXPENSE_CATEGORIES).map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Amount ({currencySymbol}) *</Label>
                <Input type="number" placeholder="0.00" value={expenseForm.amount} onChange={e => setExpenseForm(p => ({ ...p, amount: e.target.value }))} />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Description *</Label>
              <Input placeholder="e.g. Monthly rent, Chicken purchase" value={expenseForm.description} onChange={e => setExpenseForm(p => ({ ...p, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Vendor / Supplier</Label>
                <Input placeholder="e.g. Metro, Local vendor" value={expenseForm.vendor_name} onChange={e => setExpenseForm(p => ({ ...p, vendor_name: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>Payment Method</Label>
                <Select value={expenseForm.payment_method} onValueChange={v => setExpenseForm(p => ({ ...p, payment_method: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cash">Cash</SelectItem>
                    <SelectItem value="upi">UPI</SelectItem>
                    <SelectItem value="card">Card</SelectItem>
                    <SelectItem value="bank_transfer">Bank Transfer</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date</Label>
                <Input type="date" value={expenseForm.expense_date} onChange={e => setExpenseForm(p => ({ ...p, expense_date: e.target.value }))} />
              </div>
              <div className="space-y-2">
                <Label>GST Rate</Label>
                <Select value={expenseForm.gst_rate} onValueChange={v => setExpenseForm(p => ({ ...p, gst_rate: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="0">0% (No GST)</SelectItem>
                    <SelectItem value="5">5%</SelectItem>
                    <SelectItem value="12">12%</SelectItem>
                    <SelectItem value="18">18%</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button onClick={handleSaveExpense} className="w-full">
              {editingExpense ? "Update Expense" : "Add Expense"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Header - Unique design for Expenses */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Expense Tracker</h2>
          <p className="text-sm text-muted-foreground">Track & manage all your fixed and daily expenses</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {["today", "week", "month", "year"].map(p => (
            <Button key={p} variant={activePreset === p ? "default" : "outline"} size="sm" onClick={() => setPresetRange(p)} className="capitalize">
              {p === "week" ? "7 Days" : p}
            </Button>
          ))}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1">
                <CalendarIcon className="w-3.5 h-3.5" />
                {format(dateRange.from, "dd MMM")} - {format(dateRange.to, "dd MMM yy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                mode="range"
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={(range) => {
                  if (range?.from && range?.to) { setDateRange({ from: range.from, to: range.to }); setActivePreset("custom"); }
                }}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="sm" onClick={fetchData}><RefreshCw className="w-3.5 h-3.5" /></Button>
        </div>
      </div>

      {/* Analytics Overview - Unique to Expenses page */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Total Expenses</p>
            <p className="text-2xl font-bold text-foreground">{formatAmount(totalAll)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">{expenses.length} transactions</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Fixed Expenses</p>
            <p className="text-2xl font-bold text-foreground">{formatAmount(totalFixed)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">{fixedExpenses.length} entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Daily Expenses</p>
            <p className="text-2xl font-bold text-foreground">{formatAmount(totalDaily)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">{dailyExpenses.length} entries</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground mb-1">Avg per Transaction</p>
            <p className="text-2xl font-bold text-foreground">{formatAmount(expenses.length > 0 ? totalAll / expenses.length : 0)}</p>
            <p className="text-[10px] text-muted-foreground mt-1">
              {topCategory ? `Top: ${topCategory[0]}` : "No data"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown & Payment Split */}
      <div className="grid md:grid-cols-2 gap-4">
        {/* Category Breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <PieChart className="w-4 h-4 text-primary" /> Expense by Category
            </CardTitle>
          </CardHeader>
          <CardContent>
            {expensesByCategory.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No expenses recorded</p>
            ) : (
              <div className="space-y-2">
                {expensesByCategory.map(([cat, amt]) => {
                  const pct = totalAll > 0 ? (amt / totalAll) * 100 : 0;
                  return (
                    <div key={cat} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-2">
                          <div className={`w-2.5 h-2.5 rounded-full ${CATEGORY_COLORS[cat] || "bg-gray-400"}`} />
                          <span className="text-foreground truncate max-w-[140px]">{cat}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-foreground">{formatAmount(amt)}</span>
                          <span className="text-xs text-muted-foreground w-10 text-right">{pct.toFixed(0)}%</span>
                        </div>
                      </div>
                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${CATEGORY_COLORS[cat] || "bg-gray-400"}`} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payment Method Split */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-primary" /> Payment Methods
            </CardTitle>
          </CardHeader>
          <CardContent>
            {paymentMethodSplit.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No expenses recorded</p>
            ) : (
              <div className="space-y-3">
                {paymentMethodSplit.map(([method, amt]) => {
                  const pct = totalAll > 0 ? (amt / totalAll) * 100 : 0;
                  const colors: Record<string, string> = { cash: "bg-green-500", upi: "bg-blue-500", card: "bg-purple-500", bank_transfer: "bg-teal-500" };
                  return (
                    <div key={method} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${colors[method] || "bg-gray-400"}`} />
                        <span className="text-sm capitalize text-foreground">{method.replace("_", " ")}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-medium text-foreground">{formatAmount(amt)}</span>
                        <span className="text-xs text-muted-foreground w-10 text-right">{pct.toFixed(0)}%</span>
                      </div>
                    </div>
                  );
                })}
                <div className="border-t pt-2 flex items-center justify-between font-semibold">
                  <span className="text-sm">Total</span>
                  <span className="text-sm">{formatAmount(totalAll)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fixed & Daily Tabs */}
      <Tabs defaultValue="fixed">
        <TabsList className="grid w-full grid-cols-2 h-auto">
          <TabsTrigger value="fixed" className="gap-1.5 text-sm">
            <Building className="w-3.5 h-3.5" /> Fixed Expenses
            {totalFixed > 0 && <Badge variant="secondary" className="ml-1 text-[10px] h-5">{formatAmount(totalFixed)}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="daily" className="gap-1.5 text-sm">
            <ShoppingCart className="w-3.5 h-3.5" /> Daily Expenses
            {totalDaily > 0 && <Badge variant="secondary" className="ml-1 text-[10px] h-5">{formatAmount(totalDaily)}</Badge>}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="fixed" className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Fixed Expenses</h3>
              <p className="text-xs text-muted-foreground">Monthly recurring — Rent, Salary, Utilities, Insurance, etc.</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={exportFixedExpenses}>
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
              <Button size="sm" className="gap-1.5" onClick={() => openAddExpense("fixed")}>
                <Plus className="w-3.5 h-3.5" /> Add Fixed Expense
              </Button>
            </div>
          </div>

          {fixedExpenses.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {expensesByCategory.filter(([cat]) => FIXED_EXPENSE_CATEGORIES.includes(cat)).map(([cat, amt]) => (
                <div key={cat} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border">
                  <span className="text-xs text-muted-foreground truncate mr-2">{cat}</span>
                  <span className="text-sm font-semibold text-destructive whitespace-nowrap">{formatAmount(amt)}</span>
                </div>
              ))}
            </div>
          )}

          <ExpenseTable items={fixedExpenses} emptyMsg="No fixed expenses recorded. Click 'Add Fixed Expense' to start." />
        </TabsContent>

        <TabsContent value="daily" className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground">Daily Expenses</h3>
              <p className="text-xs text-muted-foreground">Day-to-day — Raw materials, Fuel, Packaging, Transport, etc.</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={exportDailyExpenses}>
                <Download className="w-3.5 h-3.5" /> Export
              </Button>
              <Button size="sm" className="gap-1.5" onClick={() => openAddExpense("daily")}>
                <Plus className="w-3.5 h-3.5" /> Add Daily Expense
              </Button>
            </div>
          </div>

          {dailyExpenses.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {expensesByCategory.filter(([cat]) => !FIXED_EXPENSE_CATEGORIES.includes(cat)).map(([cat, amt]) => (
                <div key={cat} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border">
                  <span className="text-xs text-muted-foreground truncate mr-2">{cat}</span>
                  <span className="text-sm font-semibold text-destructive whitespace-nowrap">{formatAmount(amt)}</span>
                </div>
              ))}
            </div>
          )}

          <ExpenseTable items={dailyExpenses} emptyMsg="No daily expenses recorded. Click 'Add Daily Expense' to start." />
        </TabsContent>
      </Tabs>
    </div>
  );
};
