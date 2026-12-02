import { useState } from "react";
import { startOfDay } from "date-fns";
import { CalendarIcon, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DatePresetOption {
  key: string;
  label: string;
}

export interface DatePresetCustom {
  /** "range" picks From and To; "single" picks one day. Defaults to "range". */
  mode?: "range" | "single";
  from: Date;
  to?: Date;
  onApply: (from: Date, to: Date) => void;
}

interface DatePresetDropdownProps {
  options: DatePresetOption[];
  activeKey: string;
  triggerLabel: string;
  onSelect: (key: string) => void;
  custom?: DatePresetCustom;
  customLabel?: string;
  className?: string;
}

/** Phone/tablet date filter: one dropdown, same look as the Bills tab. Hidden from lg up. */
export function DatePresetDropdown({
  options,
  activeKey,
  triggerLabel,
  onSelect,
  custom,
  customLabel = "Custom Range",
  className,
}: DatePresetDropdownProps) {
  const [open, setOpen] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [draftFrom, setDraftFrom] = useState<Date>(startOfDay(new Date()));
  const [draftTo, setDraftTo] = useState<Date>(startOfDay(new Date()));
  const isCustomActive = activeKey === "custom";

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setShowCustom(false);
      if (custom) {
        setDraftFrom(startOfDay(custom.from));
        setDraftTo(startOfDay(custom.to ?? custom.from));
      }
    }
  };

  const applyCustom = () => {
    if (!custom) return;
    if (custom.mode === "single") {
      custom.onApply(draftFrom, draftFrom);
    } else {
      const [start, end] = draftFrom <= draftTo ? [draftFrom, draftTo] : [draftTo, draftFrom];
      custom.onApply(start, end);
    }
    setOpen(false);
  };

  return (
    <div className={cn("w-full lg:w-auto", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button variant="outline" className="w-full lg:w-56 h-11 lg:h-9 justify-between rounded-xl px-3 text-base font-normal">
            <span className="flex items-center gap-2 min-w-0">
              <CalendarIcon className="w-4 h-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{triggerLabel}</span>
            </span>
            <ChevronDown className="w-4 h-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] max-h-[70dvh] overflow-y-auto p-2 rounded-xl">
          <p className="px-3 pt-1 pb-2 text-xs font-medium text-muted-foreground">Date range</p>
          <div className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const active = activeKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => { onSelect(opt.key); setOpen(false); }}
                  className={`flex items-center justify-between h-10 px-3 rounded-lg text-sm text-left transition-colors ${active ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
                >
                  {opt.label}
                  {active && <Check className="w-4 h-4" />}
                </button>
              );
            })}
            {custom && (
              <button
                type="button"
                onClick={() => setShowCustom((v) => !v)}
                className={`flex items-center justify-between h-10 px-3 rounded-lg text-sm text-left transition-colors ${isCustomActive ? "bg-primary text-primary-foreground" : "hover:bg-accent"}`}
              >
                {customLabel}
                <ChevronDown className={`w-4 h-4 transition-transform ${showCustom ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>
          {custom && showCustom && (
            <div className="mt-2 pt-2 border-t flex flex-col items-center">
              <p className="self-start px-3 text-xs font-medium text-muted-foreground mb-1">
                {custom.mode === "single" ? "Date" : "From"}
              </p>
              <Calendar mode="single" selected={draftFrom} onSelect={(d) => d && setDraftFrom(startOfDay(d))} />
              {custom.mode !== "single" && (
                <>
                  <p className="self-start px-3 text-xs font-medium text-muted-foreground mb-1 mt-2">To</p>
                  <Calendar mode="single" selected={draftTo} onSelect={(d) => d && setDraftTo(startOfDay(d))} />
                </>
              )}
              <Button className="w-full mt-2" onClick={applyCustom}>
                Apply
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
