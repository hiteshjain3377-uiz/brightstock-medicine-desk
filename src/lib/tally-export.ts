/**
 * Tally XML import files for the Local plan: one file of ledger masters and one of vouchers.
 * Import the masters file first, then the vouchers file (Gateway > Import Data).
 *
 * Sign rule used by Tally: a debit entry has ISDEEMEDPOSITIVE = Yes and a negative AMOUNT;
 * a credit entry has ISDEEMEDPOSITIVE = No and a positive AMOUNT. Every voucher balances.
 */
import { round2 } from "@/lib/money";
import type { GstLine } from "@/lib/local-accounting";

export interface TallyInput {
  sales: GstLine[];
  creditNotes: GstLine[];
  purchases: GstLine[];
  debitNotes: GstLine[];
}

interface Voucher {
  date: string;
  doc: string;
  party: string;
  taxable: number;
  tax: number;
}

type Side = "debit" | "credit";

const esc = (v: string) =>
  v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const amt = (n: number) => round2(n).toFixed(2);
const tallyDate = (iso: string) => iso.replace(/-/g, "").slice(0, 8);

/** One voucher per bill / credit note / purchase bill / debit note (its lines are summed). */
function group(lines: GstLine[], fallbackParty: string): Voucher[] {
  const m = new Map<string, Voucher>();
  for (const l of lines) {
    const key = `${l.date}|${l.doc}`;
    const cur = m.get(key) ?? { date: l.date, doc: l.doc, party: l.party || fallbackParty, taxable: 0, tax: 0 };
    cur.taxable = round2(cur.taxable + Math.abs(l.taxable));
    cur.tax = round2(cur.tax + Math.abs(l.tax));
    m.set(key, cur);
  }
  return [...m.values()].filter((v) => v.taxable > 0 || v.tax > 0);
}

const entry = (name: string, value: number, side: Side, party = false): string => {
  const v = round2(value);
  if (Math.abs(v) < 0.005) return "";
  const debit = side === "debit";
  return `<ALLLEDGERENTRIES.LIST><LEDGERNAME>${esc(name)}</LEDGERNAME><ISDEEMEDPOSITIVE>${debit ? "Yes" : "No"}</ISDEEMEDPOSITIVE>${party ? "<ISPARTYLEDGER>Yes</ISPARTYLEDGER>" : ""}<AMOUNT>${amt(debit ? -v : v)}</AMOUNT></ALLLEDGERENTRIES.LIST>`;
};

/** CGST and SGST are split equally; SGST takes any paisa left over so the halves always add up. */
const gstEntries = (tax: number, cgstName: string, sgstName: string, side: Side): string[] => {
  const cgst = round2(tax / 2);
  return [entry(cgstName, cgst, side), entry(sgstName, round2(tax - cgst), side)];
};

function voucher(type: string, v: Voucher, entries: string[]): string {
  return `<TALLYMESSAGE xmlns:UDF="TallyUDF"><VOUCHER VCHTYPE="${type}" ACTION="Create" OBJVIEW="Accounting Voucher View"><DATE>${tallyDate(v.date)}</DATE><VOUCHERTYPENAME>${type}</VOUCHERTYPENAME><VOUCHERNUMBER>${esc(v.doc)}</VOUCHERNUMBER><PARTYLEDGERNAME>${esc(v.party)}</PARTYLEDGERNAME><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>${entries.join("")}</VOUCHER></TALLYMESSAGE>`;
}

const salesVoucher = (v: Voucher) => voucher("Sales", v, [
  entry(v.party, v.taxable + v.tax, "debit", true),
  entry("Sales", v.taxable, "credit"),
  ...gstEntries(v.tax, "Output CGST", "Output SGST", "credit"),
]);

const creditNoteVoucher = (v: Voucher) => voucher("Credit Note", v, [
  entry(v.party, v.taxable + v.tax, "credit", true),
  entry("Sales Returns", v.taxable, "debit"),
  ...gstEntries(v.tax, "Output CGST", "Output SGST", "debit"),
]);

const purchaseVoucher = (v: Voucher) => voucher("Purchase", v, [
  entry(v.party, v.taxable + v.tax, "credit", true),
  entry("Purchase", v.taxable, "debit"),
  ...gstEntries(v.tax, "Input CGST", "Input SGST", "debit"),
]);

const debitNoteVoucher = (v: Voucher) => voucher("Debit Note", v, [
  entry(v.party, v.taxable + v.tax, "debit", true),
  entry("Purchase Returns", v.taxable, "credit"),
  ...gstEntries(v.tax, "Input CGST", "Input SGST", "credit"),
]);

const master = (name: string, parent: string) =>
  `<TALLYMESSAGE xmlns:UDF="TallyUDF"><LEDGER NAME="${esc(name)}" ACTION="Create"><NAME.LIST><NAME>${esc(name)}</NAME></NAME.LIST><PARENT>${esc(parent)}</PARENT></LEDGER></TALLYMESSAGE>`;

const FIXED_LEDGERS: [string, string][] = [
  ["Sales", "Sales Accounts"],
  ["Sales Returns", "Sales Accounts"],
  ["Purchase", "Purchase Accounts"],
  ["Purchase Returns", "Purchase Accounts"],
  ["Output CGST", "Duties & Taxes"],
  ["Output SGST", "Duties & Taxes"],
  ["Input CGST", "Duties & Taxes"],
  ["Input SGST", "Duties & Taxes"],
];

const envelope = (report: string, body: string, company: string) =>
  `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>${report}</REPORTNAME><STATICVARIABLES><SVCURRENTCOMPANY>${esc(company)}</SVCURRENTCOMPANY></STATICVARIABLES></REQUESTDESC><REQUESTDATA>${body}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;

/** Builds the masters file (fixed GST ledgers and party ledgers) and the vouchers file. */
export function buildTallyFiles(input: TallyInput, company = ""): { ledgers: string; vouchers: string; count: number } {
  const sv = group(input.sales, "Walk-in customer");
  const cn = group(input.creditNotes, "Walk-in customer");
  const pu = group(input.purchases, "Vendor");
  const dn = group(input.debitNotes, "Vendor");

  const debtors = new Set<string>([...sv, ...cn].map((v) => v.party));
  const creditors = new Set<string>([...pu, ...dn].map((v) => v.party));

  const vouchers = [
    ...sv.map(salesVoucher),
    ...cn.map(creditNoteVoucher),
    ...pu.map(purchaseVoucher),
    ...dn.map(debitNoteVoucher),
  ].join("");

  const ledgerBody = [
    ...FIXED_LEDGERS.map(([name, parent]) => master(name, parent)),
    ...[...debtors].filter((n) => !creditors.has(n)).map((n) => master(n, "Sundry Debtors")),
    ...[...creditors].map((n) => master(n, "Sundry Creditors")),
  ].join("");

  return {
    ledgers: envelope("All Masters", ledgerBody, company),
    vouchers: envelope("Vouchers", vouchers, company),
    count: sv.length + cn.length + pu.length + dn.length,
  };
}

export function downloadTallyFile(fileName: string, xml: string): void {
  const url = URL.createObjectURL(new Blob([xml], { type: "application/xml;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
