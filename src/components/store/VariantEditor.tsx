import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, X, Wand2 } from "lucide-react";
import { VARIANT_PRESETS, MAX_VARIANT_OPTIONS, syncVariantRows, type VariantOption, type VariantRow } from "@/lib/variants";
import { generateUniqueBarcode } from "@/lib/barcode-generator";

interface Props {
  storeId: string;
  options: VariantOption[];
  rows: VariantRow[];
  defaultPrice: string;
  onChange: (options: VariantOption[], rows: VariantRow[]) => void;
}

export const VariantEditor = ({ storeId, options, rows, defaultPrice, onChange }: Props) => {
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [bulkPrice, setBulkPrice] = useState("");
  const [bulkStock, setBulkStock] = useState("");

  const apply = (next: VariantOption[], nextRows?: VariantRow[]) =>
    onChange(next, syncVariantRows(next, nextRows ?? rows, { price: defaultPrice }));

  const addOption = (opt: VariantOption) => {
    if (options.length >= MAX_VARIANT_OPTIONS) return;
    if (options.some(o => o.name.toLowerCase() === opt.name.toLowerCase())) return;
    apply([...options, { name: opt.name, values: [...opt.values] }]);
  };
  const updOption = (i: number, patch: Partial<VariantOption>) =>
    apply(options.map((o, j) => (j === i ? { ...o, ...patch } : o)));
  const addValue = (i: number) => {
    const parts = (drafts[i] || "").split(",").map(s => s.trim()).filter(Boolean);
    if (!parts.length) return;
    updOption(i, { values: [...options[i].values, ...parts] });
    setDrafts(d => ({ ...d, [i]: "" }));
  };
  const updRow = (i: number, patch: Partial<VariantRow>) =>
    onChange(options, rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const genBarcodes = async () => {
    const next = [...rows];
    for (let i = 0; i < next.length; i++) {
      if (!next[i].barcode) {
        try { next[i] = { ...next[i], barcode: await generateUniqueBarcode(next.map(r => r.barcode)) }; } catch { /* skip */ }
      }
    }
    onChange(options, next);
  };

  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex flex-wrap gap-1.5">
        {VARIANT_PRESETS.map(p => (
          <Button key={p.label} type="button" variant="outline" size="sm" className="h-7 text-xs"
            disabled={options.length >= MAX_VARIANT_OPTIONS || options.some(o => o.name === p.option.name)}
            onClick={() => addOption(p.option)}>
            <Plus className="h-3 w-3 mr-1" />{p.label}
          </Button>
        ))}
        <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" disabled={options.length >= MAX_VARIANT_OPTIONS}
          onClick={() => addOption({ name: `Option ${options.length + 1}`, values: [] })}>
          <Plus className="h-3 w-3 mr-1" />Custom
        </Button>
      </div>

      {options.map((o, i) => (
        <div key={i} className="space-y-2 rounded-lg bg-muted/40 p-2">
          <div className="flex items-center gap-2">
            <Input className="h-8 w-32" value={o.name} onChange={e => updOption(i, { name: e.target.value })} aria-label="Option name" />
            <Input className="h-8 flex-1" value={drafts[i] || ""} placeholder="Add values, e.g. L, XL"
              onChange={e => setDrafts(d => ({ ...d, [i]: e.target.value }))}
              onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addValue(i); } }} />
            <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => addValue(i)}>Add</Button>
            <Button type="button" size="icon" variant="ghost" className="h-8 w-8" aria-label="Remove option"
              onClick={() => apply(options.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4 text-destructive" /></Button>
          </div>
          <div className="flex flex-wrap gap-1">
            {o.values.map((v, k) => (
              <Badge key={k} variant="secondary" className="gap-1">
                {v}
                <button type="button" aria-label={`Remove ${v}`} onClick={() => updOption(i, { values: o.values.filter((_, m) => m !== k) })}><X className="h-3 w-3" /></button>
              </Badge>
            ))}
          </div>
        </div>
      ))}

      {rows.length > 0 && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1"><Label className="text-[11px]">Price for all</Label>
              <div className="flex gap-1"><Input className="h-8 w-24" type="number" value={bulkPrice} onChange={e => setBulkPrice(e.target.value)} />
                <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => bulkPrice && onChange(options, rows.map(r => ({ ...r, price: bulkPrice })))}>Apply</Button></div>
            </div>
            <div className="space-y-1"><Label className="text-[11px]">Stock for all</Label>
              <div className="flex gap-1"><Input className="h-8 w-24" type="number" value={bulkStock} onChange={e => setBulkStock(e.target.value)} />
                <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => bulkStock && onChange(options, rows.map(r => ({ ...r, stock: bulkStock })))}>Apply</Button></div>
            </div>
            <Button type="button" size="sm" variant="outline" className="h-8 ml-auto" onClick={genBarcodes}><Wand2 className="h-3.5 w-3.5 mr-1" />Barcodes</Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs">
              <thead className="text-muted-foreground">
                <tr className="text-left">
                  <th className="py-1 pr-2">Variant</th><th className="pr-2">Stock*</th><th className="pr-2">Price*</th><th className="pr-2">Cost</th>
                  <th className="pr-2">Barcode</th><th className="pr-2">SKU</th><th className="pr-2">Low at</th><th />
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.name} className="border-t border-border">
                    <td className="py-1 pr-2 font-medium whitespace-nowrap">{r.name}</td>
                    <td className="pr-2"><Input className="h-7 w-16" type="number" min="0" value={r.stock} onChange={e => updRow(i, { stock: e.target.value })} /></td>
                    <td className="pr-2"><Input className="h-7 w-20" type="number" min="0" value={r.price} onChange={e => updRow(i, { price: e.target.value })} /></td>
                    <td className="pr-2"><Input className="h-7 w-20" type="number" min="0" value={r.cost_price} onChange={e => updRow(i, { cost_price: e.target.value })} /></td>
                    <td className="pr-2"><Input className="h-7 w-28" value={r.barcode} onChange={e => updRow(i, { barcode: e.target.value })} /></td>
                    <td className="pr-2"><Input className="h-7 w-20" value={r.sku} onChange={e => updRow(i, { sku: e.target.value })} /></td>
                    <td className="pr-2"><Input className="h-7 w-14" type="number" min="0" value={r.low_stock_threshold} onChange={e => updRow(i, { low_stock_threshold: e.target.value })} /></td>
                    <td><Button type="button" size="icon" variant="ghost" className="h-7 w-7" aria-label={`Remove ${r.name}`}
                      onClick={() => onChange(options, rows.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
