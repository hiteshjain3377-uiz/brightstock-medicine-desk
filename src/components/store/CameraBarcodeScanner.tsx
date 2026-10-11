import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called for every detected barcode. Scanner stays open for continuous scanning. */
  onDetected: (code: string) => void;
}

const REGION_ID = "salezy-camera-scanner";

/** Scans product barcodes with the device camera (fallback when no hardware scanner). */
export const CameraBarcodeScanner = ({ open, onOpenChange, onDetected }: Props) => {
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const scannerRef = useRef<any>(null);
  const lastHit = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const cbRef = useRef(onDetected);
  cbRef.current = onDetected;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setLast(null);
    (async () => {
      // Wait for the dialog to mount the region element.
      await new Promise((r) => setTimeout(r, 150));
      if (cancelled) return;
      try {
        const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
        const scanner = new Html5Qrcode(REGION_ID, {
          verbose: false,
          formatsToSupport: [
            F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.ITF, F.CODABAR, F.QR_CODE,
          ],
          useBarCodeDetectorIfSupported: true,
        } as any);
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: (w: number, h: number) => ({ width: Math.min(320, w * 0.9), height: Math.min(160, h * 0.6) }) },
          (text: string) => {
            const now = Date.now();
            // Ignore the same code read repeatedly within 1.5s (one physical scan).
            if (text === lastHit.current.code && now - lastHit.current.at < 1500) return;
            lastHit.current = { code: text, at: now };
            setLast(text);
            try { navigator.vibrate?.(60); } catch { /* ignore */ }
            cbRef.current(text);
          },
          () => { /* no code in frame */ },
        );
      } catch (e: any) {
        if (!cancelled) setError(e?.message?.includes("Permission") || e?.name === "NotAllowedError"
          ? "Camera permission was denied. Allow camera access in your browser and try again."
          : "Could not start the camera on this device.");
      }
    })();
    return () => {
      cancelled = true;
      const s = scannerRef.current;
      scannerRef.current = null;
      if (s) {
        Promise.resolve(s.isScanning ? s.stop() : null).catch(() => {}).finally(() => { try { s.clear(); } catch { /* ignore */ } });
      }
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Scan with camera</DialogTitle>
          <DialogDescription>Point the camera at the product barcode. Keep scanning to add more items.</DialogDescription>
        </DialogHeader>
        <div id={REGION_ID} className="w-full overflow-hidden rounded-md bg-muted min-h-[240px]" />
        {error && <p className="text-sm text-destructive">{error}</p>}
        {last && !error && <p className="text-sm text-muted-foreground">Last scanned: <span className="font-mono">{last}</span></p>}
        <Button variant="outline" onClick={() => onOpenChange(false)}>Done</Button>
      </DialogContent>
    </Dialog>
  );
};
