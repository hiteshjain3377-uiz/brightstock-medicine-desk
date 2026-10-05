import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Printer } from "lucide-react";
import { StickerPreview } from "./StickerPreview";
import {
  resolveLabelLayout, clampSettings, loadLabelSettings, saveLabelSettings, syncLabelSettingsFromDb, EXTRA_LABEL_FIELDS,
  type LabelPrintSettings,
} from "@/lib/label-print-settings";

export const LabelPrinterSettingsCard = ({ storeId }: { storeId: string }) => {
  const [settings, setSettings] = useState<LabelPrintSettings>(() => loadLabelSettings(storeId));
  useEffect(() => {
    setSettings(loadLabelSettings(storeId));
    syncLabelSettingsFromDb(storeId).then(s => { if (s) setSettings(s); });
  }, [storeId]);
  const update = (patch: Partial<LabelPrintSettings>) => {
    const next = clampSettings({ ...settings, ...patch });
    setSettings(next);
    saveLabelSettings(next, storeId);
  };
  const layout = resolveLabelLayout(settings);
  // Free-typing drafts for the size boxes; committed (and clamped) on blur / Enter.
  const [wDraft, setWDraft] = useState<string | null>(null);
  const [hDraft, setHDraft] = useState<string | null>(null);
  const commit = (key: "customWidthMm" | "customHeightMm", raw: string | null, reset: () => void) => {
    reset();
    if (raw === null) return;
    const n = parseFloat(raw);
    if (Number.isFinite(n) && n > 0) update({ [key]: n } as Partial<LabelPrintSettings>);
  };
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Printer className="w-5 h-5" /> Label & printer settings</CardTitle>
        <CardDescription>Used when printing barcode stickers.</CardDescription>
      </CardHeader>
      <CardContent>
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">Sticker preview — actual size {layout.labelWmm} × {layout.labelHmm} mm</p>
                    <div className="flex justify-center rounded-md border bg-muted/30 p-4">
                      <StickerPreview
                        name="Sample Product"
                        barcode="BSN1234567890"
                        data={{ storeName: "Your Store", stock: 10, sku: "SKU-001", hsn: "6109", unit: "pcs", price: 999 }}
                        settings={settings}
                        boxWidth={280}
                      />
                    </div>
                  </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="label-w">Label width (mm)</Label>
                        <Input
                          id="label-w"
                          type="text"
                          inputMode="decimal"
                          value={wDraft ?? String(settings.customWidthMm ?? 50)}
                          onChange={e => setWDraft(e.target.value.replace(/[^0-9.]/g, ""))}
                          onBlur={() => commit("customWidthMm", wDraft, () => setWDraft(null))}
                          onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="label-h">Label height (mm)</Label>
                        <Input
                          id="label-h"
                          type="text"
                          inputMode="decimal"
                          value={hDraft ?? String(settings.customHeightMm ?? 25)}
                          onChange={e => setHDraft(e.target.value.replace(/[^0-9.]/g, ""))}
                          onBlur={() => commit("customHeightMm", hDraft, () => setHDraft(null))}
                          onKeyDown={e => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        />
                      </div>
                    </div>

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
                  {EXTRA_LABEL_FIELDS.map(([key, label]) => (
                    <div key={key} className="flex items-center justify-between">
                      <Label htmlFor={key} className="text-sm">{label}</Label>
                      <Switch id={key} checked={!!settings[key]} onCheckedChange={v => update({ [key]: v } as Partial<LabelPrintSettings>)} />
                    </div>
                  ))}
                </div>
      </CardContent>
    </Card>
  );
};
