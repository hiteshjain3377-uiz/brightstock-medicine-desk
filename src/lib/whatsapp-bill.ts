import { supabase } from "@/lib/supabase";
import { getDisplayDiscountAmount, safeNum } from "@/lib/order-math";
import { round2 } from "@/lib/money";
import { normalizeCustomerGst } from "@/lib/customer-gst";

interface BillData {
  storeName: string;
  storeSlug: string;
  customerName: string;
  customerPhone: string;
  customerGstNumber?: string | null;
  orderNumber: string;
  orderTotal: number;
  paymentMethod?: string;
  items?: { name: string; quantity: number; totalPrice: number; variant?: string }[];
  logoUrl?: string | null;
  storeAddress?: string | null;
  storePhone?: string | null;
  gstAmount?: number;
  packingCharge?: number;
  discountAmount?: number;
  subtotal?: number;
  storeId?: string;
  currencySymbol?: string;
  milestoneDiscount?: number;
  milestonePercent?: number;
  membershipDiscount?: number;
  membershipPercent?: number;
  membershipLabel?: string;
  promoDiscount?: number;
  promoCode?: string;
  stampRewardDiscount?: number;
  stampRewardLabel?: string;
  orderType?: string;
  previousDuesCleared?: number;
  newDueAmount?: number;
  amountPaid?: number;
  remainingDuesAfter?: number;
}

const APP_URL = typeof window !== "undefined" ? window.location.origin : "";

export async function generateBillPdfAndSendWhatsApp(data: BillData) {
  const {
    storeName, storeSlug, customerName, customerPhone, orderNumber, orderTotal,
    paymentMethod, items, logoUrl, storeAddress, storePhone,
    gstAmount, packingCharge, discountAmount, subtotal, storeId,
    currencySymbol = "₹",
    milestoneDiscount, milestonePercent,
    membershipDiscount, membershipPercent, membershipLabel,
    promoDiscount, promoCode,
    stampRewardDiscount, stampRewardLabel,
    orderType,
    previousDuesCleared, newDueAmount, amountPaid, remainingDuesAfter,
  } = data;

  const displayDiscountAmount = getDisplayDiscountAmount({
    milestoneDiscount,
    milestonePercent,
    membershipDiscount,
    membershipPercent,
    membershipLabel,
    promoDiscount,
    promoCode,
    stampRewardDiscount,
    stampRewardLabel,
    discountAmount,
  });

  const moneyOrNull = (n: number | null | undefined) =>
    n == null || !Number.isFinite(Number(n)) ? null : round2(Number(n));

  // Save bill record to database and get the inserted id
  const { data: inserted } = await supabase
    .from("medico_bill_records")
    .insert({
      store_id: storeId || storeSlug,
      store_slug: storeSlug,
      order_number: orderNumber,
      store_name: storeName,
      store_address: storeAddress || null,
      store_phone: storePhone || null,
      logo_url: logoUrl || null,
      customer_name: customerName,
      customer_phone: customerPhone,
      ...(normalizeCustomerGst(data.customerGstNumber) ? { customer_gst_number: normalizeCustomerGst(data.customerGstNumber) } : {}),
      order_total: moneyOrNull(safeNum(orderTotal)),
      subtotal: moneyOrNull(subtotal),
      gst_amount: moneyOrNull(gstAmount),
      packing_charge: moneyOrNull(packingCharge),
      discount_amount: moneyOrNull(displayDiscountAmount),
      milestone_discount: moneyOrNull(milestoneDiscount),
      milestone_percent: milestonePercent ?? null,
      membership_discount: moneyOrNull(membershipDiscount),
      membership_percent: membershipPercent ?? null,
      membership_label: membershipLabel ?? null,
      promo_discount: moneyOrNull(promoDiscount),
      promo_code: promoCode ?? null,
      stamp_reward_discount: moneyOrNull(stampRewardDiscount),
      stamp_reward_label: stampRewardLabel ?? null,
      order_type: orderType ?? null,
      payment_method: paymentMethod || null,
      items: items ? JSON.parse(JSON.stringify(items)) : null,
      previous_dues_cleared: moneyOrNull(previousDuesCleared),
      due_amount: moneyOrNull(newDueAmount),
      amount_paid: moneyOrNull(amountPaid),
    } as any)
    .select("id")
    .maybeSingle();

  // Short token from the bill record id (first 8 chars of UUID) for exact match
  const shortToken = inserted?.id ? String(inserted.id).replace(/-/g, "").slice(0, 8) : "";

  // Always use the current origin so the link works on whichever domain staff is logged into
  const origin = typeof window !== "undefined" ? window.location.origin : APP_URL;
  const encodedSlug = encodeURIComponent(storeSlug);
  const encodedOrder = encodeURIComponent(orderNumber);
  const billUrl = shortToken
    ? `${origin}/bill/${encodedSlug}/${encodedOrder}?t=${shortToken}`
    : `${origin}/bill/${encodedSlug}/${encodedOrder}`;

  const phone = customerPhone.replace(/[^0-9]/g, "");
  const fullPhone = phone.startsWith("91") ? phone : `91${phone}`;

  const message =
    `🧾 *Bill from ${storeName}*\n\n` +
    `Hi ${customerName} 💛,\n\n` +
    `Order: #${orderNumber}\n` +
    `Total: ${currencySymbol}${orderTotal.toFixed(2)}\n` +
    (paymentMethod ? `Payment: ${paymentMethod.toUpperCase()}\n` : "") +
    `\n📄 View your bill here:\n${billUrl}\n\n` +
    `✨ Thank you for visiting ${storeName}!\n` +
    `We loved having you. Hope to see you again soon! 🌟🙏`;

  // Open WhatsApp desktop app directly to the customer's number with the bill link
  window.location.href = `whatsapp://send?phone=${fullPhone}&text=${encodeURIComponent(message)}`;
}
