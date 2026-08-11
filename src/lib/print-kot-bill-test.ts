import { printInFormat, DEFAULT_Order Ticket_BILL_DELAY_MS } from "@/components/store/BillFormatSelector";

/**
 * Prints a sample Order Ticket + customer bill sequence so the user can verify:
 *   1. The dual-job print flow spools two documents in the right order
 *   2. The thermal printer cuts between them
 *   3. The Order Ticket (operations copy) and the customer receipt look correct at the
 *      chosen thermal width
 *   4. Their configured Order Ticket → Bill delay works for their printer model
 *
 * Uses the same printInFormat pipeline the POS / Orders tab uses, so this
 * mirrors real behavior instead of a synthetic test document.
 */
export function printKotBillTest(
  width: "58mm" | "80mm",
  order ticketBillDelayMs: number = DEFAULT_Order Ticket_BILL_DELAY_MS,
): void {
  const format = width === "58mm" ? "order ticket_thermal58" : "order ticket_thermal80";
  const now = new Date();


  printInFormat(
    format as any,
    {
      store: {
        name: "PRINTER TEST STORE",
        tagline: "Order Ticket + Bill sequence check",
        address: "123 Sample Street",
        phone: "+91 99999 99999",
        upiId: null,
        upiName: null,
        logoUrl: null,
        gstNumber: null,
      },
      receipt: {
        orderNumber: "TEST-001",
        orderType: "dine_in",
        date: now,
        items: [
          { name: "Sample Item A", quantity: 1, unitPrice: 100, totalPrice: 100 },
          { name: "Sample Item B", quantity: 2, unitPrice: 50, totalPrice: 100 },
          { name: "Sample Item C (Large)", quantity: 1, unitPrice: 80, totalPrice: 80, variant: "Large" },
        ],
        subtotal: 280,
        gstAmount: 14,
        gstPercent: 5,
        packingCharge: 0,
        milestoneDiscount: 0,
        milestonePercent: 0,
        membershipDiscount: 0,
        membershipPercent: 0,
        membershipLabel: null,
        promoDiscount: 0,
        promoCode: null,
        stampRewardDiscount: 0,
        stampRewardLabel: null,
        total: 294,
        paymentMethod: "cash",
        customerName: "Test Customer",
        tableNumber: "T1",
        tokenNumber: 101,
        orderNote: "Printer test — no real order",
      },
    },
    "₹",
    order ticketBillDelayMs
  );
}
