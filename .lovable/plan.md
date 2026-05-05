## Goal
On the Razorpay payment dialog, show **Bisionn** as the merchant name (not the store name), display the uploaded Bisionn logo, and use a white/light themed checkout instead of the current purple.

## Why the store name appears now
All three Razorpay invocations pass `name: storeName || "MENUfy Subscription"` (or the store's name for add-ons). Razorpay renders that string as the merchant title in the left panel of its checkout — that's why it currently says "QAMELL". It also has no `image` field, and `theme.color` is set to `#7c3aed` (purple).

## Changes

### 1. Add the logo as a public asset
Copy `user-uploads://logo.jpeg` to `public/bisionn-logo.jpeg` so Razorpay can fetch it via a public URL (Razorpay's `image` option requires a hosted URL, not a bundled import).

### 2. Update all three Razorpay checkout configs
Files:
- `src/pages/SubscriptionCheckout.tsx` (line ~320)
- `src/pages/CreateStore.tsx` (Razorpay block)
- `src/components/subscription/AddonPurchaseSection.tsx` (line ~93)

In each, replace the merchant branding fields:

```ts
name: "Bisionn",
description: `${selectedPlan.name} Plan • ${selectedPlan.duration} months`, // unchanged
image: `${window.location.origin}/bisionn-logo.jpeg`,
theme: {
  color: "#ffffff",
  backdrop_color: "#ffffff",
},
```

Notes:
- `name: "Bisionn"` makes the title in the left panel always read "Bisionn" regardless of which store is checking out.
- `image` shows the uploaded mark next to the name.
- `theme.color: "#ffffff"` switches the left side panel to white. `backdrop_color` controls the page-overlay behind the modal — also white for a clean light look. (Razorpay automatically picks dark text/icons when a light theme color is provided.)
- `prefill` (name/email) stays as the store contact so the user's email still autofills in the contact step.
- Description still includes the plan/store context so the customer can recognize what they're paying for.

### 3. No backend changes
The order is created server-side (`razorpay-create-order` edge function) but merchant branding (`name`, `image`, `theme`) is purely a checkout-open option, so only the client files change.

## Out of scope
- No changes to pricing, plan logic, or the order/notes payload.
- No changes to the rest of the checkout page UI — only the Razorpay popup.