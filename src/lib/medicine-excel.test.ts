import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { medicineExcelExportRow, medicineExcelWorkbook, parseMedicineExcelRow } from "./medicine-excel";

const row = { "Medicine Name": "Paracetamol 500mg", Category: "Tablet", "Stock Quantity": 7, "Add Stock As": "Packs", "MRP per Pack / Unit": 30, "Units per Pack": 10, "Batch Number": "B-12", "Expiry Date": "2028-11-30", Manufacturer: "Example Labs", "Rack / Location": "A-12", "Minimum Stock": 5, "Minimum Stock Unit": "Packs" };
describe("medicine Excel rules", () => {
  it("converts seven packs of ten into 70 base units and batch units", () => {
    const r = parseMedicineExcelRow(row);
    expect(r.errors).toEqual([]);
    expect(r.payload.stock).toBe(70);
    expect(r.payload.medicine_batches[0].qty).toBe(70);
  });
  it("retains manufacturer and rack independently", () => {
    const r = parseMedicineExcelRow(row);
    expect(r.payload.manufacturer).toBe("Example Labs");
    expect(r.payload.rack_location).toBe("A-12");
  });
  it("keeps optional MFG empty", () => expect(parseMedicineExcelRow(row).payload.manufacture_date).toBeNull());
  it("requires batch number", () => expect(parseMedicineExcelRow({ ...row, "Batch Number": "" }).errors).toContain("Batch number is required"));
  it("requires expiry date", () => expect(parseMedicineExcelRow({ ...row, "Expiry Date": "" }).errors).toContain("Expiry date is required"));
  it("retains per-medicine pack minimum", () => {
    const r = parseMedicineExcelRow(row);
    expect(r.payload.minimum_stock).toBe(5);
    expect(r.payload.minimum_stock_unit).toBe("pack");
  });
  it("blank minimum inherits alert default", () => expect(parseMedicineExcelRow({ ...row, "Minimum Stock": "" }).payload.minimum_stock).toBeNull());
  it("converts two boxes of five strips of ten to 100 tablets", () => expect(parseMedicineExcelRow({ ...row, "Add Stock As": "Boxes", "Stock Quantity": 2, "Packs per Box": 5 }).payload.stock).toBe(100));
  it("rejects fractional stock instead of truncating", () => expect(parseMedicineExcelRow({ ...row, "Stock Quantity": 1.5 }).errors).toContain("Stock Quantity must be a whole number of 0 or more"));
  it("rejects fractional pack size", () => expect(parseMedicineExcelRow({ ...row, "Units per Pack": 10.5 }).errors).toContain("Units per Pack must be a whole number of 1 or more"));
  it("rejects invalid dates", () => expect(parseMedicineExcelRow({ ...row, "Expiry Date": "2028-02-30" }).errors).toContain("Enter a valid MFG and expiry date"));
  it("reads Excel serial dates", () => expect(parseMedicineExcelRow({ ...row, "Expiry Date": 47000 }).errors).toEqual([]));
  it("cannot enable zero stock", () => expect(parseMedicineExcelRow({ ...row, "Stock Quantity": 0, Available: "Yes" }).payload.is_available).toBe(false));
  it("cannot enable expired stock", () => expect(parseMedicineExcelRow({ ...row, "Expiry Date": "2020-01-01", Available: "Yes" }).payload.is_available).toBe(false));
  it("requires each row's own category", () => expect(parseMedicineExcelRow({ ...row, Category: "" }).errors).toContain("Category is required"));
  it("retains extra pack choices", () => expect(parseMedicineExcelRow({ ...row, "Extra Pack Sizes (JSON)": '[{"units":15,"price":45,"label":"Strip of 15"}]' }).payload.pack_options).toEqual([{ units: 15, price: 45, label: "Strip of 15" }]));
  it("rejects batches whose stock total does not match", () => expect(parseMedicineExcelRow({ ...row, "Saved Batches (JSON)": '[{"id":"b","batch_number":"B-12","expiry_date":"2028-11-30","qty":5}]' }).errors).toContain("Saved Batches (JSON) is invalid or batch quantities do not match stock"));
  it("roundtrips packing, optional details and batch stock through Excel", () => {
    const original = parseMedicineExcelRow({ ...row, "Content Size": 500, "Content Unit": "mg", Barcode: "12345678", "HSN Code": "3004", "GST Rate": 12, SKU: "MED-12" }).payload;
    const wb = medicineExcelWorkbook([medicineExcelExportRow(original, "Tablet")]);
    const read = XLSX.read(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
    const r = parseMedicineExcelRow(XLSX.utils.sheet_to_json<Record<string, unknown>>(read.Sheets.Medicines)[0]);
    expect(r.errors).toEqual([]);
    expect(r.payload).toEqual(original);
  });
});