import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ from: vi.fn(), mode: vi.fn(), demo: vi.fn() }));
vi.mock("@/lib/supabase", () => ({ supabase: { from: mocks.from } }));
vi.mock("@/lib/storage-mode", () => ({ getStorageModeSync: mocks.mode }));
vi.mock("@/lib/demo-supabase", () => ({ isDemoMode: mocks.demo }));
import { DEFAULT_TEMPLATES, loadReminderTemplates } from "./reminder-templates";

describe("store-scoped reminder loading", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    mocks.mode.mockReturnValue("cloud");
    mocks.demo.mockReturnValue(false);
  });
  it("does not read the operational host for Local stores", async () => {
    mocks.mode.mockReturnValue("local");
    expect(await loadReminderTemplates("local-store")).toEqual(DEFAULT_TEMPLATES);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("isolates demo caches from real store templates", async () => {
    mocks.demo.mockReturnValue(true);
    localStorage.setItem("medico-reminder-templates:store-a", JSON.stringify([{ id: "private", name: "Private", body: "Private data", links: [] }]));
    expect(await loadReminderTemplates("store-a")).toEqual(DEFAULT_TEMPLATES);
    expect(mocks.from).not.toHaveBeenCalled();
  });
  it("falls back only to the requested store's cache when the optional table is missing", async () => {
    mocks.from.mockImplementation(() => { throw new Error("Optional table unavailable"); });
    localStorage.setItem("medico-reminder-templates:other", JSON.stringify([{ id: "other", name: "Other", body: "Other", links: [] }]));
    expect(await loadReminderTemplates("store-a")).toEqual(DEFAULT_TEMPLATES);
  });
  it("queries MEDIco templates with the exact store scope and returns saved messages", async () => {
    const rows = [{ id: "saved", name: "Saved reminder", body: "Hi", links: [], is_default: true }];
    const order = vi.fn().mockResolvedValue({ data: rows, error: null });
    const eq = vi.fn().mockReturnValue({ order });
    mocks.from.mockReturnValue({ select: vi.fn().mockReturnValue({ eq }) });
    expect(await loadReminderTemplates("store-a")).toEqual(rows);
    expect(mocks.from).toHaveBeenCalledWith("medico_reminder_templates");
    expect(eq).toHaveBeenCalledWith("store_id", "store-a");
  });
});