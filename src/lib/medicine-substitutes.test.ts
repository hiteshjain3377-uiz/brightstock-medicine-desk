import { describe, expect, it, vi, afterEach } from "vitest";
import { confirmedSubstituteChoice, findStockedSubstitutes, knownExpired, originalInventoryStatus, remainingMedicineStock, stockedMedicineChoices, type MedicineStockItem } from "./medicine-substitutes";
import { loadMedicineReference, loadReferenceJson, medicineReferenceKey, medicineReferenceShard, validateMedicineReference, type MedicineReference } from "./medicine-reference";

const original: MedicineReference = { name: "Original 5mg Tablet", prescription: null, composition: "", substitutes: ["Listed 5mg Tablet"], sideEffects: [], uses: [], chemicalClass: "", therapeuticClass: "" };
const item: MedicineStockItem = { id: "one", store_id: "store", name: "Listed 5mg Tablet", price: 17, stock: 5, is_available: true };
const today = "2026-11-12";
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("explicit medicine substitutes", () => {
  it("uses listed relationships only, not similar ingredients, reverse or transitive names", () => {
    const rows = [item, { ...item, id: "similar", name: "Similar 5mg Tablet" }, { ...item, id: "next", name: "Next 5mg Tablet" }];
    expect(findStockedSubstitutes(original, rows, [], [], "store", today).map(r => r.item.id)).toEqual(["one"]);
    expect(findStockedSubstitutes({ ...original, substitutes: [] }, rows, [], [], "store", today)).toEqual([]);
  });
  it("ignores only casing and whitespace, not strength, form or release", () => {
    expect(medicineReferenceKey(" LISTED   5mg Tablet ")).toBe("listed 5mg tablet");
    expect(findStockedSubstitutes(original, [{ ...item, name: "Listed 50mg Tablet" }, { ...item, name: "Listed 5mg Tablet SR" }, { ...item, name: "Listed 5mg Capsule" }], [], [], "store", today)).toEqual([]);
  });
  it("never suggests other stores, unavailable, untracked or sold-out items", () => {
    expect(findStockedSubstitutes(original, [{ ...item, store_id: "other" }, { ...item, stock: null }, { ...item, stock: 0 }, { ...item, is_available: false }], [], [], "store", today)).toEqual([]);
  });
  it("deducts all parent and same-variant cart lines", () => {
    const sku = { id: "sku", catalog_item_id: "one", store_id: "store", name: "Pack", price: 20, stock: 2 };
    expect(remainingMedicineStock(item, sku, [{ itemId: "one", variantId: "sku", quantity: 2 }])).toBe(0);
    expect(findStockedSubstitutes(original, [item], [sku], [{ itemId: "one", variantId: "sku", quantity: 2 }], "store", today)).toEqual([]);
    expect(remainingMedicineStock({ ...item, stock: 3 }, sku, [{ itemId: "one", variantId: "other", quantity: 3 }])).toBe(0);
  });
  it("requires stocked available variants and cannot bypass them using the parent", () => {
    const sku = { id: "sku", catalog_item_id: "one", store_id: "store", name: "Pack", price: 20, stock: 0 };
    expect(stockedMedicineChoices([item], [sku], [], "store", today)).toEqual([]);
    expect(stockedMedicineChoices([item], [{ ...sku, stock: 2, is_available: false }], [], "store", today)).toEqual([]);
    expect(stockedMedicineChoices([item], [{ ...sku, stock: 2 }], [], "store", today)[0].variant?.price).toBe(20);
  });
  it("excludes known expired stock but does not invent dates or inherit explicit independent dates", () => {
    expect(knownExpired("2026-11-11", today)).toBe(true);
    expect(knownExpired(null, today)).toBe(false);
    expect(stockedMedicineChoices([{ ...item, expiry_date: "2026-11-11" }], [], [], "store", today)).toEqual([]);
    const sku = { id: "sku", catalog_item_id: "one", store_id: "store", name: "Pack", price: 20, stock: 2, use_item_dates: false, expiry_date: "2027-01-01" };
    expect(stockedMedicineChoices([{ ...item, expiry_date: "2026-11-11" }], [sku], [], "store", today)).toHaveLength(1);
    expect(stockedMedicineChoices([{ ...item, expiry_date: "2026-11-11" }], [{ ...sku, use_item_dates: true }], [], "store", today)).toEqual([]);
    expect(stockedMedicineChoices([{ ...item, expiry_date: "2026-11-11" }], [{ ...sku, use_item_dates: undefined }], [], "store", today)).toEqual([]);
    expect(stockedMedicineChoices([{ ...item, expiry_date: "2026-11-11" }], [{ ...sku, expiry_date: null }], [], "store", today)).toHaveLength(1);
  });
  it("distinguishes missing medicine from saved unavailable medicine store-locally", () => {
    expect(originalInventoryStatus(item.name, [], "store")).toBe("missing");
    expect(originalInventoryStatus(item.name, [{ ...item, stock: 0 }], "store")).toBe("unavailable");
    expect(originalInventoryStatus(item.name, [item], "other")).toBe("missing");
  });
  it("requires explicit confirmation and returns the actual stock ID and price", () => {
    const choice = { item, remaining: 5 };
    expect(confirmedSubstituteChoice(false, original, choice, [item], [], [], "store")).toBeUndefined();
    expect(confirmedSubstituteChoice(true, original, choice, [item], [], [], "store")?.item).toEqual(item);
    expect(confirmedSubstituteChoice(true, original, choice, [{ ...item, stock: 0 }], [], [], "store")).toBeUndefined();
    expect(confirmedSubstituteChoice(true, original, choice, [item], [], [{ itemId: item.id, quantity: 5 }], "store")).toBeUndefined();
    expect(confirmedSubstituteChoice(true, original, choice, [item], [], [], "other")).toBeUndefined();
  });
});

describe("reference integrity and offline loading", () => {
  it("preserves unknown prescription/composition and rejects invalid clinical types", () => {
    expect(validateMedicineReference(original)).toBe(true);
    expect(original.prescription).toBeNull();
    expect(original.composition).toBe("");
    expect(validateMedicineReference({ ...original, prescription: "false" })).toBe(false);
    expect(validateMedicineReference({ ...original, uses: [3] })).toBe(false);
  });
  it("uses deterministic full-name shards without collapsing strengths", () => {
    expect(medicineReferenceShard(" Listed 5mg Tablet ")).toBe(medicineReferenceShard(item.name));
    expect(medicineReferenceKey("Listed 50mg Tablet")).not.toBe(medicineReferenceKey(item.name));
  });
  it("fails closed on cold offline lookups", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    vi.stubGlobal("caches", undefined);
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(loadReferenceJson("/cold-offline.json")).rejects.toThrow("Internet");
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("retries failed requests without caching their errors", async () => {
    vi.stubGlobal("caches", undefined); vi.stubGlobal("navigator", { onLine: true });
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("failed", { status: 503 })).mockResolvedValueOnce(new Response('{"ok":true}'));
    vi.stubGlobal("fetch", fetcher);
    await expect(loadReferenceJson("/retry-test.json")).rejects.toThrow("unavailable");
    await expect(loadReferenceJson("/retry-test.json")).resolves.toEqual({ ok: true });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("loads previously cached reference offline without network access", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    vi.stubGlobal("caches", { keys: async () => [], open: async () => ({ match: async () => new Response(JSON.stringify({ data: original })) }) });
    const fetcher = vi.fn(); vi.stubGlobal("fetch", fetcher);
    await expect(loadReferenceJson("/cached-test.json")).resolves.toEqual({ data: original });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("rejects conflicting records rather than combining clinical information", async () => {
    vi.stubGlobal("caches", undefined); vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ [medicineReferenceKey("Conflict medicine")]: [original, { ...original, composition: "Different" }] }))));
    await expect(loadMedicineReference("Conflict medicine")).rejects.toThrow("Conflicting");
  });
});