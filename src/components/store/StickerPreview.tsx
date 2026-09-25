import { BarcodeGraphic } from "./BarcodeGraphic";
import { resolveLabelLayout, type LabelPrintSettings } from "@/lib/label-print-settings";

const MM_TO_PX = 96 / 25.4;

interface Props {
  name: string;
  barcode: string;
  settings: LabelPrintSettings;
  /** Preview box width on screen, in CSS px. The label is scaled to fit it. */
  boxWidth?: number;
}

/**
 * Renders the sticker at its exact physical size (mm) and scales the whole
 * thing down to fit on screen. Because it uses the SAME layout numbers as the
 * print stylesheet, the preview is a true 1:1 representation of the print.
 */
export const StickerPreview = ({ name, barcode, settings, boxWidth = 200 }: Props) => {
  const l = resolveLabelLayout(settings);
  const naturalW = l.labelWmm * MM_TO_PX;
  const naturalH = l.labelHmm * MM_TO_PX;
  const scale = Math.min(1, boxWidth / naturalW);

  return (
    <div
      style={{ width: naturalW * scale, height: naturalH * scale }}
      className="overflow-hidden rounded-sm border bg-white"
    >
      <div
        style={{
          width: `${l.labelWmm}mm`,
          height: `${l.labelHmm}mm`,
          padding: `${l.padYmm}mm ${l.padXmm}mm`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          fontFamily: "Arial, Helvetica, sans-serif",
          color: "#000",
          background: "#fff",
          lineHeight: 1,
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          textAlign: "center",
        }}
      >
        <div style={{ width: "100%", height: `${l.barMm}mm` }}>
          <BarcodeGraphic
            value={barcode}
            height={l.barPixelHeight}
            width={l.moduleWidth}
            margin={l.quietZone}
            style={{ width: "100%", height: "100%", display: "block" }}
          />
        </div>
        {settings.showCode && (
          <div
            style={{
              fontSize: `${l.codePt}pt`,
              fontWeight: 700,
              letterSpacing: "0.2px",
              marginTop: "0.4mm",
              width: "100%",
              whiteSpace: "nowrap",
              overflow: "hidden",
            }}
          >
            {barcode}
          </div>
        )}
        {settings.showName && (
          <div
            style={{
              fontSize: `${l.namePt}pt`,
              marginTop: "0.3mm",
              width: "100%",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
          >
            {name}
          </div>
        )}
      </div>
    </div>
  );
};
