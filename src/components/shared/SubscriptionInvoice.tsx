import { useRef, useState } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Printer, Mail, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useCurrency } from "@/contexts/CurrencyContext";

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

const getPlanLabel = (planType: string) => {
  if (planType.startsWith("pro_")) return `Pro — ${planType.replace("pro_", "")} Months`;
  if (planType.startsWith("starter_")) return `Starter — ${planType.replace("starter_", "")} Months`;
  if (planType === "12_months") return "Starter — 12 Months";
  if (planType === "6_months") return "Starter — 6 Months";
  if (planType === "3_months") return "Starter — 3 Months";
  return planType;
};

const getTierLabel = (planType: string) => {
  if (planType.startsWith("pro_")) return "Pro";
  return "Starter";
};

const getDurationMonths = (planType: string): number => {
  const match = planType.match(/(\d+)/);
  return match ? parseInt(match[1]) : 0;
};

const printStyles = `
  body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; padding: 0; color: #1a1a1a; margin: 0; background: #fff; }
  .invoice-wrapper { max-width: 680px; margin: 0 auto; padding: 40px; }
  .invoice-header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 28px; }
  .brand-logo { height: 36px; margin-bottom: 10px; }
  .company-info { font-size: 11px; color: #6b7280; line-height: 1.6; }
  .invoice-title-block { text-align: right; }
  .invoice-title { font-size: 22px; font-weight: 700; color: #111827; letter-spacing: -0.5px; }
  .invoice-number { font-size: 13px; color: #6b7280; margin-top: 4px; }
  .invoice-number strong { color: #111827; font-weight: 600; }
  .invoice-date { font-size: 12px; color: #6b7280; margin-top: 2px; }
  .top-divider { border: none; border-top: 2px solid #111827; margin: 0 0 24px 0; }
  .info-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-bottom: 28px; }
  .info-block {}
  .info-label { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; margin-bottom: 4px; }
  .info-value { font-size: 13px; font-weight: 500; color: #111827; line-height: 1.4; }
  .status-badge { display: inline-block; padding: 3px 14px; border-radius: 20px; font-size: 11px; font-weight: 700; letter-spacing: 0.5px; }
  .status-paid { background: #dcfce7; color: #15803d; }
  .status-pending { background: #fef9c3; color: #a16207; }
  .status-free { background: #e0e7ff; color: #4338ca; }
  .section-divider { border: none; border-top: 1px solid #e5e7eb; margin: 0 0 20px 0; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 0; }
  thead th { text-align: left; font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; padding: 10px 0; border-bottom: 1px solid #e5e7eb; }
  thead th.amount-col { text-align: right; }
  tbody td { padding: 14px 0; font-size: 13px; color: #374151; border-bottom: 1px solid #f3f4f6; }
  tbody td.amount-col { text-align: right; font-weight: 600; color: #111827; }
  .item-desc { font-weight: 500; color: #111827; }
  .item-sub { font-size: 11px; color: #9ca3af; margin-top: 2px; }
  .totals-section { margin-top: 4px; border-top: 2px solid #111827; }
  .total-row { display: flex; justify-content: space-between; padding: 14px 0; }
  .total-label { font-size: 11px; color: #6b7280; text-transform: uppercase; letter-spacing: 0.5px; }
  .total-value { font-size: 13px; font-weight: 500; color: #374151; }
  .grand-total { border-top: 1px solid #e5e7eb; padding-top: 12px; }
  .grand-total .total-label { font-size: 14px; font-weight: 700; color: #111827; text-transform: none; }
  .grand-total .total-value { font-size: 18px; font-weight: 800; color: #111827; }
  .txn-section { margin-top: 24px; padding: 14px 16px; background: #f9fafb; border-radius: 8px; border: 1px solid #f3f4f6; }
  .txn-label { font-size: 10px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px; font-weight: 600; margin-bottom: 3px; }
  .txn-value { font-size: 13px; font-weight: 500; color: #111827; font-family: monospace; }
  .payment-method { margin-top: 8px; }
  .notes-section { margin-top: 28px; padding: 16px; background: #f0fdf4; border-radius: 8px; border: 1px solid #bbf7d0; }
  .notes-title { font-size: 11px; font-weight: 600; color: #15803d; margin-bottom: 6px; }
  .notes-text { font-size: 11px; color: #166534; line-height: 1.5; }
  .footer-section { margin-top: 32px; padding-top: 20px; border-top: 1px solid #e5e7eb; text-align: center; }
  .footer-text { font-size: 10px; color: #9ca3af; line-height: 1.6; }
  .footer-brand { font-size: 11px; color: #6b7280; font-weight: 600; margin-top: 8px; }
  @media print { body { padding: 0; } .invoice-wrapper { padding: 20px; } }
`;

const SubscriptionInvoice = ({ subscription, storeName, storeEmail, open, onOpenChange }: SubscriptionInvoiceProps) => {
  const printRef = useRef<HTMLDivElement>(null);
  const { formatPrice, currencySymbol } = useCurrency();
  const [sendingEmail, setSendingEmail] = useState(false);

  if (!subscription) return null;

  const invoiceNumber = `MFB-${subscription.id.slice(0, 8).toUpperCase()}`;
  const isPaid = subscription.payment_status === "completed" || subscription.payment_status === "paid";
  const isFreeTrial = subscription.amount === 0;
  const planLabel = getPlanLabel(subscription.plan_type);
  const tierLabel = getTierLabel(subscription.plan_type);
  const durationMonths = getDurationMonths(subscription.plan_type);
  const monthlyRate = durationMonths > 0 && !isFreeTrial ? Math.round(subscription.amount / durationMonths) : 0;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Invoice ${invoiceNumber}</title>
          <style>${printStyles}</style>
        </head>
        <body>
          <div class="invoice-wrapper">${content.innerHTML}</div>
          <script>
            var imgs = document.images;
            if (imgs.length > 0) {
              var loaded = 0;
              for (var i = 0; i < imgs.length; i++) {
                if (imgs[i].complete) { loaded++; } 
                else { imgs[i].onload = imgs[i].onerror = function() { loaded++; if (loaded >= imgs.length) { window.print(); window.close(); } }; }
              }
              if (loaded >= imgs.length) { window.print(); window.close(); }
            } else { window.print(); window.close(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleEmailInvoice = async () => {
    if (!storeEmail) {
      toast.error("No admin email found for this store");
      return;
    }
    const content = printRef.current;
    if (!content) return;

    setSendingEmail(true);
    try {
      const formatDate = (d: string) => format(new Date(d), "dd MMM yyyy");
      const invoiceHtml = `
        <div style="margin-bottom:28px; display:flex; justify-content:space-between; align-items:flex-start;">
          <div>
            <p style="font-weight:600; color:#374151; font-size:11px; margin:0;">MENUfy by Bisionn</p>
            <p style="font-size:11px; color:#6b7280; margin:2px 0;">Restaurant Management Platform</p>
            <p style="font-size:11px; color:#6b7280; margin:0;">support@bisionn.com</p>
          </div>
          <div style="text-align:right;">
            <p style="font-size:22px; font-weight:700; color:#111827; letter-spacing:-0.5px; margin:0;">INVOICE</p>
            <p style="font-size:13px; color:#6b7280; margin:4px 0 0;">No. <strong style="color:#111827;">${invoiceNumber}</strong></p>
            <p style="font-size:12px; color:#6b7280; margin:2px 0 0;">Date: ${format(new Date(subscription.created_at), "dd MMM yyyy")}</p>
          </div>
        </div>
        <hr style="border:none; border-top:2px solid #111827; margin:0 0 24px 0;">
        <div style="display:flex; gap:20px; margin-bottom:28px;">
          <div style="flex:1;">
            <p style="font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; margin:0 0 4px;">Bill To</p>
            <p style="font-size:13px; font-weight:500; color:#111827; margin:0;">${storeName}</p>
          </div>
          <div style="flex:1;">
            <p style="font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; margin:0 0 4px;">Plan Tier</p>
            <p style="font-size:13px; font-weight:500; color:#111827; margin:0;">${tierLabel}</p>
          </div>
          <div style="flex:1;">
            <p style="font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; margin:0 0 4px;">Status</p>
            <span style="display:inline-block; padding:3px 14px; border-radius:20px; font-size:11px; font-weight:700; ${isFreeTrial ? 'background:#e0e7ff; color:#4338ca;' : isPaid ? 'background:#dcfce7; color:#15803d;' : 'background:#fef9c3; color:#a16207;'}">${isFreeTrial ? "Free Trial" : isPaid ? "Paid" : subscription.payment_status}</span>
          </div>
        </div>
        <hr style="border:none; border-top:1px solid #e5e7eb; margin:0 0 20px 0;">
        <table style="width:100%; border-collapse:collapse;">
          <thead>
            <tr style="border-bottom:1px solid #e5e7eb;">
              <th style="text-align:left; font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; padding:10px 0;">Description</th>
              <th style="text-align:left; font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; padding:10px 0;">Period</th>
              <th style="text-align:center; font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; padding:10px 0;">Qty</th>
              <th style="text-align:right; font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; padding:10px 0;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #f3f4f6;">
              <td style="padding:14px 0; font-size:13px; color:#111827; font-weight:500;">${planLabel}${monthlyRate > 0 ? `<br/><span style="font-size:11px; color:#9ca3af;">${currencySymbol}${monthlyRate.toLocaleString("en-IN")}/month</span>` : ""}</td>
              <td style="padding:14px 0; font-size:12px; color:#6b7280;">${formatDate(subscription.start_date)}${subscription.end_date ? `<br/>to ${formatDate(subscription.end_date)}` : ""}</td>
              <td style="padding:14px 0; font-size:13px; color:#6b7280; text-align:center;">${durationMonths > 0 ? `${durationMonths} mo` : "—"}</td>
              <td style="padding:14px 0; font-size:13px; font-weight:600; color:#111827; text-align:right;">${isFreeTrial ? "Free" : `${currencySymbol}${subscription.amount.toLocaleString("en-IN")}`}</td>
            </tr>
          </tbody>
        </table>
        <div style="margin-top:4px; border-top:2px solid #111827;">
          ${!isFreeTrial ? `
            <div style="display:flex; justify-content:space-between; padding:10px 0;">
              <span style="font-size:11px; color:#6b7280; text-transform:uppercase; letter-spacing:0.5px;">Subtotal</span>
              <span style="font-size:13px; font-weight:500; color:#374151;">${currencySymbol}${subscription.amount.toLocaleString("en-IN")}</span>
            </div>
            <div style="display:flex; justify-content:space-between; padding:10px 0;">
              <span style="font-size:11px; color:#6b7280; text-transform:uppercase; letter-spacing:0.5px;">Tax (Inclusive)</span>
              <span style="font-size:13px; font-weight:500; color:#374151;">${currencySymbol}0</span>
            </div>
          ` : ""}
          <div style="display:flex; justify-content:space-between; padding:14px 0; border-top:1px solid #e5e7eb;">
            <span style="font-size:14px; font-weight:700; color:#111827;">Grand Total</span>
            <span style="font-size:18px; font-weight:800; color:#111827;">${isFreeTrial ? "Free" : `${currencySymbol}${subscription.amount.toLocaleString("en-IN")}`}</span>
          </div>
        </div>
        ${subscription.upi_transaction_id ? `
          <div style="margin-top:24px; padding:14px 16px; background:#f9fafb; border-radius:8px; border:1px solid #f3f4f6;">
            <p style="font-size:10px; color:#9ca3af; text-transform:uppercase; letter-spacing:1px; font-weight:600; margin:0 0 6px;">Payment Details</p>
            <div style="display:flex; justify-content:space-between; font-size:12px; margin-bottom:4px;">
              <span style="color:#6b7280;">Transaction ID</span>
              <span style="font-family:monospace; font-weight:500; color:#111827;">${subscription.upi_transaction_id}</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:12px;">
              <span style="color:#6b7280;">Payment Method</span>
              <span style="font-weight:500; color:#111827;">UPI</span>
            </div>
          </div>
        ` : ""}
        ${isPaid ? `
          <div style="margin-top:28px; padding:16px; background:#f0fdf4; border-radius:8px; border:1px solid #bbf7d0;">
            <p style="font-size:11px; font-weight:600; color:#15803d; margin:0 0 6px;">Thank You!</p>
            <p style="font-size:11px; color:#166534; line-height:1.5; margin:0;">Your subscription is active. Enjoy all the features of MENUfy ${tierLabel} plan. For any queries, reach out to us at support@bisionn.com.</p>
          </div>
        ` : ""}
        <div style="margin-top:32px; padding-top:20px; border-top:1px solid #e5e7eb; text-align:center;">
          <p style="font-size:10px; color:#9ca3af; line-height:1.6; margin:0;">This is a computer-generated invoice by MENUfy by Bisionn and does not require a signature.</p>
          <p style="font-size:11px; color:#6b7280; font-weight:600; margin:8px 0 0;">MENUfy by Bisionn — Restaurant Management Platform</p>
        </div>
      `;

      const { data, error } = await supabase.functions.invoke("send-notification-email", {
        body: {
          to: storeEmail,
          subject: `Subscription Invoice ${invoiceNumber} — MENUfy by Bisionn`,
          employeeName: storeName,
          type: "subscription_invoice",
          invoiceHtml,
        },
      });

      if (error) throw error;
      toast.success(`E-Bill sent to ${storeEmail}`);
    } catch (err: any) {
      console.error("Failed to send invoice email:", err);
      toast.error("Failed to send e-bill email");
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Subscription Invoice</span>
            <div className="flex items-center gap-1.5">
              {storeEmail && (
                <Button variant="outline" size="sm" onClick={handleEmailInvoice} disabled={sendingEmail} className="gap-1.5">
                  {sendingEmail ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
                  Email
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
                <Printer className="w-3.5 h-3.5" />
                Print
              </Button>
            </div>
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef}>
          {/* Header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "20px" }}>
            <div>
              <img src={menufyLogo} alt="MENUfy by Bisionn" style={{ height: "36px", marginBottom: "10px" }} />
              <div className="text-[11px] text-muted-foreground leading-relaxed">
                <p className="font-medium">MENUfy by Bisionn</p>
                <p>Restaurant Management Platform</p>
                <p>support@bisionn.com</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xl font-bold text-foreground tracking-tight">INVOICE</p>
              <p className="text-xs text-muted-foreground mt-1">
                No. <span className="font-semibold text-foreground">{invoiceNumber}</span>
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Date: {format(new Date(subscription.created_at), "dd MMM yyyy")}
              </p>
            </div>
          </div>

          {/* Top thick divider */}
          <div className="h-0.5 bg-foreground mb-5" />

          {/* Info Grid */}
          <div className="grid grid-cols-3 gap-4 mb-5">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mb-1">Bill To</p>
              <p className="text-sm font-medium text-foreground">{storeName}</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mb-1">Plan Tier</p>
              <p className="text-sm font-medium text-foreground">{tierLabel}</p>
            </div>
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mb-1">Status</p>
              <span className={`inline-block px-3 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${
                isFreeTrial ? "bg-indigo-500/15 text-indigo-600" :
                isPaid ? "bg-green-500/15 text-green-600" : "bg-yellow-500/15 text-yellow-600"
              }`}>
                {isFreeTrial ? "Free Trial" : isPaid ? "Paid" : subscription.payment_status}
              </span>
            </div>
          </div>

          <Separator className="mb-5" />

          {/* Line Items Table */}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-[10px] text-muted-foreground uppercase tracking-widest font-semibold py-2.5">Description</th>
                <th className="text-left text-[10px] text-muted-foreground uppercase tracking-widest font-semibold py-2.5">Period</th>
                <th className="text-center text-[10px] text-muted-foreground uppercase tracking-widest font-semibold py-2.5">Qty</th>
                <th className="text-right text-[10px] text-muted-foreground uppercase tracking-widest font-semibold py-2.5">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-3">
                  <p className="font-medium text-foreground">{planLabel}</p>
                  {monthlyRate > 0 && (
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {currencySymbol}{monthlyRate.toLocaleString("en-IN")}/month
                    </p>
                  )}
                </td>
                <td className="py-3 text-muted-foreground text-xs">
                  <p>{format(new Date(subscription.start_date), "dd MMM yyyy")}</p>
                  {subscription.end_date && (
                    <p>to {format(new Date(subscription.end_date), "dd MMM yyyy")}</p>
                  )}
                </td>
                <td className="py-3 text-center text-muted-foreground">
                  {durationMonths > 0 ? `${durationMonths} mo` : "—"}
                </td>
                <td className="py-3 text-right font-semibold text-foreground">
                  {isFreeTrial ? "Free" : `${currencySymbol}${subscription.amount.toLocaleString("en-IN")}`}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Totals */}
          <div className="mt-1 border-t-2 border-foreground/20">
            {!isFreeTrial && (
              <div className="flex justify-between py-2.5 text-sm text-muted-foreground">
                <span className="text-[11px] uppercase tracking-wide">Subtotal</span>
                <span className="font-medium text-foreground">{currencySymbol}{subscription.amount.toLocaleString("en-IN")}</span>
              </div>
            )}
            {!isFreeTrial && (
              <div className="flex justify-between py-2.5 text-sm text-muted-foreground">
                <span className="text-[11px] uppercase tracking-wide">Tax (Inclusive)</span>
                <span className="font-medium text-foreground">${currencySymbol}0</span>
              </div>
            )}
            <div className="flex justify-between py-3 border-t border-border">
              <span className="text-sm font-bold text-foreground">Grand Total</span>
              <span className="text-lg font-extrabold text-foreground">
                {isFreeTrial ? "Free" : `${currencySymbol}${subscription.amount.toLocaleString("en-IN")}`}
              </span>
            </div>
          </div>

          {/* Transaction Details */}
          {(subscription.upi_transaction_id || isPaid) && (
            <div className="mt-5 p-3.5 bg-muted/50 rounded-lg border border-border/50">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold mb-2">Payment Details</p>
              {subscription.upi_transaction_id && (
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground">Transaction ID</span>
                  <span className="font-mono font-medium text-foreground">{subscription.upi_transaction_id}</span>
                </div>
              )}
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Payment Method</span>
                <span className="font-medium text-foreground">{subscription.upi_transaction_id ? "UPI" : "Online"}</span>
              </div>
            </div>
          )}

          {/* Thank you note */}
          {isPaid && (
            <div className="mt-5 p-3.5 bg-green-500/5 rounded-lg border border-green-500/15">
              <p className="text-[11px] font-semibold text-green-700 dark:text-green-400 mb-1">Thank You!</p>
              <p className="text-[11px] text-green-600 dark:text-green-500 leading-relaxed">
                Your subscription is active. Enjoy all the features of MENUfy {tierLabel} plan. 
                For any queries, reach out to us at support@bisionn.com.
              </p>
            </div>
          )}

          {/* Footer */}
          <div className="mt-7 pt-4 border-t border-border text-center">
            <p className="text-[10px] text-muted-foreground leading-relaxed">
              This is a computer-generated invoice by MENUfy by Bisionn and does not require a signature.
            </p>
            <p className="text-[11px] text-muted-foreground font-semibold mt-2">
              MENUfy by Bisionn — Restaurant Management Platform
            </p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionInvoice;
