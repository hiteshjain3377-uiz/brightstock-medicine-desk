import { useRef } from "react";
import menufyLogo from "@/assets/menufy-logo.png";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Printer } from "lucide-react";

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

const SubscriptionInvoice = ({ subscription, storeName, open, onOpenChange }: SubscriptionInvoiceProps) => {
  const printRef = useRef<HTMLDivElement>(null);

  if (!subscription) return null;

  const invoiceNumber = `MFB-${subscription.id.slice(0, 8).toUpperCase()}`;
  const isPaid = subscription.payment_status === "completed" || subscription.payment_status === "paid";
  const isFreeTrial = subscription.amount === 0;

  const handlePrint = () => {
    const content = printRef.current;
    if (!content) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Invoice ${invoiceNumber}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #1a1a1a; max-width: 700px; margin: 0 auto; }
            .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 32px; }
            .brand { font-size: 22px; font-weight: 700; }
            .invoice-title { font-size: 14px; color: #666; text-transform: uppercase; letter-spacing: 1px; }
            .invoice-num { font-size: 18px; font-weight: 600; }
            .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 32px; }
            .meta-label { font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 4px; }
            .meta-value { font-size: 14px; font-weight: 500; }
            .divider { border: none; border-top: 1px solid #e5e5e5; margin: 24px 0; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
            th { text-align: left; font-size: 11px; color: #888; text-transform: uppercase; letter-spacing: 0.5px; padding: 8px 0; border-bottom: 1px solid #e5e5e5; }
            td { padding: 12px 0; font-size: 14px; border-bottom: 1px solid #f0f0f0; }
            .amount-col { text-align: right; }
            .total-row td { font-weight: 700; font-size: 16px; border-bottom: none; border-top: 2px solid #1a1a1a; }
            .status { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 600; }
            .status-paid { background: #dcfce7; color: #16a34a; }
            .status-pending { background: #fef9c3; color: #ca8a04; }
            .footer { margin-top: 48px; text-align: center; font-size: 12px; color: #aaa; }
            @media print { body { padding: 20px; } }
          </style>
        </head>
        <body>
          ${content.innerHTML}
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card border-border max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>Subscription Invoice</span>
            <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5">
              <Printer className="w-3.5 h-3.5" />
              Print
            </Button>
          </DialogTitle>
        </DialogHeader>

        <div ref={printRef}>
          {/* Header */}
          <div className="header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <img src={menufyLogo} alt="MENUfy by Bisionn" style={{ height: "40px", marginBottom: "8px" }} />
              <p className="text-xs text-muted-foreground font-medium">From: MENUfy by Bisionn</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Date: {format(new Date(subscription.created_at), "dd MMM yyyy")}
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-foreground">Subscription Invoice</p>
              <p className="text-xs text-muted-foreground uppercase tracking-wide mt-1">Invoice No.</p>
              <p className="text-sm font-semibold text-foreground">{invoiceNumber}</p>
            </div>
          </div>

          <Separator className="my-4" />

          {/* Bill To & Plan Info */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wide mb-1">Bill To</p>
              <p className="font-medium text-foreground">{storeName}</p>
            </div>
            <div>
              <p className="text-[11px] text-muted-foreground uppercase tracking-wide mb-1">Status</p>
              <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${isPaid ? "bg-green-500/15 text-green-600" : "bg-yellow-500/15 text-yellow-600"}`}>
                {isPaid ? "Paid" : subscription.payment_status}
              </span>
            </div>
          </div>

          <Separator className="my-4" />

          {/* Line Items Table */}
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left text-[11px] text-muted-foreground uppercase tracking-wide py-2">Description</th>
                <th className="text-left text-[11px] text-muted-foreground uppercase tracking-wide py-2">Period</th>
                <th className="text-right text-[11px] text-muted-foreground uppercase tracking-wide py-2">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-border/50">
                <td className="py-3 text-foreground font-medium">{getPlanLabel(subscription.plan_type)}</td>
                <td className="py-3 text-muted-foreground">
                  {format(new Date(subscription.start_date), "dd MMM yyyy")}
                  {subscription.end_date && ` – ${format(new Date(subscription.end_date), "dd MMM yyyy")}`}
                </td>
                <td className="py-3 text-right text-foreground font-medium">
                  {isFreeTrial ? "Free" : `₹${subscription.amount.toLocaleString("en-IN")}`}
                </td>
              </tr>
              <tr>
                <td colSpan={2} className="py-3 text-right font-bold text-foreground border-t-2 border-foreground/20">Total</td>
                <td className="py-3 text-right font-bold text-foreground border-t-2 border-foreground/20">
                  {isFreeTrial ? "Free" : `₹${subscription.amount.toLocaleString("en-IN")}`}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Transaction ID */}
          {subscription.upi_transaction_id && (
            <div className="mt-2 text-xs text-muted-foreground">
              <span className="uppercase tracking-wide">Transaction ID:</span>{" "}
              <span className="font-medium text-foreground">{subscription.upi_transaction_id}</span>
            </div>
          )}

          {/* Footer */}
          <div className="mt-8 text-center text-[11px] text-muted-foreground">
            <p>This is a computer-generated invoice by MENUfy by Bisionn and does not require a signature.</p>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default SubscriptionInvoice;
