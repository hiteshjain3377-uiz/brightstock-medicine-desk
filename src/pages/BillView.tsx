import { withStoreDrugLicense } from "@/lib/drug-license";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { ProfileDigitalFooter } from "@/components/ProfileDigitalFooter";
import { displayRoundOff, displayTaxableValue, getDiscountBreakdownLines, getDiscountBreakdownTotal, getDisplayDiscountAmount, getDuesBlock, safeNum, splitGst } from "@/lib/order-math";
import { applyStoreShareMeta } from "@/lib/share-meta";

interface BillRecord {
  id: string;
  store_id: string;
  store_name: string;
  store_address: string | null;
  store_phone: string | null;
  logo_url: string | null;
  customer_name: string;
  customer_gst_number?: string | null;
  customer_phone: string;
  order_number: string;
  order_total: number;
  subtotal: number | null;
  gst_amount: number | null;
  packing_charge: number | null;
  discount_amount: number | null;
  milestone_discount: number | null;
  milestone_percent: number | null;
  membership_discount: number | null;
  membership_percent: number | null;
  membership_label: string | null;
  promo_discount: number | null;
  promo_code: string | null;
  payment_method: string | null;
  items: { name: string; quantity: number; totalPrice: number; variant?: string }[] | null;
  created_at: string;
  order_type?: string | null;
  due_amount?: number | null;
  previous_dues_cleared?: number | null;
  amount_paid?: number | null;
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
  const [storeDrugLicense, setStoreDrugLicense] = useState<string | null>(null);
  const [storeGstNumber, setStoreGstNumber] = useState<string | null>(null);
  const [storeGstPercent, setStoreGstPercent] = useState<number>(0);

  useEffect(() => {
    const fetchBill = async () => {
      if (!storeSlug || !orderNumber) return;
      const slugParam = decodeURIComponent(storeSlug);
      const orderParam = decodeURIComponent(orderNumber);

      let data: any[] | null = null;
      if (token) {
        const { data: byToken } = await supabase
          .from("medico_bill_records")
          .select("*")
          .ilike("id", `${token}%`)
          .limit(1);
        if (byToken && byToken.length > 0) data = byToken;
      }

      if (!data) {
        const { data: bySlug } = await supabase
          .from("medico_bill_records")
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
        const { data: storeData } = await withStoreDrugLicense(supabase
          .from("medico_stores")
          .select("name, logo_url, catalog_logo_url, currency_symbol, tagline, gst_percentage, gst_number")
          .eq("id", parsed.store_id)
          .maybeSingle(), parsed.store_id);
        const resolvedLogo = parsed.logo_url || (storeData as any)?.logo_url || (storeData as any)?.catalog_logo_url || null;
        const resolvedStoreName = parsed.store_name || (storeData as any)?.name || "Store";
        if (resolvedLogo && !parsed.logo_url) {
          setBill({ ...(parsed as BillRecord), logo_url: resolvedLogo });
        }
        applyStoreShareMeta({
          title: `${resolvedStoreName} - Your Bill`,
          description: resolvedStoreName,
          logoUrl: resolvedLogo,
        });
        setStoreDrugLicense(storeData?.drug_license_number || null);
        if (storeData?.currency_symbol) setCurrencySymbol(storeData.currency_symbol);
        if (storeData?.tagline) setStoreTagline(storeData.tagline);
        if ((storeData as any)?.gst_percentage) setStoreGstPercent(Number((storeData as any).gst_percentage) || 0);
        if ((storeData as any)?.gst_number) setStoreGstNumber(String((storeData as any).gst_number));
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

  const round2 = (n: number) => (Number.isFinite(n) ? Math.round((n + Number.EPSILON) * 100) / 100 : 0);
  const subtotalNum = bill.subtotal != null ? round2(safeNum(bill.subtotal)) : null;
  const gstNum = round2(safeNum(bill.gst_amount));
  const packNum = round2(safeNum(bill.packing_charge));
  const discountInput = {
    milestoneDiscount: bill.milestone_discount,
    milestonePercent: bill.milestone_percent,
    membershipDiscount: bill.membership_discount,
    membershipPercent: bill.membership_percent,
    membershipLabel: bill.membership_label,
    promoDiscount: bill.promo_discount,
    promoCode: bill.promo_code,
    stampRewardDiscount: (bill as any).stamp_reward_discount,
    stampRewardLabel: (bill as any).stamp_reward_label,
    discountAmount: bill.discount_amount,
  };
  const discountLines = getDiscountBreakdownLines(discountInput);
  const breakdownTotal = getDiscountBreakdownTotal(discountInput);
  const discNum = getDisplayDiscountAmount(discountInput);

  const fmt = (n: number) => `${currencySymbol}${round2(n).toFixed(2)}`;

  const GREEN = "#16a34a";
  const GREEN_DARK = "#15803d";
  const GREEN_SOFT = "#dcfce7";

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
            border-radius: 0 !important;
            page-break-inside: avoid;
          }
          .no-print { display: none !important; }
        }
      `}</style>
      <div className="bill-page min-h-screen bg-[#f1f5f3] py-1 px-3 flex justify-center items-start">
        <div className="w-full max-w-[400px] flex flex-col items-center">

          <div
            className="bill-receipt w-full bg-white text-neutral-800 rounded-2xl overflow-hidden shadow-[0_20px_60px_-20px_rgba(22,163,74,0.35)]"
            style={{ fontFamily: "'Inter', system-ui, -apple-system, sans-serif", wordBreak: "break-word" }}
          >
            {/* Green header */}
            <div className="px-6 pt-6 pb-5 text-center text-white" style={{ background: `linear-gradient(135deg, ${GREEN}, ${GREEN_DARK})` }}>
              {bill.logo_url && (
                <div className="flex justify-center mb-3">
                  <div className="w-20 h-20 rounded-full bg-white shadow-lg flex items-center justify-center overflow-hidden">
                    <img
                      src={bill.logo_url}
                      alt="logo"
                      className="max-w-[85%] max-h-[85%] object-contain"
                    />
                  </div>
                </div>
              )}
              <div className="font-bold text-[18px] tracking-wide">{bill.store_name}</div>
              {storeTagline && (
                <div className="text-[11px] uppercase tracking-[0.2em] mt-1 opacity-90">{storeTagline}</div>
              )}
              {bill.store_address && (
                <div className="text-[11px] mt-2 opacity-90 leading-snug whitespace-break-spaces">{bill.store_address}</div>
              )}
              {bill.store_phone && <div className="text-[11px] mt-0.5 opacity-90">📞 {bill.store_phone}</div>}
              {storeGstNumber && <div className="text-[11px] mt-0.5 font-semibold tracking-wide opacity-95">GSTIN: {storeGstNumber}</div>}
              {storeDrugLicense && <div className="text-[11px] mt-0.5 font-semibold break-words">Drug License No.: {storeDrugLicense}</div>}

              <div className="mt-4 inline-flex items-center gap-2 text-[11px] font-medium px-3 py-1 rounded-full bg-white/20 backdrop-blur">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                Payment Successful
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-5 text-center">
              {/* Bill meta - 2x2 mini grid */}
              <div className="grid grid-cols-2 gap-3 text-left mb-5">
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">Bill #</div>
                  <div className="text-[12px] font-semibold text-neutral-800 truncate">{bill.order_number}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">Packaging</div>
                  <div className="text-[12px] font-semibold text-neutral-800">{(({ dine_in: "WITHOUT PACKAGING", takeaway: "WITH PACKAGING", delivery: "HOME DELIVERY", online: "ONLINE ORDER" } as Record<string, string>)[bill.order_type || "dine_in"] || (bill.order_type || "").replace(/_/g, " ").toUpperCase())}</div>
                </div>
                <div>
                  <div className="text-[9px] uppercase tracking-wider text-neutral-400">Date</div>
                  <div className="text-[12px] font-semibold text-neutral-800">{dateStr}</div>
                  <div className="text-[10px] text-neutral-500">{timeStr}</div>
                </div>
                {bill.customer_gst_number && (
                  <div className="col-span-2 min-w-0">
                    <div className="text-[9px] uppercase text-muted-foreground">Customer GST</div>
                    <div className="text-[12px] font-semibold break-words">{bill.customer_gst_number}</div>
                  </div>
                )}
              </div>

              {/* Items */}
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/60 p-3 text-left">
                <div className="text-[10px] uppercase tracking-[0.18em] font-semibold mb-2 text-center" style={{ color: GREEN_DARK }}>
                  Order Summary
                </div>
                <div className="space-y-2.5">
                  {bill.items?.map((item, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-3 text-[12px]">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className="shrink-0 mt-0.5 inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-bold"
                          style={{ background: GREEN_SOFT, color: GREEN_DARK }}
                        >
                          {item.quantity}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-neutral-800 leading-tight">{item.name}</div>
                          {item.variant && (
                            <div className="text-[10px] text-neutral-500">{item.variant}</div>
                          )}
                        </div>
                      </div>
                          <div className="font-semibold text-neutral-800 shrink-0">{fmt(safeNum(item.totalPrice))}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              {(() => {
                const preDiscountTotal = (subtotalNum || 0) + packNum;
                const taxableValue = displayTaxableValue(Math.max(0, preDiscountTotal - (breakdownTotal > 0 ? breakdownTotal : discNum)), gstNum, bill.order_total);
                const rounding = displayRoundOff(Math.max(0, preDiscountTotal - (breakdownTotal > 0 ? breakdownTotal : discNum)), gstNum, bill.order_total);
                const showPct = storeGstPercent > 0;
                const fp = (p: number) => (Number.isInteger(p) ? p.toString() : p.toFixed(1));
                const g = gstNum > 0 ? splitGst(gstNum, storeGstPercent) : null;
                const hasDiscount = breakdownTotal > 0 || discNum > 0;
                return (
                  <div className="mt-4 space-y-1.5 text-[12px]">
                    {subtotalNum !== null && (
                      <div className="flex justify-between text-neutral-600">
                        <span>Subtotal</span>
                        <span>{fmt(subtotalNum)}</span>
                      </div>
                    )}
                    {packNum > 0 && (
                      <>
                        <div className="flex justify-between text-neutral-600">
                          <span>Packing</span>
                          <span>{fmt(packNum)}</span>
                        </div>
                        <div className="flex justify-between font-semibold text-neutral-800 border-t border-neutral-200 pt-1">
                          <span>Total</span>
                          <span>{fmt(preDiscountTotal)}</span>
                        </div>
                      </>
                    )}
                    {breakdownTotal > 0 ? (
                      <>
                        <div className="pt-1 text-[10px] uppercase tracking-[0.18em] font-semibold text-left" style={{ color: GREEN_DARK }}>
                          Discounts
                        </div>
                        {discountLines.map((line) => (
                          <div key={line.kind} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 text-left" style={{ color: GREEN_DARK }}>
                            <span className="min-w-0 break-words leading-snug">· {line.label}</span>
                            <span className="shrink-0 whitespace-nowrap">-{fmt(line.amount)}</span>
                          </div>
                        ))}
                      </>
                    ) : (
                      discNum > 0 && (
                        <div className="flex justify-between" style={{ color: GREEN_DARK }}>
                          <span>Discount</span>
                          <span>-{fmt(discNum)}</span>
                        </div>
                      )
                    )}
                    {(hasDiscount || g) && (
                      <div className="flex justify-between font-semibold text-neutral-800 border-t border-neutral-200 pt-1">
                        <span>Taxable Value</span>
                        <span>{fmt(taxableValue)}</span>
                      </div>
                    )}
                    {g && (
                      <>
                        <div className="flex justify-between text-neutral-600">
                          <span>CGST{showPct ? ` (${fp(g.cgstPercent)}%)` : ""}</span>
                          <span>{fmt(g.cgstAmount)}</span>
                        </div>
                        <div className="flex justify-between text-neutral-600">
                          <span>SGST{showPct ? ` (${fp(g.sgstPercent)}%)` : ""}</span>
                          <span>{fmt(g.sgstAmount)}</span>
                        </div>
                      </>
                    )}
                    {rounding !== 0 && <div className="flex justify-between text-muted-foreground"><span>Round-off</span><span>{rounding > 0 ? "+" : "-"}{fmt(Math.abs(rounding))}</span></div>}
                  </div>
                );
              })()}

              {/* Grand Total */}
              <div
                className="mt-4 rounded-xl px-4 py-3 flex items-center justify-between text-white"
                style={{ background: `linear-gradient(135deg, ${GREEN}, ${GREEN_DARK})` }}
              >
                <span className="text-[12px] font-medium uppercase tracking-wider">Grand Total</span>
                <span className="text-[18px] font-bold">{fmt(safeNum(bill.order_total))}</span>
              </div>

              {(() => {
                const dues = getDuesBlock({
                  billTotal: bill.order_total,
                  previousDuesCleared: bill.previous_dues_cleared,
                  newDueAmount: bill.due_amount,
                });
                if (!dues.hasAnyDuesActivity) return null;
                return (
                  <div className="mt-3 rounded-xl border border-neutral-200 bg-neutral-50/80 px-4 py-3 text-[12px] space-y-1.5 text-left">
                    <div className="text-[10px] uppercase tracking-[0.18em] font-semibold text-center" style={{ color: GREEN_DARK }}>
                      Khata Summary
                    </div>
                    {dues.previousDuesCleared > 0 && (
                      <div className="flex justify-between text-neutral-700">
                        <span>Previous Dues Cleared</span>
                        <span className="font-medium">+{fmt(dues.previousDuesCleared)}</span>
                      </div>
                    )}
                    {dues.newDueAmount > 0 && (
                      <div className="flex justify-between" style={{ color: "#b91c1c" }}>
                        <span>On Khata (this bill)</span>
                        <span className="font-medium">-{fmt(dues.newDueAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between font-semibold text-neutral-900 border-t border-neutral-200 pt-1.5">
                      <span>Paid Today</span>
                      <span>{fmt(bill.amount_paid != null ? safeNum(bill.amount_paid) : dues.amountPaid)}</span>
                    </div>
                  </div>
                );
              })()}

              {/* Payment method */}
              <div className="mt-3 text-[11px] text-neutral-500">
                Paid by{" "}
                <span className="font-semibold text-neutral-800">
                  {bill.payment_method ? bill.payment_method.toUpperCase() : "—"}
                </span>
              </div>

              {/* Footer */}
              <div className="mt-5 pt-4 border-t border-dashed border-neutral-200">
                <div className="font-semibold text-[13px]" style={{ color: GREEN_DARK }}>
                  Thank you for your visit!
                </div>
                <div className="text-[11px] text-neutral-500 mt-0.5">We hope to see you again soon</div>
                <div className="mt-4"><ProfileDigitalFooter /></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default BillView;
