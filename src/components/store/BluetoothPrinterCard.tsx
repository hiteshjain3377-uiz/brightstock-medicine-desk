import { useEffect, useState } from "react";
import { Bluetooth, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { ModuleCardHeader } from "@/components/store/ModuleCardHeader";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { isLocalDesktopRuntime } from "@/lib/local-desktop";
import {
  connectBtPrinter, connectSerialPrinter, isSerialSupported, disconnectBtPrinter, getBtPrinterConfig, isBluetoothSupported,
  saveBtPrinterConfig, tryPrintHtmlViaBluetooth, type BtPrinterConfig,
} from "@/lib/bluetooth-printer";

const TEST_HTML = `<!DOCTYPE html><html><head><style>body{margin:0;font-family:'Courier New',monospace;color:#000;background:#fff}</style></head><body><div style="padding:6px;text-align:center;font-size:12px"><div style="font-weight:bold;font-size:15px">MEDIco Local</div><div>Bluetooth test print</div><div>${new Date().toLocaleString("en-IN")}</div><div>--------------------------</div><div>If you can read this, it works!</div></div></body></html>`;

export function BluetoothPrinterCard() {
  const { toast } = useToast();
  const [cfg, setCfg] = useState<BtPrinterConfig | null>(getBtPrinterConfig());
  const [busy, setBusy] = useState(false);
  const bleOk = isBluetoothSupported();
  const serialOk = isSerialSupported();
  const supported = bleOk || serialOk;

  useEffect(() => {
    const h = () => setCfg(getBtPrinterConfig());
    window.addEventListener("salezy:bt-printer-change", h);
    return () => window.removeEventListener("salezy:bt-printer-change", h);
  }, []);

  const update = (patch: Partial<BtPrinterConfig>) => {
    if (!cfg) return;
    saveBtPrinterConfig({ ...cfg, ...patch });
  };

  const connect = async (mode?: "ble" | "serial") => {
    const m = mode || cfg?.transport || (serialOk ? "serial" : "ble");
    setBusy(true);
    try {
      const c = m === "serial" ? await connectSerialPrinter() : await connectBtPrinter();
      toast({ title: "Printer connected", description: `${c.name} will print receipts on this device.` });
    } catch (e: any) {
      if (e?.name !== "NotFoundError") {
        const msg = String(e?.message || "");
        const description =
          e?.name === "SecurityError" || e?.name === "NotAllowedError" || /permission|denied/i.test(msg)
            ? "Bluetooth permission was denied. Allow Bluetooth/Nearby devices for MEDIco Local in your device settings, then try again."
            : /adapter|powered|off|unavailable/i.test(msg)
              ? "Bluetooth looks switched off. Turn Bluetooth on, then try again."
              : msg || "Make sure the printer is on and nearby.";
        toast({ title: "Couldn't connect", description, variant: "destructive" });
      }
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    setBusy(true);
    const ok = await tryPrintHtmlViaBluetooth(TEST_HTML);
    setBusy(false);
    toast(ok ? { title: "Test sent to printer" } : { title: "Test print failed", description: "Turn the printer on, or tap Reconnect.", variant: "destructive" });
  };

  return (
    <Card className="md:col-span-2">
      <ModuleCardHeader icon={Bluetooth} title="Bluetooth Printer" description="Print receipts straight to a Bluetooth thermal printer from this device. Off until you connect one. If it fails, the normal print window opens instead." />
      <CardContent className="space-y-4 min-w-0">
        {!supported ? (
          <p className="text-sm text-muted-foreground p-4 border rounded-lg">
            {isLocalDesktopRuntime()
              ? "Direct Bluetooth isn't available inside this installed app on this device. Pair your printer in the device's Bluetooth settings and print through the system print window, or use the Built-in POS Printer (RawBT) option below on Android. Printing keeps working either way."
              : "This browser doesn't support Bluetooth printing (for example iPhone/iPad or Firefox). Printing keeps using the normal print window. Use Chrome or Edge on Android, Windows, Mac or Chromebook."}
          </p>
        ) : !cfg ? (
          <div className="space-y-2">
          <div className="flex items-center justify-between p-4 border rounded-lg gap-3 flex-wrap">
            <p className="text-sm text-muted-foreground">No printer connected on this device.</p>
            <div className="flex gap-2 flex-wrap">
              {serialOk && <Button onClick={() => connect("serial")} disabled={busy}>{busy && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Connect Bluetooth Printer</Button>}
              {bleOk && <Button variant="outline" onClick={() => connect("ble")} disabled={busy}>Connect BLE Printer</Button>}
            </div>
          </div>
          <p className="text-xs text-muted-foreground px-1">Most printers (like "BTprinter…") use Classic Bluetooth: first pair the printer in your device's Bluetooth settings (PIN is usually 0000 or 1234), then tap Connect Bluetooth Printer and pick it from the list. Use "Connect BLE Printer" only if your printer supports Bluetooth Low Energy.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between p-4 border rounded-lg gap-3 flex-wrap">
              <div>
                <Label className="text-sm font-semibold">{cfg.name}</Label>
                <p className="text-xs text-muted-foreground mt-1 break-words">Connected on this device</p>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={test} disabled={busy}>Test Print</Button>
                <Button variant="outline" size="sm" onClick={() => connect()} disabled={busy}>Reconnect</Button>
                <Button variant="destructive" size="sm" onClick={disconnectBtPrinter} disabled={busy}>Disconnect</Button>
              </div>
            </div>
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
      </CardContent>
    </Card>
  );
}
