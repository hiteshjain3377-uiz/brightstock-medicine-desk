import { useState } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MedicineStockFields, type MedicineStockValue } from "./MedicineStockFields";
import { packagingBaseUnits } from "./MedicinePackagingFields";

afterEach(cleanup);
const empty = (): MedicineStockValue => ({
  base_unit: "Tablet", pack_unit: "Strip", units_per_pack: "10", packs_per_box: "",
  content_size_value: "", content_size_unit: "", allow_loose_sale: true,
  stock_mode: "pack", stock_qty: "", price: "", stock: "", purchase_unit: "",
  batches: [], pack_options: [],
});

function MultipleMedicines() {
  const [values, setValues] = useState([empty(), empty()]);
  return <>{values.map((value, index) => <section key={index} aria-label={`Medicine ${index + 1}`}>
    <MedicineStockFields value={value} onChange={patch => setValues(list => list.map((v, i) => i === index ? { ...v, ...patch } : v))} />
    <output aria-label="Stored units">{packagingBaseUnits(value)}</output>
    <output aria-label="Pack sizes">{JSON.stringify(value.pack_options)}</output>
  </section>)}</>;
}

describe("independent packing and stock for multiple medicines", () => {
  it("converts the second medicine's 3 strips of 10 to 30 units without changing the first", () => {
    render(<MultipleMedicines />);
    const second = within(screen.getByRole("region", { name: "Medicine 2" }));
    fireEvent.change(second.getByRole("spinbutton", { name: "Stock quantity" }), { target: { value: "3" } });
    expect(second.getByLabelText("Stored units")).toHaveTextContent(/^30$/);
    expect(within(screen.getByRole("region", { name: "Medicine 1" })).getByLabelText("Stored units")).toHaveTextContent(/^0$/);
  });
  it("uses the second medicine's batch total as loose stock without copying batches to the first", () => {
    render(<MultipleMedicines />);
    const second = within(screen.getByRole("region", { name: "Medicine 2" }));
    fireEvent.click(second.getByRole("button", { name: "Add batch" }));
    fireEvent.change(second.getByRole("spinbutton", { name: "Batch quantity 1 in Tablets" }), { target: { value: "17" } });
    expect(second.getByLabelText("Stored units")).toHaveTextContent(/^17$/);
    expect(within(screen.getByRole("region", { name: "Medicine 1" })).queryByRole("spinbutton", { name: "Batch quantity 1 in Tablets" })).toBeNull();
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