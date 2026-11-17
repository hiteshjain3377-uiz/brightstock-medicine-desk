import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
const writes = vi.hoisted(() => ({ updateRow: vi.fn().mockResolvedValue({ error: null }), insertRow: vi.fn().mockResolvedValue({ error: null }) }));
vi.mock("@/lib/offline/writes", () => writes);
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: () => { const q = { select: () => q, eq: () => q, maybeSingle: async () => ({ data: null }), order: async () => ({ data: [] }) }; return q; } } }));
import { StockOutDialog } from "./StockOutDialog";
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("single medicine decimal-backed stock-out", () => {
  const show = () => render(<StockOutDialog storeId="s" item={{ id: "m", name: "Medicine", stock: 175.000, price: 5, is_available: true, expired: true }} onClose={vi.fn()} onDone={vi.fn()} />);
  it("removes exactly 3.000 from 175.000 and records 172 remaining", async () => {
    show();
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "3.000" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Stock Out" }));
    await waitFor(() => expect(writes.updateRow).toHaveBeenCalledWith("s", "catalog_items", "m", { stock: 172 }, expect.anything()));
    expect(writes.insertRow).toHaveBeenCalledWith("s", "inventory_stock_outs", expect.objectContaining({ quantity: 3, stock_before: 175, stock_after: 172 }), expect.anything());
  });
  it("does not truncate a typed fractional removal to a whole tablet", () => {
    show();
    fireEvent.change(screen.getAllByRole("spinbutton")[0], { target: { value: "3.5" } });
    expect(screen.getByRole("button", { name: "Confirm Stock Out" })).toBeDisabled();
  });
});