import { DatePresetDropdown } from "@/components/store/DatePresetDropdown";
import {
  PRESET_LABELS, dmy, parseDay, presetRange, ymd, type PresetKey,
} from "@/lib/local-accounting";

export interface Period {
  key: PresetKey;
  from: string;
  to: string;
}

export const defaultPeriod = (): Period => ({ key: "month", ...presetRange("month") });

export const periodLabel = (p: Period) =>
  p.key === "custom" ? `${dmy(p.from)} to ${dmy(p.to)}` : PRESET_LABELS[p.key];

const PRESET_OPTIONS = (["today", "yesterday", "7days", "month", "year"] as const).map((key) => ({
  key,
  label: PRESET_LABELS[key],
}));

/** The same date-range filter used across the admin (presets plus a From / To range). */
export function AccountingPeriodFilter({ period, onChange }: { period: Period; onChange: (p: Period) => void }) {
  return (
    <DatePresetDropdown
      options={PRESET_OPTIONS}
      activeKey={period.key}
      triggerLabel={periodLabel(period)}
      onSelect={(key) => {
        const k = key as Exclude<PresetKey, "custom">;
        onChange({ key: k, ...presetRange(k) });
      }}
      custom={{
        from: parseDay(period.from),
        to: parseDay(period.to),
        onApply: (a, b) => onChange({ key: "custom", from: ymd(a), to: ymd(b) }),
      }}
      customLabel="From / To"
      className="sm:w-72"
    />
  );
}
