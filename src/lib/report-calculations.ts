export interface ReportLine {
  total_price?: number | string | null;
}

interface ReportOrder {
  total_amount?: number | string | null;
  salezy_order_items?: ReportLine[] | null;
  order_items?: ReportLine[] | null;
}

// Allocate the final bill, including tax, discounts and charges, without
// rounding individual lines; only presentation rounds to currency precision.
export function lineBillRevenue(order: ReportOrder, item: ReportLine): number {
  const items = order.salezy_order_items ?? order.order_items ?? [];
  const base = items.reduce((sum, line) => sum + (Number(line.total_price) || 0), 0);
  const line = Number(item.total_price) || 0;
  const total = Number(order.total_amount);
  if (!base || !Number.isFinite(total)) return line;
  return (line / base) * total;
}

export function formatReportCurrency(value: number, currencySymbol: string): string {
  return `${currencySymbol}${(Math.round(value * 100) / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export interface CounterSalesSummary {
  totalSales: number;
  totalOrders: number;
  cashSales: number;
  upiSales: number;
  cardSales: number;
  walletSales: number;
  cashOrderCount: number;
  upiOrderCount: number;
  cardOrderCount: number;
  walletOrderCount: number;
}

interface CashReportOrder {
  status?: string;
  total_amount?: number | string | null;
  payment_status?: string;
  amount_paid?: number | string | null;
  wallet_paid_amount?: number | string | null;
  payment_method?: string | null;
  tax_amount?: number | null;
  discount_amount?: number | null;
  order_type?: string;
  is_counter_origin?: boolean;
  counter_name?: string | null;
}

export function summarizeCashRegisterSales(orders: CashReportOrder[]) {
  const summary = {
    totalSales: 0, totalOrders: 0,
    cashSales: 0, upiSales: 0, cardSales: 0, walletSales: 0, otherSales: 0,
    cashOrderCount: 0, upiOrderCount: 0, cardOrderCount: 0, walletOrderCount: 0,
    dineInSales: 0, takeawaySales: 0, deliverySales: 0,
    taxCollected: 0, discountsGiven: 0,
    refundTotal: 0, refundCount: 0,
  };
  const perCounter = new Map<string, CounterSalesSummary>();
  orders.forEach(order => {
    const bill = Number(order.total_amount || 0);
    const paidAmt = order.payment_status === "paid"
      ? bill
      : order.payment_status === "due" ? 0 : Number(order.amount_paid || 0);
    // Deleted bills retain only the refund owed, never sales or method counts.
    if (order.status === "deleted") {
      const paymentStatus = (order.payment_status || "").toLowerCase();
      const refund = ["paid", "completed"].includes(paymentStatus) ? Math.max(bill, 0)
        : paymentStatus === "partial" ? Math.min(Math.max(Number(order.amount_paid) || 0, 0), Math.max(bill, 0)) : 0;
      if (refund > 0) { summary.refundTotal += refund; summary.refundCount++; }
      return;
    }
    summary.totalOrders++;
    let walletPart = Math.min(Number(order.wallet_paid_amount || 0), paidAmt);
    let otherPart = Math.max(0, paidAmt - walletPart);
    if ((order.payment_method || "").toLowerCase() === "wallet" && otherPart > 0) {
      walletPart += otherPart;
      otherPart = 0;
    }
    summary.totalSales += bill;
    summary.taxCollected += order.tax_amount || 0;
    summary.discountsGiven += order.discount_amount || 0;
    if (walletPart > 0) { summary.walletSales += walletPart; summary.walletOrderCount++; }
    if (otherPart > 0) {
      switch (order.payment_method?.toLowerCase()) {
        case "cash": summary.cashSales += otherPart; summary.cashOrderCount++; break;
        case "upi": summary.upiSales += otherPart; summary.upiOrderCount++; break;
        case "card": summary.cardSales += otherPart; summary.cardOrderCount++; break;
        case "wallet": break;
        default: summary.otherSales += otherPart;
      }
    }
    switch (order.order_type) {
      case "dine_in": summary.dineInSales += bill; break;
      case "takeaway": summary.takeawaySales += bill; break;
      case "delivery": summary.deliverySales += bill; break;
    }
    if (!order.is_counter_origin || !order.counter_name) return;
    const cn = order.counter_name;
    if (!perCounter.has(cn)) {
      perCounter.set(cn, { totalSales: 0, totalOrders: 0, cashSales: 0, upiSales: 0, cardSales: 0, walletSales: 0, cashOrderCount: 0, upiOrderCount: 0, cardOrderCount: 0, walletOrderCount: 0 });
    }
    const counter = perCounter.get(cn);
    if (!counter) return;
    counter.totalSales += bill;
    counter.totalOrders++;
    if (walletPart > 0) { counter.walletSales += walletPart; counter.walletOrderCount++; }
    if (otherPart > 0) {
      switch (order.payment_method?.toLowerCase()) {
        case "cash": counter.cashSales += otherPart; counter.cashOrderCount++; break;
        case "upi": counter.upiSales += otherPart; counter.upiOrderCount++; break;
        case "card": counter.cardSales += otherPart; counter.cardOrderCount++; break;
        case "wallet": break;
      }
    }
  });
  return { summary, perCounter };
}