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

const Dashed = () => (
  <div className="text-center overflow-hidden whitespace-nowrap leading-none my-1.5 text-black">
    {"-".repeat(48)}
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
  const timeStr = date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true }).toLowerCase();

  const subtotalNum = bill.subtotal != null ? Number(bill.subtotal) : null;
  const gstNum = bill.gst_amount != null ? Number(bill.gst_amount) : 0;
  const packNum = bill.packing_charge != null ? Number(bill.packing_charge) : 0;
  const discNum = bill.discount_amount != null ? Number(bill.discount_amount) : 0;

  return (
    <div className="min-h-screen bg-neutral-200 py-8 px-3 flex justify-center">
      <div
        className="w-full max-w-[360px] bg-white text-black px-6 py-6 shadow-[0_8px_30px_-10px_rgba(0,0,0,0.3)]"
        style={{
          fontFamily: "'Courier New', ui-monospace, monospace",
          fontSize: "12px",
          lineHeight: 1.45,
        }}
      >
        {/* Logo */}
        {bill.logo_url && (
          <div className="flex justify-center mb-2">
            <img src={bill.logo_url} alt="logo" className="w-14 h-14 object-contain" />
          </div>
        )}

        {/* Store name */}
        <div className="text-center font-bold text-[16px] tracking-wider uppercase">
          {bill.store_name}
        </div>
        {storeTagline && (
          <div className="text-center text-[10px] uppercase tracking-wider mt-0.5">
            {storeTagline}
          </div>
        )}
        {bill.store_address && (
          <div className="text-center text-[10px] mt-1 leading-tight">{bill.store_address}</div>
        )}
        {bill.store_phone && (
          <div className="text-center text-[10px]">Ph: {bill.store_phone}</div>
        )}

        <Dashed />

        {/* Bill meta */}
        <div className="space-y-0.5">
          <div className="flex">
            <span className="w-20 shrink-0">Bill#:</span>
            <span className="font-semibold">{bill.order_number}</span>
          </div>
          <div className="flex">
            <span className="w-20 shrink-0">Date:</span>
            <span>{dateStr} {timeStr}</span>
          </div>
          <div className="flex">
            <span className="w-20 shrink-0">Type:</span>
            <span className="uppercase">DINE IN</span>
          </div>
          <div className="flex">
            <span className="w-20 shrink-0">Customer:</span>
            <span>{bill.customer_name}</span>
          </div>
        </div>

        <Dashed />

        {/* Items header */}
        <div className="grid grid-cols-[1fr_36px_70px] font-bold uppercase text-[11px]">
          <span>Item</span>
          <span className="text-center">Qty</span>
          <span className="text-right">Amt</span>
        </div>

        <Dashed />

        {/* Items */}
        <div className="space-y-1">
          {bill.items?.map((item, idx) => (
            <div key={idx} className="grid grid-cols-[1fr_36px_70px]">
              <span className="pr-1">
                {item.name}
                {item.variant && <span className="text-neutral-600"> ({item.variant})</span>}
              </span>
              <span className="text-center">{item.quantity}</span>
              <span className="text-right">{currencySymbol}{Number(item.totalPrice).toFixed(0)}</span>
            </div>
          ))}
        </div>

        <Dashed />

        {/* Totals */}
        <div className="space-y-0.5">
          {subtotalNum !== null && (
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span>{currencySymbol}{subtotalNum.toFixed(2)}</span>
            </div>
          )}
          {gstNum > 0 && (
            <div className="flex justify-between">
              <span>GST:</span>
              <span>{currencySymbol}{gstNum.toFixed(2)}</span>
            </div>
          )}
          {packNum > 0 && (
            <div className="flex justify-between">
              <span>Packing:</span>
              <span>{currencySymbol}{packNum.toFixed(2)}</span>
            </div>
          )}
          {discNum > 0 && (
            <div className="flex justify-between">
              <span>Discount:</span>
              <span>-{currencySymbol}{discNum.toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between font-bold text-[14px] pt-0.5">
            <span>TOTAL:</span>
            <span>{currencySymbol}{Number(bill.order_total).toFixed(2)}</span>
          </div>
        </div>

        <Dashed />

        {/* Payment */}
        <div className="text-center font-semibold">
          Paid by: {bill.payment_method ? bill.payment_method.toUpperCase() : "—"}
        </div>

        <Dashed />

        {/* Footer */}
        <div className="text-center mt-2 space-y-0.5">
          <div className="font-semibold">Thank you for your visit!</div>
          <div className="italic text-[11px]">Please come again</div>
        </div>

        <div className="text-center text-[9px] text-neutral-500 mt-3 tracking-wider">
          Powered by MENUfy
        </div>
      </div>
    </div>
  );
};

export default BillView;
