import { useEffect, useMemo, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Printer, X, Settings2 } from "lucide-react";
import { StickerPreview } from "./StickerPreview";
import { barcodeToSvgMarkup } from "@/lib/barcode-svg";
import { printInPage } from "@/lib/print-html";
import { useToast } from "@/hooks/use-toast";
import {
  PAPER_PRESETS,
  resolveLabelLayout,
  clampSettings,
  labelPrintCss,
  loadLabelSettings,
  saveLabelSettings,
  type LabelPaper,
  type LabelPrintSettings,
} from "@/lib/label-print-settings";

export interface BarcodePrintItem {
  name: string;
  barcode: string;
  stock: number;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Single item (legacy callers). */
  item?: BarcodePrintItem | null;
  /** Multiple items saved in the same action — each gets its own sticker count. */
  items?: BarcodePrintItem[] | null;
}

export const BarcodePrintDialog = ({ open, onOpenChange, item, items }: Props) => {
  const { toast } = useToast();
  const [copies, setCopies] = useState<string[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<LabelPrintSettings>(() => loadLabelSettings());

  /** Only items that actually carry a barcode can be printed. */
  const printable = useMemo(() => {
    const list = items && items.length ? items : item ? [item] : [];
    return list.filter(i => !!i?.barcode);
  }, [items, item]);

  const signature = printable.map(i => `${i.barcode}:${i.stock}`).join("|");

  useEffect(() => {
    if (!open) return;
    setCopies(printable.map(i => String(Math.max(1, i.stock || 1))));
    setSettings(loadLabelSettings());
  }, [open, signature]);

  const update = (patch: Partial<LabelPrintSettings>) => {
    const next = clampSettings({ ...settings, ...patch });
    setSettings(next);
    saveLabelSettings(next);
  };

  const countAt = (i: number) => Math.max(1, Math.min(500, parseInt(copies[i] ?? "") || 1));
  const totalStickers = printable.reduce((sum, _, i) => sum + countAt(i), 0);
  const layout = resolveLabelLayout(settings);

  const stickerHtml = (target: BarcodePrintItem) => {
    const svg = barcodeToSvgMarkup(target.barcode, {
      height: layout.barPixelHeight,
      width: layout.moduleWidth,
      margin: layout.quietZone,
    });
    if (!svg) return null;
    return `
      <div class="sticker">
        <div class="bc">${svg}</div>
        ${settings.showCode ? `<div class="code">${target.barcode}</div>` : ""}
        ${settings.showName ? `<div class="name">${target.name.replace(/</g, "&lt;")}</div>` : ""}
      </div>`;
  };

  const printTargets = (targets: BarcodePrintItem[], counts: number[]) => {
    let body = "";
    for (let i = 0; i < targets.length; i++) {
      const sticker = stickerHtml(targets[i]);
      if (!sticker) {
        toast({ title: `Could not render the barcode for "${targets[i].name}"`, variant: "destructive" });
        continue;
      }
      body += sticker.repeat(counts[i]);
    }
    if (!body) return;
    // Print through the main document so Chrome honours the physical @page size
    // and zero margins (which also removes the date / URL / page-number bands).
    const css = `
      ${labelPrintCss(settings, "#barcode-print-root")}
      #barcode-print-root { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    `;
    printInPage(`<div class="sheet">${body}</div>`, css);
  };

  const handlePrintAll = () => printTargets(printable, printable.map((_, i) => countAt(i)));
  const handlePrintOne = (i: number) => printTargets([printable[i]], [countAt(i)]);

  const hasBarcode = printable.length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5" /> Print Barcode Stickers
          </DialogTitle>
        </DialogHeader>

        {!hasBarcode ? (
          <p className="text-sm text-muted-foreground py-4">
            These items have no barcode assigned, so no sticker can be printed.
          </p>
        ) : (
          <div className="space-y-4">
            {printable.map((target, i) => (
              <div key={`${target.barcode}-${i}`} className="rounded-md border p-3 space-y-3">
                {printable.length > 1 && (
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">Item {i + 1} of {printable.length}</span>
                    <Button size="sm" variant="outline" onClick={() => handlePrintOne(i)}>
                      <Printer className="w-3.5 h-3.5 mr-1" /> Print {countAt(i)}
                    </Button>
                  </div>
                )}

                <div className="text-sm space-y-1">
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Item</span>
                    <span className="font-medium text-right">{target.name}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Barcode</span>
                    <span className="font-mono text-xs">{target.barcode}</span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-muted-foreground">Stock quantity</span>
                    <span className="font-medium">{target.stock}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`sticker-count-${i}`}>Number of stickers to print</Label>
                  <Input
                    id={`sticker-count-${i}`}
                    type="number"
                    min={1}
                    max={500}
                    value={copies[i] ?? "1"}
                    onChange={e =>
                      setCopies(c => {
                        const next = [...c];
                        next[i] = e.target.value;
                        return next;
                      })
                    }
                  />
                </div>

                <div>
                  <p className="text-xs text-muted-foreground mb-2">
                    Sticker preview — actual size {layout.labelWmm} × {layout.labelHmm} mm
                  </p>
                  <div className="flex justify-center">
                    <StickerPreview
                      name={target.name}
                      barcode={target.barcode}
                      settings={settings}
                      boxWidth={220}
                    />
                  </div>
                  <p className="text-[10px] text-muted-foreground mt-2 text-center">
                    The print output matches this preview exactly.
                  </p>
                </div>
              </div>
            ))}

            <div className="rounded-md border">
              <button
                type="button"
                onClick={() => setShowSettings(s => !s)}
                className="w-full flex items-center justify-between px-3 py-2 text-sm font-medium"
              >
                <span className="flex items-center gap-2">
                  <Settings2 className="w-4 h-4" /> Label & printer settings
                </span>
                <span className="text-xs text-muted-foreground">
                  {PAPER_PRESETS[settings.paper].label}
                </span>
              </button>

              {showSettings && (
                <div className="border-t p-3 space-y-4">
                  <div className="space-y-1.5">
                    <Label>Paper / label size</Label>
                    <Select
                      value={settings.paper}
                      onValueChange={(v: LabelPaper) => update({ paper: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(Object.keys(PAPER_PRESETS) as LabelPaper[]).map(k => (
                          <SelectItem key={k} value={k}>{PAPER_PRESETS[k].label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {settings.paper === "custom" && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="label-w">Label width (mm)</Label>
                        <Input
                          id="label-w"
                          type="number"
                          min={15}
                          max={300}
                          step={0.5}
                          value={settings.customWidthMm ?? 50}
                          onChange={e => update({ customWidthMm: Number(e.target.value) })}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="label-h">Label height (mm)</Label>
                        <Input
                          id="label-h"
                          type="number"
                          min={10}
                          max={300}
                          step={0.5}
                          value={settings.customHeightMm ?? 25}
                          onChange={e => update({ customHeightMm: Number(e.target.value) })}
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <Label>Side margin</Label>
                      <span className="text-muted-foreground">{(settings.marginX ?? settings.margin).toFixed(1)} mm</span>
                    </div>
                    <Slider
                      min={0}
                      max={10}
                      step={0.5}
                      value={[settings.marginX ?? settings.margin]}
                      onValueChange={([v]) => update({ marginX: v })}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <Label>Top / bottom margin</Label>
                      <span className="text-muted-foreground">{(settings.marginY ?? settings.margin).toFixed(1)} mm</span>
                    </div>
                    <Slider
                      min={0}
                      max={10}
                      step={0.5}
                      value={[settings.marginY ?? settings.margin]}
                      onValueChange={([v]) => update({ marginY: v })}
                    />
                  </div>

                  {settings.paper === "a4-sheet" && (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-sm">
                        <Label>Page margin (A4)</Label>
                        <span className="text-muted-foreground">{settings.margin} mm</span>
                      </div>
                      <Slider
                        min={0}
                        max={15}
                        step={0.5}
                        value={[settings.margin]}
                        onValueChange={([v]) => update({ margin: v })}
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <Label>Barcode scale</Label>
                      <span className="text-muted-foreground">{settings.scale.toFixed(2)}×</span>
                    </div>
                    <Slider
                      min={0.6}
                      max={2}
                      step={0.05}
                      value={[settings.scale]}
                      onValueChange={([v]) => update({ scale: v })}
                    />
                    <p className="text-xs text-muted-foreground">
                      Bar width {layout.moduleWidth} px per module, quiet zone kept at 10 modules for reliable scanning.
                    </p>
                  </div>

                  <div className="flex items-center justify-between">
                    <Label htmlFor="show-code" className="text-sm">Print barcode number</Label>
                    <Switch
                      id="show-code"
                      checked={settings.showCode}
                      onCheckedChange={v => update({ showCode: v })}
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="show-name" className="text-sm">Print item name</Label>
                    <Switch
                      id="show-name"
                      checked={settings.showName}
                      onCheckedChange={v => update({ showName: v })}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            <X className="w-4 h-4 mr-1" /> Close
          </Button>
          <Button onClick={handlePrintAll} disabled={!hasBarcode}>
            <Printer className="w-4 h-4 mr-1" />
            {hasBarcode
              ? `Print ${totalStickers} sticker${totalStickers > 1 ? "s" : ""}${printable.length > 1 ? ` (${printable.length} items)` : ""}`
              : "Print Stickers"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
