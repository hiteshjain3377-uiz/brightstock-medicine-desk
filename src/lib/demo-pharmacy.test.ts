import { describe, expect, it } from "vitest";
import { demoFrom, DEMO_STORE_ID } from "./demo-supabase";

describe("pharmacy demo stock", () => {
  it("keeps variant stock totals aligned with the parent and bills their own prices", async () => {
    const { data: items } = await demoFrom("salezy_catalog_items").select("*").eq("store_id", DEMO_STORE_ID);
    const { data: variants } = await demoFrom("salezy_item_variants").select("*").eq("store_id", DEMO_STORE_ID);
    const parent = items.find((item: { name: string }) => item.name === "Paracetamol 500mg Tablet");
    expect(parent).toBeDefined();
    const skus = variants.filter((variant: { catalog_item_id: string }) => variant.catalog_item_id === parent?.id);
    expect(skus.map((variant: { price: number }) => variant.price)).toEqual([30, 45]);
    expect(skus.reduce((total: number, variant: { stock: number }) => total + variant.stock, 0)).toBe(parent?.stock);
    expect(parent?.store_id).toBe(DEMO_STORE_ID);
  });
});