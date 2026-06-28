import { forwardRef } from "react";

export interface KOTItem {
  name: string;
  quantity: number;
  variant?: string | null;
  modifiers?: any;
  special_instructions?: string | null;
}

export interface KOTData {
  token: string;                 // "T-123"
  orderNumber: string;
  orderType: string;             // dine_in | takeaway | delivery
  date: Date;
  tableNumber?: string | null;
  items: KOTItem[];
  orderNote?: string | null;
}

interface PrintableKOTProps {
  storeName: string;
  kot: KOTData;
}

/**
 * Kitchen Order Ticket — NO prices, large token, compact thermal layout.
 * 58mm friendly.
 */
export const PrintableKOT = forwardRef<HTMLDivElement, PrintableKOTProps>(
  ({ storeName, kot }, ref) => {
    const fmtTime = (d: Date) =>
      d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      });

    return (
      <div
        ref={ref}
        className="bg-white text-black p-2 w-[58mm] mx-auto"
        style={{
          fontFamily: "'Courier New', Courier, monospace",
          fontSize: "11px",
          lineHeight: "1.25",
        }}
      >
        <div style={{ textAlign: "center", fontWeight: "bold", fontSize: "12px" }}>
          {storeName}
        </div>
        <div style={{ textAlign: "center", fontSize: "9px", marginBottom: "2px" }}>
          *** KITCHEN COPY ***
        </div>

        {/* Token — huge */}
        <div
          style={{
            border: "2px solid #000",
            padding: "4px",
            textAlign: "center",
            margin: "4px 0",
          }}
        >
          <div style={{ fontSize: "9px", letterSpacing: "1px" }}>TOKEN</div>
          <div style={{ fontSize: "30px", fontWeight: "bold", lineHeight: 1 }}>
            {kot.token}
          </div>
        </div>

        <div style={{ fontSize: "10px", marginBottom: "2px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Order:</span>
            <span style={{ fontWeight: "bold" }}>{kot.orderNumber}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Time:</span>
            <span>{fmtTime(kot.date)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Type:</span>
            <span style={{ textTransform: "uppercase" }}>
              {kot.orderType.replace("_", " ")}
            </span>
          </div>
          {kot.tableNumber && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Table:</span>
              <span style={{ fontWeight: "bold" }}>{kot.tableNumber}</span>
            </div>
          )}
        </div>

        <div
          style={{
            borderTop: "1px dashed #000",
            borderBottom: "1px dashed #000",
            padding: "2px 0",
            fontWeight: "bold",
            fontSize: "10px",
            display: "flex",
          }}
        >
          <span style={{ width: "26px" }}>QTY</span>
          <span style={{ flex: 1 }}>ITEM</span>
        </div>

        <div style={{ padding: "2px 0", fontSize: "11px" }}>
          {kot.items.map((it, i) => {
            const mods =
              it.modifiers && typeof it.modifiers === "object"
                ? Array.isArray(it.modifiers)
                  ? it.modifiers.map((m: any) => m?.name).filter(Boolean).join(", ")
                  : Object.values(it.modifiers).map((v: any) => v?.name || v).filter(Boolean).join(", ")
                : "";
            return (
              <div key={i} style={{ marginBottom: "3px" }}>
                <div style={{ display: "flex" }}>
                  <span style={{ width: "26px", fontWeight: "bold" }}>{it.quantity}x</span>
                  <span style={{ flex: 1, fontWeight: "bold" }}>
                    {it.name}
                    {it.variant ? ` (${it.variant})` : ""}
                  </span>
                </div>
                {mods && (
                  <div style={{ paddingLeft: "26px", fontSize: "9px" }}>+ {mods}</div>
                )}
                {it.special_instructions && (
                  <div style={{ paddingLeft: "26px", fontSize: "10px", fontStyle: "italic" }}>
                    Note: {it.special_instructions}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {kot.orderNote && (
          <div
            style={{
              borderTop: "1px dashed #000",
              padding: "3px 0",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            Order Note: {kot.orderNote}
          </div>
        )}

        <div
          style={{
            borderTop: "1px dashed #000",
            textAlign: "center",
            paddingTop: "3px",
            marginTop: "2px",
            fontSize: "9px",
          }}
        >
          --- END OF KOT ---
        </div>
      </div>
    );
  }
);
PrintableKOT.displayName = "PrintableKOT";

export const printKOT = (el: HTMLDivElement | null) => {
  if (!el) return;
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><title>KOT</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  @page{size:58mm auto;margin:0}
  body{font-family:'Courier New',Courier,monospace;font-size:11px;background:#fff;color:#000;width:58mm}
  .k{width:58mm;padding:2mm}
  @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div class="k">${el.innerHTML}</div>
<script>window.onload=function(){setTimeout(function(){window.print();window.onafterprint=function(){window.close()}},100)}</script>
</body></html>`);
  w.document.close();
};
