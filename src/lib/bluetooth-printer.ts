/**
 * Optional direct Bluetooth (BLE) thermal printing via Web Bluetooth + ESC/POS.
 *
 * Purely additive: when no printer is connected on this device (or the
 * browser has no Web Bluetooth, e.g. iPhone/iPad), every print keeps using the
 * normal browser print window. Any Bluetooth failure also falls back to it.
 *
 * Receipts are rasterised from the exact same HTML used for the print window,
 * so bill formats, token, QR and tax lines stay identical.
 */
import html2canvas from "html2canvas";

const KEY = "salezy:bt_printer"; // { id, name, width: 58|80, cut, drawer }

export interface BtPrinterConfig {
  id: string;
  name: string;
  width: 58 | 80;
  cut: boolean;
  drawer: boolean;
  /** "ble" = Bluetooth Low Energy, "serial" = Classic Bluetooth / COM port (SPP). */
  transport?: "ble" | "serial";
}

const SPP_UUID = "00001101-0000-1000-8000-00805f9b34fb";
let serialPort: any = null;

export function isSerialSupported(): boolean {
  return typeof navigator !== "undefined" && !!(navigator as any).serial;
}

async function openSerial(port: any) {
  if (!port.writable) await port.open({ baudRate: 9600 });
  serialPort = port;
}

/** Classic Bluetooth printers (most cheap "BTprinter" models). Pair in system Bluetooth first. */
export async function connectSerialPrinter(width: 58 | 80 = 58): Promise<BtPrinterConfig> {
  if (!isSerialSupported()) throw new Error("This browser doesn't support Classic Bluetooth printing");
  const port = await (navigator as any).serial.requestPort({ allowedBluetoothServiceClassIds: [SPP_UUID] });
  await openSerial(port);
  const info = port.getInfo?.() || {};
  const prev = getBtPrinterConfig();
  const cfg: BtPrinterConfig = {
    id: info.bluetoothServiceClassId ? "bt-serial" : `serial-${info.usbVendorId ?? ""}-${info.usbProductId ?? ""}`,
    name: info.bluetoothServiceClassId ? "Bluetooth printer (Classic)" : "Printer (COM port)",
    width: prev?.width ?? width,
    cut: prev?.cut ?? true,
    drawer: prev?.drawer ?? false,
    transport: "serial",
  };
  saveBtPrinterConfig(cfg);
  await releaseSerial(); // free the port for other tabs; reopened on each print
  return cfg;
}

// Common BLE print service UUIDs used by cheap thermal printers.
const SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "0000fee7-0000-1000-8000-00805f9b34fb",
];

let device: any = null;
let characteristic: any = null;

export function isBluetoothSupported(): boolean {
  return typeof navigator !== "undefined" && !!(navigator as any).bluetooth;
}

export function getBtPrinterConfig(): BtPrinterConfig | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as BtPrinterConfig) : null;
  } catch {
    return null;
  }
}

export function saveBtPrinterConfig(cfg: BtPrinterConfig | null) {
  try {
    if (cfg) localStorage.setItem(KEY, JSON.stringify(cfg));
    else localStorage.removeItem(KEY);
    window.dispatchEvent(new CustomEvent("salezy:bt-printer-change"));
  } catch {
    /* no-op */
  }
}

export function isBtPrinterActive(): boolean {
  const c = getBtPrinterConfig();
  if (!c) return false;
  return c.transport === "serial" ? isSerialSupported() : isBluetoothSupported();
}

async function findWritable(server: any): Promise<any> {
  const services = await server.getPrimaryServices();
  for (const s of services) {
    try {
      const chars = await s.getCharacteristics();
      for (const c of chars) {
        if (c.properties?.writeWithoutResponse || c.properties?.write) return c;
      }
    } catch {
      /* try next */
    }
  }
  throw new Error("No writable characteristic found on this printer");
}

async function attach(dev: any) {
  device = dev;
  const server = dev.gatt.connected ? dev.gatt : await dev.gatt.connect();
  characteristic = await findWritable(server);
  dev.addEventListener?.("gattserverdisconnected", () => {
    characteristic = null;
  });
}

/** Opens the browser device chooser. Must be called from a user tap. */
export async function connectBtPrinter(width: 58 | 80 = 58): Promise<BtPrinterConfig> {
  if (!isBluetoothSupported()) throw new Error("This browser doesn't support Bluetooth printing");
  const dev = await (navigator as any).bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: SERVICES,
  });
  await attach(dev);
  const prev = getBtPrinterConfig();
  const cfg: BtPrinterConfig = {
    id: dev.id,
    name: dev.name || "Bluetooth printer",
    width: prev?.width ?? width,
    cut: prev?.cut ?? true,
    drawer: prev?.drawer ?? false,
    transport: "ble",
  };
  saveBtPrinterConfig(cfg);
  return cfg;
}

export function disconnectBtPrinter() {
  try { serialPort?.close?.(); } catch { /* no-op */ }
  serialPort = null;
  try {
    device?.gatt?.disconnect();
  } catch {
    /* no-op */
  }
  device = null;
  characteristic = null;
  saveBtPrinterConfig(null);
}

async function ensureConnected(): Promise<void> {
  const c0 = getBtPrinterConfig();
  if (c0?.transport === "serial") {
    if (serialPort?.writable) return;
    const ports: any[] = await (navigator as any).serial.getPorts();
    if (!ports.length) throw new Error("Printer needs reconnecting");
    const wantBt = c0.id === "bt-serial";
    const port = ports.find((p) => !!p.getInfo?.().bluetoothServiceClassId === wantBt) || ports[0];
    await openSerial(port);
    return;
  }
  if (characteristic && device?.gatt?.connected) return;
  const cfg = getBtPrinterConfig();
  if (!cfg) throw new Error("No Bluetooth printer");
  if (device) {
    await attach(device);
    return;
  }
  // Re-use a previously permitted device without a chooser (where supported).
  const bt = (navigator as any).bluetooth;
  if (typeof bt.getDevices === "function") {
    const list = await bt.getDevices();
    const found = list.find((d: any) => d.id === cfg.id);
    if (found) {
      await attach(found);
      return;
    }
  }
  throw new Error("Printer needs reconnecting");
}

async function write(data: Uint8Array) {
  if (serialPort && getBtPrinterConfig()?.transport === "serial") {
    const w = serialPort.writable.getWriter();
    try { await w.write(data); } finally { w.releaseLock(); }
    return;
  }
  const CHUNK = 180;
  for (let i = 0; i < data.length; i += CHUNK) {
    const part = data.slice(i, i + CHUNK);
    if (characteristic.properties?.writeWithoutResponse && characteristic.writeValueWithoutResponse) {
      await characteristic.writeValueWithoutResponse(part);
      await new Promise((r) => setTimeout(r, 8));
    } else {
      await characteristic.writeValue(part);
    }
  }
}

/** Convert a canvas to an ESC/POS raster (GS v 0) byte stream. */
export function canvasToEscPos(canvas: HTMLCanvasElement, cfg: BtPrinterConfig): Uint8Array {
  const dotsWidth = cfg.width === 80 ? 576 : 384;
  const scale = dotsWidth / canvas.width;
  const h = Math.max(1, Math.round(canvas.height * scale));
  const c = document.createElement("canvas");
  c.width = dotsWidth;
  c.height = h;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, dotsWidth, h);
  ctx.drawImage(canvas, 0, 0, dotsWidth, h);
  const px = ctx.getImageData(0, 0, dotsWidth, h).data;
  const bytesPerRow = dotsWidth / 8;
  const out: number[] = [0x1b, 0x40]; // init
  const BAND = 255;
  for (let y0 = 0; y0 < h; y0 += BAND) {
    const rows = Math.min(BAND, h - y0);
    out.push(0x1d, 0x76, 0x30, 0x00, bytesPerRow & 0xff, bytesPerRow >> 8, rows & 0xff, rows >> 8);
    for (let y = y0; y < y0 + rows; y++) {
      for (let bx = 0; bx < bytesPerRow; bx++) {
        let b = 0;
        for (let bit = 0; bit < 8; bit++) {
          const i = (y * dotsWidth + bx * 8 + bit) * 4;
          const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
          if (px[i + 3] > 128 && lum < 160) b |= 0x80 >> bit;
        }
        out.push(b);
      }
    }
  }
  out.push(0x1b, 0x64, 0x04); // feed 4 lines
  if (cfg.cut) out.push(0x1d, 0x56, 0x42, 0x00);
  if (cfg.drawer) out.push(0x1b, 0x70, 0x00, 0x19, 0xfa);
  return new Uint8Array(out);
}

/** Render a full HTML document offscreen and return a canvas of its body. */
export async function renderHtml(fullHtml: string, cfg: BtPrinterConfig): Promise<HTMLCanvasElement> {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, {
    position: "fixed",
    left: "-10000px",
    top: "0",
    width: cfg.width === 80 ? "302px" : "219px",
    height: "2000px",
    border: "0",
  });
  document.body.appendChild(iframe);
  try {
    const doc = iframe.contentDocument!;
    // Strip scripts so the auto-print never fires here.
    doc.open();
    doc.write(fullHtml.replace(/<script[\s\S]*?<\/script>/gi, ""));
    doc.close();
    await new Promise<void>((res) => {
      if (doc.readyState === "complete") res();
      else iframe.contentWindow!.addEventListener("load", () => res(), { once: true });
      setTimeout(res, 2500);
    });
    await Promise.all(
      Array.from(doc.images).map((img) =>
        img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; setTimeout(r, 2000); }),
      ),
    );
    // Inline images as data URLs so the browser's own renderer can draw them.
    await Promise.all(
      Array.from(doc.images).map(async (img) => {
        if (!img.src || img.src.startsWith("data:")) return;
        try {
          const blob = await (await fetch(img.src, { mode: "cors" })).blob();
          const data = await new Promise<string>((r) => {
            const fr = new FileReader();
            fr.onload = () => r(String(fr.result));
            fr.readAsDataURL(blob);
          });
          img.src = data;
          await img.decode?.().catch(() => undefined);
        } catch { /* keep original */ }
      }),
    );
    const target = (doc.body.firstElementChild as HTMLElement) || doc.body;
    const opts = { backgroundColor: "#ffffff", scale: 2, useCORS: true, logging: false, windowWidth: iframe.clientWidth };
    // foreignObject uses the browser's real layout engine, so text, dotted
    // lines and columns land exactly where they do in the print preview.
    try {
      const c = await html2canvas(target, { ...opts, foreignObjectRendering: true });
      if (c.width > 0 && c.height > 0 && hasInk(c)) return c;
    } catch { /* fall back */ }
    return await html2canvas(target, opts);
  } finally {
    iframe.remove();
  }
}

function hasInk(c: HTMLCanvasElement): boolean {
  try {
    const d = c.getContext("2d")!.getImageData(0, 0, c.width, Math.min(c.height, 400)).data;
    for (let i = 0; i < d.length; i += 16) if (d[i + 3] > 128 && d[i] < 128) return true;
  } catch { /* tainted */ }
  return false;
}

/** Returns true when printed via Bluetooth; false means caller should fall back. */
/** Paper width chosen by the bill format itself (Settings → Default Bill Format). */
export function detectHtmlWidth(html: string): 58 | 80 | null {
  const page = html.match(/@page\s*\{[^}]*size\s*:\s*(\d+)mm/i);
  if (page) return Number(page[1]) >= 70 ? 80 : 58;
  if (/\b(72|76|80)mm\b/i.test(html)) return 80;
  if (/\b58mm\b/i.test(html)) return 58;
  return null;
}

export async function tryPrintHtmlViaBluetooth(fullHtml: string): Promise<boolean> {
  const saved = getBtPrinterConfig();
  if (!saved || !isBtPrinterActive()) return false;
  const cfg: BtPrinterConfig = { ...saved, width: detectHtmlWidth(fullHtml) ?? saved.width };
  try {
    await ensureConnected();
    const canvas = await renderHtml(fullHtml, cfg);
    await write(canvasToEscPos(canvas, cfg));
    await releaseSerial();
    return true;
  } catch (err) {
    console.warn("Bluetooth print failed, using print window", err);
    await releaseSerial();
    return false;
  }
}

/**
 * Classic Bluetooth (COM port) can only be held open by ONE tab/window at a
 * time. Close it after every print so the Admin dashboard and the Cash Counter
 * dashboard can both print to the same printer.
 */
async function releaseSerial() {
  if (getBtPrinterConfig()?.transport !== "serial" || !serialPort) return;
  try { await serialPort.close(); } catch { /* no-op */ }
  serialPort = null;
}
