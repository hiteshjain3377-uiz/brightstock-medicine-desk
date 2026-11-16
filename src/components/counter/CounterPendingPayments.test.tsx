import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CounterPendingPayments } from "./CounterPendingPayments";

const mocks = vi.hoisted(() => ({
  share: vi.fn(), wallet: vi.fn(), toast: vi.fn(), failPayment: false,
  addon: true, enabled: true, phone: "9876543210", paid: false,
  order: { id: "order-1", order_number: "C-101", order_type: "takeaway", total_amount: 54,
    subtotal: 50, tax_amount: 4, payment_status: "pending", created_at: "2026-11-16T09:00:00Z",
    counter_name: "Counter 1", customer_name: "Customer", payment_method: "cash" },
}));
vi.mock("@/hooks/useCurrency", () => ({ useCurrency: () => "₹" }));
vi.mock("@/hooks/useStoreAddons", () => ({ useStoreAddons: () => ({ hasAddon: () => mocks.addon }) }));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/lib/whatsapp-bill", () => ({ generateBillPdfAndSendWhatsApp: mocks.share }));
vi.mock("@/lib/salezy-wallet", () => ({ applySALEzyWalletTransaction: mocks.wallet }));
vi.mock("@/components/store/WalletRechargeDialog", () => ({ WalletRechargeDialog: () => null }));
vi.mock("@/components/store/MarkAsDueDialog", () => ({ MarkAsDueDialog: () => null }));
vi.mock("@/lib/supabase", () => ({ supabase: {
  from: (table: string) => {
    let update: Record<string, string> | null = null;
    let single = false;
    const result = () => {
      if (update && !mocks.failPayment) { mocks.paid = true; mocks.order.payment_method = update.payment_method; }
      const order = { ...mocks.order, customer_phone: mocks.phone, payment_status: mocks.paid ? "paid" : "pending" };
      return Promise.resolve({ data: table === "medico_stores"
        ? { name: "Pharmacy", slug: "pharmacy", wallet_enabled: true, whatsapp_bill_enabled: mocks.enabled }
        : table === "medico_order_items" ? [{ item_name: "Medicine", quantity: 1, total_price: 50 }]
        : single ? order : mocks.paid ? [] : [order],
        error: update && mocks.failPayment ? { message: "Payment failed" } : null });
    };
    const chain: any = { select: () => chain, neq: () => chain, eq: () => chain,
      gte: () => chain, in: () => chain, not: () => chain, order: result,
      maybeSingle: () => { single = true; return result(); },
      update: (values: Record<string, string>) => { update = values; return chain; },
      then: (resolve: any) => result().then(resolve) };
    return chain;
  },
  channel: () => { const chain: any = { on: () => chain, subscribe: () => chain }; return chain; },
  removeChannel: vi.fn(),
} }));

afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks(); mocks.failPayment = false; mocks.paid = false;
  mocks.addon = true; mocks.enabled = true; mocks.phone = "9876543210";
  mocks.share.mockResolvedValue(undefined);
});

describe("pending-payment WhatsApp bills", () => {
  it.each(["Cash", "UPI", "Card", "Wallet"])("shares the saved bill after %s payment", async method => {
    render(<CounterPendingPayments storeId="store-1" counterName="Counter 1" />);
    expect(screen.queryByRole("button", { name: "Send WhatsApp" })).toBeNull();
    fireEvent.click(await screen.findByRole("button", { name: new RegExp(`^${method}$`) }));
    fireEvent.click(await screen.findByRole("button", { name: "Send WhatsApp" }));
    await waitFor(() => expect(mocks.share).toHaveBeenCalledWith(expect.objectContaining({
      storeId: "store-1", orderNumber: "C-101", orderTotal: 54, subtotal: 50, gstAmount: 4,
      paymentMethod: method.toLowerCase(), customerPhone: "9876543210",
      items: [{ name: "Medicine", quantity: 1, totalPrice: 50 }],
    })));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Send WhatsApp" })).toBeNull());
  });
  it("never shares a payment that failed to save", async () => {
    mocks.failPayment = true;
    render(<CounterPendingPayments storeId="store-1" counterName="Counter 1" />);
    fireEvent.click(await screen.findByRole("button", { name: /^Cash$/ }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Error updating payment" })));
    expect(screen.queryByRole("button", { name: "Send WhatsApp" })).toBeNull();
    expect(mocks.share).not.toHaveBeenCalled();
  });
  it.each(["addon", "enabled", "phone"] as const)("keeps the %s requirement", async gate => {
    if (gate === "phone") mocks.phone = "";
    else mocks[gate] = false;
    render(<CounterPendingPayments storeId="store-1" counterName="Counter 1" />);
    fireEvent.click(await screen.findByRole("button", { name: /^Cash$/ }));
    await screen.findByRole("region", { name: "Payment Registered" });
    expect(screen.queryByRole("button", { name: "Send WhatsApp" })).toBeNull();
    expect(mocks.share).not.toHaveBeenCalled();
  });
  it("retains the registered bill for retry after sharing fails", async () => {
    mocks.share.mockRejectedValueOnce(new Error("Try again"));
    render(<CounterPendingPayments storeId="store-1" counterName="Counter 1" />);
    fireEvent.click(await screen.findByRole("button", { name: /^Cash$/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Send WhatsApp" }));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Couldn't share bill" })));
    expect(screen.getByRole("button", { name: "Send WhatsApp" })).toBeEnabled();
  });
});