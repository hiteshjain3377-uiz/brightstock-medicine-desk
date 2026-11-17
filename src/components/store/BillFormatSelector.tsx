import { drugLicenseHtml } from "@/lib/drug-license";
import { upiQrDataUrl } from "@/lib/qr";
import { useState } from "react";
import { isBillQrEnabled } from "@/lib/bill-qr-visibility";
import { customerGstHtml } from "@/lib/customer-gst";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Printer, FileText, Receipt } from "lucide-react";
import { displayRoundOff, displayTaxableValue, getDiscountBreakdownLines, splitGst } from "@/lib/order-math";
import { filterFormatsByKotBillMode } from "@/lib/kot-bill-mode";

const fmtPct = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));

type BillFormat = "thermal58" | "thermal80" | "a4" | "a5" | "kot_thermal58" | "kot_thermal80";

interface BillFormatSelectorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectFormat: (format: BillFormat) => void;
  defaultFormat?: BillFormat;

  currencySymbol?: string;}

const formats: { value: BillFormat; label: string; desc: string; icon: React.ReactNode; badge?: string }[] = [
  { value: "thermal58", label: "Thermal 58mm", desc: "Compact receipt for small thermal printers", icon: <Receipt className="w-6 h-6" />, badge: "Default" },
  { value: "thermal80", label: "Thermal 80mm", desc: "Wider thermal receipt with more detail", icon: <Receipt className="w-6 h-6" /> },
  { value: "kot_thermal58", label: "Order Ticket + Bill 58mm", desc: "Prints operations Order Ticket then customer receipt (two cuts)", icon: <Receipt className="w-6 h-6" /> },
  { value: "kot_thermal80", label: "Order Ticket + Bill 80mm", desc: "Prints operations Order Ticket then customer receipt (two cuts)", icon: <Receipt className="w-6 h-6" /> },
  { value: "a4", label: "A4 Invoice", desc: "Full-page GST tax invoice format", icon: <FileText className="w-6 h-6" /> },
  { value: "a5", label: "A5 Half-page", desc: "Half-page bill for stores", icon: <FileText className="w-6 h-6" /> },
];

export const BillFormatSelector = ({ open, onOpenChange, onSelectFormat, defaultFormat = "thermal58" , currencySymbol = "₹"
}: BillFormatSelectorProps) => {
  const visibleFormats = filterFormatsByKotBillMode(formats);
  const [selected, setSelected] = useState<BillFormat>(
    visibleFormats.some((f) => f.value === defaultFormat) ? defaultFormat : (visibleFormats[0]?.value ?? defaultFormat)
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="w-5 h-5" />
            Select Bill Format
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {visibleFormats.map(f => (
            <button
              key={f.value}
              onClick={() => setSelected(f.value)}
              className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-colors text-left ${
                selected === f.value
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/30"
              }`}
            >
              <div className={`p-2 rounded-lg ${selected === f.value ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>
                {f.icon}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{f.label}</span>
                  {f.badge && <Badge variant="secondary" className="text-xs">{f.badge}</Badge>}
                </div>
                <p className="text-xs text-muted-foreground">{f.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={() => { onSelectFormat(selected); onOpenChange(false); }}>
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

// Multi-format print helper
interface PrintData {
  store: {
    name: string;
    tagline?: string | null;
    address?: string | null;
    phone?: string | null;
    upiId?: string | null;
    upiName?: string | null;
    logoUrl?: string | null;
    gstNumber?: string | null;
    drugLicenseNumber?: string | null;
  };
  receipt: {
    orderNumber: string;
    orderType: string;
    date: Date;
    items: { name: string; quantity: number; unitPrice: number; totalPrice: number; variant?: string }[];
    subtotal: number;
    gstAmount: number;
    gstPercent: number;
    packingCharge: number;
    milestoneDiscount: number;
    milestonePercent?: number;
    membershipDiscount?: number;
    membershipPercent?: number;
    membershipLabel?: string | null;
    promoDiscount: number;
    promoCode?: string | null;
    stampRewardDiscount?: number | null;
    stampRewardLabel?: string | null;
    total: number;
    paymentMethod: string;
    customerName?: string;
    customerPhone?: string;
    customerGstNumber?: string | null;
    tableNumber?: string;
    tokenNumber?: number | null;
    orderNote?: string | null;
  };
  splitInfo?: { label: string; amount: number }[];
}

import { printHtmlDocument } from "@/lib/print-html";

/**
 * Build a Operations Order Ticket (Order Ticket) HTML fragment (inner body only) at the
 * given thermal width. No prices, big token. Returned string is meant to be
 * spliced into a full document alongside a customer bill for the Order Ticket+Bill
 * combo flow, which shows both in a SINGLE print preview and prints them as
 * two pages within one print click — the thermal printer then cuts between
 * pages using the @page rule.
 */
function buildKotFragment(width: "58mm" | "80mm", store: PrintData["store"], receipt: PrintData["receipt"]): string {
  const dateStr = receipt.date.toLocaleString("en-IN", {
    day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit",
  });
  const token = receipt.tokenNumber != null
    ? `T-${String(receipt.tokenNumber).padStart(3, "0")}`
    : "—";

  const itemsHtml = receipt.items.map(it => `
    <div style="margin-bottom:3px">
      <div style="display:flex">
        <span style="width:28px;font-weight:bold">${it.quantity}x</span>
        <span style="flex:1;font-weight:bold">${it.name}${it.variant ? ` (${it.variant})` : ""}</span>
      </div>
    </div>`).join("");

  return `
    <div style="width:${width};padding:2mm;font-family:'Courier New',Courier,monospace;font-size:11px;color:#000;background:#fff">
      <div style="text-align:center;font-weight:bold;font-size:13px">${store.name}</div>
      <div style="text-align:center;font-size:9px;margin-bottom:2px">*** KITCHEN COPY ***</div>
      <div style="border:2px solid #000;padding:4px;text-align:center;margin:4px 0">
        <div style="font-size:9px;letter-spacing:1px">TOKEN</div>
        <div style="font-size:32px;font-weight:bold;line-height:1">${token}</div>
      </div>
      <div style="font-size:10px;margin-bottom:2px">
        <div style="display:flex;justify-content:space-between"><span>Order:</span><span style="font-weight:bold">${receipt.orderNumber}</span></div>
        <div style="display:flex;justify-content:space-between"><span>Time:</span><span>${dateStr}</span></div>
        <div style="display:flex;justify-content:space-between"><span>Type:</span><span style="text-transform:uppercase">${receipt.orderType.replace("_", " ")}</span></div>
        ${receipt.tableNumber ? `<div style="display:flex;justify-content:space-between"><span>Table:</span><span style="font-weight:bold">${receipt.tableNumber}</span></div>` : ""}
      </div>
      <div style="border-top:1px dashed #000;border-bottom:1px dashed #000;padding:2px 0;font-weight:bold;font-size:10px;display:flex">
        <span style="width:28px">QTY</span><span style="flex:1">ITEM</span>
      </div>
      <div style="padding:2px 0;font-size:11px">${itemsHtml}</div>
      ${receipt.orderNote ? `<div style="border-top:1px dashed #000;padding:3px 0;font-size:10px;font-weight:bold">Order Note: ${receipt.orderNote}</div>` : ""}
      <div style="border-top:1px dashed #000;text-align:center;padding-top:4px;margin-top:2px;font-size:9px">--- END OF Order Ticket ---</div>
    </div>`;
}

// Kept exported for backward compat with any existing settings screens; the
// delay is now a no-op because both tickets are rendered in a single job.
export const DEFAULT_KOT_BILL_DELAY_MS = 0;

export const printInFormat = (
  format: BillFormat,
  data: PrintData,
  currencySymbol: string = "₹",
  _kotBillDelayMs: number = DEFAULT_KOT_BILL_DELAY_MS
) => {
  // Order Ticket + Bill combo: render BOTH the operations ticket and the customer receipt
  // in ONE document so the browser shows a single print preview and a single
  // print click spools both tickets. A CSS page-break between them tells the
  // thermal printer to feed and cut between the Order Ticket and the bill, so they
  // still come out as two separate physical receipts.
  if (format === "kot_thermal58" || format === "kot_thermal80") {
    const width = format === "kot_thermal58" ? "58mm" : "80mm";
    const receiptFormat: BillFormat = format === "kot_thermal58" ? "thermal58" : "thermal80";
    const kotFragment = buildKotFragment(width, data.store, data.receipt);
    const billFragment = buildBillFragment(receiptFormat, data, currencySymbol);
    const combined = `<!DOCTYPE html><html><head><title>Order Ticket + Bill ${data.receipt.orderNumber}</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  @page{size:${width} auto;margin:0}
  html,body{background:#fff;color:#000;width:${width}}
  body{font-family:'Courier New',Courier,monospace}
  .__pb{page-break-after:always;break-after:page;height:0;overflow:hidden}
  @media print{
    body{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .__pb{page-break-after:always;break-after:page}
  }
</style></head><body>${kotFragment}<div class="__pb"></div>${billFragment}</body></html>`;
    printHtmlDocument(combined);
    return;
  }

  const fullHtml = buildBillDocument(format, data, currencySymbol);
  printHtmlDocument(fullHtml);
};

/**
 * Builds only the inner receipt fragment (thermal or invoice) — no <html>/<body>
 * wrapper, no @page CSS. Used both standalone (wrapped by buildBillDocument)
 * and combined with the Order Ticket fragment for the Order Ticket+Bill single-preview flow.
 */
function buildBillFragment(format: BillFormat, data: PrintData, currencySymbol: string): string {
  return renderReceiptBody(format, data, currencySymbol).html;
}

function buildBillDocument(format: BillFormat, data: PrintData, currencySymbol: string): string {
  const { html, pageSize, fontFamily, fontSize, isInvoice } = renderReceiptBody(format, data, currencySymbol);
  return `<!DOCTYPE html>
<html>
  <head>
    <title>Bill - ${data.receipt.orderNumber}</title>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      @page { size: ${pageSize}; margin: ${isInvoice ? "5mm" : "0"}; }
      body { font-family: ${fontFamily}; font-size: ${fontSize}; background: white; color: black; }
      @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }
    </style>
  </head>
  <body>${html}</body>
</html>`;
}

function renderReceiptBody(
  format: BillFormat,
  data: PrintData,
  currencySymbol: string,
): { html: string; pageSize: string; fontFamily: string; fontSize: string; isInvoice: boolean } {



  const { store, receipt, splitInfo } = data;
  const discountLines = getDiscountBreakdownLines(receipt);
  const dateStr = receipt.date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = receipt.date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  const upiQrUrl = store.upiId && isBillQrEnabled()
    ? upiQrDataUrl({ upiId: store.upiId, payeeName: store.upiName || store.name, amount: receipt.total }, 120)
    : null;

  const pageSize = format === "thermal58" ? "58mm auto"
    : format === "thermal80" ? "80mm auto"
    : format === "a5" ? "A5"
    : "A4";

  const bodyWidth = format === "thermal58" ? "58mm"
    : format === "thermal80" ? "80mm"
    : format === "a5" ? "148mm"
    : "210mm";

  const fontSize = format.startsWith("thermal") ? "10px" : "12px";
  const fontFamily = format.startsWith("thermal") ? "'Courier New', Courier, monospace" : "'Segoe UI', Arial, sans-serif";
  const isInvoice = format === "a4" || format === "a5";

  let html = "";

  if (isInvoice) {
    // A4/A5 GST Invoice style
    html = `
      <div style="padding: ${format === "a4" ? "20mm" : "10mm"}; max-width: ${bodyWidth}; margin: 0 auto;">
        <div style="text-align: center; border-bottom: 2px solid #000; padding-bottom: 10px; margin-bottom: 15px;">
          ${store.logoUrl ? `<img src="${store.logoUrl}" style="width:60px;height:60px;object-fit:contain;margin:0 auto 8px;display:block;" />` : ""}
          <h1 style="margin:0;font-size:${format === "a4" ? "22px" : "18px"};font-weight:bold;">${store.name}</h1>
          ${store.tagline ? `<p style="margin:2px 0;font-size:11px;color:#666;">${store.tagline}</p>` : ""}
          ${store.address ? `<p style="margin:2px 0;font-size:11px;color:#666;">${store.address}</p>` : ""}
          ${store.phone ? `<p style="margin:2px 0;font-size:11px;color:#666;">Tel: ${store.phone}</p>` : ""}
          ${store.gstNumber ? `<p style="margin:2px 0;font-size:11px;font-weight:bold;">GSTIN: ${store.gstNumber}</p>` : ""}
          ${drugLicenseHtml(store.drugLicenseNumber) ? `<p style="margin:2px 0;font-size:11px;font-weight:bold;overflow-wrap:anywhere;">${drugLicenseHtml(store.drugLicenseNumber)}</p>` : ""}
          <p style="margin:8px 0 0;font-size:14px;font-weight:bold;letter-spacing:2px;">TAX INVOICE</p>
        </div>

        ${receipt.tokenNumber != null ? `<div style="border:1.5px solid #000;text-align:center;padding:4px 0;margin-bottom:10px;"><div style="font-size:10px;letter-spacing:2px;">TOKEN</div><div style="font-size:22px;font-weight:bold;line-height:1;">T-${String(receipt.tokenNumber).padStart(3,"0")}</div></div>` : ""}

        <table style="width:100%;font-size:12px;margin-bottom:15px;">
          <tr>
            <td><strong>Invoice #:</strong> ${receipt.orderNumber}</td>
            <td style="text-align:right;"><strong>Date:</strong> ${dateStr} ${timeStr}</td>
          </tr>
          <tr>
            <td><strong>Type:</strong> ${receipt.orderType.replace("_", " ").toUpperCase()}</td>
            ${receipt.tableNumber ? `<td style="text-align:right;"><strong>Table:</strong> ${receipt.tableNumber}</td>` : "<td></td>"}
          </tr>
          ${receipt.customerGstNumber ? `<tr><td colspan="2" style="overflow-wrap:anywhere;">${customerGstHtml(receipt.customerGstNumber)}</td></tr>` : ""}
          ${receipt.customerName ? `<tr><td><strong>Customer:</strong> ${receipt.customerName}</td><td style="text-align:right;">${receipt.customerPhone ? `<strong>Phone:</strong> ${receipt.customerPhone}` : ""}</td></tr>` : ""}
        </table>

        <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:15px;">
          <thead>
            <tr style="border-bottom:2px solid #000;border-top:2px solid #000;">
              <th style="padding:8px 4px;text-align:left;">Sr.</th>
              <th style="padding:8px 4px;text-align:left;">Item</th>
              <th style="padding:8px 4px;text-align:center;">Qty</th>
              <th style="padding:8px 4px;text-align:right;">Rate</th>
              <th style="padding:8px 4px;text-align:right;">Amount</th>
            </tr>
          </thead>
          <tbody>
            ${receipt.items.map((item, i) => `
              <tr style="border-bottom:1px solid #eee;">
                <td style="padding:6px 4px;">${i + 1}</td>
                <td style="padding:6px 4px;">${item.name}${item.variant ? ` (${item.variant})` : ""}</td>
                <td style="padding:6px 4px;text-align:center;">${item.quantity}</td>
                <td style="padding:6px 4px;text-align:right;">${currencySymbol}${item.unitPrice.toFixed(2)}</td>
                <td style="padding:6px 4px;text-align:right;">${currencySymbol}${item.totalPrice.toFixed(2)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>

        ${(() => {
          const discountTotal = discountLines.reduce((s, l) => s + l.amount, 0);
          const preDiscountTotal = receipt.subtotal + receipt.packingCharge;
          const taxableValue = displayTaxableValue(Math.max(0, preDiscountTotal - discountTotal), receipt.gstAmount, receipt.total);
          const rounding = displayRoundOff(Math.max(0, preDiscountTotal - discountTotal), receipt.gstAmount, receipt.total);
          const gstHtml = receipt.gstAmount > 0 ? (() => { const g = splitGst(receipt.gstAmount, receipt.gstPercent); return `<tr><td style="padding:3px 12px;">CGST (${fmtPct(g.cgstPercent)}%)</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${g.cgstAmount.toFixed(2)}</td></tr><tr><td style="padding:3px 12px;">SGST (${fmtPct(g.sgstPercent)}%)</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${g.sgstAmount.toFixed(2)}</td></tr>`; })() : "";
          return `
        <div style="display:flex;justify-content:flex-end;">
          <table style="font-size:12px;min-width:200px;">
            <tr><td style="padding:3px 12px;">Subtotal</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${receipt.subtotal.toFixed(2)}</td></tr>
            ${receipt.packingCharge > 0 ? `<tr><td style="padding:3px 12px;">Packing</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${receipt.packingCharge.toFixed(2)}</td></tr><tr style="font-weight:600;border-top:1px dashed #ccc;"><td style="padding:3px 12px;">Total</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${preDiscountTotal.toFixed(2)}</td></tr>` : ""}
            ${discountLines.map(line => `<tr style="color:green;"><td style="padding:3px 12px;overflow-wrap:anywhere;">${line.label}</td><td style="text-align:right;padding:3px 0;white-space:nowrap;">-${currencySymbol}${line.amount.toFixed(2)}</td></tr>`).join("")}
            ${discountTotal > 0 || receipt.gstAmount > 0 ? `<tr style="font-weight:600;border-top:1px dashed #ccc;"><td style="padding:3px 12px;">Taxable Value</td><td style="text-align:right;padding:3px 0;">${currencySymbol}${taxableValue.toFixed(2)}</td></tr>` : ""}
            ${gstHtml}
            ${rounding !== 0 ? `<tr><td>Round-off</td><td style="text-align:right;">${rounding > 0 ? "+" : "-"}${currencySymbol}${Math.abs(rounding).toFixed(2)}</td></tr>` : ""}
            <tr style="border-top:2px solid #000;font-weight:bold;font-size:14px;">
              <td style="padding:6px 12px;">GRAND TOTAL</td>
              <td style="text-align:right;padding:6px 0;">${currencySymbol}${receipt.total.toFixed(2)}</td>
            </tr>
          </table>
        </div>`;
        })()}

        <div style="margin-top:15px;text-align:center;font-size:11px;">
          <p>Payment: <strong>${receipt.paymentMethod.toUpperCase()}</strong></p>
          ${upiQrUrl ? `<div style="margin:10px 0;"><img src="${upiQrUrl}" style="width:100px;height:100px;margin:0 auto;display:block;" /><p style="font-size:10px;color:#666;">Scan to Pay</p></div>` : ""}
        </div>

        ${splitInfo ? `
          <div style="margin-top:20px;border-top:1px dashed #000;padding-top:10px;">
            <h3 style="text-align:center;font-size:13px;margin-bottom:8px;">Split Bill Summary</h3>
            ${splitInfo.map(s => `<div style="display:flex;justify-content:space-between;font-size:12px;padding:3px 0;"><span>${s.label}</span><strong>${currencySymbol}${s.amount.toFixed(2)}</strong></div>`).join("")}
          </div>
        ` : ""}

        <div style="text-align:center;margin-top:20px;border-top:1px solid #ccc;padding-top:10px;">
          <p style="font-size:12px;font-weight:bold;">Thank you for your visit!</p>
          <p style="font-size:10px;color:#999;">Please come again</p>
        </div>
      </div>
    `;
  } else {
    // Thermal receipt style
    const width = format === "thermal58" ? "58mm" : "80mm";
    const itemWidth = format === "thermal58" ? "40px" : "55px";
    
    html = `
      <div style="width:${width};padding:2mm;font-family:${fontFamily};font-size:${fontSize};">
        <div style="text-align:center;border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;">
          ${store.logoUrl ? `<img src="${store.logoUrl}" style="width:50px;height:50px;margin:0 auto 4px;display:block;object-fit:contain;" />` : ""}
          <div style="font-size:12px;font-weight:bold;">${store.name}</div>
          ${store.tagline ? `<div style="font-size:8px;">${store.tagline}</div>` : ""}
          ${store.address ? `<div style="font-size:8px;">${store.address}</div>` : ""}
          ${store.phone ? `<div style="font-size:8px;">Tel: ${store.phone}</div>` : ""}
          ${store.gstNumber ? `<div style="font-size:8px;font-weight:bold;">GSTIN: ${store.gstNumber}</div>` : ""}
          ${drugLicenseHtml(store.drugLicenseNumber) ? `<div style="font-size:8px;font-weight:bold;overflow-wrap:anywhere;">${drugLicenseHtml(store.drugLicenseNumber)}</div>` : ""}
        </div>

        ${receipt.tokenNumber != null ? `<div style="border:1px solid #000;text-align:center;padding:2px 0;margin-bottom:4px;"><div style="font-size:8px;letter-spacing:1px;">TOKEN</div><div style="font-size:18px;font-weight:bold;line-height:1;">T-${String(receipt.tokenNumber).padStart(3,"0")}</div></div>` : ""}


        <div style="border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;font-size:9px;">
          <div style="display:flex;justify-content:space-between;"><span>Bill#:</span><span style="font-weight:bold;">${receipt.orderNumber}</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Date:</span><span>${dateStr} ${timeStr}</span></div>
          <div style="display:flex;justify-content:space-between;"><span>Type:</span><span style="text-transform:uppercase;">${receipt.orderType.replace("_", " ")}</span></div>
          ${receipt.tableNumber ? `<div style="display:flex;justify-content:space-between;"><span>Table:</span><span>${receipt.tableNumber}</span></div>` : ""}
          ${receipt.customerGstNumber ? `<div style="overflow-wrap:anywhere;">${customerGstHtml(receipt.customerGstNumber)}</div>` : ""}
          ${receipt.customerName ? `<div style="display:flex;justify-content:space-between;"><span>Customer:</span><span>${receipt.customerName}</span></div>` : ""}
        </div>

        <div style="border-bottom:1px solid #000;padding-bottom:2px;margin-bottom:4px;font-size:8px;font-weight:bold;">
          <div style="display:flex;"><span style="flex:1;">ITEM</span><span style="width:20px;text-align:center;">QTY</span><span style="width:${itemWidth};text-align:right;">AMT</span></div>
        </div>

        <div style="border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;font-size:9px;">
          ${receipt.items.map(item => `
            <div style="display:flex;margin-bottom:2px;">
              <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${item.name}${item.variant ? ` (${item.variant})` : ""}</span>
              <span style="width:20px;text-align:center;">${item.quantity}</span>
              <span style="width:${itemWidth};text-align:right;">${currencySymbol}${item.totalPrice.toFixed(2)}</span>
            </div>
          `).join("")}
        </div>

        <div style="border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;font-size:9px;">
          ${(() => {
            const discountTotal = discountLines.reduce((s, l) => s + l.amount, 0);
            const preDiscountTotal = receipt.subtotal + receipt.packingCharge;
            const taxableValue = displayTaxableValue(Math.max(0, preDiscountTotal - discountTotal), receipt.gstAmount, receipt.total);
            const rounding = displayRoundOff(Math.max(0, preDiscountTotal - discountTotal), receipt.gstAmount, receipt.total);
            const gstHtml = receipt.gstAmount > 0 ? (() => { const g = splitGst(receipt.gstAmount, receipt.gstPercent); return `<div style="display:flex;justify-content:space-between;"><span>CGST (${fmtPct(g.cgstPercent)}%):</span><span>${currencySymbol}${g.cgstAmount.toFixed(2)}</span></div><div style="display:flex;justify-content:space-between;"><span>SGST (${fmtPct(g.sgstPercent)}%):</span><span>${currencySymbol}${g.sgstAmount.toFixed(2)}</span></div>`; })() : "";
            return `
            <div style="display:flex;justify-content:space-between;"><span>Subtotal:</span><span>${currencySymbol}${receipt.subtotal.toFixed(2)}</span></div>
            ${receipt.packingCharge > 0 ? `<div style="display:flex;justify-content:space-between;"><span>Packing:</span><span>${currencySymbol}${receipt.packingCharge.toFixed(2)}</span></div><div style="display:flex;justify-content:space-between;font-weight:bold;"><span>Total:</span><span>${currencySymbol}${preDiscountTotal.toFixed(2)}</span></div>` : ""}
            ${discountLines.map(line => `<div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;"><span style="overflow-wrap:anywhere;">${line.label}:</span><span style="white-space:nowrap;">-${currencySymbol}${line.amount.toFixed(2)}</span></div>`).join("")}
            ${discountTotal > 0 || receipt.gstAmount > 0 ? `<div style="display:flex;justify-content:space-between;font-weight:bold;"><span>Taxable Value:</span><span>${currencySymbol}${taxableValue.toFixed(2)}</span></div>` : ""}
            ${gstHtml}
            ${rounding !== 0 ? `<div style="display:flex;justify-content:space-between;"><span>Round-off:</span><span>${rounding > 0 ? "+" : "-"}${currencySymbol}${Math.abs(rounding).toFixed(2)}</span></div>` : ""}
            <div style="display:flex;justify-content:space-between;font-weight:bold;font-size:11px;border-top:1px solid #000;padding-top:2px;margin-top:2px;">
              <span>GRAND TOTAL:</span><span>${currencySymbol}${receipt.total.toFixed(2)}</span>
            </div>`;
          })()}
        </div>

        <div style="text-align:center;font-size:9px;margin-bottom:4px;">Paid by: <strong style="text-transform:uppercase;">${receipt.paymentMethod}</strong></div>

        ${upiQrUrl ? `
          <div style="text-align:center;border-top:1px dashed #000;padding-top:4px;margin-bottom:4px;">
            <div style="font-size:8px;margin-bottom:2px;">Scan to Pay ${currencySymbol}${receipt.total.toFixed(2)}</div>
            <img src="${upiQrUrl}" style="width:80px;height:80px;margin:0 auto;display:block;" />
          </div>
        ` : ""}

        ${splitInfo ? `
          <div style="border-top:1px dashed #000;padding-top:4px;margin-bottom:4px;font-size:9px;">
            <div style="text-align:center;font-weight:bold;margin-bottom:3px;">SPLIT BILL</div>
            ${splitInfo.map(s => `<div style="display:flex;justify-content:space-between;"><span>${s.label}</span><strong>${currencySymbol}${s.amount.toFixed(2)}</strong></div>`).join("")}
          </div>
        ` : ""}

        <div style="text-align:center;border-top:1px dashed #000;padding-top:4px;">
          <div style="font-size:9px;">Thank you for your visit!</div>
          <div style="font-size:8px;color:#666;">Please come again</div>
        </div>
      </div>
    `;
  }

  return { html, pageSize, fontFamily, fontSize, isInvoice };
}

