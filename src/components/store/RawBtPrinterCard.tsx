import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ModuleCardHeader } from "@/components/store/ModuleCardHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { getRawBtConfig, isAndroidDevice, saveRawBtConfig, tryPrintHtmlViaRawBt, type RawBtConfig } from "@/lib/rawbt-printer";

const TEST_HTML = `<!DOCTYPE html><html><head><style>body{margin:0;font-family:'Courier New',monospace;color:#000;background:#fff}</style></head><body><div style="padding:6px;text-align:center;font-size:12px"><div style="font-weight:bold;font-size:15px">MEDIco Local</div><div>RawBT test print</div><div>${new Date().toLocaleString("en-IN")}</div><div>--------------------------</div><div>If you can read this, it works!</div></div></body></html>`;

const DEFAULT: RawBtConfig = { enabled: false, width: 58, cut: false, drawer: false };

export function RawBtPrinterCard() {
  const { toast } = useToast();
  const [cfg, setCfg] = useState<RawBtConfig>(getRawBtConfig() || DEFAULT);
  const android = isAndroidDevice();

  useEffect(() => {
    const h = () => setCfg(getRawBtConfig() || DEFAULT);
    window.addEventListener("salezy:rawbt-change", h);
    return () => window.removeEventListener("salezy:rawbt-change", h);
  }, []);

  const update = (patch: Partial<RawBtConfig>) => saveRawBtConfig({ ...cfg, ...patch });

  const test = async () => {
    const ok = await tryPrintHtmlViaRawBt(TEST_HTML);
    if (!ok) toast({ title: "Test print failed", description: "Make sure the RawBT app is installed.", variant: "destructive" });
  };

  return (
    <Card className="md:col-span-2">
      <ModuleCardHeader icon={Printer} title="Built-in POS Printer (RawBT)" description='For Android POS machines with a built-in printer (Sunmi, iMin, Telpo and similar). Install the free "RawBT" app from Play Store, select the built-in printer in it, then turn this on. Off by default; only affects this device.' />
      <CardContent className="space-y-4 min-w-0">
        {!android ? (
          <p className="text-sm text-muted-foreground p-4 border rounded-lg">This option works only on Android devices. Open MEDIco Local on your Android POS machine to turn it on.</p>
        ) : (
          <>
            <div className="flex items-center justify-between p-4 border rounded-lg gap-3 flex-wrap">
              <div>
                <Label className="text-sm font-semibold">Print with RawBT</Label>
                <p className="text-xs text-muted-foreground mt-1 break-words">Receipts print straight away without the print window</p>
              </div>
              <div className="flex items-center gap-2">
                {cfg.enabled && <Button variant="outline" size="sm" onClick={test}>Test Print</Button>}
                <Switch checked={cfg.enabled} onCheckedChange={(v) => update({ enabled: v })} />
              </div>
            </div>
            {cfg.enabled && (
              <>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <Label className="text-sm font-semibold">Paper width</Label>
                  <div className="flex gap-2">
                    {([58, 80] as const).map((w) => (
                      <Button key={w} size="sm" variant={cfg.width === w ? "default" : "outline"} onClick={() => update({ width: w })}>{w} mm</Button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <Label className="text-sm font-semibold">Auto cut paper (if supported)</Label>
                  <Switch checked={cfg.cut} onCheckedChange={(v) => update({ cut: v })} />
                </div>
                <div className="flex items-center justify-between p-4 border rounded-lg">
                  <Label className="text-sm font-semibold">Open cash drawer (if supported)</Label>
                  <Switch checked={cfg.drawer} onCheckedChange={(v) => update({ drawer: v })} />
                </div>
              </>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
