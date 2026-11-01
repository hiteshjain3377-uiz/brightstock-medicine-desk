import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("./app-update", () => ({ blockAppRefresh: () => state.unblock }));
const state = vi.hoisted(() => ({ unblock: vi.fn() }));
import { imageDimensions, inspectImage, isWebp, prepareUploadedImage } from "./image-webp";

function webp(chunk = "VP8L", payload = [0, 0, 0, 0]) {
  const bytes = new Uint8Array(20 + payload.length + payload.length % 2);
  bytes.set(new TextEncoder().encode("RIFF")); bytes.set(new TextEncoder().encode("WEBP"), 8);
  bytes.set(new TextEncoder().encode(chunk), 12); bytes.set(payload, 20);
  const view = new DataView(bytes.buffer); view.setUint32(4, bytes.length - 8, true); view.setUint32(16, payload.length, true);
  return bytes;
}
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
function file(bytes: Uint8Array, name = "photo.png") {
  const value = new File([new Uint8Array(bytes).buffer], name, { type: "image/png" });
  Object.defineProperty(value, "arrayBuffer", { value: async () => bytes.buffer });
  return value;
}
beforeEach(() => { vi.restoreAllMocks(); state.unblock.mockClear(); });
describe("WebP upload rules", () => {
  it("recognizes real WebP bytes and rejects renamed PNG bytes", () => {
    expect(isWebp(webp())).toBe(true); expect(isWebp(png)).toBe(false);
  });
  it("rejects animated WebP without flattening it", () => {
    expect(() => inspectImage(webp("VP8X", [2, 0, 0, 0]))).toThrow("Animated");
  });
  it("rejects animated PNG", () => {
    const bytes = new Uint8Array(20); bytes.set(png); bytes.set(new TextEncoder().encode("acTL"), 12);
    expect(() => inspectImage(bytes)).toThrow("Animated");
  });
  it("rejects damaged WebP and unsupported GIF/HEIC/SVG bytes", () => {
    const damaged = webp(); damaged[4] = 255;
    expect(() => inspectImage(damaged)).toThrow("damaged");
    for (const input of ["GIF89a", "<svg></svg>", "heic"]) expect(() => inspectImage(new TextEncoder().encode(input))).toThrow("not supported");
  });
  it("preserves proportions without enlargement and applies catalog's 1600px edge", () => {
    expect(imageDimensions(800, 400, 1600)).toEqual({ width: 800, height: 400 });
    expect(imageDimensions(4000, 2000, 1600)).toEqual({ width: 1600, height: 800 });
    expect(imageDimensions(600, 1200)).toEqual({ width: 600, height: 1200 });
  });
  it("rejects excessive decoded dimensions", () => { expect(() => imageDimensions(10000, 10000)).toThrow("too large"); });
  it.each([2097153, 5242881, 8388609])("accepts a %i-byte original above former image limits and releases refresh blocker", async (size) => {
    const source = file(webp(), "large.webp");
    Object.defineProperty(source, "size", { value: size });
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1, height: 1, close: vi.fn() }));
    const result = await prepareUploadedImage(source);
    expect(result.type).toBe("image/webp");
    expect(result.size).toBeGreaterThan(0);
    expect(state.unblock).toHaveBeenCalledOnce();
  });
  it("sets actual WebP MIME/extension, requests orientation-aware decoding and cleans resources", async () => {
    const close = vi.fn(), drawImage = vi.fn(), bytes = webp();
    const bitmap = { width: 120, height: 60, close };
    const decoder = vi.fn().mockResolvedValue(bitmap); vi.stubGlobal("createImageBitmap", decoder);
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage }), toBlob: (cb: (blob: Blob) => void) => {
      const blob = new Blob([bytes], { type: "image/webp" });
      Object.defineProperty(blob, "arrayBuffer", { value: async () => bytes.buffer }); cb(blob);
    } };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    const source = file(png); const result = await prepareUploadedImage(source);
    expect(result.name).toBe("photo.webp"); expect(result.type).toBe("image/webp");
    expect(decoder).toHaveBeenCalledWith(source, { imageOrientation: "from-image" });
    expect(drawImage).toHaveBeenCalledWith(bitmap, 0, 0, 120, 60);
    expect(close).toHaveBeenCalledOnce(); expect(canvas.width).toBe(0); expect(canvas.height).toBe(0);
  });
  it("never accepts a browser's PNG fallback as WebP", async () => {
    const close = vi.fn(); vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1, height: 1, close }));
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: vi.fn() }), toBlob: (cb: (blob: Blob) => void) => cb(new Blob([png], { type: "image/png" })) };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    await expect(prepareUploadedImage(file(png))).rejects.toThrow("cannot create WebP"); expect(close).toHaveBeenCalledOnce();
  });
  it("does not re-encode valid already-WebP files", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1, height: 1, close: vi.fn() }));
    const canvas = { width: 0, height: 0, getContext: vi.fn() };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    const result = await prepareUploadedImage(file(webp(), "existing.webp"));
    expect(result.type).toBe("image/webp"); expect(canvas.getContext).not.toHaveBeenCalled();
  });
  it("fails when converted output exceeds the upload budget", async () => {
    const bytes = webp(); vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width: 1, height: 1, close: vi.fn() }));
    const canvas = { width: 0, height: 0, getContext: () => ({ drawImage: vi.fn() }), toBlob: (cb: (blob: Blob) => void) => {
      const blob = new Blob([bytes], { type: "image/webp" }); Object.defineProperty(blob, "arrayBuffer", { value: async () => bytes.buffer }); cb(blob);
    } };
    vi.spyOn(document, "createElement").mockReturnValue(canvas as unknown as HTMLCanvasElement);
    await expect(prepareUploadedImage(file(png), { maxOutputBytes: 1 })).rejects.toThrow("too large");
  });
});