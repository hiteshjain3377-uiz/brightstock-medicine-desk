import { describe, expect, it } from "vitest";
import { allocateFefo, batchPayload, batchesFromRow, batchTotal } from "./medicine-batches";
import { allocatePricedBatches, planStockReceipt, type StockReceipt } from "./medicine-restock";
import { medicinePurchaseRows, round2, type OperationalExpense } from "./local-expenses";
import {
  buildBalanceSheet,
  buildGst,
  buildPnl,
  buildTieOut,
  type LedgerData,
} from "./local-accounting";
import {
  computeOrderTotals,
  displayRoundOff,
  displayTaxableValue,
  getDiscountBreakdownLines,
  splitGst,
} from "./order-math";

describe("full pharmacy workflow: 10 added -> 5 sold -> expenses -> GST, P&L, Balance Sheet & Receipt", () => {
  it("reconciles inventory, FEFO deduction, expenses, GST, P&L, Balance Sheet, and receipt totals", () => {
    const storeId = "store-workflow-test";
    const today = "2026-12-05";
    const orderIso = `${today}T10:30:00.000Z`;

    // 1. Add 10 units of medicine with batch, expiry, MRP, and purchase cost
    const baseItem = {
      id: "med-1",
      store_id: storeId,
      name: "Paracetamol 500mg",
      hsn_code: "3004",
      base_unit: "tablet",
      units_per_pack: 1,
      price: 20, // MRP per tablet
      cost_price: 10, // Cost per tablet (ex-GST)
      gst_rate: 12,
      tax_mode: "exclusive",
      stock: 0,
      medicine_batches: [],
    };

    const receipt: StockReceipt = {
      request_id: "req-10-units",
      batch_number: "B100",
      expiry_date: "2028-12-31",
      manufacture_date: "2026-01-15",
      quantity: 10,
      mrp: 20,
      price_units: 1,
      purchase_rate: 10,
      supplier: "MedSupply Co",
    };

    const restockPlan = planStockReceipt(baseItem, receipt);
    expect(restockPlan.conflict).toBeNull();
    expect(restockPlan.payload).not.toBeNull();
    expect(restockPlan.payload!.stock).toBe(10);
    expect(restockPlan.payload!.batch_number).toBe("B100");
    expect(restockPlan.payload!.expiry_date).toBe("2028-12-31");
    expect(restockPlan.payload!.medicine_batches).toHaveLength(1);

    const stockedItem = {
      ...baseItem,
      ...restockPlan.payload!,
    };

    // 2. Sell 5 units through FEFO allocation and confirm 5 remain
    const pricedPreview = allocatePricedBatches(stockedItem, 5);
    expect(pricedPreview.shortfall).toBe(0);
    expect(pricedPreview.allocations).toHaveLength(1);
    expect(pricedPreview.allocations[0].units).toBe(5);
    expect(pricedPreview.allocations[0].unitPrice).toBe(20);

    const fefo = allocateFefo(batchesFromRow(stockedItem), 5);
    expect(fefo.shortfall).toBe(0);
    expect(fefo.allocations).toEqual([
      { batch_id: "receipt:req-10-units", batch_number: "B100", expiry_date: "2028-12-31", qty: 5 },
    ]);

    const afterSalePayload = batchPayload(fefo.batches);
    expect(afterSalePayload.stock).toBe(5);
    expect(batchTotal(afterSalePayload.medicine_batches)).toBe(5);

    // 3. Compute receipt & order math for the 5 sold units (5 * 20 = 100 taxable, 12% GST = 12, total = 112)
    const orderTotals = computeOrderTotals({
      items: [{ totalPrice: 100 }],
      gstPercent: 12,
    });
    expect(orderTotals.subtotal).toBe(100);
    expect(orderTotals.netTaxable).toBe(100);
    expect(orderTotals.gstAmount).toBe(12);
    expect(orderTotals.total).toBe(112);

    const receiptTaxable = displayTaxableValue(orderTotals.netTaxable, orderTotals.gstAmount, orderTotals.total);
    const receiptRoundOff = displayRoundOff(orderTotals.netTaxable, orderTotals.gstAmount, orderTotals.total);
    const receiptGstSplit = splitGst(orderTotals.gstAmount, 12);
    const receiptDiscounts = getDiscountBreakdownLines({});

    expect(receiptTaxable).toBe(100);
    expect(receiptRoundOff).toBe(0);
    expect(receiptDiscounts).toEqual([]);
    expect(receiptGstSplit).toEqual({
      cgstPercent: 6,
      sgstPercent: 6,
      cgstAmount: 6,
      sgstAmount: 6,
    });

    // 4. Inventory purchase expense (10 units @ 10 + 12% GST = 112 total -> base 100, gst 12)
    const purchaseRows = medicinePurchaseRows(storeId, [
      {
        id: stockedItem.id,
        store_id: storeId,
        name: stockedItem.name,
        base_unit: stockedItem.base_unit,
        cost_price: 10,
        gst_rate: 12,
        tax_mode: "exclusive",
        purchase_total: 112,
        amount_paid: 112,
        payment_mode: "cash",
        vendor_name: "MedSupply Co",
        receipt_number: "PUR-001",
        receipt_date: today,
        created_at: orderIso,
      },
    ]);
    expect(purchaseRows).toHaveLength(1);
    expect(purchaseRows[0].base).toBe(100);
    expect(purchaseRows[0].gst).toBe(12);
    expect(purchaseRows[0].total).toBe(112);

    // Operational expense: Electricity bill 590 (500 ex-GST + 90 GST @ 18%)
    const opexRows: OperationalExpense[] = [
      {
        id: "opex-1",
        store_id: storeId,
        expense_date: today,
        category: "Electricity",
        amount: 590,
        payee: "Power Grid",
        payment_mode: "UPI",
        note: "Monthly electricity",
        has_gst_bill: true,
        gst_rate: 18,
        tax_amount: 90,
        invoice_number: "ELEC-001",
        created_at: orderIso,
        updated_at: orderIso,
      },
    ];

    // Remaining medicine stock value at cost: 5 units * 10 = 50
    const remainingStockValue = round2(
      afterSalePayload.medicine_batches.reduce(
        (sum, b) => sum + b.qty * Number(b.purchase_rate ?? stockedItem.cost_price),
        0,
      ),
    );
    expect(remainingStockValue).toBe(50);

    const ledger: LedgerData = {
      orders: [
        {
          id: "order-1",
          order_number: "INV-0001",
          created_at: orderIso,
          status: "completed",
          customer_name: "Walk-in",
          total_amount: orderTotals.total,
          tax_amount: orderTotals.gstAmount,
          payment_status: "paid",
          payment_method: "cash",
          amount_paid: orderTotals.total,
          due_amount: 0,
        },
      ],
      itemsByOrder: new Map([
        [
          "order-1",
          [
            {
              id: "oi-1",
              order_id: "order-1",
              catalog_item_id: stockedItem.id,
              item_name: stockedItem.name,
              hsn_code: stockedItem.hsn_code,
              quantity: 5,
              total_price: orderTotals.total,
              tax_amount: orderTotals.gstAmount,
              gst_rate: 12,
            },
          ],
        ],
      ]),
      returns: [],
      dueClears: [],
      costByItem: new Map([[stockedItem.id, stockedItem.cost_price]]),
      hsnByItem: new Map([[stockedItem.id, { hsn: stockedItem.hsn_code, unit: stockedItem.base_unit }]]),
      medicineStockValue: remainingStockValue,
      stockItemValue: 0,
      purchases: purchaseRows,
      opex: opexRows,
      vendors: [],
      purchaseReturns: [],
      filings: [],
      gstr2b: [],
    };

    // 5. Verify P&L
    const pnl = buildPnl(ledger, today, today);
    expect(pnl.bills).toBe(1);
    expect(pnl.grossSales).toBe(100);
    expect(pnl.returns).toBe(0);
    expect(pnl.netRevenue).toBe(100);
    expect(pnl.cogs).toBe(50); // 5 sold units * 10 cost
    expect(pnl.grossProfit).toBe(50); // 100 - 50
    expect(pnl.opexTotal).toBe(500); // 590 - 90 GST
    expect(pnl.netProfit).toBe(-450); // 50 - 500
    expect(pnl.gstOutput).toBe(12);
    expect(pnl.gstInput).toBe(102); // 12 purchase GST + 90 opex GST

    // 6. Verify GST & Tie-Out
    const gst = buildGst(ledger, today, today);
    expect(gst.outTaxable).toBe(100);
    expect(gst.outTax).toBe(12);
    expect(gst.cgstOut).toBe(6);
    expect(gst.sgstOut).toBe(6);
    expect(gst.inTax).toBe(102);
    expect(gst.cgstIn).toBe(51);
    expect(gst.sgstIn).toBe(51);
    expect(gst.netPayable).toBe(0);
    expect(gst.itcCarried).toBe(90); // 102 input - 12 output
    expect(gst.reconciled).toBe(true);

    const tieOut = buildTieOut(ledger, gst, today, today);
    expect(tieOut.every((row) => row.ok)).toBe(true);

    // 7. Verify Balance Sheet (Assets = Liabilities + Equity)
    const openingCapital = 1000;
    const bs = buildBalanceSheet(ledger, openingCapital, today);
    // Cash = 1000 + 112 (sale) - 112 (purchase) - 590 (opex) = 410
    expect(bs.cash).toBe(410);
    expect(bs.receivables).toBe(0);
    expect(bs.medicineStock).toBe(50);
    expect(bs.gstInput).toBe(102);
    expect(bs.assets).toBe(562); // 410 + 50 + 102

    expect(bs.payables).toBe(0);
    expect(bs.customerCredit).toBe(0);
    expect(bs.gstOutput).toBe(12);
    expect(bs.liabilities).toBe(12);

    expect(bs.capital).toBe(1000);
    expect(bs.retained).toBe(-450);
    expect(bs.stockAdjustment).toBe(0); // 50 - (100 - 50)
    expect(bs.equity).toBe(550); // 1000 - 450
    expect(bs.difference).toBe(0);
    expect(bs.assets).toBe(round2(bs.liabilities + bs.equity));
  });
});
