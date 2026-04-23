import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

interface BillRecord {
  id: string;
  store_id: string;
  store_name: string;
  store_address: string | null;
  store_phone: string | null;
  logo_url: string | null;
  customer_name: string;
  customer_phone: string;
  order_number: string;
  order_total: number;
  subtotal: number | null;
  gst_amount: number | null;
  packing_charge: number | null;
  discount_amount: number | null;
  payment_method: string | null;
  items: { name: string; quantity: number; totalPrice: number; variant?: string }[] | null;
  created_at: string;
}

const Divider = ({ char = "-" }: { char?: string }) => (
  <div className="text-center leading-none my-2 select-none" style={{ letterSpacing: "1px" }}>
    {char.repeat(32)}
  </div>
);

const BillView = () => {
  const { storeSlug, orderNumber } = useParams<{ storeSlug: string; orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("t") || "";
  const [bill, setBill] = useState<BillRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState("₹");
  const [storeTagline, setStoreTagline] = useState<string | null>(null);

  useEffect(() => {
    const fetchBill = async () => {
      if (!storeSlug || !orderNumber) return;
      const slugParam = decodeURIComponent(storeSlug);
      const orderParam = decodeURIComponent(orderNumber);

      let data: any[] | null = null;
      if (token) {
        const { data: byToken } = await supabase
          .from("bill_records")
          .select("*")
          .ilike("id", `${token}%`)
          .limit(1);
        if (byToken && byToken.length > 0) data = byToken;
      }

      if (!data) {
        const { data: bySlug } = await supabase
          .from("bill_records")
          .select("*")
          .eq("store_slug", slugParam)
          .eq("order_number", orderParam)
          .order("created_at", { ascending: false })
          .limit(5);
        data = bySlug ?? null;
      }

      let match: BillRecord | null = null;
      if (data && data.length > 0) {
        if (token) {
          const norm = token.toLowerCase();
          const found = (data as any[]).find(
            (d) => String(d.id).replace(/-/g, "").slice(0, 8).toLowerCase() === norm
          );
          match = ((found ?? data[0]) as unknown) as BillRecord;
        } else {
          match = (data[0] as unknown) as BillRecord;
        }
      }

      if (!match) {
        setNotFound(true);
      } else {
        const parsed = {
          ...match,
          items: Array.isArray((match as any).items) ? ((match as any).items as BillRecord["items"]) : null,
        };
        setBill(parsed as BillRecord);
        const { data: storeData } = await supabase
          .from("stores")
          .select("currency_symbol, tagline")
          .eq("id", parsed.store_id)
          .maybeSingle();
        if (storeData?.currency_symbol) setCurrencySymbol(storeData.currency_symbol);
        if (storeData?.tagline) setStoreTagline(storeData.tagline);
      }
      setLoading(false);
    };

    fetchBill();
  }, [storeSlug, orderNumber, token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100">
        <div className="animate-pulse text-neutral-500 text-sm">Loading receipt…</div>
      </div>
    );
  }

  if (notFound || !bill) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-neutral-100">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold text-neutral-800">Receipt not found</p>
          <p className="text-sm text-neutral-500">This receipt link may be invalid or expired.</p>
        </div>
      </div>
    );
  }

  const date = new Date(bill.created_at);
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = date
    .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
    .toLowerCase();

  const subtotalNum = bill.subtotal != null ? Number(bill.subtotal) : null;
  const gstNum = bill.gst_amount != null ? Number(bill.gst_amount) : 0;
  const packNum = bill.packing_charge != null ? Number(bill.packing_charge) : 0;
  const discNum = bill.discount_amount != null ? Number(bill.discount_amount) : 0;

  const fmt = (n: number) => `${currencySymbol}${n.toFixed(2)}`;

  return (
    <>
      <style>{`
        @media print {
          @page { size: 80mm auto; margin: 0; }
          html, body { background: #fff !important; margin: 0 !important; padding: 0 !important; }
          .bill-page { background: #fff !important; padding: 0 !important; min-height: 0 !important; }
          .bill-receipt {
            box-shadow: none !important;
            max-width: 80mm !important;
            width: 80mm !important;
            padding: 4mm !important;
            page-break-inside: avoid;
          }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="bill-page min-h-screen bg-neutral-200 py-6 px-2 sm:px-3 flex justify-center items-start">
        <div className="w-full max-w-[360px] flex flex-col items-center">
          <button
            onClick={() => window.print()}
            className="no-print mb-3 text-[11px] font-medium px-4 py-1.5 rounded-full bg-black text-white hover:bg-neutral-800 transition"
          >
            Print receipt
          </button>
      <div
        className="bill-receipt w-full max-w-[340px] bg-white text-black px-4 sm:px-5 py-5 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.3)] text-center"
        style={{
          fontFamily: "'Courier New', ui-monospace, monospace",
          fontSize: "12px",
          lineHeight: 1.5,
          wordBreak: "break-word",
        }}
      >
        {/* Logo */}
        {bill.logo_url && (
          <div className="flex justify-center mb-2">
            <img src={bill.logo_url} alt="logo" className="w-14 h-14 object-contain" />
          </div>
        )}

        {/* Store name */}
        <div className="font-bold text-[15px] tracking-wider uppercase">{bill.store_name}</div>
        {storeTagline && (
          <div className="text-[10px] uppercase tracking-wider mt-0.5">{storeTagline}</div>
        )}
        {bill.store_address && (
          <div className="text-[10px] mt-1 leading-tight px-1">{bill.store_address}</div>
        )}
        {bill.store_phone && <div className="text-[10px]">Ph: {bill.store_phone}</div>}

        <Divider />

        {/* Bill meta - centered */}
        <div className="space-y-0.5 text-[11px]">
          <div>
            <span className="font-semibold">Bill #</span> {bill.order_number}
          </div>
          <div>
            {dateStr} · {timeStr}
          </div>
          <div className="uppercase">DINE IN</div>
          <div>
            <span className="font-semibold">Customer:</span> {bill.customer_name}
          </div>
        </div>

        <Divider />

        {/* Items - centered stacked */}
        <div className="space-y-2">
          {bill.items?.map((item, idx) => (
            <div key={idx} className="leading-tight">
              <div className="font-semibold uppercase tracking-wide text-[12px]">
                {item.name}
              </div>
              {item.variant && (
                <div className="text-[10px] text-neutral-600">({item.variant})</div>
              )}
              <div className="text-[11px]">
                {item.quantity} × {fmt(Number(item.totalPrice) / item.quantity)}{" "}
                <span className="font-semibold">= {fmt(Number(item.totalPrice))}</span>
              </div>
            </div>
          ))}
        </div>

        <Divider />

        {/* Totals - centered key/value rows */}
        <div className="space-y-0.5 text-[11px]">
          {subtotalNum !== null && (
            <div>
              <span>Subtotal: </span>
              <span className="font-semibold">{fmt(subtotalNum)}</span>
            </div>
          )}
          {gstNum > 0 && (
            <div>
              <span>GST: </span>
              <span className="font-semibold">{fmt(gstNum)}</span>
            </div>
          )}
          {packNum > 0 && (
            <div>
              <span>Packing: </span>
              <span className="font-semibold">{fmt(packNum)}</span>
            </div>
          )}
          {discNum > 0 && (
            <div>
              <span>Discount: </span>
              <span className="font-semibold">-{fmt(discNum)}</span>
            </div>
          )}
        </div>

        <Divider />

        {/* Grand Total */}
        <div className="font-bold text-[15px] tracking-wide">
          TOTAL {fmt(Number(bill.order_total))}
        </div>

        <Divider />

        {/* Payment */}
        <div className="font-semibold text-[11px]">
          Paid by {bill.payment_method ? bill.payment_method.toUpperCase() : "—"}
        </div>

        <Divider char="=" />

        {/* Footer */}
        <div className="space-y-0.5">
          <div className="font-semibold text-[12px]">Thank you for your visit!</div>
          <div className="italic text-[10px]">Please come again</div>
        </div>

        <div className="text-[9px] text-neutral-500 mt-3 tracking-wider">Powered by MENUfy</div>
      </div>
        </div>
      </div>
    </>
  );
};

export default BillView;
