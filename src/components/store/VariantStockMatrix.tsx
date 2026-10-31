import { useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { buildStockMatrix, variantStockState } from "@/lib/variants";
import { effectiveVariantDates, type VariantDates } from "@/lib/variant-entry";
import { expiryState, expiryLabel, formatExpiryDate } from "@/lib/inventory-expiry";

export interface StockVariant extends VariantDates {
  id: string;
  name: string;
  stock?: number | null;
  low_stock_threshold?: number | null;
  option_values?: Record<string, string> | null;
}

export const stockTone = (stock: number | null | undefined, threshold: number) => {
  const s = variantStockState(stock, threshold);
  return s === "out" ? "bg-destructive/10 text-destructive" : s === "low" ? "bg-accent text-accent-foreground" : s === "ok" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground";
};

export const VariantChips = ({ variants, threshold }: { variants: StockVariant[]; threshold: number }) => (
  <div className="mt-1 flex flex-wrap gap-1 max-w-[320px]">
    {variants.map(v => (
      <span key={v.id} className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", stockTone(v.stock, v.low_stock_threshold ?? threshold))}>
        {v.name}: {v.stock ?? "—"}
      </span>
    ))}
  </div>
);

export const VariantStockMatrix = ({ open, onOpenChange, itemName, variants, threshold, itemDates = {}, nearDays = 2 }: {
  open: boolean; onOpenChange: (o: boolean) => void; itemName: string; variants: StockVariant[]; threshold: number;
  itemDates?: VariantDates; nearDays?: number;
}) => {
  const optionNames = useMemo(() => {
    const names: string[] = [];
    variants.forEach(v => Object.keys(v.option_values || {}).forEach(k => { if (!names.includes(k)) names.push(k); }));
    return names;
  }, [variants]);
  const [rowOpt, setRowOpt] = useState<string>("");
  const [colOpt, setColOpt] = useState<string>("");
  const r = rowOpt || optionNames.find(n => /colou?r/i.test(n)) || optionNames[1] || optionNames[0] || "";
  const c = colOpt || optionNames.find(n => n !== r) || "";
  const matrix = buildStockMatrix(variants, r, c);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader><DialogTitle>Stock by variant — {itemName}</DialogTitle></DialogHeader>
        {optionNames.length >= 2 ? (
          <>
            <div className="flex gap-2 text-xs">
              <Select value={r} onValueChange={setRowOpt}><SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
                <SelectContent>{optionNames.map(n => <SelectItem key={n} value={n}>Rows: {n}</SelectItem>)}</SelectContent></Select>
              <Select value={c} onValueChange={setColOpt}><SelectTrigger className="h-8 w-36"><SelectValue /></SelectTrigger>
                <SelectContent>{optionNames.filter(n => n !== r).map(n => <SelectItem key={n} value={n}>Columns: {n}</SelectItem>)}</SelectContent></Select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr><th className="p-2 text-left text-muted-foreground">{r} \ {c}</th>{matrix.cols.map(col => <th key={col} className="p-2">{col}</th>)}</tr></thead>
                <tbody>
                  {matrix.rows.map(row => (
                    <tr key={row} className="border-t border-border">
                      <td className="p-2 font-medium">{row}</td>
                      {matrix.cols.map(col => {
                        const key = `${row}::${col}`;
                        const has = key in matrix.cells;
                        return <td key={col} className="p-1 text-center">
                          {has ? <span className={cn("inline-block min-w-10 rounded px-2 py-1 font-semibold", stockTone(matrix.cells[key], threshold))}>{matrix.cells[key]}</span> : <span className="text-muted-foreground">—</span>}
                        </td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {variants.map(v => (
              <div key={v.id} className={cn("rounded-lg p-3", stockTone(v.stock, v.low_stock_threshold ?? threshold))}>
                <p className="text-xs">{v.name}</p><p className="text-lg font-bold">{v.stock ?? "—"}</p>
              </div>
            ))}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-muted-foreground"><th className="p-2">Variant</th><th className="p-2">Stock</th><th className="p-2">MFG Date</th><th className="p-2">Expiry Date</th><th className="p-2">Status</th></tr></thead>
            <tbody>{variants.map(v => {
              const dates = effectiveVariantDates(v, itemDates);
              const state = expiryState(dates.expiry_date, nearDays);
              return <tr key={v.id} className="border-t border-border">
                <td className="p-2">{v.name}</td><td className="p-2">{v.stock ?? "—"}</td>
                <td className="p-2 whitespace-nowrap">{formatExpiryDate(dates.manufacture_date)}</td>
                <td className="p-2 whitespace-nowrap">{formatExpiryDate(dates.expiry_date)}</td>
                <td className={cn("p-2", state === "expired" && "text-destructive", state === "near" && "text-primary")}>{expiryLabel(dates.expiry_date)}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
};
