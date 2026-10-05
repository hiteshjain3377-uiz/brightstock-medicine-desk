import * as React from "react";

import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, onWheel, value, onChange, onBlur, ...props }, ref) => {
    const handleWheel = React.useCallback(
      (e: React.WheelEvent<HTMLInputElement>) => {
        // For number inputs, prevent the scroll wheel from changing the value.
        if (type === "number" && document.activeElement === e.currentTarget) {
          e.currentTarget.blur();
        }
        onWheel?.(e);
      },
      [type, onWheel],
    );

    // Number fields: keep the typed text locally so the user can clear a "0"
    // (callers often coerce "" -> 0, which would otherwise snap back instantly).
    const isControlledNumber = type === "number" && value !== undefined;
    const [draft, setDraft] = React.useState<string | null>(null);

    let displayValue = value;
    if (isControlledNumber && draft !== null) {
      const parent = value === null || value === "" ? NaN : Number(value);
      const typed = draft.trim() === "" ? NaN : Number(draft);
      const consistent =
        (Number.isNaN(typed) && (Number.isNaN(parent) || parent === 0)) || typed === parent;
      if (consistent) displayValue = draft;
    }

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (isControlledNumber) setDraft(e.target.value);
      onChange?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      if (isControlledNumber) setDraft(null);
      onBlur?.(e);
    };

    return (
      <input
        type={type}
        className={cn(
          "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-base ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        onWheel={handleWheel}
        value={displayValue as any}
        onChange={onChange || isControlledNumber ? handleChange : undefined}
        onBlur={handleBlur}
        {...props}
      />
    );
  },
);
Input.displayName = "Input";

export { Input };
