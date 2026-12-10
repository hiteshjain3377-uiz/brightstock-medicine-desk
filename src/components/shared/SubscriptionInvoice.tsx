import { SOFTWARE_PRIMARY_COLOR, SOFTWARE_SURFACE_COLOR } from "@/lib/brand";
import { useEffect, useRef, useState } from "react";
import { SOFTWARE_LOGO_URL as SALEzyLogo } from "@/lib/brand";
import bisionnLogo from "@/assets/bisionn-logo.png";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Loader2, Download } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { subscriptionInvoiceTax } from "@/lib/subscription-invoice-tax";
import { saveNativeExport } from "@/lib/native-export";

export interface InvoiceSubscription {
  id: string;
  plan_type: string;
  amount: number;
  payment_status: string;
  start_date: string;
  end_date: string | null;
  created_at: string;
  upi_transaction_id: string | null;
  // Frozen copy of the company / tax details that applied when the invoice was issued.
  invoice_snapshot?: InvoiceSnapshot | null;
}

export interface InvoiceSnapshot {
  seller: {
    name: string;
    tagline: string;
    address: string;
    city?: string;
    country?: string;
    pincode?: string;
    email: string;
    gstin: string;
    state: string;
  };
  buyer: {
    name: string;
    email: string;
    gstin: string;
    address: string;
    city?: string;
    state?: string;
    country?: string;
    pincode?: string;
  };
  sacCode: string;
  gstPercent: number;
  taxType: "cgst_sgst" | "igst" | "none";
  issuedAt: string;
}

interface SubscriptionInvoiceProps {
  subscription: InvoiceSubscription | null;
  storeName: string;
  storeEmail?: string;
  storeId?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const A4_PX = 794; // 210mm at 96dpi
const A4_HEIGHT_PX = 1123; // 297mm at 96dpi
const ACCENT = SOFTWARE_PRIMARY_COLOR;
const FOOTER_BG = SOFTWARE_SURFACE_COLOR;

const DEFAULT_SELLER = {
  name: "MEDIco Local by Bisionn",
  tagline: "Pharmacy Management Platform",
  address: "",
  city: "",
  country: "",
  pincode: "",
  email: "support@bisionn.in",
  gstin: "",
  state: "",
};

const ADDON_LABELS: Record<string, string> = {
  whatsapp_bill: "WhatsApp Bill Sharing",
  loyalty_card: "Loyalty Card",
  e_invoice: "E-Invoice Sharing",
};

const getPlanLabel = (planType: string) => {
  if (planType.startsWith("addon_")) {
    const key = planType.replace("addon_", "");
    return `${ADDON_LABELS[key] || key} (Add-on)`;
  }
  if (planType.startsWith("pro_")) return `Pro — ${planType.replace("pro_", "")} Months`;
  if (planType.startsWith("starter_")) return `Starter — ${planType.replace("starter_", "")} Months`;
  if (planType === "12_months") return "Starter — 12 Months";
  if (planType === "6_months") return "Starter — 6 Months";
  if (planType === "3_months") return "Starter — 3 Months";
  return planType;
};

const getTierLabel = (planType: string) => {
  if (planType.startsWith("addon_")) return "Add-on";
  if (planType.startsWith("pro_")) return "Pro";
  return "Starter";
};

const getDurationMonths = (planType: string): number => {
  const match = planType.match(/(\d+)/);
  return match ? parseInt(match[1]) : 0;
};

const money = (n: number) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

const escapeHtml = (s: string) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] as string));

const SubscriptionInvoice = ({
  subscription,
  storeName,
  storeEmail,
  storeId,
  open,
  onOpenChange,
}: SubscriptionInvoiceProps) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [snapshot, setSnapshot] = useState<InvoiceSnapshot | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);

  const previewBoxRef = useRef<HTMLDivElement | null>(null);
  const [previewScale, setPreviewScale] = useState(0.62);

  useEffect(() => {
    if (!open || loadingDetails) return;
    const el = previewBoxRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth - 16;
      if (w > 0) setPreviewScale(Math.min(1, Math.max(0.2, w / A4_PX)));
    };
    update();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener("resize", update);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [open, loadingDetails]);

  const subscriptionId = subscription?.id;
  const isAddonSub = !!subscription?.plan_type?.startsWith("addon_");
  const storedSnapshot = subscription?.invoice_snapshot ?? null;

  useEffect(() => {
    if (!open || !subscriptionId) return;

    setLoadingDetails(true);
    setSnapshot(storedSnapshot?.seller ? storedSnapshot : null);

    let active = true;
    (async () => {
      const safe = async (run: () => Promise<{ data: unknown }>) => {
        try {
          return await run();
        } catch {
          return { data: null };
        }
      };

      const [settingsRes, storeRes] = await Promise.all([
        safe(async () =>
          supabase
            .from("medico_head_admin_settings" as any)
            .select(
              "company_name, company_address, company_city, company_country, company_pincode, company_email, company_gst_number, company_state, gst_tax_type, invoice_sac_code, subscription_gst_percent"
            )
            .maybeSingle()
        ),
        safe(async () =>
          storeId
            ? supabase
                .from("medico_stores" as any)
                .select(
                  "name, email, address, address_city, address_state, address_country, address_pincode, gst_number"
                )
                .eq("id", storeId)
                .maybeSingle()
            : { data: null }
        ),
      ]);

      const s = (settingsRes as any)?.data ?? {};
      let store = (storeRes as any)?.data ?? {};

      // Fallback for hosts that do not have the address breakdown columns yet.
      if (!store?.name && storeId) {
        const basic = await safe(async () =>
          supabase.from("medico_stores" as any).select("name, email, address, gst_number").eq("id", storeId).maybeSingle()
        );
        store = (basic as any)?.data ?? store;
      }

      const frozenSeller = storedSnapshot?.seller;
      const frozenBuyer = storedSnapshot?.buyer;
      const tax = subscriptionInvoiceTax({
        state: store.address_state || frozenBuyer?.state,
        country: store.address_country || frozenBuyer?.country,
        fallbackGstPercent: Number(storedSnapshot?.gstPercent ?? s.subscription_gst_percent ?? 18),
        fallbackTaxType: storedSnapshot?.taxType ?? ((s.gst_tax_type as InvoiceSnapshot["taxType"]) || "cgst_sgst"),
      });

      const built: InvoiceSnapshot = {
        // Retain seller details; determine Indian software GST from the registered buyer state.
        seller: frozenSeller ?? {
          name: s.company_name || DEFAULT_SELLER.name,
          tagline: DEFAULT_SELLER.tagline,
          address: s.company_address || "",
          city: s.company_city || "",
          country: s.company_country || "",
          pincode: s.company_pincode || "",
          email: s.company_email || DEFAULT_SELLER.email,
          gstin: s.company_gst_number || "",
          state: s.company_state || "",
        },
        // Buyer details always reflect the store's current registered address / GSTIN,
        // falling back to whatever was frozen if the live lookup returns nothing.
        buyer: {
          name: store.name || frozenBuyer?.name || storeName,
          email: store.email || frozenBuyer?.email || storeEmail || "",
          gstin: store.gst_number || frozenBuyer?.gstin || "",
          address: store.address || frozenBuyer?.address || "",
          city: store.address_city || frozenBuyer?.city || "",
          state: store.address_state || frozenBuyer?.state || "",
          country: store.address_country || frozenBuyer?.country || "",
          pincode: store.address_pincode || frozenBuyer?.pincode || "",
        },
        sacCode: storedSnapshot?.sacCode || s.invoice_sac_code || "998315",
        gstPercent: tax.gstPercent,
        taxType: tax.taxType,
        issuedAt: storedSnapshot?.issuedAt || new Date().toISOString(),
      };

      if (!active) return;
      setSnapshot(built);
      setLoadingDetails(false);

      // Freeze the details onto the record so future views never drift.
      try {
        await supabase
          .from((isAddonSub ? "medico_store_addon_subscriptions" : "medico_store_subscriptions") as any)
          .update({ invoice_snapshot: built } as any)
          .eq("id", subscriptionId);
      } catch {
        // column may not exist yet on the host — invoice still renders live details
      }
    })();

    return () => {
      active = false;
    };
  }, [open, subscriptionId, storedSnapshot, storeId, storeName, storeEmail, isAddonSub]);

  if (!subscription) return null;

  const seller = snapshot?.seller ?? DEFAULT_SELLER;
  const buyer = snapshot?.buyer ?? {
    name: storeName,
    email: storeEmail || "",
    gstin: "",
    address: "",
  };
  const sacCode = snapshot?.sacCode ?? "998315";
  const gstPercent = snapshot?.gstPercent ?? 18;
  const taxType = snapshot?.taxType ?? "cgst_sgst";

  const isAddon = subscription.plan_type.startsWith("addon_");
  const invoiceNumber = `${isAddon ? "MFA" : "MFB"}-${subscription.id.slice(0, 8).toUpperCase()}`;
  const isPaid = subscription.payment_status === "completed" || subscription.payment_status === "paid";
  const isFreeTrial = subscription.amount === 0;
  const planLabel = getPlanLabel(subscription.plan_type);
  const tierLabel = getTierLabel(subscription.plan_type);

  // Location, city, state — normal weight; country below in bold uppercase.
  const sellerAddressLine = [seller.address, seller.city, seller.state]
    .map((p) => (p || "").trim())
    .filter(Boolean)
    .join(", ");
  const sellerCountry = (seller.country || "").trim().toUpperCase();
  const sellerPin = (seller.pincode || "").trim();

  // Buyer (store) address — same breakdown: location, city, state normal;
  // country below in bold uppercase; PIN last.
  const buyerAddressLine = [buyer.address, (buyer as any).city, (buyer as any).state]
    .map((p) => (p || "").replace(/\s*\n\s*/g, ", ").trim())
    .filter(Boolean)
    .join(", ");
  const buyerCountry = ((buyer as any).country || "").trim().toUpperCase();
  const buyerPin = ((buyer as any).pincode || "").trim();

  // Duration from plan type; for add-ons (no number in plan_type) derive from start/end dates.
  const getDurationFromDates = (): number => {
    if (!subscription.end_date) return 0;
    const s = new Date(subscription.start_date);
    const e = new Date(subscription.end_date);
    const months = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    return months > 0 ? months : 0;
  };
  const durationMonths = getDurationMonths(subscription.plan_type) || getDurationFromDates();
  const durationLabel = durationMonths > 0 ? `${durationMonths} ${durationMonths === 1 ? "Month" : "Months"}` : "";

  // Stored amount is the taxable (pre-GST) value. Tax is added on top.
  const subtotal = round2(subscription.amount);
  const effectiveRate = isFreeTrial || taxType === "none" ? 0 : gstPercent;
  const gstAmount = round2((subtotal * effectiveRate) / 100);
  const halfRate = round2(effectiveRate / 2);
  const halfAmount = round2(gstAmount / 2);
  const grandTotal = isFreeTrial ? 0 : round2(subtotal + gstAmount);
  const amountPaid = isPaid ? grandTotal : 0;
  const balanceDue = round2(grandTotal - amountPaid);

  const dateStr = format(new Date(subscription.created_at), "dd MMM yyyy");
  const startStr = format(new Date(subscription.start_date), "dd MMM yyyy");
  const endStr = subscription.end_date ? format(new Date(subscription.end_date), "dd MMM yyyy") : "";
  const statusLabel = isFreeTrial ? "Free Trial" : isPaid ? "Paid" : subscription.payment_status;
  const paymentMethod = subscription.upi_transaction_id ? "UPI" : "Online";

  const taxRows: Array<{ label: string; value: number }> =
    isFreeTrial || effectiveRate === 0
      ? []
      : taxType === "igst"
        ? [{ label: `IGST (${effectiveRate}%)`, value: gstAmount }]
        : [
            { label: `CGST (${halfRate}%)`, value: halfAmount },
            { label: `SGST (${halfRate}%)`, value: round2(gstAmount - halfAmount) },
          ];

  // One themed HTML string used for print, PDF and preview so they always match. A4 sized.
  const buildInvoiceHtml = () => `
    <div style="width:210mm;min-height:297mm;margin:0 auto;background:#ffffff;box-shadow:0 20px 60px -20px rgba(0,0,0,0.18);font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:#1f2937;display:flex;flex-direction:column;box-sizing:border-box;">
      <div style="padding:16mm 16mm 10mm;flex:1;">
        <!-- Header -->
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10mm;">
          <div>
            <img src="${new URL(SALEzyLogo, window.location.origin).href}" alt="${escapeHtml(seller.name)}" style="height:64px;display:block;" onerror="this.style.display='none'" />
          </div>
          <div style="text-align:right;">
            <p style="font-size:36px;font-weight:800;letter-spacing:0.18em;color:#1f2937;text-transform:uppercase;margin:0 0 6px;line-height:1;">Invoice</p>
            <p style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:${ACCENT};margin:0 0 10px;">Original for Recipient</p>
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#9ca3af;margin:0 0 2px;">Invoice No</p>
            <p style="font-size:17px;font-weight:600;color:#111827;margin:0;">${invoiceNumber}</p>
            <p style="font-size:15px;color:#6b7280;margin:6px 0 0;">Date: <span style="color:#111827;font-weight:600;">${dateStr}</span></p>
          </div>
        </div>

        <!-- Bill To / From -->
        <div style="display:flex;justify-content:space-between;gap:28px;margin-bottom:10mm;">
          <div style="max-width:88mm;">
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#9ca3af;margin:0 0 6px;">Bill To</p>
            <p style="font-size:18px;font-weight:700;color:#111827;margin:0 0 4px;">${escapeHtml(buyer.name)}</p>
            ${buyer.email ? `<p style="font-size:15px;color:#374151;margin:0 0 2px;">${escapeHtml(buyer.email)}</p>` : ""}
            ${buyerAddressLine ? `<p style="font-size:14px;font-weight:400;color:#374151;margin:0 0 2px;line-height:1.5;">${escapeHtml(buyerAddressLine)}</p>` : ""}
            ${buyerCountry ? `<p style="font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#374151;margin:0 0 2px;line-height:1.5;">${escapeHtml(buyerCountry)}</p>` : ""}
            ${buyerPin ? `<p style="font-size:14px;color:#6b7280;margin:0 0 2px;">PIN: ${escapeHtml(buyerPin)}</p>` : ""}
            ${buyer.gstin ? `<p style="font-size:14px;color:#6b7280;margin:2px 0 0;"><span style="text-transform:uppercase;letter-spacing:0.08em;">GSTIN: </span><span style="font-weight:600;color:#374151;font-family:'Courier New',monospace;">${escapeHtml(buyer.gstin)}</span></p>` : ""}
            <div style="font-size:14px;color:#6b7280;line-height:1.7;margin-top:6px;">
              <div><span style="text-transform:uppercase;">Plan Tier: </span><span style="font-weight:600;color:#374151;">${tierLabel}</span></div>
              <div><span style="text-transform:uppercase;">Status: </span><span style="font-weight:700;color:${ACCENT};">${escapeHtml(statusLabel)}</span></div>
            </div>
          </div>
          <div style="text-align:right;max-width:88mm;">
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#9ca3af;margin:0 0 6px;">From</p>
            <p style="font-size:17px;font-weight:700;color:#111827;margin:0;">${escapeHtml(seller.name)}</p>
            <p style="font-size:14px;color:#6b7280;margin:3px 0 0;">${escapeHtml(seller.tagline)}</p>
            ${sellerAddressLine ? `<p style="font-size:13px;font-weight:400;color:#374151;margin:4px 0 0;line-height:1.5;">${escapeHtml(sellerAddressLine)}</p>` : ""}
            ${sellerCountry ? `<p style="font-size:13px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:#374151;margin:2px 0 0;line-height:1.5;">${escapeHtml(sellerCountry)}</p>` : ""}
            ${sellerPin ? `<p style="font-size:14px;color:#6b7280;margin:2px 0 0;">PIN: ${escapeHtml(sellerPin)}</p>` : ""}
            ${seller.email ? `<p style="font-size:14px;color:#6b7280;margin:2px 0 0;">${escapeHtml(seller.email)}</p>` : ""}
            ${seller.gstin ? `<p style="font-size:14px;color:#6b7280;margin:2px 0 0;"><span style="text-transform:uppercase;letter-spacing:0.08em;">GSTIN: </span><span style="font-weight:600;color:#374151;font-family:'Courier New',monospace;">${escapeHtml(seller.gstin)}</span></p>` : ""}
          </div>
        </div>

        <!-- Items table -->
        <div>
          <div style="display:grid;grid-template-columns:6fr 3fr 1.6fr 2fr;font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#9ca3af;padding-bottom:10px;border-bottom:1px solid #e5e7eb;">
            <div>Description</div>
            <div>Billing Period</div>
            <div style="text-align:right;">Qty</div>
            <div style="text-align:right;">Amount</div>
          </div>
          <div style="display:grid;grid-template-columns:6fr 3fr 1.6fr 2fr;padding:14px 0;border-bottom:1px solid #f3f4f6;font-size:16px;align-items:flex-start;">
            <div style="color:#111827;font-weight:600;">
              ${escapeHtml(planLabel)}
              <div style="font-size:13px;color:#9ca3af;font-weight:400;margin-top:3px;">SAC: ${escapeHtml(sacCode)}</div>
              ${durationLabel ? `<div style="font-size:13px;color:#9ca3af;font-weight:400;">Subscription duration: ${durationLabel}</div>` : ""}
            </div>
            <div style="color:#6b7280;font-size:15px;">${startStr}${endStr ? `<div>to ${endStr}</div>` : ""}</div>
            <div style="text-align:right;color:#6b7280;">1</div>
            <div style="text-align:right;font-weight:700;color:${ACCENT};">${isFreeTrial ? "Free" : money(subtotal)}</div>
          </div>

          <!-- Totals -->
          <div style="margin-top:20px;margin-left:auto;max-width:330px;font-size:15px;color:#4b5563;">
            ${
              !isFreeTrial
                ? `
              <div style="display:flex;justify-content:space-between;padding:4px 0;">
                <span>Taxable Value</span><span>${money(subtotal)}</span>
              </div>
              ${taxRows
                .map(
                  (r) =>
                    `<div style="display:flex;justify-content:space-between;padding:4px 0;"><span>${escapeHtml(r.label)}</span><span>${money(r.value)}</span></div>`
                )
                .join("")}
              <div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:6px;border-top:1px solid #e5e7eb;font-weight:700;color:#111827;font-size:17px;">
                <span>Grand Total</span><span style="color:${ACCENT};">${money(grandTotal)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:6px 0 0;font-size:15px;">
                <span>Amount Paid</span><span style="font-weight:600;color:#111827;">${money(amountPaid)}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:2px 0 0;font-size:15px;">
                <span>Balance Due</span><span style="font-weight:600;color:#111827;">${money(balanceDue)}</span>
              </div>
            `
                : ""
            }
          </div>
        </div>
      </div>

      <p style="margin:auto 0 10px;padding:0 16mm;font-size:11px;line-height:1.5;color:#9ca3af;">
        All payments are strictly non-refundable and non-transferable. No refund, adjustment, or credit will be provided upon cancellation or discontinuation. This is a computer-generated invoice and does not require a signature.
      </p>

      <!-- Footer band -->
      <div style="background:${FOOTER_BG};padding:12mm 16mm;margin-top:auto;">
        <div style="display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:20px;padding-bottom:18px;border-bottom:1px solid rgba(0,58,119,0.18);">
          <div>
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#5b7ea6;margin:0 0 8px;">Bill To</p>
            <p style="font-size:16px;font-weight:600;color:#1f2937;margin:0;">${escapeHtml(buyer.email || buyer.name)}</p>
            ${buyer.email ? `<p style="font-size:14px;color:#6b7280;margin:2px 0 0;">${escapeHtml(buyer.name)}</p>` : ""}
          </div>
          <div>
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#5b7ea6;margin:0 0 8px;">Payment</p>
            <p style="font-size:18px;font-weight:700;color:#1f2937;margin:0;text-transform:uppercase;">${paymentMethod}</p>
            <p style="font-size:14px;color:#6b7280;margin:2px 0 0;">Status: <span style="font-weight:700;color:${ACCENT};">${escapeHtml(statusLabel)}</span></p>
            ${subscription.upi_transaction_id ? `<p style="font-size:13px;color:#6b7280;margin:2px 0 0;font-family:monospace;">${escapeHtml(subscription.upi_transaction_id)}</p>` : ""}
          </div>
          <div style="text-align:right;">
            <p style="font-size:13px;letter-spacing:0.16em;text-transform:uppercase;color:#5b7ea6;margin:0 0 8px;">Amount Paid</p>
            <p style="font-size:32px;font-weight:800;color:${ACCENT};margin:0;letter-spacing:-0.5px;">${isFreeTrial ? "Free" : money(amountPaid)}</p>
            <p style="font-size:13px;color:#6b7280;margin:4px 0 0;">Balance Due: <span style="font-weight:600;color:#1f2937;">${money(balanceDue)}</span></p>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:16px;font-size:15px;color:#6b7280;">
          <div style="display:flex;align-items:flex-start;gap:8px;">
            <span style="color:${ACCENT};font-size:18px;line-height:1.3;">♥</span>
            <div style="font-weight:600;color:#1f2937;line-height:1.35;">
              <div>Thank you</div>
              <div style="text-transform:uppercase;font-weight:800;">BLEU CAPITAL</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="text-align:right;">
              <p style="margin:0;color:#374151;font-weight:600;font-size:15px;">${escapeHtml(seller.name)}</p>
              <p style="margin:2px 0 0;color:#9ca3af;font-size:14px;letter-spacing:0.06em;">${escapeHtml(seller.tagline)}</p>
            </div>
            <img src="${new URL(bisionnLogo, window.location.origin).href}" alt="Bisionn" style="height:26px;display:block;" onerror="this.style.display='none'" />
          </div>
        </div>
      </div>
    </div>
  `;

  const handlePrint = async () => {
    const { printHtmlDocument } = await import("@/lib/print-html");
    const fullHtml = `<html>
      <head>
        <title>Invoice ${invoiceNumber}</title>
        <style>
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; color-adjust: exact !important; box-sizing: border-box; }
          html, body { margin:0; padding:0; background:#f3f2ed; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          body { padding:24px; }
          @media print {
            html, body { padding:0 !important; margin:0 !important; background:#ffffff; width: 210mm; }
            @page { size: A4; margin: 0; }
            div[style*="210mm"] { box-shadow:none !important; margin:0 !important; }
          }
        </style>
      </head>
      <body>${buildInvoiceHtml()}</body>
    </html>`;
    printHtmlDocument(fullHtml);
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    const holder = document.createElement("div");
    holder.style.position = "fixed";
    holder.style.left = "-10000px";
    holder.style.top = "0";
    holder.style.background = "#ffffff";
    holder.innerHTML = buildInvoiceHtml();
    document.body.appendChild(holder);
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      const sheet = holder.firstElementChild as HTMLElement;
      await Promise.all(
        Array.from(holder.querySelectorAll("img")).map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise((res) => {
                img.onload = () => res(null);
                img.onerror = () => res(null);
              })
        )
      );
      const canvas = await html2canvas(sheet, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.95), "JPEG", 0, 0, pageWidth, Math.min(imgHeight, pageHeight));
      const fileName = `Invoice-${invoiceNumber}.pdf`;
      const nativeRes = await saveNativeExport(fileName, new Uint8Array(pdf.output("arraybuffer")));
      if (nativeRes.handled) {
        if (nativeRes.savedPath) {
          toast.success(`Invoice saved to ${nativeRes.savedPath}`, { duration: 8000 });
        } else {
          toast.info("Save cancelled. The invoice was not saved.");
        }
      } else {
        pdf.save(fileName);
        toast.success("Invoice downloaded");
      }
    } catch (err) {
      console.error("Failed to generate invoice PDF:", err);
      const reason = err instanceof Error ? err.message : typeof err === "string" ? err : "";
      toast.error(reason ? `Could not save the invoice: ${reason}` : "Could not generate the PDF");
    } finally {
      holder.remove();
      setDownloading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-[900px] w-[95vw] max-h-[95dvh] overflow-hidden p-0">
        <DialogHeader className="px-4 sm:px-6 pt-5 pb-3">
          <DialogTitle className="flex flex-wrap items-center justify-between gap-2">
            <span>Subscription Invoice</span>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={handlePrint} disabled={loadingDetails} className="gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                Print
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={downloading || loadingDetails} className="gap-1.5">
                {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Download
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        {loadingDetails ? (
          <div className="flex justify-center py-16" role="status" aria-label="Loading invoice">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
        <>
        {/* On-screen preview — the exact same A4 markup used for print / PDF, scaled to fit. */}
        <div
          ref={previewBoxRef}
          className="px-2 sm:px-4 pb-4 bg-[#f3f2ed] overflow-y-auto overflow-x-hidden w-full max-w-full"
          style={{ maxHeight: "calc(95vh - 70px)" }}
        >
          <div className="mx-auto" style={{ width: A4_PX * previewScale, height: A4_HEIGHT_PX * previewScale, maxWidth: "100%" }}>
            <div style={{ width: A4_PX, transform: `scale(${previewScale})`, transformOrigin: "top left" }}>
              <div ref={printRef} dangerouslySetInnerHTML={{ __html: buildInvoiceHtml() }} />
            </div>
          </div>
        </div>
        </>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionInvoice;
