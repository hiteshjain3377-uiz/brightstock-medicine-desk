import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import AddonPurchaseSection from "./AddonPurchaseSection";

const mocks = vi.hoisted(() => ({
  tier: "starter" as "starter" | "pro" | "local" | null,
  loading: false,
  owned: false,
  toast: vi.fn(),
  invoke: vi.fn(),
}));
vi.mock("@/hooks/useSubscriptionTier", () => ({
  useSubscriptionTier: () => ({ tier: mocks.tier, isLoading: mocks.loading }),
}));
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock("@/hooks/useStoreAddons", () => ({
  useStoreAddons: () => ({ hasAddon: (key: string) => mocks.owned && key === "whatsapp_bill", isLoading: false, refetch: vi.fn() }),
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: mocks.invoke } } }));
vi.mock("@/lib/supabase", () => ({
  supabase: { from: (table: string) => ({
    select: () => ({
      eq: () => ({
        maybeSingle: async () => ({ data: { name: "SALEzy Test", email: "" } }),
        order: async () => ({ data: table === "medico_addon_plans" ? [{
          id: "plan-1", addon_key: "whatsapp_bill", name: "WhatsApp Bill Sharing",
          price: 100, duration_months: 12, is_active: true,
        }] : [] }),
      }),
    }),
  }) },
}));

const props = { storeId: "store-1", currencySymbol: "₹", adjustPrice: (n: number) => n };
afterEach(() => {
  cleanup();
  mocks.tier = "starter";
  mocks.loading = false;
  mocks.owned = false;
  vi.clearAllMocks();
});

describe("add-on purchase entry points", () => {
  it.each(["starter", "local"] as const)("blocks direct purchase events on %s", async tier => {
    mocks.tier = tier;
    render(<AddonPurchaseSection {...props} />);
    expect(await screen.findByRole("button", { name: "Pro plan required" })).toBeDisabled();
    await act(async () => {});
    act(() => window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: "whatsapp_bill" })));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Pro plan required" })));
    expect(mocks.invoke).not.toHaveBeenCalled();
    expect(document.querySelector('script[src*="checkout.razorpay"]')).toBeNull();
  });
  it("preserves owned status but blocks renewal on Starter", async () => {
    mocks.owned = true;
    render(<AddonPurchaseSection {...props} />);
    expect(await screen.findByRole("button", { name: "Pro plan required" })).toBeDisabled();
    expect(screen.getByText("Active")).toBeInTheDocument();
  });
  it("enables Pro purchase and refreshes the external listener after a downgrade", async () => {
    mocks.tier = "pro";
    const { rerender } = render(<AddonPurchaseSection {...props} />);
    expect(await screen.findByRole("button", { name: "Buy Add-on" })).toBeEnabled();
    mocks.tier = "starter";
    rerender(<AddonPurchaseSection {...props} />);
    act(() => window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: "whatsapp_bill" })));
    await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Pro plan required" })));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
  it("blocks headless purchase events while the tier is loading", async () => {
    mocks.tier = "pro";
    mocks.loading = true;
    render(<AddonPurchaseSection {...props} headless />);
    await act(async () => {});
    act(() => window.dispatchEvent(new CustomEvent("open-addon-purchase", { detail: "whatsapp_bill" })));
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "Pro plan required" }));
    expect(mocks.invoke).not.toHaveBeenCalled();
  });
});