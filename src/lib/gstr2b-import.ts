/**
 * Reads a GSTR-2B downloaded from the GST portal: the JSON file (exact format), or the
 * B2B sheet in Excel / CSV (best effort, read by its column headers).
 * Rows are plain invoices; matching against the books lives in local-accounting.ts.
 */
import { round2 } from "@/lib/money";

export interface ParsedGstr2bRow {
  gstin: string;
  party: string;
  invoice_number: string;
  invoice_date: string;
  invoice_value: number;
  taxable: number;
  tax: number;
  kind: "invoice" | "credit_note";
}

export interface ParsedGstr2b {
  /** Return month (YYYY-MM) read from the file, or null when the file does not state it. */
  period: string | null;
  rows: ParsedGstr2bRow[];
}

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/;

const num = (v: unknown): number => {
  const n = Number(String(v ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

/** DD-MM-YYYY (as the portal writes it) to YYYY-MM-DD. */
export function isoFromDmy(v: unknown): string {
  const s = String(v ?? "").trim();
  const m = /^(\d{2})[-/](\d{2})[-/](\d{4})$/.exec(s);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : "";
}

function sumItems(items: unknown): { taxable: number; tax: number } {
  let taxable = 0;
  let tax = 0;
  for (const it of Array.isArray(items) ? items : []) {
    const d = (it as { itm_det?: Record<string, unknown> })?.itm_det ?? {};
    taxable += num(d.txval);
    tax += num(d.iamt) + num(d.camt) + num(d.samt);
  }
  return { taxable: round2(taxable), tax: round2(tax) };
}

export function parseGstr2bJson(text: string): ParsedGstr2b {
  const j = JSON.parse(text);
  const root = j?.data ?? j ?? {};
  const fp = String(root.rtnprd ?? j?.rtnprd ?? j?.fp ?? "");
  const period = /^\d{6}$/.test(fp) ? `${fp.slice(2)}-${fp.slice(0, 2)}` : null;
  const docdata = root.docdata ?? {};
  const rows: ParsedGstr2bRow[] = [];

  for (const sup of Array.isArray(docdata.b2b) ? docdata.b2b : []) {
    for (const inv of Array.isArray(sup.inv) ? sup.inv : []) {
      const s = sumItems(inv.itms);
      rows.push({
        gstin: String(sup.ctin ?? "").toUpperCase(),
        party: String(sup.trdnm ?? ""),
        invoice_number: String(inv.inum ?? ""),
        invoice_date: isoFromDmy(inv.dt),
        invoice_value: round2(num(inv.val)),
        taxable: s.taxable,
        tax: s.tax,
        kind: "invoice",
      });
    }
  }

  // Supplier credit notes reduce the input credit.
  for (const sup of Array.isArray(docdata.cdnr) ? docdata.cdnr : []) {
    for (const nt of Array.isArray(sup.nt) ? sup.nt : []) {
      const s = sumItems(nt.itms);
      rows.push({
        gstin: String(sup.ctin ?? "").toUpperCase(),
        party: String(sup.trdnm ?? ""),
        invoice_number: String(nt.nt_num ?? ""),
        invoice_date: isoFromDmy(nt.nt_dt),
        invoice_value: round2(num(nt.val)),
        taxable: -s.taxable,
        tax: -s.tax,
        kind: "credit_note",
      });
    }
  }

  return { period, rows: rows.filter((r) => r.invoice_number) };
}

/** Splits one CSV line, honouring quoted cells. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { out.push(cur); cur = ""; }
    else cur += c;
  }
  out.push(cur);
  return out;
}

/** Excel / CSV B2B table: finds the header row with the taxable value column. */
export function parseGstr2bCsv(text: string): ParsedGstr2b {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).map(splitCsvLine);
  const h = lines.findIndex((cells) => cells.some((c) => /taxable/i.test(c)));
  if (h < 0) throw new Error("This file has no B2B table. Upload the GSTR-2B JSON, or the B2B sheet from the GST portal.");
  const header = lines[h].map((c) => c.trim().toLowerCase());
  const find = (re: RegExp) => header.findIndex((c) => re.test(c));
  const cInv = find(/invoice\s*(no|number|num)/);
  const cDate = find(/invoice\s*date/);
  const cVal = find(/invoice\s*value/);
  const cTax = find(/taxable/);
  const cTaxes = [find(/integrated/), find(/central/), find(/state|ut tax|sgst/)].filter((i) => i >= 0);
  if (cInv < 0 || cTax < 0) throw new Error("The B2B table is missing the invoice number or taxable value columns.");

  const rows: ParsedGstr2bRow[] = [];
  for (const cells of lines.slice(h + 1)) {
    const gi = cells.findIndex((c) => GSTIN_RE.test(c.trim().toUpperCase()));
    if (gi < 0) continue;
    const invoice_number = (cells[cInv] ?? "").trim();
    if (!invoice_number) continue;
    const name = (cells[gi + 1] ?? "").trim();
    rows.push({
      gstin: cells[gi].trim().toUpperCase(),
      party: name && !/^[\d.,\s-]+$/.test(name) ? name : "",
      invoice_number,
      invoice_date: isoFromDmy(cells[cDate]),
      invoice_value: round2(num(cells[cVal])),
      taxable: round2(num(cells[cTax])),
      tax: round2(cTaxes.reduce((s, i) => s + num(cells[i]), 0)),
      kind: "invoice",
    });
  }
  return { period: null, rows };
}
