import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MedicineStockFields, type MedicineStockValue } from "./MedicineStockFields";
import { MedicinePaymentFields } from "./MedicinePaymentFields";
import { medicinePurchaseTotals, type PurchaseForm } from "@/lib/medicine-inventory";
import { packagingBaseUnits } from "./MedicinePackagingFields";

afterEach(cleanup);
const empty = (): MedicineStockValue => ({
  base_unit: "Tablet", pack_unit: "Strip", units_per_pack: "10", packs_per_box: "",
  content_size_value: "", content_size_unit: "", allow_loose_sale: true,
  stock_mode: "pack", stock_qty: "", price: "", stock: "", purchase_unit: "",
  cost_price: "", tax_mode: "exclusive",
  batches: [], pack_options: [],
});

function MultipleMedicines() {
  const [values, setValues] = useState([empty(), empty()]);
  return <>{values.map((value, index) => <section key={index} aria-label={`Medicine ${index + 1}`}>
    <MedicineStockFields value={value} onChange={patch => setValues(list => list.map((v, i) => i === index ? { ...v, ...patch } : v))} />
    <output aria-label="Stored units">{packagingBaseUnits(value)}</output>
    <output aria-label="Pack sizes">{JSON.stringify(value.pack_options)}</output>
    <output aria-label="Minimum units">{value.minimum_stock ?? "default"}</output>
  </section>)}</>;
}

describe("independent packing and stock for multiple medicines", () => {
  it("keeps a minimum of five on medicine two independent from medicine one", () => {
    render(<MultipleMedicines />);
    const second = within(screen.getByRole("region", { name: "Medicine 2" }));
    fireEvent.change(second.getByRole("spinbutton", { name: /^Minimum stock$/ }), { target: { value: "5" } });
    expect(second.getByLabelText("Minimum units")).toHaveTextContent(/^5$/);
    expect(within(screen.getByRole("region", { name: "Medicine 1" })).getByLabelText("Minimum units")).toHaveTextContent(/^default$/);
  });
  it("converts the second medicine's 3 strips of 10 to 30 units without changing the first", () => {
    render(<MultipleMedicines />);
    const second = within(screen.getByRole("region", { name: "Medicine 2" }));
    fireEvent.change(second.getByRole("spinbutton", { name: "Stock quantity" }), { target: { value: "3" } });
    expect(second.getByLabelText("Stored units")).toHaveTextContent(/^30$/);
    expect(within(screen.getByRole("region", { name: "Medicine 1" })).getByLabelText("Stored units")).toHaveTextContent(/^0$/);
  });
  it("saves an extra strip of 15 only on the selected medicine", () => {
    render(<MultipleMedicines />);
    const second = within(screen.getByRole("region", { name: "Medicine 2" }));
    fireEvent.click(second.getByRole("button", { name: "Add size" }));
    fireEvent.change(second.getByRole("spinbutton", { name: "Tablets in pack size 1" }), { target: { value: "15" } });
    fireEvent.change(second.getByRole("spinbutton", { name: "MRP for pack size 1" }), { target: { value: "45" } });
    expect(JSON.parse(second.getByLabelText("Pack sizes").textContent || "[]")).toEqual([{ units: "15", price: "45", label: "" }]);
    expect(within(screen.getByRole("region", { name: "Medicine 1" })).getByLabelText("Pack sizes")).toHaveTextContent(/^\[\]$/);
  });
});

const purchase = (patch: Partial<PurchaseForm> = {}): PurchaseForm => ({
  payment_status: "full", payment_mode: "cash", payment_reference: "", payment_notes: "", amount_paid: "",
  vendor_name: "", vendor_type: "", receipt_number: "", receipt_date: "",
  cost_price: "10", tax_mode: "exclusive", stock: "", stock_qty: "3", gst_rate: "12", ...patch,
});

function PaymentHarness() {
  const [value, setValue] = useState(purchase());
  return <MedicinePaymentFields value={value} onChange={patch => setValue(current => ({ ...current, ...patch }))} />;
}

function PurchaseUnitHarness() {
  const [value, setValue] = useState(empty());
  return <MedicineStockFields value={value} onChange={patch => setValue(current => ({ ...current, ...patch }))} />;
}

describe("purchase unit follows the base unit", () => {
  it("selects tablet as the purchase unit when the base unit is tablet", () => {
    render(<PurchaseUnitHarness />);
    expect(screen.getByRole("combobox", { name: "Purchase unit" })).toHaveTextContent("Tablet");
  });
});

describe("purchase payment and tax totals", () => {
  it("adds GST on top of the cost when tax is exclusive", () => {
    const totals = medicinePurchaseTotals(purchase());
    expect(totals.base).toBe(30);
    expect(totals.gst).toBe(3.6);
    expect(totals.total).toBe(33.6);
    expect(totals.paid).toBe(33.6);
    expect(totals.balance).toBe(0);
  });
  it("takes GST out of the cost when tax is inclusive", () => {
    const totals = medicinePurchaseTotals(purchase({ cost_price: "112", stock_qty: "1", tax_mode: "inclusive" }));
    expect(totals.base).toBe(100);
    expect(totals.gst).toBe(12);
    expect(totals.total).toBe(112);
  });
  it("leaves the balance due when only part is paid now", () => {
    const totals = medicinePurchaseTotals(purchase({ payment_status: "advance", amount_paid: "10" }));
    expect(totals.paid).toBe(10);
    expect(totals.balance).toBe(23.6);
  });
  it("shows the calculated totals and updates them in the payment subsection", () => {
    render(<PaymentHarness />);
    expect(screen.getByText("Balance due: ₹0.00")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Advance" }));
    fireEvent.change(screen.getByLabelText("Amount paid now (₹)"), { target: { value: "10" } });
    expect(screen.getByText("Balance due: ₹23.60")).toBeTruthy();
  });
});