import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableFooter } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { format, startOfMonth, endOfMonth, startOfYear, endOfYear, subDays } from "date-fns";
import { 
  BookOpen, FileText, CalendarIcon, Download,
  ArrowUpRight, ArrowDownRight, Search, RefreshCw, IndianRupee,
  TrendingUp, TrendingDown, Plus, Trash2, CreditCard, Wallet,
  Receipt, HelpCircle, CheckCircle2, Info, Lightbulb, Edit2,
  Building, ShoppingCart, AlertTriangle, Share2, BarChart3
} from "lucide-react";
import { getCurrencySymbol } from "@/lib/currencies";
import * as XLSX from "xlsx";

interface FinancialAccountingProps {
  storeId: string;
  visibleTabs?: string[];
}

type DateRange = { from: Date; to: Date };

const FIXED_EXPENSE_CATEGORIES = [
  "Rent",
  "Salary / Wages",
  "Electricity / Utilities",
  "Insurance",
  "License / Permits",
  "Marketing / Ads",
  "Maintenance / Repairs",
];

const DAILY_EXPENSE_CATEGORIES = [
  "Purchase / Raw Materials",
  "Gas / Fuel",
  "Packaging",
  "Transport / Delivery",
  "Miscellaneous",
];

const ALL_EXPENSE_CATEGORIES = [...FIXED_EXPENSE_CATEGORIES, ...DAILY_EXPENSE_CATEGORIES];

export const FinancialAccounting = ({ storeId, visibleTabs }: FinancialAccountingProps) => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [currency, setCurrency] = useState("INR");
  const [gstPercentage, setGstPercentage] = useState(0);
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(),
    to: new Date(),
  });
  const [activePreset, setActivePreset] = useState<string>("today");
  const [searchTerm, setSearchTerm] = useState("");
  const [ledgerFilter, setLedgerFilter] = useState("all");

  // Data
  const [orders, setOrders] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);

  // Expense form
  const [expenseDialogOpen, setExpenseDialogOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<any>(null);
  const [expenseType, setExpenseType] = useState<"fixed" | "daily">("daily");
  const [expenseForm, setExpenseForm] = useState({
    description: "",
    category: "Purchase / Raw Materials",
    amount: "",
    vendor_name: "",
    payment_method: "cash",
    expense_date: format(new Date(), "yyyy-MM-dd"),
    has_gst_bill: false,
    gst_rate: "0",
  });

  const currencySymbol = getCurrencySymbol(currency);

  useEffect(() => {
    fetchAllData();
    fetchStoreSettings();
  }, [storeId, dateRange]);

  const fetchStoreSettings = async () => {
    const { data } = await supabase
      .from("stores")
      .select("currency, gst_percentage")
      .eq("id", storeId)
      .single();
    if (data?.currency) setCurrency(data.currency);
    if (data?.gst_percentage != null) setGstPercentage(data.gst_percentage);
  };

  const fetchAllData = async () => {
    setLoading(true);
    const fromStr = format(dateRange.from, "yyyy-MM-dd");
    const toStr = format(dateRange.to, "yyyy-MM-dd");

    // Fetch orders with date filter, fixed expenses without date filter, daily expenses with date filter
    const [ordersRes, fixedExpensesRes, dailyExpensesRes] = await Promise.all([
      supabase
        .from("orders")
        .select("*")
        .eq("store_id", storeId)
        .gte("created_at", `${fromStr}T00:00:00`)
        .lte("created_at", `${toStr}T23:59:59`)
        .in("status", ["completed", "delivered"]),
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

    setOrders(ordersRes.data || []);
    setExpenses([...(fixedExpensesRes.data || []), ...(dailyExpensesRes.data || [])]);
    setLoading(false);
  };

  // ---- Computed values ----
  const totalRevenue = useMemo(() => orders.reduce((s, o) => s + (o.total_amount || 0), 0), [orders]);
  const totalSubtotal = useMemo(() => orders.reduce((s, o) => s + (o.subtotal || 0), 0), [orders]);
  const totalExpensesAmt = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  
  // GST: use tax_amount from orders if available, else compute from store gst_percentage
  const totalTax = useMemo(() => {
    const fromOrders = orders.reduce((s, o) => s + (o.tax_amount || 0), 0);
    if (fromOrders > 0) return fromOrders;
    // Fallback: compute from store GST percentage
    if (gstPercentage > 0) {
      return totalSubtotal * (gstPercentage / 100);
    }
    return 0;
  }, [orders, gstPercentage, totalSubtotal]);

  const netSalesExclGst = totalRevenue - totalTax;
  const netProfit = totalRevenue - totalExpensesAmt;

  // Split expenses into fixed & daily
  const fixedExpenses = useMemo(() => expenses.filter(e => FIXED_EXPENSE_CATEGORIES.includes(e.category)), [expenses]);
  const dailyExpenses = useMemo(() => expenses.filter(e => !FIXED_EXPENSE_CATEGORIES.includes(e.category)), [expenses]);
  const totalFixedExpenses = useMemo(() => fixedExpenses.reduce((s, e) => s + e.amount, 0), [fixedExpenses]);
  const totalDailyExpenses = useMemo(() => dailyExpenses.reduce((s, e) => s + e.amount, 0), [dailyExpenses]);

  const paymentSplit = useMemo(() => {
    const cash = orders.filter(o => o.payment_method === "cash").reduce((s, o) => s + (o.total_amount || 0), 0);
    const upi = orders.filter(o => o.payment_method === "upi").reduce((s, o) => s + (o.total_amount || 0), 0);
    const card = orders.filter(o => o.payment_method === "card").reduce((s, o) => s + (o.total_amount || 0), 0);
    const online = orders.filter(o => o.payment_method === "online" || (o.is_online_order && !["cash", "upi", "card"].includes(o.payment_method))).reduce((s, o) => s + (o.total_amount || 0), 0);
    return { cash, upi, card, online };
  }, [orders]);

  const expensesByCategory = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach(e => { map[e.category] = (map[e.category] || 0) + e.amount; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  // Day book entries
  const dayBookEntries = useMemo(() => {
    const entries: { date: string; particular: string; debit: number; credit: number; balance: number; type: string }[] = [];
    orders.forEach(o => {
      entries.push({ date: o.created_at, particular: `Sales - Order #${o.order_number}${o.customer_name ? ` (${o.customer_name})` : ""}`, debit: 0, credit: o.total_amount || 0, balance: 0, type: "income" });
    });
    expenses.forEach(e => {
      entries.push({ date: e.expense_date + "T12:00:00", particular: `${e.category} - ${e.description}${e.vendor_name ? ` (${e.vendor_name})` : ""}`, debit: e.amount, credit: 0, balance: 0, type: "expense" });
    });
    entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let bal = 0;
    entries.forEach(e => { bal += e.credit - e.debit; e.balance = bal; });
    return entries;
  }, [orders, expenses]);

  const filteredDayBook = useMemo(() => {
    return dayBookEntries.filter(e => {
      const matchSearch = searchTerm ? e.particular.toLowerCase().includes(searchTerm.toLowerCase()) : true;
      const matchFilter = ledgerFilter === "all" || e.type === ledgerFilter;
      return matchSearch && matchFilter;
    });
  }, [dayBookEntries, searchTerm, ledgerFilter]);

  // Categories eligible for Input GST Credit (expenses where supplier charges GST)
  const INPUT_GST_ELIGIBLE_CATEGORIES = [
    "Purchase / Raw Materials",
    "Packaging",
    "Gas / Fuel",
    "Transport / Delivery",
    "Electricity / Utilities",
    "Maintenance / Repairs",
    "Marketing / Ads",
  ];

  // GST Return computations
  const gstReturnData = useMemo(() => {
    const totalSalesInclGst = totalRevenue;
    const gstCollected = totalTax;
    const netSales = totalSalesInclGst - gstCollected;
    
    // CGST and SGST split (for intra-state, GST is split 50-50)
    const cgst = gstCollected / 2;
    const sgst = gstCollected / 2;
    
    // Input tax on ALL eligible expenses (assuming amounts include GST, extract GST component)
    // Only count expenses that have a GST bill AND are in eligible categories
    // Only count expenses that are in eligible categories and have gst_rate > 0
    const eligibleExpenses = expenses.filter(e => INPUT_GST_ELIGIBLE_CATEGORIES.includes(e.category) && (e.gst_rate > 0 || e.has_gst_bill));
    const totalEligibleExpenseAmt = eligibleExpenses.reduce((s, e) => s + e.amount, 0);
    // GST included in expense = amount × rate / (100 + rate), use per-expense gst_rate
    const inputGstOnPurchases = eligibleExpenses.reduce((s, e) => {
      const rate = e.gst_rate > 0 ? e.gst_rate : gstPercentage;
      return s + (rate > 0 ? e.amount * (rate / (100 + rate)) : 0);
    }, 0);
    const inputCgst = inputGstOnPurchases / 2;
    const inputSgst = inputGstOnPurchases / 2;
    
    const netGstPayable = gstCollected - inputGstOnPurchases;
    
    // Per-category input GST breakdown
    const categoryWiseInput: { category: string; amount: number; gst: number }[] = INPUT_GST_ELIGIBLE_CATEGORIES.map(cat => {
      const catExpenses = expenses.filter(e => e.category === cat && (e.gst_rate > 0 || e.has_gst_bill));
      const catAmt = catExpenses.reduce((s, e) => s + e.amount, 0);
      const catGst = catExpenses.reduce((s, e) => {
        const rate = e.gst_rate > 0 ? e.gst_rate : gstPercentage;
        return s + (rate > 0 ? e.amount * (rate / (100 + rate)) : 0);
      }, 0);
      return { category: cat, amount: catAmt, gst: catGst };
    }).filter(c => c.amount > 0);
    
    // Monthly breakdown
    const monthlyBreakdown: Record<string, { sales: number; gstCollected: number; purchases: number; inputGst: number; netPayable: number }> = {};
    orders.forEach(o => {
      const month = format(new Date(o.created_at), "MMM yyyy");
      if (!monthlyBreakdown[month]) monthlyBreakdown[month] = { sales: 0, gstCollected: 0, purchases: 0, inputGst: 0, netPayable: 0 };
      monthlyBreakdown[month].sales += o.total_amount || 0;
      const orderGst = o.tax_amount > 0 ? o.tax_amount : ((o.subtotal || 0) * gstPercentage / 100);
      monthlyBreakdown[month].gstCollected += orderGst;
    });
    expenses.filter(e => INPUT_GST_ELIGIBLE_CATEGORIES.includes(e.category) && (e.gst_rate > 0 || e.has_gst_bill)).forEach(e => {
      const month = format(new Date(e.expense_date), "MMM yyyy");
      if (!monthlyBreakdown[month]) monthlyBreakdown[month] = { sales: 0, gstCollected: 0, purchases: 0, inputGst: 0, netPayable: 0 };
      monthlyBreakdown[month].purchases += e.amount;
      const rate = e.gst_rate > 0 ? e.gst_rate : gstPercentage;
      monthlyBreakdown[month].inputGst += rate > 0 ? e.amount * (rate / (100 + rate)) : 0;
    });
    Object.values(monthlyBreakdown).forEach(m => { m.netPayable = m.gstCollected - m.inputGst; });
    
    return { totalSalesInclGst, gstCollected, netSales, cgst, sgst, totalEligibleExpenseAmt, inputGstOnPurchases, inputCgst, inputSgst, netGstPayable, categoryWiseInput, monthlyBreakdown };
  }, [totalRevenue, totalTax, expenses, orders, gstPercentage]);

  // P&L computations
  const pnlData = useMemo(() => {
    // Revenue breakdown by order type
    const dineInRevenue = orders.filter(o => o.order_type === "dine_in").reduce((s, o) => s + (o.total_amount || 0), 0);
    const takeawayRevenue = orders.filter(o => o.order_type === "takeaway").reduce((s, o) => s + (o.total_amount || 0), 0);
    const deliveryRevenue = orders.filter(o => o.order_type === "delivery").reduce((s, o) => s + (o.total_amount || 0), 0);
    const onlineRevenue = orders.filter(o => o.is_online_order).reduce((s, o) => s + (o.total_amount || 0), 0);

    // Gross revenue
    const grossRevenue = totalRevenue;
    const totalDiscount = orders.reduce((s, o) => s + (o.discount_amount || 0), 0);
    const netRevenue = grossRevenue - totalTax;

    // COGS (Cost of Goods Sold) - raw materials, packaging, etc.
    const cogsCategories = ["Purchase / Raw Materials", "Packaging", "Gas / Fuel"];
    const cogs = expenses.filter(e => cogsCategories.includes(e.category)).reduce((s, e) => s + e.amount, 0);
    const grossProfit = netRevenue - cogs;
    const grossMargin = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;

    // Operating expenses (everything except COGS)
    const operatingExpenses = expenses.filter(e => !cogsCategories.includes(e.category)).reduce((s, e) => s + e.amount, 0);
    
    // Category-wise operating expenses
    const opexByCategory: { category: string; amount: number }[] = [];
    const opexMap: Record<string, number> = {};
    expenses.filter(e => !cogsCategories.includes(e.category)).forEach(e => {
      opexMap[e.category] = (opexMap[e.category] || 0) + e.amount;
    });
    Object.entries(opexMap).sort((a, b) => b[1] - a[1]).forEach(([cat, amt]) => {
      opexByCategory.push({ category: cat, amount: amt });
    });

    // COGS breakdown
    const cogsByCategory: { category: string; amount: number }[] = [];
    const cogsMap: Record<string, number> = {};
    expenses.filter(e => cogsCategories.includes(e.category)).forEach(e => {
      cogsMap[e.category] = (cogsMap[e.category] || 0) + e.amount;
    });
    Object.entries(cogsMap).sort((a, b) => b[1] - a[1]).forEach(([cat, amt]) => {
      cogsByCategory.push({ category: cat, amount: amt });
    });

    const operatingProfit = grossProfit - operatingExpenses;
    const operatingMargin = netRevenue > 0 ? (operatingProfit / netRevenue) * 100 : 0;

    // Net profit (after GST)
    const gstPayable = Math.max(0, totalTax - (expenses.filter(e => INPUT_GST_ELIGIBLE_CATEGORIES.includes(e.category) && (e.gst_rate > 0 || e.has_gst_bill)).reduce((s, e) => {
      const rate = e.gst_rate > 0 ? e.gst_rate : gstPercentage;
      return s + (rate > 0 ? e.amount * (rate / (100 + rate)) : 0);
    }, 0)));

    const finalNetProfit = operatingProfit;
    const netProfitMargin = netRevenue > 0 ? (finalNetProfit / netRevenue) * 100 : 0;

    return {
      grossRevenue, totalDiscount, totalTax: totalTax, netRevenue,
      dineInRevenue, takeawayRevenue, deliveryRevenue, onlineRevenue,
      cogs, cogsByCategory, grossProfit, grossMargin,
      operatingExpenses, opexByCategory, operatingProfit, operatingMargin,
      gstPayable, finalNetProfit, netProfitMargin,
      totalOrders: orders.length,
      avgOrderValue: orders.length > 0 ? grossRevenue / orders.length : 0,
    };
  }, [orders, expenses, totalRevenue, totalTax, gstPercentage]);

  const exportPnl = () => {
    const data = [
      { Section: "REVENUE", Particulars: "", Amount: "" },
      { Section: "", Particulars: "Gross Revenue (incl. GST)", Amount: pnlData.grossRevenue },
      { Section: "", Particulars: "Less: GST Collected", Amount: -pnlData.totalTax },
      { Section: "", Particulars: "Less: Discounts Given", Amount: -pnlData.totalDiscount },
      { Section: "", Particulars: "Net Revenue", Amount: pnlData.netRevenue },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "", Particulars: "  Dine-in", Amount: pnlData.dineInRevenue },
      { Section: "", Particulars: "  Takeaway", Amount: pnlData.takeawayRevenue },
      { Section: "", Particulars: "  Delivery", Amount: pnlData.deliveryRevenue },
      { Section: "", Particulars: "  Online Orders", Amount: pnlData.onlineRevenue },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "COST OF GOODS SOLD", Particulars: "", Amount: "" },
      ...pnlData.cogsByCategory.map(c => ({ Section: "", Particulars: `  ${c.category}`, Amount: c.amount })),
      { Section: "", Particulars: "Total COGS", Amount: pnlData.cogs },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "GROSS PROFIT", Particulars: `(${pnlData.grossMargin.toFixed(1)}% margin)`, Amount: pnlData.grossProfit },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "OPERATING EXPENSES", Particulars: "", Amount: "" },
      ...pnlData.opexByCategory.map(c => ({ Section: "", Particulars: `  ${c.category}`, Amount: c.amount })),
      { Section: "", Particulars: "Total Operating Expenses", Amount: pnlData.operatingExpenses },
      { Section: "", Particulars: "", Amount: "" },
      { Section: "NET PROFIT", Particulars: `(${pnlData.netProfitMargin.toFixed(1)}% margin)`, Amount: pnlData.finalNetProfit },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "P&L Report");
    XLSX.writeFile(wb, `PnL_Report_${format(dateRange.from, "dd_MMM")}_to_${format(dateRange.to, "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "P&L Report downloaded." });
  };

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

  // ---- Expense CRUD ----
  const resetExpenseForm = () => {
    setExpenseForm({ description: "", category: expenseType === "fixed" ? "Rent" : "Purchase / Raw Materials", amount: "", vendor_name: "", payment_method: "cash", expense_date: format(new Date(), "yyyy-MM-dd"), has_gst_bill: false, gst_rate: "0" });
    setEditingExpense(null);
  };

  const openAddExpense = (type: "fixed" | "daily") => {
    setExpenseType(type);
    setExpenseForm({
      description: "",
      category: type === "fixed" ? "Rent" : "Purchase / Raw Materials",
      amount: "",
      vendor_name: "",
      payment_method: "cash",
      expense_date: format(new Date(), "yyyy-MM-dd"),
      has_gst_bill: false,
      gst_rate: "0",
    });
    setEditingExpense(null);
    setExpenseDialogOpen(true);
  };

  const handleSaveExpense = async () => {
    if (!expenseForm.description || !expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      toast({ title: "Please fill required fields", variant: "destructive" });
      return;
    }
    const payload = {
      store_id: storeId,
      description: expenseForm.description,
      category: expenseForm.category,
      amount: parseFloat(expenseForm.amount),
      vendor_name: expenseForm.vendor_name || null,
      payment_method: expenseForm.payment_method,
      expense_date: expenseForm.expense_date,
      has_gst_bill: parseFloat(expenseForm.gst_rate) > 0,
      gst_rate: parseFloat(expenseForm.gst_rate),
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
    setExpenseDialogOpen(false);
    resetExpenseForm();
    fetchAllData();
  };

  const handleDeleteExpense = async (id: string) => {
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) { toast({ title: "Error deleting expense", variant: "destructive" }); return; }
    toast({ title: "Expense deleted" });
    fetchAllData();
  };

  const openEditExpense = (e: any) => {
    setEditingExpense(e);
    setExpenseType(FIXED_EXPENSE_CATEGORIES.includes(e.category) ? "fixed" : "daily");
    setExpenseForm({
      description: e.description,
      category: e.category,
      amount: String(e.amount),
      vendor_name: e.vendor_name || "",
      payment_method: e.payment_method || "cash",
      expense_date: e.expense_date,
      has_gst_bill: e.has_gst_bill ?? false,
      gst_rate: String(e.gst_rate ?? 0),
    });
    setExpenseDialogOpen(true);
  };

  // ---- Excel Export Functions ----
  const exportFixedExpenses = () => {
    const data = fixedExpenses.map(e => ({
      Date: format(new Date(e.expense_date), "dd-MM-yyyy"),
      Category: e.category,
      Description: e.description,
      Vendor: e.vendor_name || "",
      "Payment Method": e.payment_method || "",
      "GST Rate": `${e.gst_rate || 0}%`,
      Amount: e.amount,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Fixed Expenses");
    XLSX.writeFile(wb, `Fixed_Expenses_${format(new Date(), "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "Fixed expenses downloaded." });
  };

  const exportDailyExpenses = () => {
    const data = dailyExpenses.map(e => ({
      Date: format(new Date(e.expense_date), "dd-MM-yyyy"),
      Category: e.category,
      Description: e.description,
      Vendor: e.vendor_name || "",
      "Payment Method": e.payment_method || "",
      "GST Rate": `${e.gst_rate || 0}%`,
      Amount: e.amount,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Daily Expenses");
    XLSX.writeFile(wb, `Daily_Expenses_${format(dateRange.from, "dd_MMM")}_to_${format(dateRange.to, "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "Daily expenses downloaded." });
  };

  const exportDayBook = () => {
    const data = filteredDayBook.map(e => ({
      Date: format(new Date(e.date), "dd-MM-yyyy"),
      Particulars: e.particular,
      Debit: e.debit || "",
      Credit: e.credit || "",
      Balance: e.balance,
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Day Book");
    XLSX.writeFile(wb, `Day_Book_${format(dateRange.from, "dd_MMM")}_to_${format(dateRange.to, "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "Day Book downloaded." });
  };

  const exportGstReturn = () => {
    const data = [
      { Particulars: "GST Rate", Value: `${gstPercentage}%` },
      { Particulars: "", Value: "" },
      { Particulars: "--- OUTPUT TAX (Sales) ---", Value: "" },
      { Particulars: "Total Sales (incl. GST)", Value: gstReturnData.totalSalesInclGst },
      { Particulars: "Net Sales (excl. GST)", Value: gstReturnData.netSales },
      { Particulars: "GST Collected (Output Tax)", Value: gstReturnData.gstCollected },
      { Particulars: "CGST", Value: gstReturnData.cgst },
      { Particulars: "SGST", Value: gstReturnData.sgst },
      { Particulars: "", Value: "" },
      { Particulars: "--- INPUT TAX (Eligible Expenses) ---", Value: "" },
      { Particulars: "Total Eligible Expenses (incl. GST)", Value: gstReturnData.totalEligibleExpenseAmt },
      ...gstReturnData.categoryWiseInput.map(c => ({ Particulars: `  ${c.category}`, Value: c.gst })),
      { Particulars: "Total Input GST Credit", Value: gstReturnData.inputGstOnPurchases },
      { Particulars: "", Value: "" },
      { Particulars: "--- NET GST PAYABLE ---", Value: "" },
      { Particulars: "Output Tax - Input Tax", Value: gstReturnData.netGstPayable },
      { Particulars: "CGST Payable", Value: gstReturnData.netGstPayable / 2 },
      { Particulars: "SGST Payable", Value: gstReturnData.netGstPayable / 2 },
    ];
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "GST Return");
    
    if (Object.keys(gstReturnData.monthlyBreakdown).length > 0) {
      const monthlyData = Object.entries(gstReturnData.monthlyBreakdown).map(([month, d]) => ({
        Month: month,
        Sales: d.sales,
        "Output GST": d.gstCollected,
        Purchases: d.purchases,
        "Input GST": d.inputGst,
        "Net Payable": d.netPayable,
      }));
      const ws2 = XLSX.utils.json_to_sheet(monthlyData);
      XLSX.utils.book_append_sheet(wb, ws2, "Monthly Breakdown");
    }
    
    XLSX.writeFile(wb, `GST_Return_${format(dateRange.from, "dd_MMM")}_to_${format(dateRange.to, "dd_MMM_yyyy")}.xlsx`);
    toast({ title: "Exported!", description: "GST Return downloaded." });
  };

  // Expense dialog content - inlined to avoid remount issues
  const expenseDialogContent = (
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
  );

  // Reusable expense table
  const ExpenseTable = ({ items, emptyMsg }: { items: any[]; emptyMsg: string }) => (
    <div className="rounded-md border overflow-auto max-h-[400px]">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Date</TableHead>
            <TableHead>Category</TableHead>
            <TableHead>Description</TableHead>
            <TableHead>Vendor</TableHead>
            <TableHead className="w-20">Payment</TableHead>
            <TableHead className="w-20 text-center">GST Rate</TableHead>
            <TableHead className="text-right w-24">Amount</TableHead>
            <TableHead className="w-20">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{emptyMsg}</TableCell>
            </TableRow>
          ) : (
            items.map(e => (
              <TableRow key={e.id}>
                <TableCell className="text-xs">{format(new Date(e.expense_date), "dd MMM yy")}</TableCell>
                <TableCell><Badge variant="secondary" className="text-xs">{e.category}</Badge></TableCell>
                <TableCell className="text-sm">{e.description}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{e.vendor_name || "-"}</TableCell>
                <TableCell><Badge variant="outline" className="text-xs capitalize">{e.payment_method || "cash"}</Badge></TableCell>
                <TableCell className="text-center">{(e.gst_rate > 0) ? <Badge className="bg-green-100 text-green-800 text-xs">{e.gst_rate}%</Badge> : <Badge variant="outline" className="text-xs text-muted-foreground">0%</Badge>}</TableCell>
                <TableCell className="text-right text-sm font-medium text-destructive">{formatAmount(e.amount)}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEditExpense(e)}>
                      <Edit2 className="w-3 h-3" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteExpense(e.id)}>
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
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
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {expenseDialogContent}

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">Accounting & Tax Reports</h2>
          <p className="text-sm text-muted-foreground">Easy tax reporting &amp; expense tracking • GST Rate: <strong>{gstPercentage}%</strong></p>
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
          <Button variant="outline" size="sm" onClick={fetchAllData}>
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* GST Warning */}
      {gstPercentage === 0 && (
        <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
          <CardContent className="p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">GST Rate is 0%</p>
              <p className="text-xs text-amber-700 dark:text-amber-300">
                Go to <strong>Settings → Tax & Charges</strong> and set your GST percentage (e.g. 5%, 12%, 18%) for accurate GST calculations.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingUp className="w-3.5 h-3.5 text-green-500" /> Total Revenue
            </div>
            <p className="text-xl font-bold text-foreground">{formatAmount(totalRevenue)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <TrendingDown className="w-3.5 h-3.5 text-red-500" /> Total Expenses
            </div>
            <p className="text-xl font-bold text-foreground">{formatAmount(totalExpensesAmt)}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">Fixed: {formatAmount(totalFixedExpenses)} • Daily: {formatAmount(totalDailyExpenses)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <IndianRupee className="w-3.5 h-3.5 text-primary" /> Net Profit
            </div>
            <p className={`text-xl font-bold ${netProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
              {netProfit < 0 ? "-" : ""}{formatAmount(netProfit)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-muted-foreground text-xs mb-1">
              <Receipt className="w-3.5 h-3.5 text-amber-500" /> GST Collected
            </div>
            <p className="text-xl font-bold text-amber-600">{formatAmount(totalTax)}</p>
            <p className="text-[10px] text-muted-foreground mt-0.5">@ {gstPercentage}% GST</p>
          </CardContent>
        </Card>
      </div>

      {/* Payment Method Split & GST Quick Summary */}
      <div className="grid md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <CreditCard className="w-4 h-4" /> Payment Method Split
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {[
                { label: "Cash", amount: paymentSplit.cash, color: "bg-green-500" },
                { label: "UPI", amount: paymentSplit.upi, color: "bg-blue-500" },
                { label: "Card", amount: paymentSplit.card, color: "bg-purple-500" },
                { label: "Online", amount: paymentSplit.online, color: "bg-orange-500" },
              ].map(item => (
                <div key={item.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${item.color}`} />
                    <span className="text-sm text-foreground">{item.label}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-foreground">{formatAmount(item.amount)}</span>
                    <span className="text-xs text-muted-foreground w-12 text-right">
                      {totalRevenue > 0 ? ((item.amount / totalRevenue) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                </div>
              ))}
              <div className="border-t pt-2 flex items-center justify-between font-semibold">
                <span className="text-sm">Total</span>
                <span className="text-sm">{formatAmount(totalRevenue)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="w-4 h-4" /> GST Quick View
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">GST Rate</span>
                <span className="font-medium text-foreground">{gstPercentage}%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Total Sales (incl. GST)</span>
                <span className="font-medium text-foreground">{formatAmount(totalRevenue)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Output GST (collected)</span>
                <span className="font-medium text-amber-600">{formatAmount(totalTax)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Input GST (on purchases)</span>
                <span className="font-medium text-green-600">{formatAmount(gstReturnData.inputGstOnPurchases)}</span>
              </div>
              <div className="border-t pt-2 flex justify-between text-sm">
                <span className="font-semibold text-foreground">Net GST Payable</span>
                <span className="font-bold text-amber-600">{formatAmount(gstReturnData.netGstPayable)}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                See full breakdown in the <strong>GST Return</strong> tab below
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      {(() => {
        const allTabs = [
          { value: "fixed-expenses", label: "Fixed", icon: <Building className="w-3.5 h-3.5" /> },
          { value: "daily-expenses", label: "Daily", icon: <ShoppingCart className="w-3.5 h-3.5" /> },
          { value: "daybook", label: "Day Book", icon: <BookOpen className="w-3.5 h-3.5" /> },
          { value: "pnl", label: "P&L", icon: <BarChart3 className="w-3.5 h-3.5" /> },
          { value: "gst-return", label: "GST Return", icon: <Receipt className="w-3.5 h-3.5" /> },
          { value: "guide", label: "Guide", icon: <HelpCircle className="w-3.5 h-3.5" /> },
        ];
        const tabs = visibleTabs ? allTabs.filter(t => visibleTabs.includes(t.value)) : allTabs;
        const defaultTab = tabs[0]?.value || "fixed-expenses";
        return (
      <Tabs defaultValue={defaultTab}>
        <TabsList className={`grid w-full h-auto`} style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map(t => (
            <TabsTrigger key={t.value} value={t.value} className="gap-1.5 text-xs sm:text-sm">
              {t.icon} {t.label}
            </TabsTrigger>
          ))}
        </TabsList>

        {/* FIXED EXPENSES TAB */}
        <TabsContent value="fixed-expenses" className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Building className="w-5 h-5" /> Fixed Expenses
              </h3>
              <p className="text-xs text-muted-foreground">Monthly recurring expenses — Rent, Salary, Utilities, Insurance, etc.</p>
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

          {/* Fixed category summary */}
          {fixedExpenses.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Fixed Expense Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {expensesByCategory
                    .filter(([cat]) => FIXED_EXPENSE_CATEGORIES.includes(cat))
                    .map(([cat, amt]) => (
                      <div key={cat} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
                        <span className="text-xs text-muted-foreground truncate mr-2">{cat}</span>
                        <span className="text-sm font-semibold text-red-600 whitespace-nowrap">{formatAmount(amt)}</span>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          <ExpenseTable items={fixedExpenses} emptyMsg="No fixed expenses recorded. Click 'Add Fixed Expense' to start." />
        </TabsContent>

        {/* DAILY EXPENSES TAB */}
        <TabsContent value="daily-expenses" className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <ShoppingCart className="w-5 h-5" /> Daily Expenses
              </h3>
              <p className="text-xs text-muted-foreground">Day-to-day operational expenses — Raw materials, Fuel, Packaging, Transport, etc.</p>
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

          {/* Daily category summary */}
          {dailyExpenses.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm">Daily Expense Summary</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {expensesByCategory
                    .filter(([cat]) => !FIXED_EXPENSE_CATEGORIES.includes(cat))
                    .map(([cat, amt]) => (
                      <div key={cat} className="flex items-center justify-between p-2 bg-muted/50 rounded-lg">
                        <span className="text-xs text-muted-foreground truncate mr-2">{cat}</span>
                        <span className="text-sm font-semibold text-red-600 whitespace-nowrap">{formatAmount(amt)}</span>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}

          <ExpenseTable items={dailyExpenses} emptyMsg="No daily expenses recorded. Click 'Add Daily Expense' to start." />
        </TabsContent>

        {/* DAY BOOK */}
        <TabsContent value="daybook" className="mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-lg">Day Book</CardTitle>
                  <CardDescription>Chronological record of all transactions</CardDescription>
                </div>
                <div className="flex gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:flex-none">
                    <Search className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-muted-foreground" />
                    <Input placeholder="Search..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} className="pl-8 h-9 w-full sm:w-48" />
                  </div>
                  <Select value={ledgerFilter} onValueChange={setLedgerFilter}>
                    <SelectTrigger className="h-9 w-28"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="income">Income</SelectItem>
                      <SelectItem value="expense">Expense</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" className="gap-1.5 h-9" onClick={exportDayBook}>
                    <Download className="w-3.5 h-3.5" /> Export
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border overflow-auto max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-24">Date</TableHead>
                      <TableHead>Particulars</TableHead>
                      <TableHead className="text-right w-28">Debit</TableHead>
                      <TableHead className="text-right w-28">Credit</TableHead>
                      <TableHead className="text-right w-32">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDayBook.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No transactions found</TableCell>
                      </TableRow>
                    ) : (
                      filteredDayBook.map((entry, i) => (
                        <TableRow key={i}>
                          <TableCell className="text-xs">{format(new Date(entry.date), "dd MMM yy")}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {entry.type === "income" && <ArrowDownRight className="w-3.5 h-3.5 text-green-500 shrink-0" />}
                              {entry.type === "expense" && <ArrowUpRight className="w-3.5 h-3.5 text-red-500 shrink-0" />}
                              <span className="text-sm">{entry.particular}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-sm text-red-600 font-medium">{entry.debit > 0 ? formatAmount(entry.debit) : "-"}</TableCell>
                          <TableCell className="text-right text-sm text-green-600 font-medium">{entry.credit > 0 ? formatAmount(entry.credit) : "-"}</TableCell>
                          <TableCell className={`text-right text-sm font-semibold ${entry.balance >= 0 ? "text-green-600" : "text-red-600"}`}>
                            {entry.balance < 0 ? "-" : ""}{formatAmount(entry.balance)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                  {filteredDayBook.length > 0 && (
                    <TableFooter>
                      <TableRow>
                        <TableCell colSpan={2} className="font-semibold">Total</TableCell>
                        <TableCell className="text-right font-bold text-red-600">{formatAmount(filteredDayBook.reduce((s, e) => s + e.debit, 0))}</TableCell>
                        <TableCell className="text-right font-bold text-green-600">{formatAmount(filteredDayBook.reduce((s, e) => s + e.credit, 0))}</TableCell>
                        <TableCell className="text-right font-bold">
                          {filteredDayBook.length > 0 ? (() => {
                            const bal = filteredDayBook[filteredDayBook.length - 1].balance;
                            return <span className={bal >= 0 ? "text-green-600" : "text-red-600"}>{bal < 0 ? "-" : ""}{formatAmount(bal)}</span>;
                          })() : "-"}
                        </TableCell>
                      </TableRow>
                    </TableFooter>
                  )}
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* P&L REPORT TAB */}
        <TabsContent value="pnl" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <BarChart3 className="w-5 h-5" /> Profit & Loss Statement
            </h3>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={exportPnl}>
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
          </div>

          {/* Key Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Net Revenue</p>
                <p className="text-xl font-bold text-foreground">{formatAmount(pnlData.netRevenue)}</p>
                <p className="text-[10px] text-muted-foreground">{pnlData.totalOrders} orders</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Gross Profit</p>
                <p className={`text-xl font-bold ${pnlData.grossProfit >= 0 ? "text-green-600" : "text-red-600"}`}>{formatAmount(pnlData.grossProfit)}</p>
                <p className="text-[10px] text-muted-foreground">{pnlData.grossMargin.toFixed(1)}% margin</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Operating Profit</p>
                <p className={`text-xl font-bold ${pnlData.operatingProfit >= 0 ? "text-green-600" : "text-red-600"}`}>{formatAmount(pnlData.operatingProfit)}</p>
                <p className="text-[10px] text-muted-foreground">{pnlData.operatingMargin.toFixed(1)}% margin</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4 text-center">
                <p className="text-xs text-muted-foreground mb-1">Net Profit</p>
                <p className={`text-xl font-bold ${pnlData.finalNetProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                  {pnlData.finalNetProfit < 0 ? "-" : ""}{formatAmount(pnlData.finalNetProfit)}
                </p>
                <p className="text-[10px] text-muted-foreground">{pnlData.netProfitMargin.toFixed(1)}% margin</p>
              </CardContent>
            </Card>
          </div>

          {/* P&L Statement Table */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Detailed P&L Statement</CardTitle>
              <CardDescription>
                {format(dateRange.from, "dd MMM yyyy")} — {format(dateRange.to, "dd MMM yyyy")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Particulars</TableHead>
                      <TableHead className="text-right w-36">Amount</TableHead>
                      <TableHead className="text-right w-36">Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {/* Revenue Section */}
                    <TableRow className="bg-muted/30">
                      <TableCell colSpan={3} className="font-bold text-foreground">REVENUE</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-6">Gross Revenue (incl. GST)</TableCell>
                      <TableCell className="text-right">{formatAmount(pnlData.grossRevenue)}</TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-6 text-muted-foreground">Less: GST Collected</TableCell>
                      <TableCell className="text-right text-red-600">- {formatAmount(pnlData.totalTax)}</TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-6 text-muted-foreground">Less: Discounts</TableCell>
                      <TableCell className="text-right text-red-600">- {formatAmount(pnlData.totalDiscount)}</TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow className="border-t-2">
                      <TableCell className="pl-6 font-semibold">Net Revenue</TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold text-foreground">{formatAmount(pnlData.netRevenue)}</TableCell>
                    </TableRow>

                    {/* Revenue Breakdown */}
                    <TableRow>
                      <TableCell className="pl-10 text-xs text-muted-foreground">Dine-in</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{formatAmount(pnlData.dineInRevenue)}</TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-10 text-xs text-muted-foreground">Takeaway</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{formatAmount(pnlData.takeawayRevenue)}</TableCell>
                      <TableCell />
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-10 text-xs text-muted-foreground">Delivery</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{formatAmount(pnlData.deliveryRevenue)}</TableCell>
                      <TableCell />
                    </TableRow>
                    {pnlData.onlineRevenue > 0 && (
                      <TableRow>
                        <TableCell className="pl-10 text-xs text-muted-foreground">Online Platform Orders</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">{formatAmount(pnlData.onlineRevenue)}</TableCell>
                        <TableCell />
                      </TableRow>
                    )}

                    {/* COGS Section */}
                    <TableRow className="bg-muted/30">
                      <TableCell colSpan={3} className="font-bold text-foreground">COST OF GOODS SOLD (COGS)</TableCell>
                    </TableRow>
                    {pnlData.cogsByCategory.map(c => (
                      <TableRow key={c.category}>
                        <TableCell className="pl-6">{c.category}</TableCell>
                        <TableCell className="text-right text-red-600">{formatAmount(c.amount)}</TableCell>
                        <TableCell />
                      </TableRow>
                    ))}
                    {pnlData.cogsByCategory.length === 0 && (
                      <TableRow>
                        <TableCell className="pl-6 text-muted-foreground italic" colSpan={3}>No COGS expenses recorded</TableCell>
                      </TableRow>
                    )}
                    <TableRow className="border-t-2">
                      <TableCell className="pl-6 font-semibold">Total COGS</TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold text-red-600">- {formatAmount(pnlData.cogs)}</TableCell>
                    </TableRow>

                    {/* Gross Profit */}
                    <TableRow className="bg-green-50 dark:bg-green-950/20 border-t-2 border-b-2">
                      <TableCell className="font-bold text-foreground">GROSS PROFIT</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{pnlData.grossMargin.toFixed(1)}% margin</TableCell>
                      <TableCell className={`text-right font-bold text-lg ${pnlData.grossProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                        {pnlData.grossProfit < 0 ? "-" : ""}{formatAmount(pnlData.grossProfit)}
                      </TableCell>
                    </TableRow>

                    {/* Operating Expenses */}
                    <TableRow className="bg-muted/30">
                      <TableCell colSpan={3} className="font-bold text-foreground">OPERATING EXPENSES</TableCell>
                    </TableRow>
                    {pnlData.opexByCategory.map(c => (
                      <TableRow key={c.category}>
                        <TableCell className="pl-6">{c.category}</TableCell>
                        <TableCell className="text-right text-red-600">{formatAmount(c.amount)}</TableCell>
                        <TableCell />
                      </TableRow>
                    ))}
                    {pnlData.opexByCategory.length === 0 && (
                      <TableRow>
                        <TableCell className="pl-6 text-muted-foreground italic" colSpan={3}>No operating expenses recorded</TableCell>
                      </TableRow>
                    )}
                    <TableRow className="border-t-2">
                      <TableCell className="pl-6 font-semibold">Total Operating Expenses</TableCell>
                      <TableCell />
                      <TableCell className="text-right font-bold text-red-600">- {formatAmount(pnlData.operatingExpenses)}</TableCell>
                    </TableRow>

                    {/* Net Profit */}
                    <TableRow className={`border-t-4 ${pnlData.finalNetProfit >= 0 ? "bg-green-50 dark:bg-green-950/20" : "bg-red-50 dark:bg-red-950/20"}`}>
                      <TableCell className="font-bold text-lg text-foreground">NET PROFIT / (LOSS)</TableCell>
                      <TableCell className="text-right text-xs text-muted-foreground">{pnlData.netProfitMargin.toFixed(1)}% margin</TableCell>
                      <TableCell className={`text-right font-bold text-xl ${pnlData.finalNetProfit >= 0 ? "text-green-600" : "text-red-600"}`}>
                        {pnlData.finalNetProfit < 0 ? "-" : ""}{formatAmount(pnlData.finalNetProfit)}
                      </TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Insights */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" /> Insights
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg">
                  <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                  <div className="text-sm">
                    <strong>Avg Order Value:</strong> {formatAmount(pnlData.avgOrderValue)} across {pnlData.totalOrders} orders
                  </div>
                </div>
                {pnlData.grossMargin < 50 && pnlData.cogs > 0 && (
                  <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-amber-800 dark:text-amber-200">
                      <strong>Low Gross Margin ({pnlData.grossMargin.toFixed(1)}%)</strong> — Typical restaurants aim for 60-70%. Consider reviewing your raw material costs or menu pricing.
                    </div>
                  </div>
                )}
                {pnlData.finalNetProfit < 0 && (
                  <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-950/20 rounded-lg border border-red-200 dark:border-red-800">
                    <TrendingDown className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800 dark:text-red-200">
                      <strong>Operating at a loss.</strong> Review your highest expense categories and consider ways to reduce costs or increase revenue.
                    </div>
                  </div>
                )}
                {pnlData.finalNetProfit > 0 && pnlData.netProfitMargin >= 15 && (
                  <div className="flex items-start gap-3 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
                    <TrendingUp className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-green-800 dark:text-green-200">
                      <strong>Healthy profit margin ({pnlData.netProfitMargin.toFixed(1)}%)!</strong> Your business is performing well.
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground">
                  <Info className="w-3 h-3 inline mr-1" />
                  For accurate P&L, ensure all expenses are logged in the Fixed & Daily expense tabs.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* GST RETURN TAB */}
        <TabsContent value="gst-return" className="mt-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Receipt className="w-5 h-5" /> GST Return
            </h3>
            <Button size="sm" variant="outline" className="gap-1.5" onClick={exportGstReturn}>
              <Download className="w-3.5 h-3.5" /> Export
            </Button>
          </div>
          {gstPercentage === 0 && (
            <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20">
              <CardContent className="p-4 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-200">GST Rate Not Set</p>
                  <p className="text-xs text-amber-700 dark:text-amber-300">
                    Please go to <strong>Settings → Tax & Charges</strong> and set your GST / Tax percentage for accurate GST return calculations.
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Output Tax */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ArrowUpRight className="w-4 h-4 text-amber-500" /> Output Tax (GST Collected on Sales)
              </CardTitle>
              <CardDescription>Tax collected from customers on your sales</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">Total Sales (incl. GST)</TableCell>
                      <TableCell className="text-right font-semibold">{formatAmount(gstReturnData.totalSalesInclGst)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Net Sales (excl. GST)</TableCell>
                      <TableCell className="text-right">{formatAmount(gstReturnData.netSales)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Total GST Collected @ {gstPercentage}%</TableCell>
                      <TableCell className="text-right font-semibold text-amber-600">{formatAmount(gstReturnData.gstCollected)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-8 text-muted-foreground">CGST ({gstPercentage / 2}%)</TableCell>
                      <TableCell className="text-right text-muted-foreground">{formatAmount(gstReturnData.cgst)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="pl-8 text-muted-foreground">SGST ({gstPercentage / 2}%)</TableCell>
                      <TableCell className="text-right text-muted-foreground">{formatAmount(gstReturnData.sgst)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {/* Input Tax */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <ArrowDownRight className="w-4 h-4 text-green-500" /> Input Tax Credit (GST Paid on Expenses)
              </CardTitle>
              <CardDescription>Tax paid on eligible purchases & services — claimed as input credit under regular GST scheme</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-right">Expense (incl. GST)</TableHead>
                      <TableHead className="text-right">Input GST Credit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {gstReturnData.categoryWiseInput.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="text-center text-muted-foreground py-4">No eligible expenses recorded</TableCell></TableRow>
                    ) : (
                      gstReturnData.categoryWiseInput.map(c => (
                        <TableRow key={c.category}>
                          <TableCell className="font-medium">{c.category}</TableCell>
                          <TableCell className="text-right">{formatAmount(c.amount)}</TableCell>
                          <TableCell className="text-right text-green-600">{formatAmount(c.gst)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-bold">Total</TableCell>
                      <TableCell className="text-right font-bold">{formatAmount(gstReturnData.totalEligibleExpenseAmt)}</TableCell>
                      <TableCell className="text-right font-bold text-green-600">{formatAmount(gstReturnData.inputGstOnPurchases)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Input CGST</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right">{formatAmount(gstReturnData.inputCgst)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Input SGST</TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right">{formatAmount(gstReturnData.inputSgst)}</TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
              <div className="mt-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800">
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-3 h-3 inline mr-1" />
                  <strong>Note:</strong> Input credit applies only under the <strong>Regular GST scheme (12%/18%)</strong>. If you are registered under the <strong>Composition Scheme (5%)</strong>, input tax credit is NOT allowed — your full output GST is payable. Consult your CA for the correct scheme.
                </p>
              </div>
              <p className="text-xs text-muted-foreground mt-2">
                <Info className="w-3 h-3 inline mr-1" />
                Log all expenses with GST invoices under eligible categories to maximize your input credit.
              </p>
            </CardContent>
          </Card>

          {/* Net GST Payable */}
          <Card className="border-primary/30">
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Receipt className="w-5 h-5 text-primary" /> Net GST Payable
              </CardTitle>
              <CardDescription>Output Tax − Input Tax Credit = Amount payable to government</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border">
                <Table>
                  <TableBody>
                    <TableRow>
                      <TableCell className="font-medium">Output GST (collected)</TableCell>
                      <TableCell className="text-right text-amber-600 font-semibold">{formatAmount(gstReturnData.gstCollected)}</TableCell>
                    </TableRow>
                    <TableRow>
                      <TableCell className="font-medium">Less: Input GST Credit</TableCell>
                      <TableCell className="text-right text-green-600 font-semibold">- {formatAmount(gstReturnData.inputGstOnPurchases)}</TableCell>
                    </TableRow>
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell className="font-bold text-base">Net GST Payable</TableCell>
                      <TableCell className={`text-right font-bold text-base ${gstReturnData.netGstPayable >= 0 ? "text-amber-600" : "text-green-600"}`}>
                        {gstReturnData.netGstPayable < 0 ? "Refund: " : ""}{formatAmount(gstReturnData.netGstPayable)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4">
                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <p className="text-xs text-muted-foreground">CGST Payable</p>
                  <p className="text-lg font-bold text-foreground">{formatAmount(gstReturnData.netGstPayable / 2)}</p>
                </div>
                <div className="p-3 bg-muted/50 rounded-lg text-center">
                  <p className="text-xs text-muted-foreground">SGST Payable</p>
                  <p className="text-lg font-bold text-foreground">{formatAmount(gstReturnData.netGstPayable / 2)}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Monthly Breakdown */}
          {Object.keys(gstReturnData.monthlyBreakdown).length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Monthly GST Breakdown</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="rounded-md border overflow-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Month</TableHead>
                        <TableHead className="text-right">Sales</TableHead>
                        <TableHead className="text-right">Output GST</TableHead>
                        <TableHead className="text-right">Purchases</TableHead>
                        <TableHead className="text-right">Input GST</TableHead>
                        <TableHead className="text-right">Net Payable</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(gstReturnData.monthlyBreakdown).map(([month, data]) => (
                        <TableRow key={month}>
                          <TableCell className="font-medium">{month}</TableCell>
                          <TableCell className="text-right text-sm">{formatAmount(data.sales)}</TableCell>
                          <TableCell className="text-right text-sm text-amber-600">{formatAmount(data.gstCollected)}</TableCell>
                          <TableCell className="text-right text-sm">{formatAmount(data.purchases)}</TableCell>
                          <TableCell className="text-right text-sm text-green-600">{formatAmount(data.inputGst)}</TableCell>
                          <TableCell className={`text-right text-sm font-semibold ${data.netPayable >= 0 ? "text-amber-600" : "text-green-600"}`}>
                            {formatAmount(data.netPayable)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          )}

        </TabsContent>

        {/* GUIDE TAB */}
        <TabsContent value="guide" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <HelpCircle className="w-5 h-5 text-primary" /> Accounting & Tax Guide
              </CardTitle>
              <CardDescription>How to use the accounting module for easy tax filing</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <h4 className="font-semibold text-foreground flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500" /> Getting Started
                </h4>
                <ul className="text-sm text-muted-foreground space-y-2 ml-6 list-disc">
                  <li>Set your <strong>GST rate</strong> in Settings → Tax & Charges (e.g. 5%, 12%, 18%)</li>
                  <li>All <strong>sales data</strong> is automatically recorded from your POS orders</li>
                  <li>Add <strong>Fixed Expenses</strong> (Rent, Salary) in the Fixed tab — these are monthly recurring costs</li>
                  <li>Add <strong>Daily Expenses</strong> (Raw Materials, Fuel) in the Daily tab — these are day-to-day purchases</li>
                  <li>Check the <strong>GST Return</strong> tab for full tax calculation with Input/Output breakdown</li>
                  <li>Use <strong>Export Excel</strong> to download reports for your CA or GST filing</li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-foreground flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-blue-500" /> GST Filing Steps
                </h4>
                <ol className="text-sm text-muted-foreground space-y-2 ml-6 list-decimal">
                  <li>Set date range to the <strong>full quarter</strong> you want to file for</li>
                  <li>Ensure all expenses (especially purchases) are logged with correct amounts</li>
                  <li>Go to <strong>GST Return</strong> tab — check Output Tax, Input Credit, and Net Payable</li>
                  <li>Click <strong>Export Excel</strong> — the "GST Return" sheet has all numbers for filing</li>
                  <li>Share the Excel with your CA or use it to fill GSTR-3B on the GST portal</li>
                </ol>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-foreground flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-yellow-500" /> Daily Checklist
                </h4>
                <div className="bg-muted/50 rounded-lg p-4">
                  <ul className="text-sm text-muted-foreground space-y-1.5">
                    <li>✅ Log daily raw material purchases in the Daily tab</li>
                    <li>✅ Record any fuel or transport costs</li>
                    <li>✅ Check Day Book at end of day to verify totals</li>
                  </ul>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-semibold text-foreground flex items-center gap-2">
                  <Info className="w-4 h-4 text-blue-500" /> Monthly Checklist
                </h4>
                <div className="bg-muted/50 rounded-lg p-4">
                  <ul className="text-sm text-muted-foreground space-y-1.5">
                    <li>📋 Add rent, salaries, utility bills in the Fixed tab</li>
                    <li>📋 Verify payment method split matches your bank statement</li>
                    <li>📋 Review GST Return tab for accuracy</li>
                    <li>📋 Export Excel and share with your accountant</li>
                  </ul>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
        );
      })()}
    </div>
  );
};
