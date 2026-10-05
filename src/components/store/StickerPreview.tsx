import { BarcodeGraphic } from "./BarcodeGraphic";
import { resolveLabelLayout, extraLabelLines, type LabelPrintSettings, type LabelItemData } from "@/lib/label-print-settings";

const MM_TO_PX = 96 / 25.4;

interface Props {
  name: string;
  barcode: string;
  data?: Partial<LabelItemData>;
  settings: LabelPrintSettings;
  /** Preview box width on screen, in CSS px. The label is scaled to fit it. */
  boxWidth?: number;
}

/**
 * Renders the sticker at its exact physical size (mm) and scales the whole
 * thing down to fit on screen. Because it uses the SAME layout numbers as the
 * print stylesheet, the preview is a true 1:1 representation of the print.
 */
export const StickerPreview = ({ name, barcode, data, settings, boxWidth = 200 }: Props) => {
  const l = resolveLabelLayout(settings);
  const naturalW = l.labelWmm * MM_TO_PX;
  const naturalH = l.labelHmm * MM_TO_PX;
  const extra = extraLabelLines(settings, { name, barcode, ...data });
  const line = { fontSize: `${l.namePt}pt`, width: "100%", whiteSpace: "nowrap" as const, overflow: "hidden", textOverflow: "ellipsis" };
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
        {extra.top && <div style={{ ...line, fontWeight: 700, marginBottom: "0.3mm" }}>{extra.top}</div>}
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
        {extra.meta.length > 0 && (
          <div style={{ fontSize: `${l.namePt}pt`, marginTop: "0.3mm", width: "100%", display: "grid", gridTemplateColumns: `repeat(${extra.cols}, minmax(0, 1fr))`, columnGap: "1mm", rowGap: "0.2mm" }}>
            {extra.meta.map((m, i) => (
              <div key={i} style={{ whiteSpace: "nowrap", overflow: "hidden", minWidth: 0 }}>{m}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
