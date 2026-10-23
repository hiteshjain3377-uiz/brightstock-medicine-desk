// Exercise the actual expressions on the registration page without sending
// payments or creating stores in the shared backend.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync(new URL("../pages/CreateStore.tsx", import.meta.url), "utf8");
const paymentHandler = source.slice(source.indexOf("const handleConfirmPayment ="));
const bypassCondition = paymentHandler.match(/if \(([^\n]+)\) \{\s*await createStoreAfterPayment\(null\)/)?.[1];
const statusExpression = source.match(/registration_fee: registrationFee,\s*payment_status: ([^\n]+),/)?.[1];

function skipsPayment(totalAmount: number, isFreeTrial: boolean): boolean {
  if (!bypassCondition) throw new Error("Registration payment condition missing");
  return new Function("totalAmount", "isFreeTrial", `return (${bypassCondition});`)(totalAmount, isFreeTrial);
}

function registrationStatus(totalAmount: number, paymentInfo: { paymentId: string } | null, isFreeTrial: boolean): string {
  if (!statusExpression) throw new Error("Registration payment status missing");
  return new Function("totalAmount", "paymentInfo", "isFreeTrial", `return (${statusExpression});`)(totalAmount, paymentInfo, isFreeTrial);
}

describe("Uploaded create-store payment fix", () => {
  it("requires payment for a free trial with the 789 registration fee", () => {
    expect(skipsPayment(789, true)).toBe(false);
  });

  it("requires payment when add-ons or GST make the total positive", () => {
    expect(skipsPayment(100, true)).toBe(false);
    expect(skipsPayment(18, true)).toBe(false);
  });

  it("skips the gateway only for a nonpositive total", () => {
    expect(skipsPayment(0, true)).toBe(true);
    expect(skipsPayment(0, false)).toBe(true);
    expect(skipsPayment(-1, false)).toBe(true);
  });

  it("marks a verified paid free-trial registration completed", () => {
    expect(registrationStatus(789, { paymentId: "pay_verified_test" }, true)).toBe("completed");
  });

  it("marks a zero-total registration completed without payment", () => {
    expect(registrationStatus(0, null, true)).toBe("completed");
  });

  it("leaves a positive total without payment pending", () => {
    expect(registrationStatus(789, null, true)).toBe("pending");
    expect(registrationStatus(789, null, false)).toBe("pending");
  });
});