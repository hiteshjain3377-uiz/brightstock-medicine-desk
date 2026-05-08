import { forwardRef } from "react";

interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number | null;
  totalPrice: number | null;
  variant?: string;
}

interface ReceiptData {
  orderNumber: string;
  orderType: string;
  date: Date;
  items: ReceiptItem[];
  subtotal: number | null;
  gstAmount: number | null;
  gstPercent: number | null;
  packingCharge: number | null;
  milestoneDiscount: number | null;
  milestonePercent: number | null;
  promoDiscount: number | null;
  promoCode?: string | null;
  membershipDiscount?: number | null;
  membershipPercent?: number | null;
  membershipLabel?: string | null;
  total: number | null;
  paymentMethod: string;
  customerName?: string;
  customerPhone?: string;
  tableNumber?: string;
}

interface StoreInfo {
  name: string;
  tagline?: string | null;
  address?: string | null;
  phone?: string | null;
  gstNumber?: string | null;
  upiId?: string | null;
  upiName?: string | null;
  logoUrl?: string | null;
}

interface PrintableReceiptProps {
  receipt: ReceiptData;
  store: StoreInfo;
  currencySymbol?: string;
}

export const PrintableReceipt = forwardRef<HTMLDivElement, PrintableReceiptProps>(
  ({ receipt, store, currencySymbol = "₹" }, ref) => {
    // Safely coerce any incoming numeric value (null/undefined/NaN/strings from old DB rows) to a finite number.
    const n = (v: unknown): number => {
      const x = typeof v === "number" ? v : Number(v);
      return Number.isFinite(x) ? x : 0;
    };
    const subtotal = n(receipt.subtotal);
    const gstAmount = n(receipt.gstAmount);
    const gstPercent = n(receipt.gstPercent);
    const packingCharge = n(receipt.packingCharge);
    const milestoneDiscount = n(receipt.milestoneDiscount);
    const milestonePercent = n(receipt.milestonePercent);
    const membershipDiscount = n(receipt.membershipDiscount);
    const membershipPercent = n(receipt.membershipPercent);
    const promoDiscount = n(receipt.promoDiscount);
    const total = n(receipt.total);
    const formatDate = (date: Date) => {
      return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    };

    const formatTime = (date: Date) => {
      return date.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      });
    };

    // Generate UPI QR URL with exact amount
    const getUpiQrUrl = () => {
      if (!store.upiId) return null;
      const upiPaymentString = `upi://pay?pa=${encodeURIComponent(store.upiId)}&pn=${encodeURIComponent(store.upiName || store.name)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${receipt.orderNumber}`)}`;
      return `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(upiPaymentString)}`;
    };

    return (
      <div
        ref={ref}
        className="bg-white text-black p-2 w-[58mm] mx-auto"
        style={{ 
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: "10px",
          lineHeight: "1.2"
        }}
      >
        {/* Header with Logo */}
        <div className="text-center border-b border-dashed border-gray-800 pb-1 mb-1">
          {store.logoUrl && (
            <div style={{ marginBottom: "4px" }}>
              <img
                src={store.logoUrl}
                alt={store.name}
                style={{ 
                  width: "50px", 
                  height: "50px", 
                  margin: "0 auto", 
                  display: "block",
                  objectFit: "contain"
                }}
              />
            </div>
          )}
          <div style={{ fontSize: "12px", fontWeight: "bold" }}>{store.name}</div>
          {store.tagline && (
            <div style={{ fontSize: "8px" }}>{store.tagline}</div>
          )}
          {store.address && (
            <div style={{ fontSize: "8px", whiteSpace: "pre-wrap" }}>{store.address}</div>
          )}
          {store.phone && (
            <div style={{ fontSize: "8px" }}>Tel: {store.phone}</div>
          )}
        </div>

        {/* Order Info */}
        <div className="border-b border-dashed border-gray-800 pb-1 mb-1" style={{ fontSize: "9px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Bill#:</span>
            <span style={{ fontWeight: "bold" }}>{receipt.orderNumber}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Date:</span>
            <span>{formatDate(receipt.date)} {formatTime(receipt.date)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Type:</span>
            <span style={{ textTransform: "uppercase" }}>{receipt.orderType.replace("_", " ")}</span>
          </div>
          {receipt.tableNumber && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Table:</span>
              <span>{receipt.tableNumber}</span>
            </div>
          )}
          {receipt.customerName && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Customer:</span>
              <span>{receipt.customerName}</span>
            </div>
          )}
        </div>

        {/* Items Header */}
        <div className="border-b border-gray-800 pb-0 mb-1" style={{ fontSize: "8px", fontWeight: "bold" }}>
          <div style={{ display: "flex" }}>
            <span style={{ flex: 1 }}>ITEM</span>
            <span style={{ width: "20px", textAlign: "center" }}>QTY</span>
            <span style={{ width: "40px", textAlign: "right" }}>AMT</span>
          </div>
        </div>

        {/* Items */}
        <div className="border-b border-dashed border-gray-800 pb-1 mb-1" style={{ fontSize: "9px" }}>
          {receipt.items.map((item, index) => (
            <div key={index} style={{ marginBottom: "2px" }}>
              <div style={{ display: "flex" }}>
                <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.name}
                  {item.variant && <span style={{ fontSize: "7px" }}> ({item.variant})</span>}
                </span>
                <span style={{ width: "20px", textAlign: "center" }}>{item.quantity}</span>
                <span style={{ width: "40px", textAlign: "right" }}>{currencySymbol}{n(item.totalPrice).toFixed(0)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        <div className="border-b border-dashed border-gray-800 pb-1 mb-1" style={{ fontSize: "9px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Subtotal:</span>
            <span>{currencySymbol}{receipt.subtotal.toFixed(2)}</span>
          </div>
          
          {receipt.gstPercent > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>GST ({receipt.gstPercent}%):</span>
              <span>{currencySymbol}{receipt.gstAmount.toFixed(2)}</span>
            </div>
          )}
          
          {receipt.packingCharge > 0 && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Packing:</span>
              <span>{currencySymbol}{receipt.packingCharge.toFixed(2)}</span>
            </div>
          )}

          {(receipt.milestoneDiscount > 0 || (receipt.membershipDiscount && receipt.membershipDiscount > 0) || receipt.promoDiscount > 0) && (
            <>
              <div style={{ marginTop: "2px", fontWeight: "bold", fontSize: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                Discounts
              </div>
              {receipt.milestoneDiscount > 0 && (
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>· Milestone ({receipt.milestonePercent}%):</span>
                  <span>-{currencySymbol}{receipt.milestoneDiscount.toFixed(2)}</span>
                </div>
              )}
              {receipt.membershipDiscount && receipt.membershipDiscount > 0 ? (
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>· {receipt.membershipLabel || "Member"} ({receipt.membershipPercent}%):</span>
                  <span>-{currencySymbol}{receipt.membershipDiscount.toFixed(2)}</span>
                </div>
              ) : null}
              {receipt.promoDiscount > 0 && receipt.promoCode && (
                <div style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>· Promo ({receipt.promoCode}):</span>
                  <span>-{currencySymbol}{receipt.promoDiscount.toFixed(2)}</span>
                </div>
              )}
            </>
          )}
          
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: "11px", borderTop: "1px solid #000", paddingTop: "2px", marginTop: "2px" }}>
            <span>TOTAL:</span>
            <span>{currencySymbol}{receipt.total.toFixed(2)}</span>
          </div>
        </div>

        {/* Payment Method */}
        <div className="text-center mb-1" style={{ fontSize: "9px" }}>
          Paid by: <span style={{ fontWeight: "bold", textTransform: "uppercase" }}>{receipt.paymentMethod}</span>
        </div>

        {/* UPI QR Code - Always show if UPI ID is configured */}
        {store.upiId && (
          <div className="text-center border-t border-dashed border-gray-800 pt-1 mb-1">
            <div style={{ fontSize: "8px", marginBottom: "2px" }}>Scan to Pay {currencySymbol}{receipt.total.toFixed(2)}</div>
            <img
              src={getUpiQrUrl()!}
              alt="UPI QR Code"
              style={{ width: "80px", height: "80px", margin: "0 auto", display: "block" }}
            />
            <div style={{ fontSize: "7px", marginTop: "2px" }}>{store.upiName || store.name}</div>
            <div style={{ fontSize: "7px" }}>{store.upiId}</div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center border-t border-dashed border-gray-800 pt-1">
          <div style={{ fontSize: "9px" }}>Thank you for your visit!</div>
          <div style={{ fontSize: "8px", color: "#666" }}>Please come again</div>
          <div style={{ fontSize: "7px", marginTop: "4px", color: "#999" }}>
            --------------------------------
          </div>
        </div>
      </div>
    );
  }
);

PrintableReceipt.displayName = "PrintableReceipt";

// Helper function to print receipt - optimized for 58mm thermal printer
export const printReceipt = (receiptElement: HTMLDivElement | null) => {
  if (!receiptElement) return;

  const printWindow = window.open("", "_blank");
  if (!printWindow) return;

  printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Receipt</title>
        <style>
          * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
          }
          @page {
            size: 58mm auto;
            margin: 0;
          }
          body {
            font-family: 'Courier New', Courier, monospace;
            font-size: 10px;
            line-height: 1.2;
            background: white;
            color: black;
            width: 58mm;
            margin: 0;
            padding: 0;
          }
          .receipt-container {
            width: 58mm;
            padding: 2mm;
            margin: 0;
          }
          .text-center { text-align: center; }
          .border-b { border-bottom: 1px dashed #000; }
          .border-t { border-top: 1px dashed #000; }
          .pb-1 { padding-bottom: 2mm; }
          .pt-1 { padding-top: 2mm; }
          .mb-1 { margin-bottom: 2mm; }
          img { display: block; }
          @media print {
            body { 
              width: 58mm; 
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .receipt-container { 
              width: 58mm; 
              padding: 1mm;
            }
          }
        </style>
      </head>
      <body>
        <div class="receipt-container">
          ${receiptElement.innerHTML}
        </div>
        <script>
          window.onload = function() {
            setTimeout(function() {
              window.print();
              window.onafterprint = function() {
                window.close();
              };
            }, 100);
          };
        </script>
      </body>
    </html>
  `);

  printWindow.document.close();
};
