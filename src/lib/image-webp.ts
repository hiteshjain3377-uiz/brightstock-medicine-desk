import { blockAppRefresh } from "./app-update";

export const IMAGE_LIMITS = { logo: 2 * 1024 * 1024, ticket: 5 * 1024 * 1024, catalog: 8 * 1024 * 1024 };
export interface ImagePolicy { maxSourceBytes?: number; maxOutputBytes?: number; maxEdge?: number }

const text = (bytes: Uint8Array, start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length));
export function isWebp(bytes: Uint8Array): boolean {
  return bytes.length >= 20 && text(bytes, 0, 4) === "RIFF" && text(bytes, 8, 4) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(text(bytes, 12, 4));
}

/** Check containers rather than relying on a filename or caller-provided MIME. */
export function inspectImage(bytes: Uint8Array): "webp" | "png" | "jpeg" | "bmp" {
  if (isWebp(bytes)) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(4, true) + 8 !== bytes.length) throw new Error("This WebP file is incomplete or damaged.");
    for (let offset = 12; offset + 8 <= bytes.length;) {
      const kind = text(bytes, offset, 4), size = view.getUint32(offset + 4, true);
      if (offset + 8 + size > bytes.length) throw new Error("This WebP file is damaged.");
      if (kind === "ANIM" || kind === "ANMF" || (kind === "VP8X" && size > 0 && (bytes[offset + 8] & 2))) {
        throw new Error("Animated images cannot be uploaded. Choose a still image.");
      }
      offset += 8 + size + (size % 2);
    }
    return "webp";
  }
  if (bytes.length >= 8 && text(bytes, 1, 3) === "PNG" && bytes[0] === 137) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const size = view.getUint32(offset), kind = text(bytes, offset + 4, 4);
      if (offset + 12 + size > bytes.length) throw new Error("This PNG file is damaged.");
      if (kind === "acTL") throw new Error("Animated images cannot be uploaded. Choose a still image.");
      offset += 12 + size;
    }
    return "png";
  }
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpeg";
  if (text(bytes, 0, 2) === "BM") return "bmp";
  throw new Error("Choose a still JPG, PNG, BMP or WebP image. GIF, HEIC and SVG are not supported.");
}

export function imageDimensions(width: number, height: number, maxEdge?: number) {
  if (!width || !height || width * height > 40_000_000) throw new Error("Image dimensions are too large or invalid. Choose a smaller image.");
  const scale = maxEdge ? Math.min(1, maxEdge / Math.max(width, height)) : 1;
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export function imageDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the image. Select it again."));
    reader.readAsDataURL(file);
  });
}

async function decodeImage(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; dispose: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, dispose: () => bitmap.close() };
    } catch { /* The browser image decoder is the fallback, not a format bypass. */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Could not decode this image. It may be damaged or unsupported."));
      image.src = url;
    });
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, dispose: () => { image.src = ""; URL.revokeObjectURL(url); } };
  } catch (error) { URL.revokeObjectURL(url); throw error; }
}

// Serialize decoding/encoding across forms to bound memory use on phones.
let previous: Promise<unknown> = Promise.resolve();
export function prepareUploadedImage(file: File, policy: ImagePolicy = {}): Promise<File> {
  const unblock = blockAppRefresh();
  const work = previous.catch(() => undefined).then(() => convert(file, policy));
  previous = work.catch(() => undefined);
  return work.finally(unblock);
}

async function convert(file: File, policy: ImagePolicy): Promise<File> {
  if (!file.size) throw new Error("This image is empty. Choose another image.");
  if (policy.maxSourceBytes && file.size > policy.maxSourceBytes) {
    throw new Error(`Choose an image under ${policy.maxSourceBytes / (1024 * 1024)} MB.`);
  }
  const kind = inspectImage(new Uint8Array(await file.arrayBuffer()));
  const decoded = await decodeImage(file);
  const canvas = document.createElement("canvas");
  try {
    const dimensions = imageDimensions(decoded.width, decoded.height, policy.maxEdge);
    const name = `${file.name.replace(/\.[^.]*$/, "") || "image"}.webp`;
    if (kind === "webp" && dimensions.width === decoded.width && dimensions.height === decoded.height &&
      (!policy.maxOutputBytes || file.size <= policy.maxOutputBytes)) {
      return new File([file], name, { type: "image/webp", lastModified: file.lastModified });
    }
    canvas.width = dimensions.width; canvas.height = dimensions.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image conversion is unavailable in this browser. Try a current browser.");
    context.drawImage(decoded.source, 0, 0, dimensions.width, dimensions.height);
    const qualities = policy.maxEdge ? [0.92, 0.85, 0.78] : [0.92];
    for (const quality of qualities) {
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => {
        if (value) resolve(value); else reject(new Error("Could not convert the image. Please try again."));
      }, "image/webp", quality));
      if (blob.type !== "image/webp" || !isWebp(new Uint8Array(await blob.arrayBuffer()))) {
        throw new Error("This browser cannot create WebP images. Try a current browser.");
      }
      if (!policy.maxOutputBytes || blob.size <= policy.maxOutputBytes) return new File([blob], name, { type: "image/webp" });
    }
    throw new Error("Converted image is too large. Choose a smaller image.");
  } finally { decoded.dispose(); canvas.width = 0; canvas.height = 0; }
}