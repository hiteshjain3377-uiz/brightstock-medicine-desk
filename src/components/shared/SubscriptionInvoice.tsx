import { useEffect, useRef, useState } from "react";
import SALEzyLogo from "@/assets/salezy-logo.png";
import bisionnLogo from "@/assets/bisionn-logo.png";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Mail, Loader2, Download } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { supabase as edgeClient } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface InvoiceSubscription {
  id: string;
  plan_type: string;
  amount: number;
  payment_status: string;
  start_date: string;
  end_date: string | null;
  created_at: string;
  upi_transaction_id: string | null;
}

interface SubscriptionInvoiceProps {
  subscription: InvoiceSubscription | null;
  storeName: string;
  storeEmail?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const ACCENT = "#e94e3c";
const FOOTER_BG = "#ddedfc";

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

const SubscriptionInvoice = ({ subscription, storeName, storeEmail, open, onOpenChange }: SubscriptionInvoiceProps) => {
  const printRef = useRef<HTMLDivElement>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [gstPercent, setGstPercent] = useState<number>(18);
  const [companyGstNumber, setCompanyGstNumber] = useState<string>("");

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("SALEzy_store_settings" as any)
        .select("subscription_gst_percent")
        .maybeSingle();
      if (active && data && (data as any).subscription_gst_percent != null) {
        setGstPercent(Number((data as any).subscription_gst_percent));
      }
    })();
    (async () => {
      try {
        const { data } = await supabase
          .from("SALEzy_head_admin_settings" as any)
          .select("company_gst_number")
          .maybeSingle();
        if (active && data && (data as any).company_gst_number) {
          setCompanyGstNumber(String((data as any).company_gst_number));
        }
      } catch {
        // column may not exist yet
      }
    })();
    return () => { active = false; };
  }, []);


  if (!subscription) return null;

  const isAddon = subscription.plan_type.startsWith("addon_");
  const invoiceNumber = `${isAddon ? "MFA" : "MFB"}-${subscription.id.slice(0, 8).toUpperCase()}`;
  const isPaid = subscription.payment_status === "completed" || subscription.payment_status === "paid";
  const isFreeTrial = subscription.amount === 0;
  const planLabel = getPlanLabel(subscription.plan_type);
  const tierLabel = getTierLabel(subscription.plan_type);
  // Duration from plan type; for add-ons (no number in plan_type) derive from start/end dates.
  const getDurationFromDates = (): number => {
    if (!subscription.end_date) return 0;
    const s = new Date(subscription.start_date);
    const e = new Date(subscription.end_date);
    const months = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24 * 30.44));
    return months > 0 ? months : 0;
  };
  const durationMonths = getDurationMonths(subscription.plan_type) || getDurationFromDates();
  // Stored amount is the BASE price (excluding GST). GST is added on top.
  const subtotal = subscription.amount;
  const gstAmount = isFreeTrial ? 0 : Math.round(subtotal * gstPercent) / 100;
  const grandTotal = isFreeTrial ? 0 : Math.round((subtotal + gstAmount) * 100) / 100;
  const monthlyRate = durationMonths > 0 && !isFreeTrial ? Math.round(subtotal / durationMonths) : 0;
  const dateStr = format(new Date(subscription.created_at), "dd MMM yyyy");
  const startStr = format(new Date(subscription.start_date), "dd MMM yyyy");
  const endStr = subscription.end_date ? format(new Date(subscription.end_date), "dd MMM yyyy") : "";
  const statusLabel = isFreeTrial ? "Free Trial" : isPaid ? "Paid" : subscription.payment_status;

  // Build a single, themed HTML string used for BOTH print + email so they always match. A4 sized.
  const buildInvoiceHtml = () => `
    <div style="width:210mm;min-height:297mm;margin:0 auto;background:#ffffff;box-shadow:0 20px 60px -20px rgba(0,0,0,0.18);font-family:'Segoe UI',system-ui,-apple-system,sans-serif;color:#1f2937;display:flex;flex-direction:column;box-sizing:border-box;">
      <!-- TOP / WHITE -->
      <div style="padding:18mm 18mm 12mm;flex:1;">
        <!-- Header -->
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14mm;">
          <div>
            <img src="${window.location.origin}${SALEzyLogo}" alt="SALEzy" style="height:72px;display:block;" onerror="this.style.display='none'" />
          </div>
          <div style="text-align:right;">
            <p style="font-size:42px;font-weight:800;letter-spacing:0.18em;color:#1f2937;text-transform:uppercase;margin:0 0 10px;line-height:1;">Invoice</p>
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9ca3af;margin:0 0 4px;">Invoice No</p>
            <p style="font-size:18px;font-weight:600;color:#111827;margin:0;">${invoiceNumber}</p>
            <p style="font-size:16px;color:#6b7280;margin:6px 0 0;">Date: <span style="color:#111827;font-weight:600;">${dateStr}</span></p>
          </div>
        </div>

        <!-- Bill To / From -->
        <div style="display:flex;justify-content:space-between;gap:32px;margin-bottom:14mm;">
          <div>
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9ca3af;margin:0 0 6px;">Bill To</p>
            <p style="font-size:20px;font-weight:700;color:#111827;margin:0 0 8px;">${storeName}</p>
            <div style="font-size:16px;color:#6b7280;letter-spacing:0.04em;line-height:1.7;">
              <div><span style="text-transform:uppercase;">Plan Tier: </span><span style="font-weight:600;color:#374151;">${tierLabel}</span></div>
              <div><span style="text-transform:uppercase;">Status: </span><span style="font-weight:700;color:${ACCENT};">${statusLabel}</span></div>
            </div>
          </div>
          <div style="text-align:right;">
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9ca3af;margin:0 0 6px;">From</p>
            <p style="font-size:18px;font-weight:700;color:#111827;margin:0;">SALEzy by Bisionn</p>
            <p style="font-size:16px;color:#6b7280;margin:4px 0 0;">Store Management Platform</p>
            <p style="font-size:16px;color:#6b7280;margin:2px 0 0;">support@bisionn.in</p>
            ${companyGstNumber ? `<p style="font-size:16px;color:#6b7280;margin:2px 0 0;"><span style="text-transform:uppercase;letter-spacing:0.08em;">GSTIN: </span><span style="font-weight:600;color:#374151;font-family:'Courier New',monospace;">${companyGstNumber}</span></p>` : ""}
          </div>
        </div>

        <!-- Items table -->
        <div>
          <div style="display:grid;grid-template-columns:6fr 3fr 1.5fr 1.5fr;font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9ca3af;padding-bottom:12px;border-bottom:1px solid #e5e7eb;">
            <div>Description</div>
            <div style="text-align:left;">Period</div>
            <div style="text-align:right;">Qty</div>
            <div style="text-align:right;">Amount</div>
          </div>
          <div style="display:grid;grid-template-columns:6fr 3fr 1.5fr 1.5fr;padding:18px 0;border-bottom:1px solid #f3f4f6;font-size:18px;align-items:center;">
            <div style="color:#111827;font-weight:600;">${planLabel}${monthlyRate > 0 ? `<div style="font-size:16px;color:#9ca3af;font-weight:400;margin-top:2px;">₹${monthlyRate.toLocaleString("en-IN")}/month</div>` : ""}</div>
            <div style="color:#6b7280;font-size:17px;">${startStr}${endStr ? `<div>to ${endStr}</div>` : ""}</div>
            <div style="text-align:right;color:#6b7280;">${durationMonths > 0 ? `${durationMonths} mo` : "—"}</div>
            <div style="text-align:right;font-weight:700;color:${ACCENT};">${isFreeTrial ? "Free" : `₹${subtotal.toLocaleString("en-IN")}`}</div>
          </div>

          <!-- Sub-totals -->
          <div style="margin-top:24px;margin-left:auto;max-width:320px;font-size:17px;color:#4b5563;">
            ${!isFreeTrial ? `
              <div style="display:flex;justify-content:space-between;padding:4px 0;">
                <span>Subtotal</span><span>₹${subtotal.toLocaleString("en-IN")}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:4px 0;">
                <span>GST (${gstPercent}%)</span><span>₹${gstAmount.toLocaleString("en-IN")}</span>
              </div>
              <div style="display:flex;justify-content:space-between;padding:8px 0 0;margin-top:6px;border-top:1px solid #e5e7eb;font-weight:700;color:#111827;font-size:18px;">
                <span>Grand Total</span><span style="color:${ACCENT};">₹${grandTotal.toLocaleString("en-IN")}</span>
              </div>
            ` : ""}
          </div>
        </div>
      </div>

      <p style="margin:auto 0 10px;padding:0 18mm;font-size:11px;line-height:1.5;color:#9ca3af;">
        All payments are strictly non-refundable and non-transferable. No refund, adjustment, or credit will be provided upon cancellation or discontinuation.
      </p>

      <!-- BOTTOM / RED-TINTED (sticks to bottom of A4) -->
      <div style="background:${FOOTER_BG};padding:14mm 18mm;margin-top:auto;width:210mm;">
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px;padding-bottom:22px;border-bottom:1px solid rgba(233,78,60,0.18);">
          <div>
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9b6b66;margin:0 0 8px;">Bill To</p>
            <p style="font-size:18px;font-weight:600;color:#1f2937;margin:0;">${storeName}</p>
            ${storeEmail ? `<p style="font-size:16px;color:#6b7280;margin:2px 0 0;">${storeEmail}</p>` : ""}
          </div>
          <div>
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9b6b66;margin:0 0 8px;">Payment</p>
            <p style="font-size:20px;font-weight:700;color:#1f2937;margin:0;text-transform:uppercase;">${subscription.upi_transaction_id ? "UPI" : "Online"}</p>
            ${subscription.upi_transaction_id ? `<p style="font-size:15px;color:#6b7280;margin:2px 0 0;font-family:monospace;">${subscription.upi_transaction_id}</p>` : ""}
          </div>
          <div style="text-align:right;">
            <p style="font-size:15px;letter-spacing:0.18em;text-transform:uppercase;color:#9b6b66;margin:0 0 8px;">Amount Paid</p>
            <p style="font-size:36px;font-weight:800;color:${ACCENT};margin:0;letter-spacing:-0.5px;">${isFreeTrial ? "Free" : `₹${grandTotal.toLocaleString("en-IN")}`}</p>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;padding-top:18px;font-size:16px;color:#6b7280;">
          <div style="display:flex;align-items:flex-start;gap:8px;">
            <span style="color:${ACCENT};font-size:19px;line-height:1.3;">♥</span>
            <div style="font-weight:600;color:#1f2937;line-height:1.35;">
              <div>Thank you</div>
              <div style="text-transform:uppercase;font-weight:800;">BLEU CAPITAL</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="text-align:right;">
              <p style="margin:0;color:#374151;font-weight:600;font-size:16px;">SALEzy by Bisionn</p>
              <p style="margin:2px 0 0;color:#9ca3af;font-size:15px;letter-spacing:0.06em;">Store Management Platform</p>
            </div>
            <img src="${window.location.origin}/bisionn-logo.png" alt="Bisionn" style="height:26px;display:block;" onerror="this.style.display='none'" />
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
      pdf.save(`Invoice-${invoiceNumber}.pdf`);
      toast.success("Invoice downloaded");
    } catch (err) {
      console.error("Failed to generate invoice PDF:", err);
      toast.error("Could not generate the PDF");
    } finally {
      holder.remove();
      setDownloading(false);
    }
  };

  const handleEmailInvoice = async () => {
    if (!storeEmail) {
      toast.error("No admin email found for this store");
      return;
    }
    setSendingEmail(true);
    try {
      const invoiceHtml = buildInvoiceHtml();
      const { error } = await edgeClient.functions.invoke("send-transactional-email", {
        body: {
          templateName: "subscription-invoice",
          recipientEmail: storeEmail,
          idempotencyKey: `sub-invoice-${subscription.id}-${Date.now()}`,
          templateData: {
            ownerName: storeName,
            storeName,
            invoiceNumber,
            invoiceHtml,
          },
        },
      });
      if (error) throw error;
      toast.success(`E-Invoice sent to ${storeEmail}`);
    } catch (err: any) {
      console.error("Failed to send invoice email:", err);
      toast.error("Failed to send e-invoice email");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-[900px] w-[95vw] max-h-[95vh] overflow-hidden p-0">
        <DialogHeader className="px-6 pt-5 pb-3">
          <DialogTitle className="flex items-center justify-between">
            <span>Subscription Invoice</span>
            <div className="flex items-center gap-1.5">
              <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                Print
              </Button>
              <Button variant="outline" size="sm" onClick={handleDownloadPdf} disabled={downloading} className="gap-1.5">
                {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Download
              </Button>
            </div>

          </DialogTitle>
        </DialogHeader>

        {/* On-screen preview — A4 sheet scaled down to fit dialog */}
        <div className="px-4 pb-4 bg-[#f3f2ed] overflow-auto" style={{ maxHeight: "calc(95vh - 70px)" }}>
          <div className="flex justify-center" style={{ height: `calc((297mm) * 0.62)` }}>
            <div
              style={{ transform: "scale(0.62)", transformOrigin: "top center" }}
            >
              <div
                ref={printRef}
                className="bg-white shadow-[0_20px_60px_-20px_rgba(0,0,0,0.18)] font-sans flex flex-col"
                style={{ width: "210mm", minHeight: "297mm" }}
              >
            {/* TOP / WHITE */}
            <div className="px-[18mm] pt-[18mm] pb-[12mm] flex-1">
              <div className="flex items-center justify-between mb-10">
                <div>
                  <img src={SALEzyLogo} alt="SALEzy" className="h-16" />
                </div>
                <div className="text-right">
                  <p className="text-[38px] font-extrabold tracking-[0.18em] uppercase text-neutral-800 leading-none mb-2">Invoice</p>
                  <p className="text-[15px] uppercase tracking-[0.18em] text-neutral-400 mb-1">Invoice No</p>
                  <p className="text-[18px] font-semibold text-neutral-900">{invoiceNumber}</p>
                  <p className="text-[16px] text-neutral-500 mt-1.5">
                    Date: <span className="text-neutral-900 font-semibold">{dateStr}</span>
                  </p>
                </div>
              </div>

              <div className="flex justify-between gap-8 mb-10">
                <div>
                  <p className="text-[19px] font-bold text-neutral-900 mb-2.5">{storeName}</p>
                  <div className="space-y-1 text-[16px] text-neutral-500 tracking-wide">
                    <div>
                      <span className="uppercase">Plan Tier: </span>
                      <span className="font-semibold text-neutral-700">{tierLabel}</span>
                    </div>
                    <div>
                      <span className="uppercase">Status: </span>
                      <span className="font-bold" style={{ color: ACCENT }}>{statusLabel}</span>
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[15px] uppercase tracking-[0.18em] text-neutral-400 mb-1.5">From</p>
                  <p className="text-[18px] font-bold text-neutral-900">SALEzy by Bisionn</p>
                  <p className="text-[16px] text-neutral-500 mt-1">Store Management Platform</p>
                  <p className="text-[16px] text-neutral-500">support@bisionn.in</p>
                  {companyGstNumber && (
                    <p className="text-[16px] text-neutral-500 mt-0.5">
                      <span className="uppercase tracking-wider">GSTIN: </span>
                      <span className="font-semibold text-neutral-700 font-mono">{companyGstNumber}</span>
                    </p>
                  )}
                </div>
              </div>

              <div>
                <div className="grid grid-cols-12 text-[15px] uppercase tracking-[0.18em] text-neutral-400 pb-3 border-b border-neutral-200">
                  <div className="col-span-6">Description</div>
                  <div className="col-span-3">Period</div>
                  <div className="col-span-1 text-right">Qty</div>
                  <div className="col-span-2 text-right">Amount</div>
                </div>
                <div className="grid grid-cols-12 py-4 text-[18px] items-center border-b border-neutral-100">
                  <div className="col-span-6 font-semibold text-neutral-900">
                    {planLabel}
                    {monthlyRate > 0 && (
                      <div className="text-[16px] text-neutral-400 font-normal mt-0.5">
                        ₹{monthlyRate.toLocaleString("en-IN")}/month
                      </div>
                    )}
                  </div>
                  <div className="col-span-3 text-[17px] text-neutral-500">
                    {startStr}
                    {endStr && <div>to {endStr}</div>}
                  </div>
                  <div className="col-span-1 text-right text-neutral-500">
                    {durationMonths > 0 ? `${durationMonths} mo` : "—"}
                  </div>
                  <div className="col-span-2 text-right font-bold" style={{ color: ACCENT }}>
                    {isFreeTrial ? "Free" : `₹${subtotal.toLocaleString("en-IN")}`}
                  </div>
                </div>

                {!isFreeTrial && (
                  <div className="mt-6 ml-auto max-w-[320px] space-y-1.5 text-[17px] text-neutral-600">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>₹{subtotal.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>GST ({gstPercent}%)</span>
                      <span>₹{gstAmount.toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between pt-2 mt-1.5 border-t border-neutral-200 font-bold text-neutral-900 text-[18px]">
                      <span>Grand Total</span>
                      <span style={{ color: ACCENT }}>₹{grandTotal.toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <p className="mt-auto mb-2.5 px-[18mm] text-[11px] leading-relaxed text-neutral-400">
              All payments are strictly non-refundable and non-transferable. No refund, adjustment, or credit will be provided upon cancellation or discontinuation.
            </p>

            {/* BOTTOM / RED-TINTED — sticks to bottom of A4 */}
            <div className="px-[18mm] py-[14mm] mt-auto w-[210mm]" style={{ backgroundColor: FOOTER_BG }}>
              <div
                className="grid grid-cols-3 gap-6 pb-[22px]"
                style={{ borderBottom: "1px solid rgba(233,78,60,0.18)" }}
              >
                <div>
                  <p className="text-[15px] uppercase tracking-[0.18em] mb-2" style={{ color: "#9b6b66" }}>Bill To</p>
                  <p className="text-[18px] font-semibold text-neutral-800">{storeName}</p>
                  {storeEmail && <p className="text-[16px] text-neutral-500 mt-0.5">{storeEmail}</p>}
                </div>
                <div>
                  <p className="text-[15px] uppercase tracking-[0.18em] mb-2" style={{ color: "#9b6b66" }}>Payment</p>
                  <p className="text-[20px] font-bold text-neutral-800 uppercase">
                    {subscription.upi_transaction_id ? "UPI" : "Online"}
                  </p>
                  {subscription.upi_transaction_id && (
                    <p className="text-[15px] text-neutral-500 font-mono mt-0.5">
                      {subscription.upi_transaction_id}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-[15px] uppercase tracking-[0.18em] mb-2" style={{ color: "#9b6b66" }}>Amount Paid</p>
                  <p className="text-[36px] font-extrabold tracking-tight" style={{ color: ACCENT }}>
                    {isFreeTrial ? "Free" : `₹${grandTotal.toLocaleString("en-IN")}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-[18px] text-[16px] text-neutral-500">
                <div className="flex items-start gap-2">
                  <span style={{ color: ACCENT }} className="leading-snug">♥</span>
                  <div className="font-semibold text-neutral-800 leading-snug">
                    <div>Thank you</div>
                    <div className="font-extrabold uppercase">BLEU CAPITAL</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-neutral-700 font-semibold text-[16px]">SALEzy by Bisionn</p>
                    <p className="text-neutral-400 text-[15px] tracking-wider">Store Management Platform</p>
                  </div>
                  <img src={bisionnLogo} alt="Bisionn" className="h-[26px]" />
                </div>
              </div>
            </div>
          </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionInvoice;
