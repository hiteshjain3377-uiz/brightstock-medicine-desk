// Centralized Razorpay branding so every checkout popup
// (subscriptions, store registration, add-ons) looks identical.

export const RAZORPAY_BRAND_NAME = "Bisionn";

export const getRazorpayLogoUrl = () =>
  typeof window !== "undefined"
    ? `${window.location.origin}/bisionn-logo.jpeg`
    : "/bisionn-logo.jpeg";

/**
 * Returns the shared branding fields for a Razorpay checkout.
 * Spread the result into your `new window.Razorpay({ ... })` options
 * to guarantee the same name, logo, and white theme everywhere.
 */
export const getRazorpayBranding = () => ({
  name: RAZORPAY_BRAND_NAME,
  image: getRazorpayLogoUrl(),
  theme: { color: "#ffffff" as const },
});
