import { describe, expect, it } from "vitest";
import { formatReportCurrency, lineBillRevenue, summarizeCashRegisterSales } from "./report-calculations";

describe("final bill item/category revenue", () => {
  it("allocates tax, discounts and charges proportionally and retains fractional revenue", () => {
    const lines = [{ total_price: 100 }, { total_price: 200 }];
    const order = { total_amount: 315.75, medico_order_items: lines };
    expect(lineBillRevenue(order, lines[0])).toBe(105.25);
    expect(lineBillRevenue(order, lines[1])).toBe(210.5);
    expect(lines.reduce((sum, line) => sum + lineBillRevenue(order, line), 0)).toBe(315.75);
  });

  it("uses legacy order_items and does not round before aggregation", () => {
    const lines = [{ total_price: "1" }, { total_price: "2" }];
    const order = { total_amount: "10", order_items: lines };
    expect(lineBillRevenue(order, lines[0])).toBeCloseTo(10 / 3, 12);
    expect(lines.reduce((sum, line) => sum + lineBillRevenue(order, line), 0)).toBeCloseTo(10, 12);
  });

  it("falls back to line subtotal for zero base or invalid bill", () => {
    expect(lineBillRevenue({ total_amount: 100, medico_order_items: [] }, { total_price: 25 })).toBe(25);
    expect(lineBillRevenue({ total_amount: "invalid", order_items: [{ total_price: 25 }] }, { total_price: 25 })).toBe(25);
  });

  it("retains up to two currency decimals without mandatory trailing zeros", () => {
    expect(formatReportCurrency(105.25, "₹")).toBe("₹105.25");
    expect(formatReportCurrency(210.5, "₹")).toBe("₹210.5");
    expect(formatReportCurrency(60, "₹")).toBe("₹60");
    expect(formatReportCurrency(10 / 3, "$" )).toBe("$3.33");
  });
});

describe("deleted cash register orders", () => {
  it("keeps completed payments refund-only and caps malformed partial collections", () => {
    const { summary, perCounter } = summarizeCashRegisterSales([
      { status: "deleted", total_amount: 120, payment_status: "completed", payment_method: "cash", is_counter_origin: true, counter_name: "Counter 1" },
      { status: "deleted", total_amount: 120, payment_status: "partial", amount_paid: 200 },
      { status: "deleted", total_amount: 120, payment_status: "partial", amount_paid: -10 },
      { status: "deleted", total_amount: -20, payment_status: "paid" },
    ]);
    expect(summary.refundTotal).toBe(240);
    expect(summary.refundCount).toBe(2);
    expect(summary.totalSales).toBe(0);
    expect(summary.cashOrderCount).toBe(0);
    expect(perCounter.size).toBe(0);
  });
  it.each(["cash", "upi", "card", "wallet", "other"])("keeps a deleted %s bill refund-only", payment_method => {
    const result = summarizeCashRegisterSales([{
      status: "deleted", total_amount: 120, payment_status: "paid", payment_method,
      wallet_paid_amount: payment_method === "wallet" ? 120 : 20,
      tax_amount: 10, discount_amount: 5, order_type: "takeaway",
      is_counter_origin: true, counter_name: "Counter 1",
    }]);
    expect(result.summary).toEqual({
      totalSales: 0, totalOrders: 0, cashSales: 0, upiSales: 0, cardSales: 0,
      walletSales: 0, otherSales: 0, cashOrderCount: 0, upiOrderCount: 0,
      cardOrderCount: 0, walletOrderCount: 0, dineInSales: 0, takeawaySales: 0,
      deliverySales: 0, taxCollected: 0, discountsGiven: 0, refundTotal: 120, refundCount: 1,
    });
    expect(result.perCounter.size).toBe(0);
  });

  it("counts only the collected partial amount as a refund and no refund for unpaid dues", () => {
    const { summary } = summarizeCashRegisterSales([
      { status: "deleted", total_amount: 200, payment_status: "partial", amount_paid: 75 },
      { status: "deleted", total_amount: 300, payment_status: "due", amount_paid: 50 },
    ]);
    expect(summary.refundTotal).toBe(75);
    expect(summary.refundCount).toBe(1);
    expect(summary.totalSales).toBe(0);
  });

  it("preserves full-bill sales and collected split-payment/counter tallies for live orders", () => {
    const { summary, perCounter } = summarizeCashRegisterSales([
      { status: "completed", total_amount: 200, payment_status: "partial", amount_paid: 75,
        wallet_paid_amount: 25, payment_method: "cash", tax_amount: 10, discount_amount: 5,
        order_type: "takeaway", is_counter_origin: true, counter_name: "Counter 1" },
      { status: "accepted", total_amount: 300, payment_status: "due", order_type: "delivery" },
    ]);
    expect(summary.totalSales).toBe(500);
    expect(summary.totalOrders).toBe(2);
    expect(summary.cashSales).toBe(50);
    expect(summary.walletSales).toBe(25);
    expect(summary.cashOrderCount).toBe(1);
    expect(summary.walletOrderCount).toBe(1);
    expect(summary.takeawaySales).toBe(200);
    expect(summary.deliverySales).toBe(300);
    expect(summary.taxCollected).toBe(10);
    expect(summary.discountsGiven).toBe(5);
    expect(summary.refundTotal).toBe(0);
    expect(perCounter.get("Counter 1")).toMatchObject({ totalSales: 200, totalOrders: 1, cashSales: 50, walletSales: 25 });
  });

  it("preserves legacy wallet fallback", () => {
    const { summary } = summarizeCashRegisterSales([{ status: "completed", total_amount: 50, payment_status: "paid", payment_method: "wallet" }]);
    expect(summary.walletSales).toBe(50);
    expect(summary.walletOrderCount).toBe(1);
    expect(summary.otherSales).toBe(0);
  });
});