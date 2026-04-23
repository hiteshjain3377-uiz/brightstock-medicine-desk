import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { maskPhoneNumber } from "@/lib/phone-mask";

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

const BillView = () => {
  const { storeSlug, orderNumber } = useParams<{ storeSlug: string; orderNumber: string }>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("t") || "";
  const [bill, setBill] = useState<BillRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState("₹");

  useEffect(() => {
    const fetchBill = async () => {
      if (!storeSlug || !orderNumber) return;

      // Decode in case the WhatsApp link encoded the slug/order number
      const slugParam = decodeURIComponent(storeSlug);
      const orderParam = decodeURIComponent(orderNumber);

      // 1) If a token is present, look it up directly by id prefix — this is
      //    the most reliable path and immune to slug/order encoding edge cases.
      let data: any[] | null = null;
      if (token) {
        const { data: byToken } = await supabase
          .from("bill_records")
          .select("*")
          .ilike("id", `${token}%`)
          .limit(1);
        if (byToken && byToken.length > 0) data = byToken;
      }

      // 2) Fall back to slug + order_number lookup.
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
          .select("currency_symbol")
          .eq("id", parsed.store_id)
          .maybeSingle();
        if (storeData?.currency_symbol) setCurrencySymbol(storeData.currency_symbol);
      }
      setLoading(false);
    };

    fetchBill();
  }, [storeSlug, orderNumber, token]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f5f0]">
        <div className="animate-pulse text-neutral-500 text-sm tracking-wide">Loading invoice…</div>
      </div>
    );
  }

  if (notFound || !bill) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f5f0]">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold text-neutral-800">Invoice not found</p>
          <p className="text-sm text-neutral-500">This invoice link may be invalid or expired.</p>
        </div>
      </div>
    );
  }

  const date = new Date(bill.created_at);
  const dateStr = date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" });
  const accent = "#e94e3c"; // warm red accent like the reference

  const subtotalNum = bill.subtotal != null ? Number(bill.subtotal) : null;
  const gstNum = bill.gst_amount != null ? Number(bill.gst_amount) : 0;
  const packNum = bill.packing_charge != null ? Number(bill.packing_charge) : 0;
  const discNum = bill.discount_amount != null ? Number(bill.discount_amount) : 0;

  return (
    <div className="min-h-screen bg-[#f0efe9] py-10 px-4 flex justify-center">
      <div className="w-full max-w-[640px] bg-white shadow-[0_20px_60px_-20px_rgba(0,0,0,0.25)] rounded-sm overflow-hidden font-sans">
        {/* TOP / WHITE SECTION */}
        <div className="px-10 pt-10 pb-8">
          {/* Header: logo + INVOICE */}
          <div className="flex items-start justify-between mb-12">
            <div className="flex items-center gap-3">
              {bill.logo_url ? (
                <img src={bill.logo_url} alt="logo" className="w-10 h-10 object-contain" />
              ) : (
                <div
                  className="w-10 h-10 rounded-sm flex items-center justify-center text-white font-bold text-sm"
                  style={{ backgroundColor: accent }}
                >
                  {bill.store_name.charAt(0)}
                </div>
              )}
              <span className="text-[22px] font-bold tracking-[0.15em] text-neutral-800 uppercase">
                Invoice
              </span>
            </div>
          </div>

          {/* Client + meta */}
          <div className="grid grid-cols-2 gap-8 mb-12">
            <div>
              <p className="text-[15px] font-bold text-neutral-800 mb-3">{bill.customer_name}</p>
              <div className="space-y-1.5 text-[11px] text-neutral-500 tracking-wide">
                <div>
                  <span className="uppercase">Date Issued: </span>
                  <span className="font-semibold text-neutral-700">{dateStr}</span>
                </div>
                <div>
                  <span className="uppercase">Invoice No: </span>
                  <span className="font-semibold text-neutral-700">{bill.order_number}</span>
                </div>
                <div>
                  <span className="uppercase">Phone: </span>
                  <span className="font-semibold text-neutral-700">+91 {maskPhoneNumber(bill.customer_phone)}</span>
                </div>
              </div>
            </div>

            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-neutral-400 mb-2">From</p>
              <p className="text-[13px] font-semibold text-neutral-800">{bill.store_name}</p>
              {bill.store_address && (
                <p className="text-[11px] text-neutral-500 mt-1 leading-relaxed">{bill.store_address}</p>
              )}
              {bill.store_phone && (
                <p className="text-[11px] text-neutral-500 mt-1">{bill.store_phone}</p>
              )}
            </div>
          </div>

          {/* Items table */}
          <div>
            {/* table header */}
            <div className="grid grid-cols-12 text-[10px] uppercase tracking-[0.18em] text-neutral-400 pb-3 border-b border-neutral-200">
              <div className="col-span-6">Description</div>
              <div className="col-span-2 text-right">Rate</div>
              <div className="col-span-2 text-right">Qty</div>
              <div className="col-span-2 text-right">Subtotal</div>
            </div>

            {/* rows */}
            <div className="divide-y divide-neutral-100">
              {bill.items?.map((item, idx) => {
                const rate = item.quantity > 0 ? item.totalPrice / item.quantity : item.totalPrice;
                return (
                  <div key={idx} className="grid grid-cols-12 py-4 text-[13px] items-center">
                    <div className="col-span-6 text-neutral-800 font-medium">
                      {item.name}
                      {item.variant && (
                        <span className="text-neutral-400 font-normal"> ({item.variant})</span>
                      )}
                    </div>
                    <div className="col-span-2 text-right text-neutral-600">
                      {currencySymbol}{rate.toFixed(2)}
                    </div>
                    <div className="col-span-2 text-right text-neutral-600">{item.quantity}</div>
                    <div className="col-span-2 text-right font-semibold" style={{ color: accent }}>
                      {currencySymbol}{item.totalPrice.toFixed(2)}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* sub-totals lines */}
            <div className="mt-6 space-y-1.5 text-[12px] text-neutral-600 max-w-[240px] ml-auto">
              {subtotalNum !== null && (
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{currencySymbol}{subtotalNum.toFixed(2)}</span>
                </div>
              )}
              {gstNum > 0 && (
                <div className="flex justify-between">
                  <span>Tax / GST</span>
                  <span>{currencySymbol}{gstNum.toFixed(2)}</span>
                </div>
              )}
              {packNum > 0 && (
                <div className="flex justify-between">
                  <span>Packing</span>
                  <span>{currencySymbol}{packNum.toFixed(2)}</span>
                </div>
              )}
              {discNum > 0 && (
                <div className="flex justify-between" style={{ color: accent }}>
                  <span>Discount</span>
                  <span>-{currencySymbol}{discNum.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* BOTTOM / GREY SECTION */}
        <div className="bg-[#e9e8e2] px-10 py-8">
          <div className="grid grid-cols-3 gap-6 pb-6 border-b border-neutral-300/70">
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500 mb-2">Bill To</p>
              <p className="text-[12px] text-neutral-700 font-medium">{bill.customer_name}</p>
              <p className="text-[11px] text-neutral-500">+91 {maskPhoneNumber(bill.customer_phone)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500 mb-2">Payment</p>
              <p className="text-[16px] font-semibold text-neutral-800">
                {bill.payment_method ? bill.payment_method.toUpperCase() : "—"}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-[0.18em] text-neutral-500 mb-2">Total Due</p>
              <p className="text-[22px] font-bold" style={{ color: accent }}>
                {currencySymbol}{Number(bill.order_total).toFixed(2)}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between pt-5 text-[11px] text-neutral-500">
            <div className="flex items-center gap-2">
              <span style={{ color: accent }}>♥</span>
              <span className="font-medium text-neutral-700">Thank you!</span>
            </div>
            <div className="text-right">
              <p className="text-neutral-600 font-medium">{bill.store_name}</p>
              <p className="text-neutral-400 text-[10px] tracking-wider">Powered by MENUfy</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BillView;
