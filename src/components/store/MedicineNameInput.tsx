import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { loadMedicineNames, matchMedicineNames } from "@/lib/medicine-suggestions";

interface Props {
  id?: string;
  value: string;
  savedNames: string[];
  onChange: (value: string) => void;
  onSelect: (value: string) => void;
  autoFocus?: boolean;
  label?: string;
}

export function MedicineNameInput({ id, value, savedNames, onChange, onSelect, autoFocus, label = "Medicine Name" }: Props) {
  const listId = useId();
  const [names, setNames] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const choices = matchMedicineNames([...savedNames, ...names], value);
  useEffect(() => {
    let cancelled = false;
    setNames([]);
    const timer = setTimeout(() => {
      if (value.trim()) void loadMedicineNames(value).then(rows => { if (!cancelled) setNames(rows); }).catch(() => { if (!cancelled) setNames([]); });
    }, 120);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [value]);
  const select = (name: string) => { onChange(name); onSelect(name); setOpen(false); setActive(-1); input.current?.focus(); };
  return <div className="relative min-w-0">
    <Input ref={input} id={id} autoFocus={autoFocus} value={value} placeholder="e.g. Paracetamol 500mg Tablet" aria-label={label}
      role="combobox" aria-autocomplete="list" aria-controls={listId} aria-expanded={open && choices.length > 0}
      aria-activedescendant={active >= 0 ? `${listId}-${active}` : undefined} autoComplete="off"
      onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); onSelect(value); }}
      onChange={event => { onChange(event.target.value); setOpen(true); setActive(-1); }}
      onKeyDown={event => {
        if (event.key === "Escape") { setOpen(false); return; }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setOpen(true); setActive(index => event.key === "ArrowDown" ? Math.min(index + 1, choices.length - 1) : Math.max(index - 1, 0)); }
        if (event.key === "Enter" && open && choices[active]) { event.preventDefault(); select(choices[active]); }
      }} />
    {open && choices.length > 0 && <div id={listId} role="listbox" aria-label="Medicine suggestions" className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-card">
      {choices.map((name, index) => <Button key={name} id={`${listId}-${index}`} role="option" aria-selected={index === active} variant="ghost"
        className={`h-auto w-full justify-start whitespace-normal break-words px-2 py-2 text-left text-sm ${index === active ? "bg-muted" : ""}`}
        onMouseDown={event => event.preventDefault()} onClick={() => select(name)}>{name}</Button>)}
    </div>}
  </div>;
}