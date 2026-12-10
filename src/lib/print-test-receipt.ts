import { printHtmlDocument } from "@/lib/print-html";

type BillFormat = "thermal58" | "thermal80" | "a4" | "a5" | string;

/**
 * Prints a small self-contained sample receipt so the user can verify their
 * USB thermal printer is connected, spooling, and cutting correctly before
 * running real orders through it.
 */
export function printTestReceipt(format: BillFormat = "thermal58"): void {
  const isThermal80 = format === "thermal80";
  const isA4 = format === "a4";
  const isA5 = format === "a5";
  const width = isA4 ? "210mm" : isA5 ? "148mm" : isThermal80 ? "80mm" : "58mm";
  const pageSize = isA4 ? "A4" : isA5 ? "A5" : `${width} auto`;
  const baseFont = isA4 || isA5 ? "12px" : "10px";
  const now = new Date();
  const stamp = now.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  const html = `<!DOCTYPE html><html><head><title>Printer Test</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  @page{size:${pageSize};margin:${isA4 || isA5 ? "10mm" : "0"}}
  body{font-family:'Courier New',Courier,monospace;font-size:${baseFont};line-height:1.3;background:#fff;color:#000;width:${width}}
  .wrap{width:${width};padding:${isA4 || isA5 ? "0" : "2mm"};margin:0 auto}
  .center{text-align:center}
  .row{display:flex;justify-content:space-between}
  .hr{border-top:1px dashed #000;margin:4px 0}
  .big{font-size:14px;font-weight:bold}
  .ok{border:1px solid #000;padding:4px;text-align:center;font-weight:bold;margin:6px 0}
  @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div class="wrap">
  <div class="center big">PRINTER TEST</div>
  <div class="center">MEDIco Local Receipt Printer</div>
  <div class="hr"></div>
  <div class="row"><span>Date:</span><span>${stamp}</span></div>
  <div class="row"><span>Format:</span><span>${format}</span></div>
  <div class="row"><span>Width:</span><span>${width}</span></div>
  <div class="hr"></div>
  <div class="row"><span>Sample Item A</span><span>1</span></div>
  <div class="row"><span>Sample Item B</span><span>2</span></div>
  <div class="row"><span>Sample Item C</span><span>1</span></div>
  <div class="hr"></div>
  <div class="row" style="font-weight:bold"><span>GRAND TOTAL</span><span>&#8377;0.00</span></div>
  <div class="ok">PRINTER OK</div>
  <div class="center" style="font-size:9px">If you can read this clearly, your thermal printer is working correctly.</div>
  <div class="center" style="font-size:9px;margin-top:4px">Character test: ABCabc 0123 !@#&#8377;%</div>
  <div class="hr"></div>
  <div class="center" style="font-size:8px;color:#555">MEDIco Local by Bisionn</div>
</div></body></html>`;

  printHtmlDocument(html);
}
