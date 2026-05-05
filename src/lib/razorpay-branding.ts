// Centralized Razorpay branding + allowed payment methods so every checkout
// popup (subscriptions, store registration, add-ons) looks and behaves identically.

export const RAZORPAY_BRAND_NAME = "Bisionn";

export const getRazorpayLogoUrl = () =>
  typeof window !== "undefined"
    ? `${window.location.origin}/bisionn-logo.jpeg`
    : "/bisionn-logo.jpeg";

/**
 * The ONLY payment methods the platform accepts.
 * Update this list to change what's offered everywhere.
 */
export type AllowedPaymentMethod = "upi" | "card" | "netbanking";

/**
 * Razorpay `method` config — explicitly disables every method that's not allowed
 * (EMI, wallets, paylater) so they can never appear in the popup.
 */
export const getRazorpayMethodConfig = (method?: AllowedPaymentMethod) => {
  const base = {
    upi: false,
    card: false,
    netbanking: false,
    wallet: false,
    emi: false,
    paylater: false,
  };
  if (method) {
    return { ...base, [method]: true };
  }
  // No specific method chosen → allow all three accepted methods.
  return { ...base, upi: true, card: true, netbanking: true };
};

/**
 * Returns the shared branding + method-restriction fields for a Razorpay checkout.
 * Spread the result into your `new window.Razorpay({ ... })` options
 * to guarantee the same name, logo, white theme, and allowed methods everywhere.
 */
export const getRazorpayBranding = (method?: AllowedPaymentMethod) => ({
  name: RAZORPAY_BRAND_NAME,
  image: getRazorpayLogoUrl(),
  theme: { color: "#ffffff" as const },
  method: getRazorpayMethodConfig(method),
});
