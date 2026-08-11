import { forwardRef } from "react";

export interface Order TicketItem {
  name: string;
  quantity: number;
  variant?: string | null;
  modifiers?: any;
  special_instructions?: string | null;
}

export interface Order TicketData {
  token: string;                 // "T-123"
  orderNumber: string;
  orderType: string;             // dine_in | takeaway | delivery
  date: Date;
  tableNumber?: string | null;
  items: Order TicketItem[];
  orderNote?: string | null;
}

interface PrintableOrder TicketProps {
  storeName: string;
  order ticket: Order TicketData;
}

/**
 * Operations Order Ticket — NO prices, large token, compact thermal layout.
 * 58mm friendly.
 */
export const PrintableOrder Ticket = forwardRef<HTMLDivElement, PrintableOrder TicketProps>(
  ({ storeName, order ticket }, ref) => {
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
            {order ticket.token}
          </div>
        </div>

        <div style={{ fontSize: "10px", marginBottom: "2px" }}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Order:</span>
            <span style={{ fontWeight: "bold" }}>{order ticket.orderNumber}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Time:</span>
            <span>{fmtTime(order ticket.date)}</span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span>Type:</span>
            <span style={{ textTransform: "uppercase" }}>
              {order ticket.orderType.replace("_", " ")}
            </span>
          </div>
          {order ticket.tableNumber && (
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>Table:</span>
              <span style={{ fontWeight: "bold" }}>{order ticket.tableNumber}</span>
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
          {order ticket.items.map((it, i) => {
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

        {order ticket.orderNote && (
          <div
            style={{
              borderTop: "1px dashed #000",
              padding: "3px 0",
              fontSize: "10px",
              fontWeight: "bold",
            }}
          >
            Order Note: {order ticket.orderNote}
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
          --- END OF Order Ticket ---
        </div>
      </div>
    );
  }
);
PrintableOrder Ticket.displayName = "PrintableOrder Ticket";

import { printHtmlDocument } from "@/lib/print-html";

export const printOrder Ticket = (el: HTMLDivElement | null) => {
  if (!el) return;
  const html = `<!DOCTYPE html><html><head><title>Order Ticket</title>
<style>
  *{margin:0;padding:0;box-sizing:border-box}
  @page{size:58mm auto;margin:0}
  body{font-family:'Courier New',Courier,monospace;font-size:11px;background:#fff;color:#000;width:58mm}
  .k{width:58mm;padding:2mm}
  @media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body><div class="k">${el.innerHTML}</div></body></html>`;
  printHtmlDocument(html);
};
