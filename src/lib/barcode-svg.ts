import JsBarcode from "jsbarcode";

export interface BarcodeSvgOptions {
  width?: number;
  height?: number;
  displayValue?: boolean;
  fontSize?: number;
  /** Quiet zone around the bars, in the same units as `width` (module width). */
  margin?: number;
}

/**
 * Renders the given (already stored) barcode value to an SVG markup string.
 * The value is never regenerated — the exact stored string is encoded, so the
 * same item always produces an identical scannable graphic.
 *
 * Output is crisp at label scale: bar edges snap to device pixels and the
 * quiet zone stays at or above the CODE128 minimum of 10 modules.
 */
export function barcodeToSvgMarkup(value: string, opts: BarcodeSvgOptions = {}): string {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  const width = opts.width ?? 2;
  try {
    JsBarcode(svg, value, {
      format: "CODE128",
      width,
      height: opts.height ?? 50,
      displayValue: opts.displayValue ?? false,
      fontSize: opts.fontSize ?? 12,
      margin: Math.max(opts.margin ?? 0, width * 10),
      background: "#ffffff",
      lineColor: "#000000",
    });
    svg.setAttribute("shape-rendering", "crispEdges");
    svg.setAttribute("preserveAspectRatio", "none");
    // jsbarcode emits absolute width/height only. Without a viewBox the graphic
    // cannot be scaled to a physical label size via CSS, so derive one.
    if (!svg.getAttribute("viewBox")) {
      const w = parseFloat(svg.getAttribute("width") || "0");
      const h = parseFloat(svg.getAttribute("height") || "0");
      if (w > 0 && h > 0) svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    }
  } catch {
    return "";
  }
  return svg.outerHTML;
}
