import { supabase as edgeClient } from "@/integrations/supabase/client";
import { format } from "date-fns";

export interface SendSubscriptionEmailArgs {
  subscriptionId: string;
  recipientEmail: string;
  ownerName?: string;
  storeName: string;
  planLabel: string;
  tierLabel: string;
  durationMonths: number;
  startDate: Date | string;
  endDate: Date | string | null;
  amount: number;
  subtotal?: number;
  gstAmount?: number;
  gstPercent?: number;
  currencySymbol?: string;
  paymentMethod?: string;
  upiTransactionId?: string | null;
  loginUrl?: string;
}

/**
 * Sends the branded "Subscription Confirmation + E-Bill" transactional email.
 * Fire-and-forget: never blocks the caller, never throws.
 */
export const sendSubscriptionConfirmationEmail = (
  args: SendSubscriptionEmailArgs,
) => {
  const {
    subscriptionId,
    recipientEmail,
    ownerName,
    storeName,
    planLabel,
    tierLabel,
    durationMonths,
    startDate,
    endDate,
    amount,
    subtotal,
    gstAmount,
    gstPercent,
    currencySymbol = "₹",
    paymentMethod = "Online",
    upiTransactionId = null,
    loginUrl,
  } = args;

  if (!recipientEmail) return;

  const startDt = typeof startDate === "string" ? new Date(startDate) : startDate;
  const endDt = endDate
    ? typeof endDate === "string"
      ? new Date(endDate)
      : endDate
    : null;
  const createdDt = new Date();
  const isFreeTrial = !amount || amount === 0;
  const invoiceNumber = `MFB-${subscriptionId.slice(0, 8).toUpperCase()}`;

  void edgeClient.functions
    .invoke("send-transactional-email", {
      body: {
        templateName: "subscription-confirmation",
        recipientEmail: recipientEmail.trim().toLowerCase(),
        idempotencyKey: `sub-confirm-${subscriptionId}`,
        templateData: {
          ownerName,
          storeName,
          storeEmail: recipientEmail,
          planLabel,
          tierLabel,
          durationMonths,
          startDate: format(startDt, "dd MMM yyyy"),
          endDate: endDt ? format(endDt, "dd MMM yyyy") : "",
          amount,
          subtotal,
          gstAmount,
          gstPercent,
          currencySymbol,
          paymentMethod,
          upiTransactionId,
          invoiceNumber,
          invoiceDate: format(createdDt, "dd MMM yyyy"),
          isFreeTrial,
          loginUrl,
        },
      },
    })
    .then(({ data, error }) => {
      if (error || data?.success === false) console.error("Subscription confirmation email failed:", error || data);
    })
    .catch((err) =>
      console.error("Subscription confirmation email failed:", err),
    );
};

const planTierLabel = (planType: string): string => {
  if (planType.startsWith("pro_")) return "Pro";
  if (planType.startsWith("local_")) return "Local";
  return "Starter";
};

const planDuration = (planType: string): number => {
  const m = planType.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
};

/** Build the human-readable plan label, e.g. "Pro — 12 Months". */
export const buildPlanLabel = (
  planType: string,
  fallbackName?: string,
): string => {
  const tier = planTierLabel(planType);
  const months = planDuration(planType);
  if (months > 0) return `${tier} — ${months} Months`;
  return fallbackName || planType;
};

export const getPlanTierLabel = planTierLabel;
export const getPlanDurationMonths = planDuration;
