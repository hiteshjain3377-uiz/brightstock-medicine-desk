import { describe, expect, it } from "vitest";
import { getPresetBusinessRange } from "./business-day";

describe("counter order date presets", () => {
  it("keeps orders before the 05:00 IST refresh in the previous business day", () => {
    expect(getPresetBusinessRange("today", "05:00", new Date("2026-10-25T22:00:00Z"))).toEqual({
      start: "2026-10-24T23:30:00.000Z", end: "2026-10-25T23:30:00.000Z",
    });
  });
});