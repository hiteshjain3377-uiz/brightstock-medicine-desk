export type SubscriptionTaxType = "cgst_sgst" | "igst" | "none";

interface SubscriptionTaxInput {
  state?: string | null;
  country?: string | null;
  fallbackTaxType: SubscriptionTaxType;
  fallbackGstPercent: number;
}

/** Software supplies originate in West Bengal; customer POS taxes are unrelated. */
export function subscriptionInvoiceTax({
  state, country, fallbackTaxType, fallbackGstPercent,
}: SubscriptionTaxInput): { taxType: SubscriptionTaxType; gstPercent: number } {
  const normalizedState = (state || "").trim().toLowerCase().replace(/\s+/g, " ");
  const normalizedCountry = (country || "").trim().toLowerCase();
  const indianSupply = !normalizedCountry || ["india", "in", "ind"].includes(normalizedCountry);

  // Legacy stores without a state and non-Indian stores retain their existing treatment.
  if (!normalizedState || !indianSupply) {
    return { taxType: fallbackTaxType, gstPercent: fallbackGstPercent };
  }

  const withinWestBengal = ["west bengal", "wb", "19"].includes(normalizedState);
  return { taxType: withinWestBengal ? "cgst_sgst" : "igst", gstPercent: 18 };
}