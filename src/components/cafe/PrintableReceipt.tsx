import { forwardRef } from "react";
import { getDiscountBreakdownLines, getDuesBlock, safeNum, splitGst } from "@/lib/order-math";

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
  stampRewardDiscount?: number | null;
  stampRewardLabel?: string | null;
  total: number | null;
  paymentMethod: string;
  customerName?: string;
  customerPhone?: string;
  tableNumber?: string;
  tokenNumber?: number | null;
  previousDuesCleared?: number | null;
  newDueAmount?: number | null;
  amountPaid?: number | null;
  remainingDuesAfter?: number | null;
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
    const n = safeNum;
    const subtotal = n(receipt.subtotal);
    const gstAmount = n(receipt.gstAmount);
    const gstPercent = n(receipt.gstPercent);
    const packingCharge = n(receipt.packingCharge);
    const total = n(receipt.total);
    const discountLines = getDiscountBreakdownLines(receipt);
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
          {store.gstNumber && (
            <div style={{ fontSize: "8px", fontWeight: "bold" }}>GSTIN: {store.gstNumber}</div>
          )}
        </div>

        {/* Token (if present) — large, prominent, but does not change the rest of the layout */}
        {receipt.tokenNumber != null && (
          <div
            style={{
              border: "1px solid #000",
              textAlign: "center",
              padding: "2px 0",
              margin: "0 0 3px 0",
            }}
          >
            <div style={{ fontSize: "8px", letterSpacing: "1px" }}>TOKEN</div>
            <div style={{ fontSize: "18px", fontWeight: "bold", lineHeight: 1 }}>
              T-{String(receipt.tokenNumber).padStart(3, "0")}
            </div>
          </div>
        )}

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
                <span style={{ width: "40px", textAlign: "right" }}>{currencySymbol}{n(item.totalPrice).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Totals */}
        {(() => {
          const discountTotal = discountLines.reduce((s, l) => s + l.amount, 0);
          const preDiscountTotal = subtotal + packingCharge;
          const taxableValue = Math.max(0, preDiscountTotal - discountTotal);
          const fmtPct = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
          const gstSplit = gstPercent > 0 ? splitGst(gstAmount, gstPercent) : null;
          return (
            <div className="border-b border-dashed border-gray-800 pb-1 mb-1" style={{ fontSize: "9px" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span>Subtotal:</span>
                <span>{currencySymbol}{subtotal.toFixed(2)}</span>
              </div>

              {packingCharge > 0 && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>Packing:</span>
                    <span>{currencySymbol}{packingCharge.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold" }}>
                    <span>Total:</span>
                    <span>{currencySymbol}{preDiscountTotal.toFixed(2)}</span>
                  </div>
                </>
              )}

              {discountLines.length > 0 && (
                <>
                  <div style={{ marginTop: "2px", fontWeight: "bold", fontSize: "8px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    Discounts
                  </div>
                  {discountLines.map((line) => (
                    <div key={line.kind} style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) auto", gap: "6px" }}>
                      <span style={{ overflowWrap: "anywhere" }}>· {line.label}:</span>
                      <span style={{ whiteSpace: "nowrap" }}>-{currencySymbol}{line.amount.toFixed(2)}</span>
                    </div>
                  ))}
                  <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold" }}>
                    <span>Taxable Value:</span>
                    <span>{currencySymbol}{taxableValue.toFixed(2)}</span>
                  </div>
                </>
              )}

              {gstSplit && (
                <>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>CGST ({fmtPct(gstSplit.cgstPercent)}%):</span>
                    <span>{currencySymbol}{gstSplit.cgstAmount.toFixed(2)}</span>
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <span>SGST ({fmtPct(gstSplit.sgstPercent)}%):</span>
                    <span>{currencySymbol}{gstSplit.sgstAmount.toFixed(2)}</span>
                  </div>
                </>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", fontSize: "11px", borderTop: "1px solid #000", paddingTop: "2px", marginTop: "2px" }}>
                <span>GRAND TOTAL:</span>
                <span>{currencySymbol}{total.toFixed(2)}</span>
              </div>

              {(() => {
                const dues = getDuesBlock({
                  billTotal: total,
                  previousDuesCleared: receipt.previousDuesCleared,
                  newDueAmount: receipt.newDueAmount,
                  remainingDuesAfter: receipt.remainingDuesAfter,
                });
                if (!dues.hasAnyDuesActivity) return null;
                return (
                  <div style={{ marginTop: "3px", borderTop: "1px dashed #000", paddingTop: "2px" }}>
                    {dues.previousDuesCleared > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>Previous Dues Cleared:</span>
                        <span>+{currencySymbol}{dues.previousDuesCleared.toFixed(2)}</span>
                      </div>
                    )}
                    {dues.newDueAmount > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>On Khata (Due):</span>
                        <span>-{currencySymbol}{dues.newDueAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold" }}>
                      <span>Paid Today:</span>
                      <span>{currencySymbol}{dues.amountPaid.toFixed(2)}</span>
                    </div>
                    {dues.remainingDuesAfter > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "bold", color: "#b91c1c" }}>
                        <span>Outstanding Dues:</span>
                        <span>{currencySymbol}{dues.remainingDuesAfter.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          );
        })()}

        {/* Payment Method */}
        <div className="text-center mb-1" style={{ fontSize: "9px" }}>
          Paid by: <span style={{ fontWeight: "bold", textTransform: "uppercase" }}>{receipt.paymentMethod}</span>
        </div>

        {/* UPI QR Code - Always show if UPI ID is configured */}
        {store.upiId && (
          <div className="text-center border-t border-dashed border-gray-800 pt-1 mb-1">
            <div style={{ fontSize: "8px", marginBottom: "2px" }}>Scan to Pay {currencySymbol}{total.toFixed(2)}</div>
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
