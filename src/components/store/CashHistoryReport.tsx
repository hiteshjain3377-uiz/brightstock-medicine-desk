import { useState, useEffect } from "react";
import { orderPaymentAllocation, duesPaymentAllocation } from "@/lib/split-payment";
import { useStoreBusinessDay } from "@/hooks/useStoreBusinessDay";
import { 
  Calendar, Download, FileSpreadsheet, TrendingUp, TrendingDown, Minus
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { format, subDays, startOfMonth, startOfYear, endOfMonth, endOfYear, subMonths } from "date-fns";
import { cn } from "@/lib/utils";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import * as XLSX from "xlsx";
import { useCurrency } from "@/hooks/useCurrency";
import { fetchCounterExpenses } from "@/lib/counter-expenses";
import { getBusinessDayRange, getCurrentBusinessDate } from "@/lib/business-day";

interface CashHistoryReportProps {
  storeId: string;
  counterName?: string;
}

interface CashRecord {
  id: string;
  date: string;
  opening_balance: number;
  cash_sales: number;
  upi_sales: number;
  card_sales: number;
  actual_cash: number;
  difference: number;
  closed_at: string | null;
  counter_name: string;
  cashier_name: string | null;
  dues_total: number;
  dues_count: number;
  expenses_total: number;
  expenses_count: number;
  /** Total frozen onto the saved report when the day was closed. */
  saved_expenses?: number;
}

type DateRange = { from: Date; to: Date };

export const CashHistoryReport = ({ storeId, counterName }: CashHistoryReportProps) => {
  const cs = useCurrency(storeId);

  const { toast } = useToast();
  const [records, setRecords] = useState<CashRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [dateRange, setDateRange] = useState<DateRange>({
    from: new Date(new Date().setHours(0, 0, 0, 0)),
    to: new Date()
  });
  const [activePreset, setActivePreset] = useState<string>("today");
  const { businessDate, resetTime, loaded: businessDayLoaded } = useStoreBusinessDay(storeId);

  useEffect(() => {
    fetchCashHistory();
  }, [dateRange, storeId, counterName, resetTime, businessDayLoaded]);

  // Re-apply the active preset when the store's business day loads or rolls
  // over, so "Today" always means the current business day.
  useEffect(() => {
    if (activePreset !== "custom") handlePresetClick(activePreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessDate]);


  const fetchCashHistory = async () => {
    if (!businessDayLoaded) return;
    setIsLoading(true);
    
    const fromDate = format(dateRange.from, 'yyyy-MM-dd');
    const toDate = format(dateRange.to, 'yyyy-MM-dd');
    
    let query = supabase
      .from("medico_cash_register")
      .select("id, date, opening_balance, cash_sales, upi_sales, card_sales, actual_cash, difference, closed_at, counter_name, cashier_name, cash_expenses")
      .eq("store_id", storeId)
      .gte("date", fromDate)
      .lte("date", toDate)
      .order("date", { ascending: false });

    if (counterName) query = query.eq("counter_name", counterName);

    const { data, error } = await query;

    if (error) {
      toast({ title: "Error fetching cash history", variant: "destructive" });
      setIsLoading(false);
      return;
    }

    const baseRows: CashRecord[] = (data || []).map((r: any) => ({
      ...r,
      date: String(r.date).slice(0, 10),
      saved_expenses: Number(r.cash_expenses ?? 0),
      opening_balance: Number(r.opening_balance ?? 0),
      cash_sales: Number(r.cash_sales ?? 0),
      upi_sales: Number(r.upi_sales ?? 0),
      card_sales: Number(r.card_sales ?? 0),
      actual_cash: Number(r.actual_cash ?? 0),
      difference: Number(r.difference ?? 0),
      dues_total: 0,
      dues_count: 0,
      expenses_total: 0,
      expenses_count: 0,
    }));

    const fromIso = getBusinessDayRange(fromDate, null, null, resetTime || "00:00").start;
    const toIso = getBusinessDayRange(toDate, null, null, resetTime || "00:00").end;

    // For open (unclosed) rows, compute live sales from actual orders so the
    // History reflects current activity even before the day is closed.
    const openRows = baseRows.filter(r => !r.closed_at);
    if (openRows.length > 0) {
      let oQuery = (supabase as any)
        .from("medico_orders")
        .select("*").neq("status", "deleted")
        .eq("store_id", storeId)
        .in("payment_status", ["paid", "partial"])
        .in("status", ["accepted", "completed", "preparing", "ready", "served"])
        .gte("created_at", fromIso)
        .lt("created_at", toIso);
      if (counterName) oQuery = oQuery.eq("counter_name", counterName);

      const { data: orders } = await oQuery;

      const agg: Record<string, { cash: number; upi: number; card: number }> = {};
      (orders || []).forEach((o: any) => {
        const d = getCurrentBusinessDate(resetTime, new Date(o.created_at));
        const key = `${d}__${o.counter_name || ''}`;
        if (!agg[key]) agg[key] = { cash: 0, upi: 0, card: 0 };
        const parts = orderPaymentAllocation(o);
        agg[key].cash += parts.cash;
        agg[key].upi += parts.upi;
        agg[key].card += parts.card;
      });

      // Old dues repaid with a split checkout carry their own Cash/UPI/Card portions.
      let duesQuery = (supabase as any).from("medico_dues_audit_log").select("*").eq("store_id", storeId).gte("created_at", fromIso).lt("created_at", toIso).gt("previous_dues_cleared", 0);
      if (counterName) duesQuery = duesQuery.eq("actor_counter", counterName);
      const { data: splitDues } = await duesQuery;
      for (const repayment of (splitDues || []) as any[]) {
        if (!repayment.payment_breakdown) continue;
        const date = getCurrentBusinessDate(resetTime, new Date(repayment.created_at));
        const key = `${date}__${repayment.actor_counter || ''}`;
        if (!agg[key]) agg[key] = { cash: 0, upi: 0, card: 0 };
        const parts = duesPaymentAllocation(repayment);
        agg[key].cash += parts.cash; agg[key].upi += parts.upi; agg[key].card += parts.card;
      }

      openRows.forEach(r => {
        const key = `${r.date}__${r.counter_name || ''}`;
        const a = agg[key];
        if (a) {
          r.cash_sales = a.cash;
          r.upi_sales = a.upi;
          r.card_sales = a.card;
        }
      });
    }

    // Aggregate dues (khata) for every row from medico_orders.due_amount
    let dQuery = (supabase as any)
      .from("medico_orders")
      .select("due_amount, counter_name, created_at").neq("status", "deleted")
      .eq("store_id", storeId)
      .gte("created_at", fromIso)
      .lt("created_at", toIso)
      .gt("due_amount", 0);
    if (counterName) dQuery = dQuery.eq("counter_name", counterName);
    const { data: dueRows } = await dQuery;
    const duesAgg: Record<string, { total: number; count: number }> = {};
    (dueRows || []).forEach((d: any) => {
      const day = getCurrentBusinessDate(resetTime, new Date(d.created_at));
      const key = `${day}__${d.counter_name || ''}`;
      if (!duesAgg[key]) duesAgg[key] = { total: 0, count: 0 };
      duesAgg[key].total += Number(d.due_amount || 0);
      duesAgg[key].count += 1;
    });
    baseRows.forEach(r => {
      const key = `${r.date}__${r.counter_name || ''}`;
      const a = duesAgg[key];
      if (a) { r.dues_total = a.total; r.dues_count = a.count; }
    });

    // Counter cash expenses (per business date + counter).
    // Keys are normalised (date trimmed to YYYY-MM-DD, counter name lower-cased
    // and trimmed) so a stray space or casing difference can't make a saved
    // day show ₹0 while the same entries show up everywhere else.
    const expenseRows = await fetchCounterExpenses({ storeId, counterName, fromDate, toDate });
    const norm = (d: string, c?: string | null) =>
      `${String(d || '').slice(0, 10)}__${String(c || '').trim().toLowerCase()}`;
    const expAgg: Record<string, { total: number; count: number }> = {};
    expenseRows.forEach((e) => {
      const key = norm(e.business_date, e.counter_name);
      if (!expAgg[key]) expAgg[key] = { total: 0, count: 0 };
      expAgg[key].total += Number(e.amount || 0);
      expAgg[key].count += 1;
    });
    baseRows.forEach(r => {
      const a = expAgg[norm(r.date, r.counter_name)];
      if (a) {
        r.expenses_total = a.total;
        r.expenses_count = a.count;
      } else if ((r as any).saved_expenses > 0) {
        // Closed day whose entries were later archived/removed — fall back to
        // the total frozen onto the saved report.
        r.expenses_total = (r as any).saved_expenses;
      }
    });

    setRecords(baseRows);
    setIsLoading(false);
  };

  const handlePresetClick = (preset: string) => {
    // "Today" is the store's current business day (Daily Refresh Time), not
    // the calendar day — rows are stored against the business date.
    const today = new Date(`${businessDate}T00:00:00`);
    let from: Date;
    let to: Date = today;

    switch (preset) {
      case "today":
        from = today;
        break;
      case "yesterday":
        from = subDays(today, 1);
        to = subDays(today, 1);
        break;
      case "last7":
        from = subDays(today, 6);
        break;
      case "thisMonth":
        from = startOfMonth(today);
        to = endOfMonth(today);
        break;
      case "lastMonth":
        from = startOfMonth(subMonths(today, 1));
        to = endOfMonth(subMonths(today, 1));
        break;
      case "thisYear":
        from = startOfYear(today);
        to = endOfYear(today);
        break;
      default:
        from = subDays(today, 6);
    }

    setActivePreset(preset);
    setDateRange({ from, to });
  };

  const handleCustomDateSelect = (range: { from?: Date; to?: Date } | undefined) => {
    if (range?.from) {
      setActivePreset("custom");
      setDateRange({
        from: range.from,
        to: range.to || range.from
      });
    }
  };

  const exportToExcel = () => {
    if (records.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const exportData = records.map(record => ({
      "Date": format(new Date(record.date), 'dd/MM/yyyy'),
      "Counter": record.counter_name || '',
      "Opening Balance": record.opening_balance.toFixed(2),
      "Cash Sales": record.cash_sales.toFixed(2),
      "UPI Sales": record.upi_sales.toFixed(2),
      "Card Sales": record.card_sales.toFixed(2),
      "Dues (Khata)": record.dues_total.toFixed(2),
      "Dues Bills": record.dues_count,
      "Cash Expenses": record.expenses_total.toFixed(2),
      "Expense Entries": record.expenses_count,
      "Expected Cash": (record.opening_balance + record.cash_sales - record.expenses_total).toFixed(2),
      "Actual Cash": record.actual_cash.toFixed(2),
      "Difference": record.difference.toFixed(2),
      "Status": record.difference === 0 ? "Balanced" : record.difference > 0 ? "Surplus" : "Shortage",
      "Closed At": record.closed_at ? format(new Date(record.closed_at), 'dd/MM/yyyy hh:mm a') : "Not closed"
    }));

    // Add summary row
    const totalCashSales = records.reduce((sum, r) => sum + r.cash_sales, 0);
    const totalUpiSales = records.reduce((sum, r) => sum + r.upi_sales, 0);
    const totalCardSales = records.reduce((sum, r) => sum + r.card_sales, 0);
    const totalDuesSum = records.reduce((sum, r) => sum + r.dues_total, 0);
    const totalDuesCnt = records.reduce((sum, r) => sum + r.dues_count, 0);
    const totalDifference = records.reduce((sum, r) => sum + r.difference, 0);
    const totalExpensesSum = records.reduce((sum, r) => sum + r.expenses_total, 0);
    const totalExpensesCnt = records.reduce((sum, r) => sum + r.expenses_count, 0);

    exportData.push({
      "Date": "TOTAL",
      "Counter": "",
      "Opening Balance": "-",
      "Cash Sales": totalCashSales.toFixed(2),
      "UPI Sales": totalUpiSales.toFixed(2),
      "Card Sales": totalCardSales.toFixed(2),
      "Dues (Khata)": totalDuesSum.toFixed(2),
      "Dues Bills": totalDuesCnt,
      "Cash Expenses": totalExpensesSum.toFixed(2),
      "Expense Entries": totalExpensesCnt,
      "Expected Cash": "-",
      "Actual Cash": "-",
      "Difference": totalDifference.toFixed(2),
      "Status": totalDifference === 0 ? "Balanced" : totalDifference > 0 ? "Surplus" : "Shortage",
      "Closed At": ""
    } as any);

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Cash History");

    // Set column widths
    worksheet['!cols'] = [
      { wch: 12 }, { wch: 18 }, { wch: 15 }, { wch: 15 }, 
      { wch: 15 }, { wch: 18 }, { wch: 15 }, { wch: 15 }, 
      { wch: 12 }, { wch: 22 }
    ];

    const fileName = `Cash_History_${format(dateRange.from, 'ddMMyyyy')}_to_${format(dateRange.to, 'ddMMyyyy')}.xlsx`;
    XLSX.writeFile(workbook, fileName);

    toast({ 
      title: "Export Successful", 
      description: `Downloaded ${fileName}` 
    });
  };

  // Calculate summary stats
  const totalCashSales = records.reduce((sum, r) => sum + r.cash_sales, 0);
  const totalDifference = records.reduce((sum, r) => sum + r.difference, 0);
  const totalDuesAmt = records.reduce((sum, r) => sum + r.dues_total, 0);
  const totalDuesOrders = records.reduce((sum, r) => sum + r.dues_count, 0);
  const totalExpenses = records.reduce((sum, r) => sum + r.expenses_total, 0);
  const totalExpenseEntries = records.reduce((sum, r) => sum + r.expenses_count, 0);
  const shortages = records.filter(r => r.difference < 0).length;
  const surpluses = records.filter(r => r.difference > 0).length;
  const balanced = records.filter(r => r.difference === 0).length;

  const presets = [
    { id: "today", label: "Today" },
    { id: "yesterday", label: "Yesterday" },
    { id: "last7", label: "Last 7 Days" },
    { id: "thisMonth", label: "This Month" },
    { id: "lastMonth", label: "Last Month" },
    { id: "thisYear", label: "This Year" },
  ];

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col sm:flex-row justify-between gap-4">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Calendar className="w-5 h-5" />
              Cash History
            </CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              View and export previous cash reconciliation records
            </p>
          </div>
          <Button 
            size="sm"
            className="h-9 w-full lg:w-auto"
            onClick={exportToExcel}
            disabled={records.length === 0 || isLoading}
          >
            <FileSpreadsheet className="w-4 h-4 mr-2" />
            Export Excel
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Date Range Filter */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-muted-foreground">Quick:</span>
          {presets.map(preset => (
            <Button
              key={preset.id}
              variant={activePreset === preset.id ? "default" : "outline"}
              size="sm"
              onClick={() => handlePresetClick(preset.id)}
              className="h-8"
            >
              {preset.label}
            </Button>
          ))}
          
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={activePreset === "custom" ? "default" : "outline"}
                size="sm"
                className="h-8 ml-2"
              >
                <Calendar className="w-4 h-4 mr-2" />
                {activePreset === "custom" 
                  ? `${format(dateRange.from, 'MMM dd')} - ${format(dateRange.to, 'MMM dd, yyyy')}`
                  : `${format(dateRange.from, 'MMM dd')} - ${format(dateRange.to, 'MMM dd, yyyy')}`
                }
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarComponent
                mode="range"
                selected={{ from: dateRange.from, to: dateRange.to }}
                onSelect={handleCustomDateSelect}
                numberOfMonths={2}
                initialFocus
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-xs text-muted-foreground">Records</p>
            <p className="text-xl font-bold">{records.length}</p>
          </div>
          <div className="p-3 bg-green-500/10 rounded-lg">
            <p className="text-xs text-muted-foreground">Total Cash Sales</p>
            <p className="text-xl font-bold text-green-600">{cs}{totalCashSales.toLocaleString()}</p>
          </div>
          <div className="p-3 bg-orange-500/10 rounded-lg">
            <p className="text-xs text-muted-foreground">Cash Expenses</p>
            <p className="text-xl font-bold text-orange-600">{cs}{totalExpenses.toLocaleString()}</p>
            <p className="text-[10px] text-muted-foreground">{totalExpenseEntries} entries · Cash</p>
          </div>
          <div className="p-3 bg-red-500/10 rounded-lg">
            <p className="text-xs text-muted-foreground">Dues (Khata)</p>
            <p className="text-xl font-bold text-red-600">{cs}{totalDuesAmt.toLocaleString()}</p>
            <p className="text-[10px] text-muted-foreground">{totalDuesOrders} orders</p>
          </div>
          <div className={`p-3 rounded-lg ${totalDifference >= 0 ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
            <p className="text-xs text-muted-foreground">Net Difference</p>
            <p className={`text-xl font-bold ${totalDifference >= 0 ? 'text-green-600' : 'text-red-600'}`}>
              {totalDifference >= 0 ? '+' : ''}{cs}{totalDifference.toFixed(2)}
            </p>
          </div>
          <div className="p-3 bg-muted rounded-lg">
            <p className="text-xs text-muted-foreground">Status Breakdown</p>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="outline" className="bg-green-500/10 text-green-600 border-green-500/30 text-xs">
                {balanced} ✓
              </Badge>
              <Badge variant="outline" className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30 text-xs">
                {surpluses} ↑
              </Badge>
              <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/30 text-xs">
                {shortages} ↓
              </Badge>
            </div>
          </div>
        </div>

        {/* Records Table */}
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : records.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Calendar className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No cash records found for this date range</p>
          </div>
        ) : (
          <ScrollArea className="w-full">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Counter</TableHead>
                  <TableHead>Cashier</TableHead>
                  <TableHead className="text-right">Opening</TableHead>
                  <TableHead className="text-right">Cash Sales</TableHead>
                  <TableHead className="text-right">Cash Expenses</TableHead>
                  <TableHead className="text-right">Dues (Khata)</TableHead>
                  <TableHead className="text-right">Expected</TableHead>
                  <TableHead className="text-right">Actual</TableHead>
                  <TableHead className="text-right">Difference</TableHead>
                  <TableHead className="text-center">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map(record => {
                  const expectedCash = record.opening_balance + record.cash_sales - record.expenses_total;
                  return (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">
                        {format(new Date(record.date), 'dd MMM yyyy')}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">{(record as any).counter_name || 'Counter 1'}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {(record as any).cashier_name || '-'}
                      </TableCell>
                      <TableCell className="text-right">
                        {cs}{record.opening_balance.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right text-green-600">
                        {cs}{record.cash_sales.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right text-orange-600">
                        {record.expenses_total > 0 ? `${cs}${record.expenses_total.toLocaleString()}` : '-'}
                        {record.expenses_count > 0 && (
                          <span className="block text-[10px] text-muted-foreground">{record.expenses_count} entr{record.expenses_count > 1 ? 'ies' : 'y'} · Cash</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right text-red-600">
                        {record.dues_total > 0 ? `${cs}${record.dues_total.toLocaleString()}` : '-'}
                        {record.dues_count > 0 && (
                          <span className="block text-[10px] text-muted-foreground">{record.dues_count} bill{record.dues_count > 1 ? 's' : ''}</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {cs}{expectedCash.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">
                        {cs}{record.actual_cash.toLocaleString()}
                      </TableCell>
                      <TableCell className={`text-right font-bold ${
                        record.difference === 0 ? 'text-green-600' :
                        record.difference > 0 ? 'text-yellow-600' : 'text-red-600'
                      }`}>
                        {record.difference >= 0 ? '+' : ''}{cs}{record.difference.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-center">
                        {record.difference === 0 ? (
                          <Badge className="bg-green-500/20 text-green-600 border-green-500/30">
                            <Minus className="w-3 h-3 mr-1" />
                            Balanced
                          </Badge>
                        ) : record.difference > 0 ? (
                          <Badge className="bg-yellow-500/20 text-yellow-600 border-yellow-500/30">
                            <TrendingUp className="w-3 h-3 mr-1" />
                            Surplus
                          </Badge>
                        ) : (
                          <Badge className="bg-red-500/20 text-red-600 border-red-500/30">
                            <TrendingDown className="w-3 h-3 mr-1" />
                            Shortage
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
};
