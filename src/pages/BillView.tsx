import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Separator } from "@/components/ui/separator";
import { CheckCircle } from "lucide-react";
import { maskPhoneNumber } from "@/lib/phone-mask";
import { useCurrency } from "@/hooks/useCurrency";

interface BillRecord {
  id: string;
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
  const [bill, setBill] = useState<BillRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currencySymbol, setCurrencySymbol] = useState("₹");

  useEffect(() => {
    const fetchBill = async () => {
      if (!storeSlug || !orderNumber) return;

      const { data, error } = await supabase
        .from("bill_records")
        .select("*")
        .eq("store_slug", storeSlug)
        .eq("order_number", orderNumber)
        .maybeSingle();

      if (error || !data) {
        setNotFound(true);
      } else {
        // Parse items safely
        const parsed = {
          ...data,
          items: Array.isArray(data.items) ? data.items as BillRecord['items'] : null,
        };
        setBill(parsed as BillRecord);
        // Fetch store currency
        const { data: storeData } = await supabase.from("stores").select("currency_symbol").eq("id", parsed.store_id).maybeSingle();
        if (storeData?.currency_symbol) setCurrencySymbol(storeData.currency_symbol);
      }
      setLoading(false);
    };

    fetchBill();
  }, [storeSlug, orderNumber]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground text-sm">Loading bill...</div>
      </div>
    );
  }

  if (notFound || !bill) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-2">
          <p className="text-lg font-semibold text-foreground">Bill not found</p>
          <p className="text-sm text-muted-foreground">This bill link may be invalid or expired.</p>
        </div>
      </div>
    );
  }

  const date = new Date(bill.created_at);
  const dateStr = date.toLocaleDateString("en-IN");
  const timeStr = date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="min-h-screen bg-gray-50 flex items-start justify-center py-8 px-4">
      <div className="w-full max-w-sm bg-white shadow-lg rounded-2xl overflow-hidden">
        {/* Header */}
        <div className="bg-green-600 text-white px-6 py-5 text-center space-y-1">
          <div className="flex justify-center mb-2">
            {bill.logo_url ? (
              <img src={bill.logo_url} alt="Store logo" className="w-14 h-14 rounded-full object-cover border-2 border-white/30" />
            ) : (
              <div className="w-14 h-14 rounded-full bg-white/20 flex items-center justify-center text-2xl font-bold">
                {bill.store_name.charAt(0)}
              </div>
            )}
          </div>
          <h1 className="text-xl font-bold tracking-wide">{bill.store_name}</h1>
          {bill.store_address && (
            <p className="text-xs text-white/80">{bill.store_address}</p>
          )}
          {bill.store_phone && (
            <p className="text-xs text-white/80">📞 {bill.store_phone}</p>
          )}
        </div>

        {/* Tax Invoice Badge */}
        <div className="bg-green-50 border-b border-green-100 px-6 py-2 text-center">
          <span className="text-xs font-semibold text-green-700 tracking-widest uppercase">Tax Invoice</span>
        </div>

        {/* Order Info */}
        <div className="px-6 py-4 space-y-2 border-b border-dashed border-gray-200">
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Order No.</span>
            <span className="font-semibold text-gray-800">#{bill.order_number}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Date</span>
            <span className="text-gray-700">{dateStr} {timeStr}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Customer</span>
            <span className="font-medium text-gray-800">{bill.customer_name}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-gray-500">Phone</span>
            <span className="text-gray-700">+91 {maskPhoneNumber(bill.customer_phone)}</span>
          </div>
        </div>

        {/* Items */}
        {bill.items && bill.items.length > 0 && (
          <div className="px-6 py-4 border-b border-dashed border-gray-200">
            <div className="flex justify-between text-xs font-semibold text-gray-400 uppercase mb-2">
              <span>Item</span>
              <div className="flex gap-6">
                <span>Qty</span>
                <span>Amt</span>
              </div>
            </div>
            <div className="space-y-2">
              {bill.items.map((item, idx) => (
                <div key={idx} className="flex justify-between text-sm">
                  <span className="text-gray-700 flex-1 pr-2">
                    {item.name}{item.variant ? ` (${item.variant})` : ""}
                  </span>
                  <div className="flex gap-6 shrink-0">
                    <span className="text-gray-500 w-4 text-center">{item.quantity}</span>
                    <span className="text-gray-800 font-medium w-16 text-right">{currencySymbol}{item.totalPrice.toFixed(0)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Totals */}
        <div className="px-6 py-4 space-y-1.5 border-b border-dashed border-gray-200">
          {bill.subtotal !== null && bill.subtotal !== undefined && (
            <div className="flex justify-between text-sm text-gray-600">
              <span>Subtotal</span>
              <span>{currencySymbol}{Number(bill.subtotal).toFixed(2)}</span>
            </div>
          )}
          {bill.gst_amount && Number(bill.gst_amount) > 0 && (
            <div className="flex justify-between text-sm text-gray-600">
              <span>GST</span>
              <span>{currencySymbol}{Number(bill.gst_amount).toFixed(2)}</span>
            </div>
          )}
          {bill.packing_charge && Number(bill.packing_charge) > 0 && (
            <div className="flex justify-between text-sm text-gray-600">
              <span>Packing Charge</span>
              <span>{currencySymbol}{Number(bill.packing_charge).toFixed(2)}</span>
            </div>
          )}
          {bill.discount_amount && Number(bill.discount_amount) > 0 && (
            <div className="flex justify-between text-sm text-green-600">
              <span>Discount</span>
              <span>-{currencySymbol}{Number(bill.discount_amount).toFixed(2)}</span>
            </div>
          )}
        </div>

        {/* Grand Total */}
        <div className="px-6 py-4 bg-gray-50">
          <div className="flex justify-between items-center">
            <span className="text-base font-bold text-gray-800">TOTAL</span>
            <span className="text-xl font-bold text-green-600">{currencySymbol}{Number(bill.order_total).toFixed(2)}</span>
          </div>
          {bill.payment_method && (
            <div className="flex items-center gap-1.5 mt-2">
              <CheckCircle className="h-3.5 w-3.5 text-green-500" />
              <span className="text-xs text-gray-500">Paid via {bill.payment_method.toUpperCase()}</span>
            </div>
          )}
        </div>

        {/* Thank You */}
        <div className="px-6 py-5 text-center space-y-1 border-t border-dashed border-gray-200">
          <p className="text-base font-bold text-gray-800">Thank you so much! 🙏</p>
          <p className="text-xs text-gray-500">We loved serving you today.</p>
          <p className="text-xs text-gray-500">Hope to see you again soon! 🌟</p>
          <p className="text-xs text-gray-400 mt-3">~ {bill.store_name}</p>
          <p className="text-xs text-gray-300 mt-1">Powered by MENUfy</p>
        </div>
      </div>
    </div>
  );
};

export default BillView;
