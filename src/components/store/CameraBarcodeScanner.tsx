import { useEffect, useId, useRef, useState } from "react";
import type { Html5Qrcode } from "html5-qrcode";
import { Camera, Loader2, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called for every detected barcode. Scanner stays open for continuous scanning. */
  onDetected: (code: string) => void;
}

/** Scans product barcodes with the device camera (fallback when no hardware scanner). */
export const CameraBarcodeScanner = ({ open, onOpenChange, onDetected }: Props) => {
  const regionId = `salezy-camera-${useId().replace(/:/g, "")}`;
  const [region, setRegion] = useState<HTMLDivElement | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const settled = useRef<Promise<void>>(Promise.resolve());
  const photoRef = useRef<HTMLInputElement>(null);
  const photoJob = useRef<Promise<void>>(Promise.resolve());
  const lastHit = useRef<{ code: string; at: number }>({ code: "", at: 0 });
  const cbRef = useRef(onDetected);
  cbRef.current = onDetected;

  const detect = (text: string) => {
    const code = text.trim();
    if (!code) return;
    const now = Date.now();
    if (code === lastHit.current.code && now - lastHit.current.at < 1500) return;
    lastHit.current = { code, at: now };
    setLast(code);
    try { navigator.vibrate?.(60); } catch { /* optional feedback */ }
    cbRef.current(code);
  };
  const detectRef = useRef(detect);
  detectRef.current = detect;

  useEffect(() => {
    if (!open || !region) return;
    let cancelled = false;
    let scanner: Html5Qrcode | null = null;
    setError(null);
    setLast(null);
    setStarting(true);
    lastHit.current = { code: "", at: 0 };
    const previous = settled.current;
    const start = (async () => {
      // A pending permission request must settle before another session starts.
      await previous;
      if (cancelled) return;
      try {
        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access requires a secure browser connection.");
        }
        const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import("html5-qrcode");
        if (cancelled) return;
        scanner = new Html5Qrcode(regionId, {
          verbose: false,
          formatsToSupport: [
            F.CODE_128, F.CODE_39, F.CODE_93, F.EAN_13, F.EAN_8, F.UPC_A, F.UPC_E, F.ITF, F.CODABAR, F.QR_CODE,
          ],
          useBarCodeDetectorIfSupported: true,
        });
        scannerRef.current = scanner;
        await scanner.start(
          { facingMode: "environment" },
          {
            fps: 15,
            disableFlip: false,
            // Wide scan strip so 1D retail barcodes (EAN/UPC) fit fully, even on phones.
            qrbox: (w: number, h: number) => ({ width: Math.max(200, Math.floor(w * 0.92)), height: Math.max(120, Math.floor(Math.min(h * 0.5, w * 0.5))) }),
            // Higher resolution + continuous focus gives enough detail to read thin bars on iPhone/Android.
            videoConstraints: {
              facingMode: "environment",
              width: { ideal: 1920 },
              height: { ideal: 1080 },
              advanced: [{ focusMode: "continuous" } as MediaTrackConstraintSet],
            },
          },
          (text) => {
            if (!cancelled) detectRef.current(text);
          },
          () => { /* no code in frame */ },
        );
      } catch (e: unknown) {
        const name = e instanceof Error ? e.name : "";
        const message = e instanceof Error ? e.message : String(e);
        if (!cancelled) setError(name === "NotAllowedError" || /permission|denied/i.test(message)
          ? "Camera permission was denied. Allow camera access in your browser, then retry."
          : name === "NotFoundError" ? "No camera found. Choose a barcode photo instead."
          : "Could not start the camera. Retry or choose a barcode photo.");
      } finally {
        if (!cancelled) setStarting(false);
      }
    })();
    return () => {
      cancelled = true;
      if (scannerRef.current === scanner) scannerRef.current = null;
      settled.current = (async () => {
        await start;
        await photoJob.current;
        if (!scanner) return;
        if (scannerRef.current === scanner) scannerRef.current = null;
        try { if (scanner.isScanning) await scanner.stop(); } catch { /* already stopped */ }
        try { scanner.clear(); } catch { /* region may have unmounted */ }
      })();
    };
  }, [open, region, regionId, attempt]);

  const scanPhoto = (file: File) => {
    const scanner = scannerRef.current;
    if (!scanner || starting) return;
    setStarting(true);
    setError(null);
    photoJob.current = (async () => {
      try {
        if (scanner.isScanning) await scanner.stop();
        const code = await scanner.scanFile(file, false);
        if (scannerRef.current === scanner) detectRef.current(code);
      } catch {
        if (scannerRef.current === scanner) setError("No barcode found in this photo. Try a clearer, close-up photo.");
      } finally {
        if (scannerRef.current === scanner) {
          setStarting(false);
        }
      }
    })();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1rem)] max-w-md max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Scan with camera</DialogTitle>
          <DialogDescription>Point the camera at the product barcode. Keep scanning to add more items.</DialogDescription>
        </DialogHeader>
        <div className="relative min-w-0 overflow-hidden rounded-md bg-muted">
          <div ref={setRegion} id={regionId} className="relative w-full min-h-[240px] [&_video]:block [&_video]:max-w-full [&_video]:rounded-md" />
          {starting && <div role="status" className="absolute inset-0 flex items-center justify-center gap-2 bg-muted/80 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />Starting camera…</div>}
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {last && !error && <p role="status" className="break-all text-sm text-muted-foreground">Last scanned: <span className="font-mono">{last}</span></p>}
        <input ref={photoRef} type="file" accept="image/*" capture="environment" aria-label="Barcode photo" className="sr-only" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) scanPhoto(file); }} />
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={starting} onClick={() => setAttempt(value => value + 1)}><RotateCcw className="mr-2 h-4 w-4" />Retry camera</Button>
          <Button variant="outline" disabled={starting || !scannerRef.current} onClick={() => photoRef.current?.click()}><Camera className="mr-2 h-4 w-4" />Scan photo</Button>
        </div>
        <Button variant="outline" onClick={() => onOpenChange(false)}>Done</Button>
      </DialogContent>
    </Dialog>
  );
};
