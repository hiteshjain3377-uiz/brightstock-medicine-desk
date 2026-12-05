import { useEffect, useMemo, useState } from "react";
import { format } from "date-fns";
import { DatePresetDropdown } from "@/components/store/DatePresetDropdown";
import { ExpensesAnalytics } from "@/components/local/ExpensesAnalytics";
import { PILL_TABS_LIST, PILL_TAB_TRIGGER } from "@/lib/pill-tabs";
import { BarChart3, Calendar, CalendarDays, Download, Filter, Package, Search, Trash2, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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
  deleteInventoryPurchase,
  formatINR,
  inDateRange,
  listInventoryExpenseRows,
  listVendors,
  periodRange,
  round2,
  todayISO,
  type ExpensePeriod,
  type ExpenseVendor,
  type InventoryExpenseRow,
} from "@/lib/local-expenses";

const NO_VENDOR = "none";

function sumTotal(list: InventoryExpenseRow[]): number {
  return round2(list.reduce((sum, r) => sum + r.total, 0));
}

function paymentLabel(r: InventoryExpenseRow): { text: string; due: boolean } {
  if (r.due > 0) return { text: `Due ${formatINR(r.due)}`, due: true };
  return { text: "Paid", due: false };
}

export function ExpensesInventory({ storeId }: { storeId: string }) {
  const { toast } = useToast();
  const [rows, setRows] = useState<InventoryExpenseRow[]>([]);
  const [vendors, setVendors] = useState<ExpenseVendor[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<InventoryExpenseRow | null>(null);
  const [period, setPeriod] = useState<ExpensePeriod>("today");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [subTab, setSubTab] = useState<"expenses" | "analytics">("expenses");

  const refresh = async () => {
    const [expenseRows, vendorList] = await Promise.all([listInventoryExpenseRows(storeId), listVendors(storeId)]);
    setRows(expenseRows);
    setVendors(vendorList);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeId]);

  const today = todayISO();
  const monthPrefix = today.slice(0, 7);
  const [rangeFrom, rangeTo] = periodRange(period, customFrom, customTo);

  // Vendors are matched by name, so Add Medicine rows (which store only the name) filter too.
  const selectedVendorName =
    vendorFilter === "all" || vendorFilter === NO_VENDOR
      ? ""
      : (vendors.find((v) => v.id === vendorFilter)?.name ?? "").trim().toLowerCase();

  const visible = useMemo(
    () =>
      rows.filter((r) => {
        if (!inDateRange(r.date, rangeFrom, rangeTo)) return false;
        const vendorKey = r.vendor_name.trim().toLowerCase();
        if (vendorFilter === NO_VENDOR && vendorKey) return false;
        if (vendorFilter !== "all" && vendorFilter !== NO_VENDOR && (!selectedVendorName || vendorKey !== selectedVendorName)) return false;
        const q = search.trim().toLowerCase();
        return !q || [r.item, r.vendor_name, r.reference].some((v) => (v || "").toLowerCase().includes(q));
      }),
    [rows, rangeFrom, rangeTo, vendorFilter, selectedVendorName, search],
  );
  const filteredTotal = useMemo(() => sumTotal(visible), [visible]);
  const todayTotal = useMemo(() => sumTotal(rows.filter((r) => r.date === today)), [rows, today]);
  const monthTotal = useMemo(() => sumTotal(rows.filter((r) => r.date.startsWith(monthPrefix))), [rows, monthPrefix]);
  const allTotal = useMemo(() => sumTotal(rows), [rows]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteInventoryPurchase(storeId, deleteTarget.id);
      toast({ title: "Purchase deleted" });
      setDeleteTarget(null);
      await refresh();
    } catch (err) {
      toast({ title: "Could not delete purchase", description: String(err), variant: "destructive" });
    }
  };

  const exportExcel = () => {
    if (visible.length === 0) {
      toast({ title: "Nothing to export", description: "No purchases in this period." });
      return;
    }
    exportSheetsToExcel(
      [
        {
          name: "Inventory Expenses",
          data: visible.map((r) => ({
            Date: r.date,
            Category: "Inventory Purchase",
            Description: r.item,
            Vendor: r.vendor_name || "",
            Quantity: r.quantity ?? "",
            "Unit Cost": r.unit_cost ?? "",
            "Invoice / Receipt No": r.reference || "",
            Payment: paymentLabel(r).text,
            Method: r.method,
            "GST %": r.gst_rate ?? "",
            "Base Amount": r.base,
            "GST Amount": r.gst,
            "Total Amount": r.total,
          })),
          cols: [
            { wch: 12 },
            { wch: 20 },
            { wch: 36 },
            { wch: 24 },
            { wch: 10 },
            { wch: 12 },
            { wch: 18 },
            { wch: 16 },
            { wch: 10 },
            { wch: 8 },
            { wch: 14 },
            { wch: 12 },
            { wch: 14 },
          ],
        },
      ],
      `inventory-expenses-${today}`,
    );
  };

  const summaryCards = [
    { label: "Today", value: formatINR(todayTotal), icon: CalendarDays, badge: null },
    { label: "This Month", value: formatINR(monthTotal), icon: Calendar, badge: null },
    { label: "All Time", value: formatINR(allTotal), icon: Wallet, badge: null },
    { label: "Filtered", value: formatINR(filteredTotal), icon: Filter, badge: String(visible.length) },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <div data-admin-page-header className="min-w-0">
        <h3 className="text-lg font-semibold tracking-tight">Inventory Expenses</h3>
        <p className="text-sm text-muted-foreground">Medicines saved with Add Medicine appear here with their vendor, quantity, cost, GST and payment</p>
      </div>

      <div role="tablist" aria-label="Inventory expenses view" className={PILL_TABS_LIST + " w-auto max-w-full"}>
        {([
          { key: "expenses", label: "Expenses", Icon: Package },
          { key: "analytics", label: "Analytics", Icon: BarChart3 },
        ] as const).map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={subTab === key}
            data-state={subTab === key ? "active" : "inactive"}
            onClick={() => setSubTab(key)}
            className={PILL_TAB_TRIGGER + " inline-flex items-center justify-center gap-1.5 flex-none"}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {subTab === "analytics" && <ExpensesAnalytics kind="inventory" rows={rows} />}

      <div className={subTab === "analytics" ? "hidden" : "min-w-0 space-y-4"}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.label} className="min-w-0">
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground">{card.label}</p>
                {card.badge !== null ? (
                  <Badge variant="secondary">{card.badge}</Badge>
                ) : (
                  <card.icon className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
              <p className="break-words text-xl font-bold">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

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
              <Label>Vendor</Label>
              <Select value={vendorFilter} onValueChange={setVendorFilter}>
                <SelectTrigger className="h-11 w-full text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All vendors</SelectItem>
                  <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="min-w-0 space-y-1.5">
              <Label htmlFor="inv-search">Search</Label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="inv-search"
                  placeholder="Item, vendor or invoice..."
                  aria-label="Search purchases"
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
            <p className="py-6 text-center text-sm text-muted-foreground">No inventory expenses in this period.</p>
          ) : (
            <div className="min-w-0 max-w-full overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Item</TableHead>
                    <TableHead>Vendor</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Cost</TableHead>
                    <TableHead>GST</TableHead>
                    <TableHead className="text-right">Base Amount</TableHead>
                    <TableHead className="text-right">GST Amount</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((r) => {
                    const pay = paymentLabel(r);
                    return (
                      <TableRow key={r.key}>
                        <TableCell className="whitespace-nowrap">{r.date}</TableCell>
                        <TableCell className="min-w-[10rem] break-words">
                          <span>{r.item}</span>
                          {r.reference && <span className="block text-xs text-muted-foreground">Ref: {r.reference}</span>}
                        </TableCell>
                        <TableCell className="break-words">{r.vendor_name || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">{r.quantity ?? "-"}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">{r.unit_cost == null ? "-" : formatINR(r.unit_cost)}</TableCell>
                        <TableCell className="whitespace-nowrap">{r.gst_rate == null ? "-" : `${r.gst_rate}%`}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">{formatINR(r.base)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right text-muted-foreground">{formatINR(r.gst)}</TableCell>
                        <TableCell className="whitespace-nowrap text-right font-semibold">{formatINR(r.total)}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          <Badge variant={pay.due ? "destructive" : "secondary"}>{pay.text}</Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap">{r.method}</TableCell>
                        <TableCell className="whitespace-nowrap text-right">
                          {r.source === "purchase" ? (
                            <Button variant="ghost" size="icon" aria-label="Delete purchase" onClick={() => setDeleteTarget(r)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Add Medicine</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      </div>

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this stock purchase?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the purchase from this device. This cannot be undone.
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
