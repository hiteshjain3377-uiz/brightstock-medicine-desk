import { useEffect, useRef, type CSSProperties } from "react";
import JsBarcode from "jsbarcode";

interface Props {
  value: string;
  height?: number;
  width?: number;
  displayValue?: boolean;
  /** Quiet zone around the bars, in the same units as `width`. */
  margin?: number;
  className?: string;
  style?: CSSProperties;
  /** Match the print output (which stretches the graphic to the label box). */
  stretch?: boolean;
}

/** Scannable CODE128 barcode rendered from the exact stored barcode value. */
export const BarcodeGraphic = ({ value, height = 44, width = 1.6, displayValue = false, margin, className, style, stretch = true }: Props) => {
  const ref = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!ref.current || !value) return;
    try {
      JsBarcode(ref.current, value, {
        format: "CODE128",
        width,
        height,
        displayValue,
        fontSize: 12,
        margin: Math.max(margin ?? 0, width * 10),
        background: "#ffffff",
        lineColor: "#000000",
      });
      ref.current.setAttribute("shape-rendering", "crispEdges");
      ref.current.setAttribute("preserveAspectRatio", stretch ? "none" : "xMidYMid meet");
      // A viewBox is required so the graphic can be scaled to a physical size.
      if (!ref.current.getAttribute("viewBox")) {
        const w = parseFloat(ref.current.getAttribute("width") || "0");
        const h = parseFloat(ref.current.getAttribute("height") || "0");
        if (w > 0 && h > 0) ref.current.setAttribute("viewBox", `0 0 ${w} ${h}`);
      }
    } catch {
      /* invalid value — leave empty */
    }
  }, [value, height, width, displayValue, margin, stretch]);

  if (!value) return null;
  return <svg ref={ref} className={className} style={style} />;
};
