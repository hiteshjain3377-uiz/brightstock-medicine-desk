import { describe, expect, it } from "vitest";
import { resolvePosGstSettings } from "./pos-gst-settings";

describe("independent GST settings", () => {
  it("preserves legacy inclusive enabled stores", () => {
    expect(resolvePosGstSettings({ prices_include_gst: true })).toEqual({ prices_include_gst: true, gst_enabled: true });
  });
  it("preserves legacy GST off stores", () => {
    expect(resolvePosGstSettings({ prices_include_gst: false }).gst_enabled).toBe(false);
  });
  it("allows exclusive prices with GST enabled", () => {
    expect(resolvePosGstSettings({ prices_include_gst: false, gst_enabled: true })).toEqual({ prices_include_gst: false, gst_enabled: true });
  });
  it("keeps GST off even when prices include GST", () => {
    expect(resolvePosGstSettings({ prices_include_gst: true, gst_enabled: false }).gst_enabled).toBe(false);
  });
});