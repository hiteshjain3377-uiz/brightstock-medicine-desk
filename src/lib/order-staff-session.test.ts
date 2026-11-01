import { describe, expect, it } from "vitest";
import { credentialFingerprint, signStaffSession, verifyStaffSession } from "../../supabase/functions/_shared/order-staff-session";
import { canPerformDeletionAction } from "./order-deletion-access";
const secret = "isolated-test-signing-secret-not-a-live-key";
const credential = "isolated-test-password";
const scope = { storeId: "store-a", mode: "admin", counterName: null };
const token = async (mode: "admin" | "counter" = "admin", expiresAt = 2000) => signStaffSession({ storeId: "store-a", mode, counterName: mode === "counter" ? "Counter 1" : null, expiresAt, fingerprint: await credentialFingerprint(credential, secret) }, secret);
describe("reason-only deletion authorization", () => {
  it("authorizes a signed admin login without re-entering a password", async () => expect(await verifyStaffSession(await token(), secret, scope, credential, 1000)).toBe(true));
  it("allows notification and history reads with the verified admin sign-in", async () => {
    expect(canPerformDeletionAction("admin", "list")).toBe(true);
    expect(await verifyStaffSession(await token(), secret, scope, credential, 1000)).toBe(true);
    expect(await verifyStaffSession("", secret, scope, credential, 1000)).toBe(false);
  });
  it("authorizes the signed counter only to request, not delete", async () => {
    expect(await verifyStaffSession(await token("counter"), secret, { ...scope, mode: "counter", counterName: "Counter 1" }, credential, 1000)).toBe(true);
    expect(canPerformDeletionAction("counter", "request")).toBe(true);
    expect(canPerformDeletionAction("counter", "delete")).toBe(false);
    expect(canPerformDeletionAction("counter", "approve")).toBe(false);
  });
  it("rejects a forged token", async () => expect(await verifyStaffSession(`${(await token()).split(".")[0]}.fake`, secret, scope, credential, 1000)).toBe(false));
  it("rejects another store", async () => expect(await verifyStaffSession(await token(), secret, { ...scope, storeId: "store-b" }, credential, 1000)).toBe(false));
  it("rejects counter identity switching", async () => expect(await verifyStaffSession(await token("counter"), secret, { ...scope, mode: "counter", counterName: "Counter 2" }, credential, 1000)).toBe(false));
  it("rejects counter proof for admin operations", async () => expect(await verifyStaffSession(await token("counter"), secret, scope, credential, 1000)).toBe(false));
  it("rejects expired sign-in", async () => expect(await verifyStaffSession(await token("admin", 1000), secret, scope, credential, 1000)).toBe(false));
  it("rejects sessions after a password change", async () => expect(await verifyStaffSession(await token(), secret, scope, "rotated-test-password", 1000)).toBe(false));
  it("rejects absent counter credentials", async () => expect(await verifyStaffSession(await token("counter"), secret, { ...scope, mode: "counter", counterName: "Counter 1" }, "", 1000)).toBe(false));
});