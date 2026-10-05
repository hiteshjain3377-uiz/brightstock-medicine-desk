import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Printer } from "lucide-react";
import {
  PAPER_PRESETS, resolveLabelLayout, clampSettings, loadLabelSettings, saveLabelSettings, EXTRA_LABEL_FIELDS,
  type LabelPaper, type LabelPrintSettings,
} from "@/lib/label-print-settings";

export const LabelPrinterSettingsCard = () => {
  const [settings, setSettings] = useState<LabelPrintSettings>(() => loadLabelSettings());
  const update = (patch: Partial<LabelPrintSettings>) => {
    const next = clampSettings({ ...settings, ...patch });
    setSettings(next);
    saveLabelSettings(next);
  };
  const layout = resolveLabelLayout(settings);
  return (
    <Card className="md:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Printer className="w-5 h-5" /> Label & printer settings</CardTitle>
        <CardDescription>Used when printing barcode stickers.</CardDescription>
      </CardHeader>
      <CardContent>
                <div className="space-y-4">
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
