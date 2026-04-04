import { useState, useCallback } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { TableAnalytics } from "./TableAnalytics";
import { TableManagement } from "./TableManagement";
import { ReservationManagement } from "./ReservationManagement";
import { BarChart3, Settings, CalendarDays, CalendarIcon, Download, FileSpreadsheet, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { format, subDays, differenceInDays } from "date-fns";
import { DateRange } from "react-day-picker";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TablesTabProps {
  storeId: string;
}

const presetRanges = [
  { label: "Today", days: 0 },
  { label: "Last 7 days", days: 7 },
  { label: "Last 30 days", days: 30 },
  { label: "Last 90 days", days: 90 },
];

export const TablesTab = ({ storeId }: TablesTabProps) => {
  const [activeSubTab, setActiveSubTab] = useState("analytics");
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 30),
    to: new Date(),
  });
  const [exportFns, setExportFns] = useState<{ exportToCSV: () => void; exportToPDF: () => void } | null>(null);

  const handlePresetClick = (days: number) => {
    if (days === 0) {
      setDateRange({ from: new Date(), to: new Date() });
    } else {
      setDateRange({ from: subDays(new Date(), days), to: new Date() });
    }
  };

  const getDateRangeLabel = () => {
    if (!dateRange?.from) return "Select date range";
    if (!dateRange.to || dateRange.from.toDateString() === dateRange.to.toDateString()) {
      return format(dateRange.from, "MMM d, yyyy");
    }
    return `${format(dateRange.from, "MMM d")} - ${format(dateRange.to, "MMM d, yyyy")}`;
  };

  const handleExportReady = useCallback((fns: { exportToCSV: () => void; exportToPDF: () => void }) => {
    setExportFns(fns);
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Table Analytics</h2>
        <p className="text-muted-foreground">Performance metrics for your tables</p>
      </div>

      <Tabs value={activeSubTab} onValueChange={setActiveSubTab}>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <TabsList className="grid grid-cols-3 w-[420px]">
            <TabsTrigger value="analytics" className="gap-2">
              <BarChart3 className="w-4 h-4" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="manage" className="gap-2">
              <Settings className="w-4 h-4" />
              Manage
            </TabsTrigger>
            <TabsTrigger value="reservations" className="gap-2">
              <CalendarDays className="w-4 h-4" />
              Reservations
            </TabsTrigger>
          </TabsList>

          {activeSubTab === "analytics" && (
            <div className="flex items-center gap-2 flex-wrap">
              {presetRanges.map((preset) => (
                <Button
                  key={preset.label}
                  variant="outline"
                  size="sm"
                  onClick={() => handlePresetClick(preset.days)}
                  className={cn(
                    "text-xs",
                    dateRange?.from &&
                    differenceInDays(new Date(), dateRange.from) === preset.days &&
                    dateRange.to?.toDateString() === new Date().toDateString() &&
                    "bg-primary text-primary-foreground hover:bg-primary/90"
                  )}
                >
                  {preset.label}
                </Button>
              ))}

              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <CalendarIcon className="h-4 w-4" />
                    <span className="hidden sm:inline">{getDateRangeLabel()}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="end">
                  <Calendar
                    initialFocus
                    mode="range"
                    defaultMonth={dateRange?.from}
                    selected={dateRange}
                    onSelect={setDateRange}
                    numberOfMonths={2}
                    disabled={(date) => date > new Date()}
                    className={cn("p-3 pointer-events-auto")}
                  />
                </PopoverContent>
              </Popover>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Download className="h-4 w-4" />
                    <span className="hidden sm:inline">Export</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => exportFns?.exportToCSV()} className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" />
                    Export as CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => exportFns?.exportToPDF()} className="gap-2">
                    <FileText className="h-4 w-4" />
                    Export as PDF
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}
        </div>

        <TabsContent value="analytics" className="mt-6">
          <TableAnalytics storeId={storeId} dateRange={dateRange} onDateRangeChange={setDateRange} onExportReady={handleExportReady} />
        </TabsContent>

        <TabsContent value="manage" className="mt-6">
          <TableManagement storeId={storeId} />
        </TabsContent>

        <TabsContent value="reservations" className="mt-6">
          <ReservationManagement storeId={storeId} />
        </TabsContent>
      </Tabs>
    </div>
  );
};
