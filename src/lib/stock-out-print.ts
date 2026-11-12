import { drugLicenseHtml } from "@/lib/drug-license";
import { printHtmlDocument } from "@/lib/print-html";

export interface StockOutPrintRow {
  item_name: string;
  quantity: number;
  reason: string;
  note: string | null;
  performed_by: string | null;
  unit_price: number;
  unit_cost?: number | null;
  refund_amount?: number | null;
  refund_status?: string | null;
  supplier_name?: string | null;
  created_at: string;
}

export interface StockOutTotals {
  entries: number;
  qty: number;
  sellingLost: number;
  costLost: number;
  costKnown: boolean;
  /** True when at least one entry has no saved cost price (excluded from cost totals). */
  costMissing: boolean;
  recovered: number;
  pending: number;
  netLoss: number;
}

export function computeStockOutTotals(rows: StockOutPrintRow[]): StockOutTotals {
  let qty = 0, sellingLost = 0, costLost = 0, recovered = 0, pending = 0;
  let costKnown = false, costMissing = false;
  for (const r of rows) {
    const q = Number(r.quantity) || 0;
    qty += q;
    sellingLost += q * (Number(r.unit_price) || 0);
    // Only entries with a saved cost price count toward the cost total.
    if (r.unit_cost != null && Number(r.unit_cost) > 0) { costKnown = true; costLost += q * Number(r.unit_cost); }
    else costMissing = true;
    const amt = Number(r.refund_amount) || 0;
    if (r.reason === "Return" && amt > 0) {
      if (r.refund_status === "Pending") pending += amt; else recovered += amt;
    }
  }
  return { entries: rows.length, qty, sellingLost, costLost, costKnown, costMissing, recovered, pending, netLoss: Math.max(costLost - recovered, 0) };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export interface PrintOpts {
  storeName: string;
  store?: { logoUrl?: string | null; tagline?: string | null; address?: string | null; phone?: string | null; gstNumber?: string | null; drugLicenseNumber?: string | null };
  periodLabel: string;
  printedBy?: string;
  currency: string;
  mode: "summary" | "detailed";
  paper: "58" | "80" | "a4";
}

/**
 * Prints the stock-out report using the same structure as SALEzy billing
 * receipts (PrintableReceipt): logo + store header, info block, ITEM/QTY/AMT
 * table, totals block and footer, separated by dashed rules.
 */
export function printStockOutSummary(rows: StockOutPrintRow[], o: PrintOpts) {
  const m = (n: number) => `${o.currency}${n.toFixed(2)}`;
  const t = computeStockOutTotals(rows);
  const s = o.store || {};
  const groups = new Map<string, StockOutPrintRow[]>();
  for (const r of rows) {
    if (!groups.has(r.reason)) groups.set(r.reason, []);
    groups.get(r.reason)!.push(r);
  }
  const row = (l: string, r: string, extra = "") =>
    `<div style="display:flex;justify-content:space-between;${extra}"><span>${l}</span><span>${r}</span></div>`;
  const section = (inner: string, extra = "") =>
    `<div class="border-b" style="border-bottom:1px dashed #000;padding-bottom:4px;margin-bottom:4px;${extra}">${inner}</div>`;
  const fmtT = (iso: string) => new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const now = new Date();
  const fmtNow = `${now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })} ${now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;

  // Header — identical arrangement to the billing receipt
  const header = section(`<div style="text-align:center">
    ${s.logoUrl ? `<img src="${esc(s.logoUrl)}" alt="" style="width:50px;height:50px;object-fit:contain;margin:0 auto 4px;display:block"/>` : ""}
    <div style="font-size: 12px;font-weight:bold">${esc(o.storeName)}</div>
    ${s.tagline ? `<div style="font-size: 8px">${esc(s.tagline)}</div>` : ""}
    ${s.address ? `<div style="font-size: 8px;white-space:pre-wrap">${esc(s.address)}</div>` : ""}
    ${s.phone ? `<div style="font-size: 8px">Tel: ${esc(s.phone)}</div>` : ""}
    ${s.gstNumber ? `<div style="font-size: 8px;font-weight:bold">GSTIN: ${esc(s.gstNumber)}</div>` : ""}
    ${drugLicenseHtml(s.drugLicenseNumber) ? `<div style="font-size:8px;font-weight:bold;overflow-wrap:anywhere">${drugLicenseHtml(s.drugLicenseNumber)}</div>` : ""}
  </div>`);

  const title = `<div style="border:1px solid #000;text-align:center;padding:2px 0;margin:0 0 4px 0">
    <div style="font-size: 11px;font-weight:bold;letter-spacing:1px">STOCK-OUT REPORT</div>
    <div style="font-size: 8px">${o.mode === "detailed" ? "Detailed" : "Summary"}</div></div>`;

  const info = section(`<div style="font-size: 9px">
    ${row("Period:", `<b>${esc(o.periodLabel)}</b>`)}
    ${row("Printed:", fmtNow)}
    ${o.printedBy ? row("Printed by:", esc(o.printedBy)) : ""}
    ${row("Entries:", String(t.entries))}
  </div>`);

  const tableHead = `<div style="border-bottom:1px solid #000;margin-bottom:3px;font-size: 8px;font-weight:bold;display:flex">
    <span style="flex:1">ITEM</span><span style="width: 20px;text-align:center">QTY</span><span style="width: 40px;text-align:right">AMT</span></div>`;
  const itemRow = (name: string, q: number, amt: number) =>
    `<div style="display:flex"><span style="flex:1;overflow-wrap:anywhere">${name}</span><span style="width: 20px;text-align:center">${q}</span><span style="width: 40px;text-align:right">${m(amt)}</span></div>`;

  let items = "";
  for (const [reason, list] of groups) {
    let sub = 0, subQ = 0;
    items += `<div style="font-weight:bold;font-size: 8px;text-transform:uppercase;letter-spacing:0.5px;margin-top:3px">· ${esc(reason)} (${list.length})</div>`;
    if (o.mode === "summary") {
      const merged = new Map<string, { q: number; v: number; refund: number; vendors: Set<string> }>();
      for (const r of list) {
        const cur = merged.get(r.item_name) || { q: 0, v: 0, refund: 0, vendors: new Set<string>() };
        if (r.reason === "Return") cur.vendors.add(r.supplier_name || "Connect XPNDly");
        cur.q += Number(r.quantity) || 0;
        cur.v += (Number(r.quantity) || 0) * (Number(r.unit_price) || 0);
        cur.refund += Number(r.refund_amount) || 0;
        merged.set(r.item_name, cur);
      }
      for (const [name, v] of merged) {
        sub += v.v; subQ += v.q;
        items += itemRow(esc(name), v.q, v.v);
        if (v.vendors.size) items += `<div style="font-size: 8px;padding-left:6px">Vendor: ${esc([...v.vendors].join(", "))}</div>`;
        if (reason === "Return" && v.refund > 0) items += `<div style="font-size: 8px;padding-left:6px">Refund: ${m(v.refund)}</div>`;
      }
    } else {
      for (const r of list) {
        const q = Number(r.quantity) || 0;
        const v = q * (Number(r.unit_price) || 0);
        sub += v; subQ += q;
        items += `<div style="margin-bottom:3px">${itemRow(esc(r.item_name), q, v)}`;
        const meta: string[] = [`Time: ${fmtT(r.created_at)}`];
        if (r.performed_by) meta.push(`By: ${esc(r.performed_by)}`);
        meta.push(r.unit_cost != null && Number(r.unit_cost) > 0
          ? `Cost: ${m(q * Number(r.unit_cost))}`
          : `Cost: Connect XPNDly`);
        if (r.reason === "Return" || r.supplier_name) meta.push(`Vendor: ${esc(r.supplier_name || "Connect XPNDly")}`);
        if (r.reason === "Return" && r.refund_amount) meta.push(`Refund: ${m(Number(r.refund_amount))} (${esc(r.refund_status || "Received")})`);
        if (r.note) meta.push(`Note: ${esc(r.note)}`);
        items += meta.map((x) => `<div style="font-size: 8px;padding-left:6px">${x}</div>`).join("") + `</div>`;
      }
    }
    items += row(`Subtotal (${subQ}):`, m(sub), "font-weight:bold;font-size: 9px;border-top:1px dotted #000;padding-top:2px");
  }

  const itemsBlock = section(`${tableHead}<div style="font-size: 9px">${rows.length === 0 ? `<div style="text-align:center">No stock-outs</div>` : items}</div>`);

  const totals = section(`<div style="font-size: 9px">
    ${row("Total Qty:", String(t.qty))}
    ${row("Value lost (selling):", m(t.sellingLost))}
    ${row("Value lost (cost):", !t.costKnown ? "Connect XPNDly" : t.costMissing ? `${m(t.costLost)} + Connect XPNDly` : m(t.costLost))}
    ${row("Money recovered:", m(t.recovered))}
    ${t.pending > 0 ? row("Pending refunds:", m(t.pending)) : ""}
    ${row("NET LOSS (COST):", t.costMissing ? `${m(t.netLoss)} + XPNDly` : m(t.netLoss), "font-weight:bold;font-size: 11px;border-top:1px solid #000;padding-top:2px;margin-top:2px")}
  </div>`);
  const showNote = t.costMissing || rows.some((r) => (r.reason === "Return" || r.supplier_name) && !r.supplier_name);
  const note = showNote ? section(`<div style="font-size: 9px">Note: "Connect XPNDly" means the cost price or vendor name is not available for some items. Value lost (cost) and Net loss include only items that have a cost price. Connect the XPNDly expenses software to get cost prices and vendors automatically.</div>`) : "";

  const footer = `<div style="font-size: 9px;margin-top:10px">Checked by: ________________</div>
    <div style="font-size: 9px;margin-top:10px">Signature: ________________</div>
    <div style="text-align:center;font-size: 7px;margin-top:6px">--------------------------------</div>`;

  const width = o.paper === "a4" ? "190mm" : o.paper === "80" ? "72mm" : "48mm";
  const page = o.paper === "a4" ? "A4" : `${o.paper}mm auto`;
  const isThermal = o.paper !== "a4";
  const paperMm = o.paper === "80" ? 80 : 58;
  // Thermal: size the page to the full receipt height so it prints as one
  // continuous strip with no page breaks, however long it gets.
  const fitScript = isThermal ? `<script>(function(){function fit(){try{var el=document.querySelector('.receipt-container');var h=Math.ceil((el?el.scrollHeight:document.body.scrollHeight)*25.4/96)+12;var s=document.createElement('style');s.textContent='@page{size:${paperMm}mm '+h+'mm;margin:0}';document.head.appendChild(s);}catch(e){}}if(document.readyState==='complete')fit();else window.addEventListener('load',fit);})();</script>` : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Stock-Out Report</title>
<style>*{margin:0;padding:0;box-sizing:border-box}@page{size:${isThermal ? `${paperMm}mm 3000mm` : page};margin:${o.paper === "a4" ? "10mm" : "0"}}
body{font-family:'Courier New',Courier,monospace;font-size:10px;line-height:1.2;background:#fff;color:#000}
.receipt-container{width:${width};padding:2mm;margin:0 auto}img{display:block}
${isThermal ? ".receipt-container,.receipt-container *{page-break-inside:avoid;break-inside:avoid}" : ""}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}</style>${fitScript}</head><body>
<div class="receipt-container">${header}${title}${info}${itemsBlock}${totals}${note}${footer}</div></body></html>`;
  printHtmlDocument(html);
}
