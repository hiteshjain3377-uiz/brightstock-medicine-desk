# src/components/ui rules
- calendar.tsx targets the installed react-day-picker v8: pass arrows as `IconLeft`/`IconRight` and v8 classNames; never the v9 `Chevron` component, which breaks the typecheck.
