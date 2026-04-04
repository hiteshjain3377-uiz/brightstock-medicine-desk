import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { CalendarIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { format, startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";

interface DateRange {
  from: Date | undefined;
  to: Date | undefined;
}

interface QuickDateFilterProps {
  onDateChange: (range: DateRange) => void;
}

const QuickDateFilter = ({ onDateChange }: QuickDateFilterProps) => {
  const [activePreset, setActivePreset] = useState<string>("all");
  const [dateRange, setDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [calendarOpen, setCalendarOpen] = useState(false);

  const applyPreset = (preset: string) => {
    setActivePreset(preset);
    const now = new Date();
    let from: Date | undefined;
    let to: Date | undefined = endOfDay(now);

    switch (preset) {
      case "today":
        from = startOfDay(now);
        break;
      case "yesterday":
        from = startOfDay(subDays(now, 1));
        to = endOfDay(subDays(now, 1));
        break;
      case "7days":
        from = startOfDay(subDays(now, 6));
        break;
      case "month":
        from = startOfMonth(now);
        to = endOfMonth(now);
        break;
      case "year":
        from = startOfYear(now);
        to = endOfYear(now);
        break;
      default:
        from = undefined;
        to = undefined;
        break;
    }

    setDateRange({ from, to });
    onDateChange({ from, to });
  };

  const handleCustomRange = (range: { from?: Date; to?: Date } | undefined) => {
    if (!range) return;
    const newRange = { from: range.from, to: range.to };
    setDateRange(newRange);
    setActivePreset("custom");
    if (newRange.from && newRange.to) {
      onDateChange({ from: startOfDay(newRange.from), to: endOfDay(newRange.to) });
      setCalendarOpen(false);
    }
  };

  const presets = [
    { key: "today", label: "Today" },
    { key: "yesterday", label: "Yesterday" },
    { key: "7days", label: "Last 7 Days" },
    { key: "month", label: "This Month" },
    { key: "year", label: "This Year" },
  ];

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="text-sm text-muted-foreground font-medium">Quick:</span>
      {presets.map((p) => (
        <Button
          key={p.key}
          variant={activePreset === p.key ? "default" : "outline"}
          size="sm"
          className="h-8 text-xs"
          onClick={() => applyPreset(p.key)}
        >
          {p.label}
        </Button>
      ))}
      <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
        <PopoverTrigger asChild>
          <Button
            variant={activePreset === "custom" ? "default" : "outline"}
            size="sm"
            className={cn("h-8 text-xs gap-1.5", activePreset === "custom" && "pr-3")}
          >
            <CalendarIcon className="w-3.5 h-3.5" />
            {activePreset === "custom" && dateRange.from && dateRange.to
              ? `${format(dateRange.from, "MMM dd")} - ${format(dateRange.to, "MMM dd, yyyy")}`
              : activePreset === "custom" && dateRange.from
              ? `${format(dateRange.from, "MMM dd, yyyy")} - ...`
              : "Custom Range"}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="end">
          <Calendar
            mode="range"
            selected={dateRange.from ? { from: dateRange.from, to: dateRange.to } : undefined}
            onSelect={handleCustomRange}
            numberOfMonths={2}
            initialFocus
            className={cn("p-3 pointer-events-auto")}
          />
        </PopoverContent>
      </Popover>
      {activePreset !== "all" && (
        <Button
          variant="ghost"
          size="sm"
          className="h-8 text-xs text-muted-foreground"
          onClick={() => applyPreset("all")}
        >
          Clear
        </Button>
      )}
    </div>
  );
};

export default QuickDateFilter;
