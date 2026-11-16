import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ save: vi.fn(), minima: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/membership-plan-service", () => ({ readMembershipMinimums: mocks.minima, saveMembershipPlan: mocks.save }));
vi.mock("@/hooks/useCurrency", () => ({ useCurrency: () => "₹" }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: mocks.error } }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => ({ select: () => ({ eq: async () => ({ data: [
  { id: "b", tier: "bronze", is_enabled: true, price: 100, duration_months: 2, special_discount_percentage: 10, birthday_discount_percentage: 20 },
  { id: "s", tier: "silver", is_enabled: true, price: 150, duration_months: 2, special_discount_percentage: 15, birthday_discount_percentage: 20 },
] }) }) }) } }));
import { MembershipPlansSection } from "./MembershipPlansSection";

describe("membership plan minimum saving", () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.minima.mockResolvedValue({ bronze: 299, silver: null }); mocks.save.mockResolvedValue("b"); });
  it("saves the entered minimum only for the selected tier", async () => {
    render(<MembershipPlansSection storeId="store-1" />);
    const input = screen.getAllByLabelText("Min. order value (₹) — optional")[0];
    await waitFor(() => expect(input).toHaveValue(299));
    fireEvent.change(input, { target: { value: "500" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Bronze Plan" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith("store-1", "bronze", expect.objectContaining({ special_discount_percentage: 10, birthday_discount_percentage: 20 }), 500));
    expect(mocks.save).toHaveBeenCalledTimes(1);
  });
  it("clears the minimum when left blank", async () => {
    render(<MembershipPlansSection storeId="store-1" />);
    const input = screen.getAllByLabelText("Min. order value (₹) — optional")[0];
    await waitFor(() => expect(input).toHaveValue(299));
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Bronze Plan" }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith("store-1", "bronze", expect.any(Object), null));
  });
  it("rejects negative minimums without saving a plan", async () => {
    render(<MembershipPlansSection storeId="store-1" />);
    const input = screen.getAllByLabelText("Min. order value (₹) — optional")[0];
    await waitFor(() => expect(input).toHaveValue(299));
    fireEvent.change(input, { target: { value: "-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Bronze Plan" }));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalled();
  });
});