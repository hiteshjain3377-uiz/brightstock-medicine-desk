import { describe, it, expect } from "vitest";
import { round2, moneyEquals, fmtMoney } from "./money";
import { computeOrderTotals, getDiscountBreakdownLines, getDiscountBreakdownTotal, getDisplayDiscountAmount } from "./order-math";
import { canApplyStampReward, getStampRewardMinimumBase } from "./stamp-reward-eligibility";

// Mirrors the safe coercer used in PrintableReceipt and BillView.
const safeNum = (v: unknown): number => {
  if (v == null) return 0;
  const x = typeof v === "number" ? v : Number(v);
  return Number.isFinite(x) ? x : 0;
};

describe("money helpers", () => {
  it("round2 rounds to 2 decimal places", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.346)).toBe(2.35);
    expect(round2(0.1 + 0.2)).toBe(0.3);
    expect(round2(NaN)).toBe(0);
  });

  it("moneyEquals tolerates 1-paisa drift", () => {
    expect(moneyEquals(490.0, 490.004)).toBe(true);
    expect(moneyEquals(490.0, 490.02)).toBe(false);
  });

  it("fmtMoney prefixes the currency symbol and pads to 2dp", () => {
    expect(fmtMoney(490)).toBe("₹490.00");
    expect(fmtMoney(12.3, "$")).toBe("$12.30");
  });
});

describe("computeOrderTotals — POS / receipt / e-bill parity", () => {
  // The receipt shown to the user displays the same numeric values that we
  // persist in the bill_records row. These tests assert that for sample
  // scenarios every surface (POS dialog, printed receipt, WhatsApp e-bill)
  // sees the same subtotal, GST, discounts and grand total.

  it("applies cascading discounts before GST: ₹500 + 18% GST + 10% milestone + 10% member = ₹477.90", () => {
    const t = computeOrderTotals({
      items: [{ totalPrice: 280 }, { totalPrice: 220 }],
      gstPercent: 18,
      milestonePercent: 10,
      membershipPercent: 10,
    });
    expect(t.subtotal).toBe(500);
    expect(t.gstAmount).toBe(72.9);
    expect(t.milestoneDiscount).toBe(50);
    expect(t.membershipDiscount).toBe(45);
    expect(t.totalDiscount).toBe(95);
    expect(t.total).toBe(477.9);
  });

  it("applies promo on the post-discount subtotal", () => {
    // subtotal 1000, milestone 10% = 100, after = 900, promo 10% = 90
    const t = computeOrderTotals({
      items: [{ totalPrice: 1000 }],
      gstPercent: 5,
      milestonePercent: 10,
      promoPercent: 10,
    });
    expect(t.milestoneDiscount).toBe(100);
    expect(t.promoDiscount).toBe(90);
    expect(t.totalDiscount).toBe(190);
    // GST is calculated on the post-discount taxable value: 810 + 40.50 = 850.50
    expect(t.total).toBe(850.5);
  });

  it("includes takeaway packing charge in the total", () => {
    const t = computeOrderTotals({
      items: [{ totalPrice: 200 }],
      gstPercent: 5,
      packingCharge: 15,
    });
    expect(t.packingCharge).toBe(15);
    expect(t.total).toBe(225.76); // (200 + 15) + GST on taxable base
  });

  it("rebuilt total from snapshot parts equals the reported total (no float drift)", () => {
    const scenarios: Parameters<typeof computeOrderTotals>[0][] = [
      { items: [{ totalPrice: 33.33 }, { totalPrice: 66.67 }], gstPercent: 18, milestonePercent: 5 },
      { items: [{ totalPrice: 199.99 }], gstPercent: 12, membershipPercent: 7 },
      { items: [{ totalPrice: 12.5 }, { totalPrice: 12.5 }, { totalPrice: 12.5 }], gstPercent: 5, promoPercent: 15 },
      { items: [{ totalPrice: 480 }], gstPercent: 18, milestonePercent: 10, membershipPercent: 10, promoPercent: 5 },
    ];
    for (const s of scenarios) {
      const t = computeOrderTotals(s);
      const rebuilt = round2(
        t.subtotal + t.gstAmount + t.packingCharge
        - t.milestoneDiscount - t.loyaltyDiscount - t.membershipDiscount - t.promoDiscount
      );
      expect(moneyEquals(rebuilt, t.total)).toBe(true);
    }
  });

  it("WhatsApp e-bill discount_amount equals breakdown sum", () => {
    const t = computeOrderTotals({
      items: [{ totalPrice: 500 }],
      gstPercent: 18,
      milestonePercent: 10,
      membershipPercent: 10,
    });
    // What POSBilling sends to whatsapp-bill as discountAmount
    const eBillDiscount = round2(
      t.milestoneDiscount + t.membershipDiscount + t.promoDiscount + t.loyaltyDiscount
    );
    expect(eBillDiscount).toBe(t.totalDiscount);
    // And the e-bill grand total equals subtotal + gst + packing - discount
    const eBillTotal = round2(t.subtotal + t.gstAmount + t.packingCharge - eBillDiscount);
    expect(eBillTotal).toBe(t.total);
  });

  it("formatted strings are identical across surfaces for the screenshot scenario", () => {
    const t = computeOrderTotals({
      items: [{ totalPrice: 280 }, { totalPrice: 220 }],
      gstPercent: 18,
      milestonePercent: 10,
      membershipPercent: 10,
    });
    // POS dialog, PrintableReceipt and BillView all format with ₹ + .toFixed(2)
    expect(fmtMoney(t.total)).toBe("₹477.90");
    expect(fmtMoney(t.subtotal)).toBe("₹500.00");
    expect(fmtMoney(t.gstAmount)).toBe("₹72.90");
    expect(fmtMoney(t.milestoneDiscount)).toBe("₹50.00");
    expect(fmtMoney(t.membershipDiscount)).toBe("₹45.00");
  });
});

describe("stamp reward minimum order gate", () => {
  it("blocks the screenshot case: ₹54 after member discount is below ₹190 minimum", () => {
    const minimumBase = getStampRewardMinimumBase({
      preDiscountTaxableBase: 54,
      membershipDiscount: 5.4,
    });

    expect(minimumBase).toBe(48.6);
    expect(canApplyStampReward({
      earnsRewardThisOrder: true,
      minOrderValue: 190,
      minimumBase,
    })).toBe(false);
  });

  it("allows the reward when the qualifying base meets the minimum", () => {
    expect(canApplyStampReward({
      earnsRewardThisOrder: true,
      minOrderValue: 190,
      minimumBase: 190,
    })).toBe(true);
  });
});

describe("discount breakdown parity — POS / receipt / WhatsApp e-bill", () => {
  it("receipt and WhatsApp e-bill use the same milestone + membership + promo total as discount_amount", () => {
    const t = computeOrderTotals({
      items: [{ totalPrice: 1000 }],
      gstPercent: 5,
      milestonePercent: 10,
      membershipPercent: 7,
      promoPercent: 10,
    });
    const sharedBreakdown = {
      milestoneDiscount: t.milestoneDiscount,
      milestonePercent: 10,
      membershipDiscount: t.membershipDiscount,
      membershipPercent: 7,
      membershipLabel: "Gold Member",
      promoDiscount: t.promoDiscount,
      promoCode: "SAVE10",
      discountAmount: t.totalDiscount,
    };

    const receiptDiscountAmount = getDisplayDiscountAmount(sharedBreakdown);
    const whatsappDiscountAmount = getDisplayDiscountAmount(sharedBreakdown);
    const breakdownTotal = getDiscountBreakdownTotal(sharedBreakdown);

    expect(getDiscountBreakdownLines(sharedBreakdown).map((line) => line.kind)).toEqual(["milestone", "membership", "promo"]);
    expect(breakdownTotal).toBe(round2(t.milestoneDiscount + t.membershipDiscount + t.promoDiscount));
    expect(receiptDiscountAmount).toBe(breakdownTotal);
    expect(whatsappDiscountAmount).toBe(breakdownTotal);
  });

  it("ignores legacy flat discount_amount when itemized milestone/membership/promo fields are present", () => {
    const breakdown = {
      milestoneDiscount: 50,
      membershipDiscount: 25,
      promoDiscount: 10,
      discountAmount: 999,
    };

    expect(getDiscountBreakdownTotal(breakdown)).toBe(85);
    expect(getDisplayDiscountAmount(breakdown)).toBe(85);
  });

  it("falls back to discount_amount only when no milestone/membership/promo breakdown exists", () => {
    const legacyReceiptAndBill = {
      milestoneDiscount: null,
      membershipDiscount: undefined,
      promoDiscount: NaN,
      discountAmount: 100,
    };

    expect(getDiscountBreakdownLines(legacyReceiptAndBill)).toEqual([]);
    expect(getDiscountBreakdownTotal(legacyReceiptAndBill)).toBe(0);
    expect(getDisplayDiscountAmount(legacyReceiptAndBill)).toBe(100);
  });

  it("renders promo breakdown even when older bill rows have no promo code", () => {
    const lines = getDiscountBreakdownLines({ promoDiscount: 12.5, promoCode: null });

    expect(lines).toEqual([{ kind: "promo", label: "Promo", amount: 12.5 }]);
    expect(getDiscountBreakdownTotal({ promoDiscount: 12.5, promoCode: null })).toBe(12.5);
  });

  it("auto-applied stamp reward appears as its own breakdown line and rolls into discount totals", () => {
    const breakdown = {
      milestoneDiscount: 0,
      membershipDiscount: 0,
      promoDiscount: 0,
      stampRewardDiscount: 50,
      stampRewardLabel: "Stamp Reward (Flat ₹50)",
    };
    const lines = getDiscountBreakdownLines(breakdown);
    expect(lines).toEqual([{ kind: "stamp", label: "Stamp Reward (Flat ₹50)", amount: 50 }]);
    expect(getDiscountBreakdownTotal(breakdown)).toBe(50);
    expect(getDisplayDiscountAmount(breakdown)).toBe(50);
  });

  it("stamp reward stacks with milestone/membership/promo in breakdown total", () => {
    const breakdown = {
      milestoneDiscount: 30,
      membershipDiscount: 20,
      promoDiscount: 10,
      stampRewardDiscount: 25,
      stampRewardLabel: "Stamp Reward",
    };
    expect(getDiscountBreakdownLines(breakdown).map(l => l.kind)).toEqual(["milestone", "membership", "promo", "stamp"]);
    expect(getDiscountBreakdownTotal(breakdown)).toBe(85);
  });
});

describe("legacy bill safety — null/undefined/NaN values from older orders", () => {
  it("safeNum coerces null, undefined, NaN, and bad strings to 0 (no NaN renders)", () => {
    expect(safeNum(null)).toBe(0);
    expect(safeNum(undefined)).toBe(0);
    expect(safeNum(NaN)).toBe(0);
    expect(safeNum("abc")).toBe(0);
    expect(safeNum("12.5")).toBe(12.5);
    expect(safeNum(42)).toBe(42);
  });

  it("formatted output never contains NaN for a bill with missing breakdown fields", () => {
    // Older bill_records rows may have null milestone/membership/promo columns.
    const legacyBill = {
      subtotal: 500,
      gst_amount: 90,
      packing_charge: null,
      milestone_discount: null,
      membership_discount: null,
      promo_discount: null,
      discount_amount: 100,
      order_total: 490,
    };
    const milestoneNum = round2(safeNum(legacyBill.milestone_discount));
    const membershipNum = round2(safeNum(legacyBill.membership_discount));
    const promoNum = round2(safeNum(legacyBill.promo_discount));
    const breakdownTotal = round2(milestoneNum + membershipNum + promoNum);
    const fallbackDiscount = breakdownTotal > 0 ? breakdownTotal : round2(safeNum(legacyBill.discount_amount));
    expect(milestoneNum).toBe(0);
    expect(membershipNum).toBe(0);
    expect(promoNum).toBe(0);
    expect(fallbackDiscount).toBe(100);
    // None of the rendered strings should be NaN
    for (const v of [milestoneNum, membershipNum, promoNum, fallbackDiscount]) {
      expect(fmtMoney(v).includes("NaN")).toBe(false);
    }
  });
});

describe("authoritative recompute on payment confirmation", () => {
  // Mirrors POSBilling handlePay: snapTotal MUST equal recomputedTotal so that
  // the receipt and e-bill cannot diverge from what was charged.
  const recomputeAuthoritative = (s: ReturnType<typeof computeOrderTotals>) =>
    round2(s.subtotal + s.gstAmount + s.packingCharge
      - s.milestoneDiscount - s.loyaltyDiscount - s.membershipDiscount - s.promoDiscount);

  it("recomputed total equals computeOrderTotals.total for varied scenarios", () => {
    const cases = [
      { items: [{ totalPrice: 280 }, { totalPrice: 220 }], gstPercent: 18, milestonePercent: 10, membershipPercent: 10 },
      { items: [{ totalPrice: 33.33 }, { totalPrice: 66.67 }], gstPercent: 18, milestonePercent: 5 },
      { items: [{ totalPrice: 1000 }], gstPercent: 5, milestonePercent: 10, promoPercent: 10 },
      { items: [{ totalPrice: 200 }], gstPercent: 5, packingCharge: 15 },
      { items: [{ totalPrice: 199.99 }], gstPercent: 12, membershipPercent: 7 },
    ];
    for (const c of cases) {
      const t = computeOrderTotals(c);
      expect(moneyEquals(recomputeAuthoritative(t), t.total)).toBe(true);
    }
  });
});
