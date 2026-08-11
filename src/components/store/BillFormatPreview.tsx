const sampleItems = [
  { name: "Masala Dosa", qty: 2, price: 120 },
  { name: "Filter Coffee", qty: 3, price: 60 },
  { name: "Vada Pav", qty: 1, price: 80 },
];
const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const c2 = (n: number) => Math.ceil((n + Number.EPSILON) * 100) / 100;
const subtotal = r2(sampleItems.reduce((s, i) => s + i.qty * i.price, 0));
const gstHalf = c2(subtotal * 0.09);
const gst = r2(gstHalf * 2);
const total = r2(subtotal + gst);

const Divider = ({ char = "-", width = 32 }: { char?: string; width?: number }) => (
  <div className="text-center overflow-hidden whitespace-nowrap" style={{ fontSize: "inherit" }}>
    {char.repeat(width)}
  </div>
);

const Thermal58Preview = ({ cs }: { cs: string }) => (
  <div
    className="bg-white text-black p-3 mx-auto rounded shadow-md border"
    style={{ width: "200px", fontFamily: "'Courier New', monospace", fontSize: "9px", lineHeight: 1.3 }}
  >
    <div className="text-center font-bold text-[11px]">HOTEL</div>
    <div className="text-center text-[7px] text-gray-500 mb-1">Sample Preview</div>
    <Divider width={34} />
    <div className="flex justify-between text-[7px] my-0.5">
      <span>#ORD-001</span><span>08 Mar 2026</span>
    </div>
    <div className="text-[7px] mb-0.5">Type: Dine In • Table 3</div>
    <Divider width={34} />
    <div className="text-[7px] font-bold flex justify-between mb-0.5">
      <span>Item</span><span>Qty × Price = Total</span>
    </div>
    <Divider char="." width={34} />
    {sampleItems.map((item, i) => (
      <div key={i} className="flex justify-between text-[7px]">
        <span className="truncate max-w-[100px]">{item.name}</span>
        <span>{item.qty} × {cs}{item.price} = {cs}{item.qty * item.price}</span>
      </div>
    ))}
    <Divider width={34} />
    <div className="flex justify-between text-[7px]"><span>Subtotal</span><span>{cs}{subtotal.toFixed(2)}</span></div>
    <div className="flex justify-between text-[7px]"><span>CGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
    <div className="flex justify-between text-[7px]"><span>SGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
    <Divider char="=" width={34} />
    <div className="flex justify-between font-bold text-[9px]"><span>GRAND TOTAL</span><span>{cs}{total.toFixed(2)}</span></div>
    <Divider width={34} />
    <div className="text-center text-[7px] text-gray-500 mt-1">Thank you! Visit again</div>
  </div>
);

const Thermal80Preview = ({ cs }: { cs: string }) => (
  <div
    className="bg-white text-black p-4 mx-auto rounded shadow-md border"
    style={{ width: "280px", fontFamily: "'Courier New', monospace", fontSize: "10px", lineHeight: 1.3 }}
  >
    <div className="text-center font-bold text-[13px]">HOTEL</div>
    <div className="text-center text-[8px] text-gray-500 mb-1">Sample Preview</div>
    <Divider width={42} />
    <div className="flex justify-between text-[8px] my-0.5">
      <span>Order: #ORD-001</span><span>08 Mar 2026, 12:30 PM</span>
    </div>
    <div className="text-[8px] mb-0.5">Type: Dine In &nbsp;|&nbsp; Table: 3 &nbsp;|&nbsp; Customer: Rahul</div>
    <Divider width={42} />
    <div className="grid grid-cols-[1fr_40px_55px_55px] text-[8px] font-bold mb-0.5">
      <span>Item</span><span className="text-center">Qty</span><span className="text-right">Price</span><span className="text-right">Total</span>
    </div>
    <Divider char="." width={42} />
    {sampleItems.map((item, i) => (
      <div key={i} className="grid grid-cols-[1fr_40px_55px_55px] text-[8px]">
        <span>{item.name}</span><span className="text-center">{item.qty}</span><span className="text-right">{cs}{item.price}</span><span className="text-right">{cs}{item.qty * item.price}</span>
      </div>
    ))}
    <Divider width={42} />
    <div className="flex justify-between text-[8px]"><span>Subtotal</span><span>{cs}{subtotal.toFixed(2)}</span></div>
    <div className="flex justify-between text-[8px]"><span>CGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
    <div className="flex justify-between text-[8px]"><span>SGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
    <Divider char="=" width={42} />
    <div className="flex justify-between font-bold text-[10px]"><span>GRAND TOTAL</span><span>{cs}{total.toFixed(2)}</span></div>
    <Divider width={42} />
    <div className="text-center text-[8px] text-gray-500 mt-1">Thank you for dining with us!</div>
  </div>
);

const A4Preview = ({ cs }: { cs: string }) => (
  <div
    className="bg-white text-black p-5 mx-auto rounded shadow-md border"
    style={{ width: "340px", fontFamily: "Arial, sans-serif", fontSize: "11px", lineHeight: 1.4 }}
  >
    <div className="flex justify-between items-start mb-3">
      <div>
        <div className="font-bold text-[15px]">HOTEL</div>
        <div className="text-[9px] text-gray-500">123 Main Street, City</div>
        <div className="text-[9px] text-gray-500">GSTIN: 07AAACH1234A1ZA</div>
      </div>
      <div className="text-right">
        <div className="text-[10px] font-semibold text-gray-700">TAX INVOICE</div>
        <div className="text-[9px] text-gray-500">#ORD-001</div>
        <div className="text-[9px] text-gray-500">08 Mar 2026</div>
      </div>
    </div>
    <div className="border-t border-b py-1.5 mb-2 text-[9px] text-gray-600">
      <span className="font-medium">Bill To:</span> Rahul Sharma &nbsp;|&nbsp; Ph: XXXXXX3210 &nbsp;|&nbsp; Dine In - Table 3
    </div>
    <table className="w-full text-[9px] mb-2">
      <thead>
        <tr className="border-b font-semibold text-gray-700">
          <td className="py-1">#</td><td>Item</td><td className="text-center">Qty</td><td className="text-right">Rate</td><td className="text-right">Amount</td>
        </tr>
      </thead>
      <tbody>
        {sampleItems.map((item, i) => (
          <tr key={i} className="border-b border-dashed border-gray-200">
            <td className="py-0.5">{i + 1}</td><td>{item.name}</td><td className="text-center">{item.qty}</td><td className="text-right">{cs}{item.price}</td><td className="text-right">{cs}{item.qty * item.price}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <div className="flex flex-col items-end gap-0.5 text-[9px] border-t pt-1">
      <div className="flex gap-8"><span className="text-gray-500">Subtotal</span><span>{cs}{subtotal.toFixed(2)}</span></div>
      <div className="flex gap-8"><span className="text-gray-500">CGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
      <div className="flex gap-8"><span className="text-gray-500">SGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
      <div className="flex gap-8 font-bold text-[11px] border-t pt-1 mt-0.5"><span>Grand Total</span><span>{cs}{total.toFixed(2)}</span></div>
    </div>
    <div className="text-center text-[8px] text-gray-400 mt-3 border-t pt-2">This is a computer-generated invoice</div>
  </div>
);

const A5Preview = ({ cs }: { cs: string }) => (
  <div
    className="bg-white text-black p-4 mx-auto rounded shadow-md border"
    style={{ width: "280px", fontFamily: "Arial, sans-serif", fontSize: "10px", lineHeight: 1.3 }}
  >
    <div className="text-center font-bold text-[13px] mb-0.5">HOTEL</div>
    <div className="text-center text-[8px] text-gray-500 mb-1">123 Main Street, City</div>
    <div className="border-t border-b py-1 mb-1.5 flex justify-between text-[8px] text-gray-600">
      <span>#ORD-001</span><span>08 Mar 2026</span><span>Dine In</span>
    </div>
    <table className="w-full text-[8px] mb-1.5">
      <thead>
        <tr className="border-b font-semibold">
          <td className="py-0.5">Item</td><td className="text-center">Qty</td><td className="text-right">Rate</td><td className="text-right">Amt</td>
        </tr>
      </thead>
      <tbody>
        {sampleItems.map((item, i) => (
          <tr key={i} className="border-b border-dashed border-gray-200">
            <td className="py-0.5">{item.name}</td><td className="text-center">{item.qty}</td><td className="text-right">{cs}{item.price}</td><td className="text-right">{cs}{item.qty * item.price}</td>
          </tr>
        ))}
      </tbody>
    </table>
    <div className="flex flex-col items-end gap-0.5 text-[8px]">
      <div className="flex gap-6"><span className="text-gray-500">Subtotal</span><span>{cs}{subtotal.toFixed(2)}</span></div>
      <div className="flex gap-6"><span className="text-gray-500">CGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
      <div className="flex gap-6"><span className="text-gray-500">SGST (9%)</span><span>{cs}{gstHalf.toFixed(2)}</span></div>
      <div className="flex gap-6 font-bold text-[10px] border-t pt-0.5"><span>Grand Total</span><span>{cs}{total.toFixed(2)}</span></div>
    </div>
    <div className="text-center text-[7px] text-gray-400 mt-2">Thank you!</div>
  </div>
);

interface BillFormatPreviewProps {
  format: string;
  currencySymbol?: string;
}

const BillFormatPreview = ({ format, currencySymbol = "₹" }: BillFormatPreviewProps) => {
  const isKot58 = format === "order ticket_thermal58";
  const isKot80 = format === "order ticket_thermal80";
  const isKotCombo = isKot58 || isKot80;

  const label = format === "thermal58" ? "Thermal 58mm"
    : format === "thermal80" ? "Thermal 80mm"
    : format === "a4" ? "A4 GST Invoice"
    : format === "a5" ? "A5 Half Page"
    : isKot58 ? "Order Ticket + Bill 58mm (2 prints, 2 cuts)"
    : isKot80 ? "Order Ticket + Bill 80mm (2 prints, 2 cuts)"
    : format;

  return (
    <div className="mt-4 pt-4 border-t">
      <p className="text-xs text-muted-foreground text-center mb-3 font-medium">
        Preview — {label}
      </p>
      <div className="flex justify-center gap-4 bg-muted/30 rounded-lg p-4 max-h-[420px] overflow-y-auto">
        {format === "thermal58" && <Thermal58Preview cs={currencySymbol} />}
        {format === "thermal80" && <Thermal80Preview cs={currencySymbol} />}
        {format === "a4" && <A4Preview cs={currencySymbol} />}
        {format === "a5" && <A5Preview cs={currencySymbol} />}
        {isKotCombo && (
          <>
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">1. Operations Order Ticket</span>
              {isKot58 ? <Thermal58Preview cs={currencySymbol} /> : <Thermal80Preview cs={currencySymbol} />}
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wide">2. Customer Bill</span>
              {isKot58 ? <Thermal58Preview cs={currencySymbol} /> : <Thermal80Preview cs={currencySymbol} />}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BillFormatPreview;
