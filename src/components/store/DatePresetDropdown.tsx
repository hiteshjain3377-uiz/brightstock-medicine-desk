import { useState } from "react";
import { format, startOfDay } from "date-fns";
import { CalendarIcon, Check, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  /** Heading of the From / To section. */
  customLabel?: string;
  className?: string;
}

const toStr = (d: Date) => format(d, "yyyy-MM-dd");
const toDate = (s: string) => startOfDay(new Date(`${s}T00:00:00`));

/** Shared date filter: presets plus a From / To section with an Apply button. Works on phone, tablet and desktop. */
export function DatePresetDropdown({
  options,
  activeKey,
  triggerLabel,
  onSelect,
  custom,
  customLabel = "From / To",
  className,
}: DatePresetDropdownProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(toStr(new Date()));
  const [draftTo, setDraftTo] = useState(toStr(new Date()));
  const [error, setError] = useState("");
  const single = custom?.mode === "single";

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setError("");
      if (custom) {
        setDraftFrom(toStr(custom.from));
        setDraftTo(toStr(custom.to ?? custom.from));
      }
    }
  };

  const applyCustom = () => {
    if (!custom) return;
    if (!draftFrom || (!single && !draftTo)) {
      setError(single ? "Pick a date." : "Pick both a From and a To date.");
      return;
    }
    if (single) {
      custom.onApply(toDate(draftFrom), toDate(draftFrom));
    } else {
      const [a, b] = draftFrom <= draftTo ? [draftFrom, draftTo] : [draftTo, draftFrom];
      custom.onApply(toDate(a), toDate(b));
    }
    setOpen(false);
  };

  return (
    <div className={cn("w-full min-w-0 sm:w-auto", className)}>
      <Popover open={open} onOpenChange={handleOpenChange}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="h-11 w-full min-w-0 justify-between rounded-xl px-3 text-base font-normal sm:w-64 lg:h-9"
          >
            <span className="flex min-w-0 items-center gap-2">
              <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
              <span className="truncate">{triggerLabel}</span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="max-h-[75dvh] w-[var(--radix-popover-trigger-width)] min-w-[17rem] max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl p-2"
        >
          <p className="px-3 pb-2 pt-1 text-xs font-medium text-muted-foreground">Date range</p>
          <div className="flex flex-col gap-0.5">
            {options.map((opt) => {
              const active = activeKey === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    onSelect(opt.key);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex h-10 items-center justify-between rounded-lg px-3 text-left text-sm transition-colors",
                    active ? "bg-primary text-primary-foreground" : "hover:bg-accent",
                  )}
                >
                  {opt.label}
                  {active && <Check className="h-4 w-4" />}
                </button>
              );
            })}
          </div>
          {custom && (
            <div className="mt-2 flex flex-col gap-2 border-t px-1 pt-3">
              <p className="text-xs font-medium text-muted-foreground">{single ? "Date" : customLabel}</p>
              <div className={cn("grid gap-2", single ? "grid-cols-1" : "grid-cols-2")}>
                <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
                  {single ? "Pick a date" : "From"}
                  <Input
                    type="date"
                    value={draftFrom}
                    max={!single && draftTo ? draftTo : undefined}
                    onChange={(e) => {
                      setDraftFrom(e.target.value);
                      setError("");
                    }}
                    className="h-10 w-full min-w-0 text-base text-foreground"
                  />
                </label>
                {!single && (
                  <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground">
                    To
                    <Input
                      type="date"
                      value={draftTo}
                      min={draftFrom || undefined}
                      onChange={(e) => {
                        setDraftTo(e.target.value);
                        setError("");
                      }}
                      className="h-10 w-full min-w-0 text-base text-foreground"
                    />
                  </label>
                )}
              </div>
              {error && (
                <p role="alert" className="text-xs text-destructive">
                  {error}
                </p>
              )}
              <Button type="button" className="h-10 w-full rounded-xl" onClick={applyCustom}>
                {single ? "Apply date" : "Apply range"}
              </Button>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
