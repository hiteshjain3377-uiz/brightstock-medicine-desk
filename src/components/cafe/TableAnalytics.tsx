import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Users, TrendingUp, IndianRupee, RotateCcw, Utensils, CalendarIcon, Download, FileSpreadsheet, FileText } from "lucide-react";
import { format, subDays, differenceInDays } from "date-fns";
import { cn } from "@/lib/utils";
import { DateRange } from "react-day-picker";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/contexts/CurrencyContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TableAnalyticsProps {
  storeId: string;
  dateRange?: DateRange;
  onDateRangeChange?: (range: DateRange | undefined) => void;
  onExportReady?: (fns: { exportToCSV: () => void; exportToPDF: () => void }) => void;
}

interface TableStats {
  tableId: string;
  tableNumber: string;
  section: string | null;
  capacity: number;
  totalOrders: number;
  totalRevenue: number;
  avgOrderValue: number;
  turnoverRate: number;
}

const COLORS = ['hsl(var(--primary))', 'hsl(var(--chart-2))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

const presetRanges = [
  { label: "Today", days: 0 },
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

export const TableAnalytics = ({ storeId, dateRange: externalDateRange, onDateRangeChange, onExportReady }: TableAnalyticsProps) => {
  const { formatPrice, currencySymbol } = useCurrency();
  const { toast } = useToast();
  const [tableStats, setTableStats] = useState<TableStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalTurnover, setTotalTurnover] = useState(0);
  const [totalTableRevenue, setTotalTableRevenue] = useState(0);
  const [avgTurnTime, setAvgTurnTime] = useState(0);
  const [topPerformingTable, setTopPerformingTable] = useState<string | null>(null);
  const [internalDateRange, setInternalDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 30),
    to: new Date(),
  });

  const dateRange = externalDateRange || internalDateRange;
  const setDateRange = onDateRangeChange || setInternalDateRange;

  const exportToCSV = () => {
    if (tableStats.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    const headers = ["Table", "Section", "Capacity", "Orders", "Revenue", "Avg Order Value", "Turn Rate/Day"];
    const rows = tableStats.map((stat) => [
      `Table ${stat.tableNumber}`,
      stat.section || "-",
      stat.capacity,
      stat.totalOrders,
      stat.totalRevenue,
      stat.avgOrderValue.toFixed(2),
      stat.turnoverRate.toFixed(2),
    ]);

    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
      "",
      `Total Revenue,${currencySymbol}${totalTableRevenue.toLocaleString()}`,
      `Total Turnovers,${totalTurnover}`,
      `Avg Turn/Day,${avgTurnTime.toFixed(1)}`,
      `Date Range,${getDateRangeLabel()}`,
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", `table-analytics-${format(new Date(), "yyyy-MM-dd")}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    toast({ title: "CSV exported successfully!" });
  };

  const exportToPDF = () => {
    if (tableStats.length === 0) {
      toast({ title: "No data to export", variant: "destructive" });
      return;
    }

    // Create printable HTML content
    const printContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Table Analytics Report</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; }
            h1 { color: #333; border-bottom: 2px solid #333; padding-bottom: 10px; }
            .summary { display: flex; gap: 20px; margin: 20px 0; flex-wrap: wrap; }
            .summary-card { background: #f5f5f5; padding: 15px; border-radius: 8px; min-width: 150px; }
            .summary-card h3 { margin: 0 0 5px 0; font-size: 14px; color: #666; }
            .summary-card p { margin: 0; font-size: 24px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 10px; text-align: left; }
            th { background: #333; color: white; }
            tr:nth-child(even) { background: #f9f9f9; }
            .date-range { color: #666; margin-bottom: 20px; }
            @media print { body { print-color-adjust: exact; } }
          </style>
        </head>
        <body>
          <h1>Table Analytics Report</h1>
          <p class="date-range">Period: ${getDateRangeLabel()}</p>
          
          <div class="summary">
            <div class="summary-card">
              <h3>Total Revenue</h3>
              <p>${currencySymbol}${totalTableRevenue.toLocaleString()}</p>
            </div>
            <div class="summary-card">
              <h3>Total Turnovers</h3>
              <p>${totalTurnover}</p>
            </div>
            <div class="summary-card">
              <h3>Avg Turn/Day</h3>
              <p>${avgTurnTime.toFixed(1)}</p>
            </div>
            <div class="summary-card">
              <h3>Top Table</h3>
              <p>Table ${topPerformingTable || "-"}</p>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>Table</th>
                <th>Section</th>
                <th>Capacity</th>
                <th>Orders</th>
                <th>Revenue</th>
                <th>Avg Order</th>
                <th>Turn Rate/Day</th>
              </tr>
            </thead>
            <tbody>
              ${tableStats.map((stat) => `
                <tr>
                  <td>Table ${stat.tableNumber}</td>
                  <td>${stat.section || "-"}</td>
                  <td>${stat.capacity}</td>
                  <td>${stat.totalOrders}</td>
                  <td>${currencySymbol}${stat.totalRevenue.toLocaleString()}</td>
                  <td>${currencySymbol}${stat.avgOrderValue.toFixed(0)}</td>
                  <td>${stat.turnoverRate.toFixed(2)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
          
          <p style="margin-top: 30px; color: #666; font-size: 12px;">
            Generated on ${format(new Date(), "MMMM d, yyyy 'at' h:mm a")}
          </p>
        </body>
      </html>
    `;

    const printWindow = window.open("", "_blank");
    if (printWindow) {
      printWindow.document.write(printContent);
      printWindow.document.close();
      printWindow.onload = () => {
        printWindow.print();
      };
    }
    
    toast({ title: "PDF opened for printing!" });
  };

  useEffect(() => {
    if (onExportReady) {
      onExportReady({ exportToCSV, exportToPDF });
    }
  }, [tableStats]);

  useEffect(() => {
    if (dateRange?.from) {
      fetchTableAnalytics();
    }
  }, [storeId, dateRange]);

  const handlePresetClick = (days: number) => {
    if (days === 0) {
      setDateRange({ from: new Date(), to: new Date() });
    } else {
      setDateRange({ from: subDays(new Date(), days), to: new Date() });
    }
  };

  const fetchTableAnalytics = async () => {
    if (!dateRange?.from) return;
    
    setLoading(true);
    try {
      const { data: tables } = await supabase
        .from("cafe_tables")
        .select("*")
        .eq("store_id", storeId);

      if (!tables) {
        setLoading(false);
        return;
      }

      const startDate = dateRange.from;
      const endDate = dateRange.to || new Date();
      const daysDiff = differenceInDays(endDate, startDate) || 1;

      const { data: orders } = await supabase
        .from("orders")
        .select("*")
        .eq("store_id", storeId)
        .not("table_id", "is", null)
        .gte("created_at", startDate.toISOString())
        .lte("created_at", endDate.toISOString());

      const stats: TableStats[] = tables.map((table) => {
        const tableOrders = orders?.filter((o) => o.table_id === table.id) || [];
        const totalRevenue = tableOrders.reduce((sum, o) => sum + Number(o.total_amount || 0), 0);
        const totalOrders = tableOrders.length;
        const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
        const turnoverRate = totalOrders / daysDiff;

        return {
          tableId: table.id,
          tableNumber: table.table_number,
          section: table.section,
          capacity: table.capacity || 4,
          totalOrders,
          totalRevenue,
          avgOrderValue,
          turnoverRate,
        };
      });

      stats.sort((a, b) => b.totalRevenue - a.totalRevenue);
      setTableStats(stats);

      const totalRev = stats.reduce((sum, s) => sum + s.totalRevenue, 0);
      const totalOrders = stats.reduce((sum, s) => sum + s.totalOrders, 0);
      const avgTurn = stats.length > 0 ? stats.reduce((sum, s) => sum + s.turnoverRate, 0) / stats.length : 0;

      setTotalTableRevenue(totalRev);
      setTotalTurnover(totalOrders);
      setAvgTurnTime(avgTurn);
      setTopPerformingTable(stats[0]?.tableNumber || null);
    } catch (error) {
      console.error("Error fetching table analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  const chartData = tableStats.slice(0, 10).map((stat) => ({
    name: `T${stat.tableNumber}`,
    revenue: stat.totalRevenue,
    orders: stat.totalOrders,
  }));

  const pieData = tableStats.slice(0, 5).map((stat) => ({
    name: `Table ${stat.tableNumber}`,
    value: stat.totalRevenue,
  }));

  const getDateRangeLabel = () => {
    if (!dateRange?.from) return "Select date range";
    if (!dateRange.to || dateRange.from.toDateString() === dateRange.to.toDateString()) {
      return format(dateRange.from, "MMM d, yyyy");
    }
    return `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, yyyy")}`;
  };

  return (
    <div className="space-y-6">
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <IndianRupee className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Table Revenue</p>
                    <p className="text-xl font-bold">{currencySymbol}{totalTableRevenue.toLocaleString()}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/10 rounded-lg">
                    <RotateCcw className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Total Turnovers</p>
                    <p className="text-xl font-bold">{totalTurnover}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-sky-500/10 rounded-lg">
                    <TrendingUp className="w-5 h-5 text-sky-500" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Avg Turn/Day</p>
                    <p className="text-xl font-bold">{avgTurnTime.toFixed(1)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-amber-500/10 rounded-lg">
                    <Utensils className="w-5 h-5 text-amber-500" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Top Table</p>
                    <p className="text-xl font-bold">{topPerformingTable ? `Table ${topPerformingTable}` : "-"}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Revenue by Table</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="name" className="text-xs" />
                      <YAxis className="text-xs" />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }} 
                      />
                      <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Revenue Distribution (Top 5)</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                      >
                        {pieData.map((_, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: 'hsl(var(--card))', 
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px'
                        }} 
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Table Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Table Performance Details</CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Table</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead className="text-center">Capacity</TableHead>
                    <TableHead className="text-center">Orders</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Avg Order</TableHead>
                    <TableHead className="text-center">Turn Rate/Day</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {tableStats.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground py-8">
                        No table data available
                      </TableCell>
                    </TableRow>
                  ) : (
                    tableStats.map((stat, index) => (
                      <TableRow key={stat.tableId}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            Table {stat.tableNumber}
                            {index === 0 && (
                              <Badge variant="secondary" className="text-xs">Top</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{stat.section || "-"}</TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Users className="w-3 h-3" />
                            {stat.capacity}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">{stat.totalOrders}</TableCell>
                        <TableCell className="text-right font-medium">{currencySymbol}{stat.totalRevenue.toLocaleString()}</TableCell>
                        <TableCell className="text-right">{currencySymbol}{stat.avgOrderValue.toFixed(0)}</TableCell>
                        <TableCell className="text-center">
                          <Badge variant={stat.turnoverRate >= 1 ? "default" : "secondary"}>
                            {stat.turnoverRate.toFixed(2)}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};
