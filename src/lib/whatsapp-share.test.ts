import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { whatsappShareUrl } from "./whatsapp-share";

let openWhatsAppShare: typeof import("./whatsapp-share").openWhatsAppShare;
beforeEach(async () => {
  vi.resetModules();
  localStorage.setItem("glamzy_whatsapp_mode", "web");
  ({ openWhatsAppShare } = await import("./whatsapp-share"));
});

afterEach(() => vi.restoreAllMocks());

describe("WhatsApp sharing", () => {
  it("builds a native app link for the same chat", () => {
    return import("./whatsapp-share").then(({ whatsappAppUrl }) => {
      expect(whatsappAppUrl("9876543210", "Hi 👋")).toBe("whatsapp://send?phone=919876543210&text=Hi%20%F0%9F%91%8B");
    });
  });
  it("opens WhatsApp Web on Windows POS hardware with the bill link intact", () => {
    const message = "Bill ₹54\nhttps://menufy.bisionn.in/bill/test/123?t=abcd";
    const url = new URL(whatsappShareUrl("9876543210", message, "Windows NT 10.0"));
    expect(url.origin).toBe("https://web.whatsapp.com");
    expect(url.searchParams.get("phone")).toBe("919876543210");
    expect(url.searchParams.get("text")).toBe(message);
  });
  it("keeps membership links and emoji on mobile HTTPS sharing", () => {
    const message = "Hi 👋\nhttps://menufy.bisionn.in/membership-card/abc";
    const url = new URL(whatsappShareUrl("+91 98765 43210", message, "Android"));
    expect(url.origin).toBe("https://api.whatsapp.com");
    expect(url.searchParams.get("text")).toBe(message);
  });
  it("prefixes ten-digit local numbers even when their first digits are 91", () => {
    expect(new URL(whatsappShareUrl("9123456789", "card", "Windows")).searchParams.get("phone")).toBe("919123456789");
  });
  it("preserves already international numbers", () => {
    expect(new URL(whatsappShareUrl("+44 7700 900123", "bill", "Windows")).searchParams.get("phone")).toBe("447700900123");
  });
  it("opens a named tab for the fixed WhatsApp destination", () => {
    const tab = { opener: window, focus: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    openWhatsAppShare("9876543210", "membership");
    expect(open.mock.calls[0][0]).toContain("https://web.whatsapp.com/send?");
    expect(open.mock.calls[0][1]).toBe("glamzy_whatsapp_share");
  });
  it("reuses one open tab for successive bill and membership shares", () => {
    const tab = { opener: window, closed: false, location: { href: "" }, focus: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    openWhatsAppShare("9876543210", "bill");
    openWhatsAppShare("9123456789", "membership card link");
    expect(open).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][1]).toBe("glamzy_whatsapp_share");
    const latest = new URL(tab.location.href);
    expect(latest.searchParams.get("phone")).toBe("919123456789");
    expect(latest.searchParams.get("text")).toBe("membership card link");
    expect(tab.focus).toHaveBeenCalledTimes(2);
  });
  it("opens a replacement after the user closes the sharing tab", () => {
    const tab = { opener: window, closed: false, focus: vi.fn() };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    openWhatsAppShare("9876543210", "bill");
    tab.closed = true;
    openWhatsAppShare("9876543210", "card");
    expect(open).toHaveBeenCalledTimes(2);
    expect(open.mock.calls[1][1]).toBe("glamzy_whatsapp_share");
  });
  it("uses same-tab fallback when an isolated tab cannot be navigated", () => {
    const tab = {
      opener: window, closed: false, focus: vi.fn(), close: vi.fn(),
      location: { set href(_url: string) { throw new DOMException("Navigation blocked", "SecurityError"); } },
    };
    const open = vi.fn(() => tab);
    const assign = vi.fn();
    vi.stubGlobal("window", { open, location: { assign } });
    try {
      openWhatsAppShare("9876543210", "bill");
      openWhatsAppShare("9876543210", "membership");
      expect(open).toHaveBeenCalledTimes(1);
      expect(new URL(assign.mock.calls[0][0]).searchParams.get("text")).toBe("membership");
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("still redirects when an asynchronous save caused the popup to be blocked", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const assign = vi.fn();
    vi.stubGlobal("window", { open: vi.fn(() => null), location: { assign } });
    try {
      openWhatsAppShare("9876543210", "bill");
      expect(new URL(assign.mock.calls[0][0]).searchParams.get("text")).toBe("bill");
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
