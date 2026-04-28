# Redesign `/create-store` — Serious SaaS Two-Column Layout

## Problem
The current `CreateStore` page (form step) shows everything stacked in a narrow `max-w-2xl` pink card (`bg-[#fff1f1]`), even on desktop. All inputs are full-width and stacked vertically — wasting horizontal space and looking like a mobile form on a 1586px viewport. It does not match the polished two-column SaaS look of the Subscription Checkout page (reference image 5).

## Target look (from reference image 5 — `/checkout/subscription`)
- Clean white background — no pink card wrap
- Centered page title + subtitle at the top
- Two-column desktop grid:
  - **Left (wider, ~2/3):** the form, organized into clean white cards per section, with fields laid out in 2 columns inside each card
  - **Right (narrower, ~1/3, sticky):** a summary panel (logo, what you get, trust badges, and the primary CTA "Continue to Email Verification")
- Mobile: collapses to single column, summary card moves below the form
- Subtle borders, neutral typography, no decorative pink fills

## Scope
Only the `step === "form"` block of `src/pages/CreateStore.tsx` is redesigned. The other steps (`email-verify`, `plan`, `payment`, `face-capture`, `success`) are not touched in this pass — they already have their own layouts.

The outer wrapper (`<main>` and the pink rounded card around `step === "form"`) is also adjusted so the form step can use the full page width while the other steps keep their existing centered card.

## Layout

```text
┌──────────────────────────────────────────────────────────────────────┐
│  ← Back                                                              │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│                        Create Your Store                             │
│           Register your business on MENUfy in a few steps            │
│                                                                      │
│  ┌─────────────────────────────────────┐  ┌────────────────────────┐│
│  │ Store Information                   │  │  [logo]  MENUfy        ││
│  │  Store Name *      Country *        │  │  by Bisionn            ││
│  │  [_________]       [▼ India ]       │  │                        ││
│  │  Store Email *     Store Contact    │  │  WHAT YOU GET          ││
│  │  [_________]       [_________]      │  │  ✓ POS Billing         ││
│  │  Store WhatsApp                     │  │  ✓ Order Management    ││
│  │  [_________]                        │  │  ✓ Digital QR Menu     ││
│  └─────────────────────────────────────┘  │  ✓ 3-Month Free Trial  ││
│                                            │  ✓ Multi-Store, GST   ││
│  ┌─────────────────────────────────────┐  │                        ││
│  │ Owner Information                   │  │  ───────────────       ││
│  │  Owner Name *      Owner Email      │  │  🔒 Secure signup      ││
│  │  [_________]       [_________]      │  │  ✉  Email-verified     ││
│  │  Owner Contact     Owner WhatsApp   │  │                        ││
│  │  [_________]       [_________]      │  │  [ Continue → ]        ││
│  └─────────────────────────────────────┘  │                        ││
│                                            │  Already have a store? ││
│  ┌─────────────────────────────────────┐  │  Sign in               ││
│  │ Second Owner (Optional)             │  └────────────────────────┘│
│  │  Name              Email            │      (sticky on desktop)   │
│  │  Contact           WhatsApp         │                            │
│  └─────────────────────────────────────┘                            │
└──────────────────────────────────────────────────────────────────────┘
```

## Implementation details

### Wrapper change
In `src/pages/CreateStore.tsx` around line 617-618, split the wrapper so the form step gets a wider container:

```tsx
<main className="relative z-10 flex-1 px-6 py-8 overflow-y-auto">
  {step === "form" ? (
    <div className="w-full max-w-6xl mx-auto animate-fade-in">
      {/* new two-column layout */}
    </div>
  ) : (
    <div className="w-full max-w-2xl mx-auto animate-fade-in bg-[#fff1f1] dark:bg-card rounded-2xl p-8">
      {/* existing email-verify / plan / payment / face-capture / success content unchanged */}
    </div>
  )}
</main>
```

### Form step (new structure)
Replace lines 621–737 (the entire `step === "form"` block) with:

1. **Centered header** — `Create Your Store` title + subtitle, no pink card.
2. **Grid wrapper:** `grid grid-cols-1 lg:grid-cols-3 gap-6`
3. **Left column (`lg:col-span-2 space-y-5`)** — three white `Card` blocks (Store Information, Owner Information, Second Owner Optional). Each card body uses `grid grid-cols-1 md:grid-cols-2 gap-4` so fields sit two-up on desktop. Section headings inside each card (small, semibold, with a subtle bottom border).
4. **Right column** — sticky summary `Card` (`lg:sticky lg:top-24`), containing:
   - MENUfy logo + tagline
   - "What you get" list — pull 6 highlights from `INCLUDED_FEATURES` so the panel doesn't get too tall
   - Trust row: `🔒 Secure signup` · `✉ Email verification` · `🎉 3-Month Free Trial`
   - Primary CTA button "Continue to Email Verification" wired to existing `handleProceedToEmailVerify`
   - Secondary "Already have a store? Sign in" link to `/admin/login`

### Styling rules
- Replace `bg-[#fff1f1]` form container with neutral `bg-background` page + white/`bg-card` section cards with `border border-border` and `rounded-xl`.
- Inputs keep current `Input` component but drop the explicit `bg-white dark:bg-muted` overrides (let theme handle it) so they look consistent inside white cards.
- Use existing typography tokens; no font changes.
- Mobile: the `lg:` prefixed classes degrade naturally — single column, summary appears under the form, CTA stays full-width.

### What does NOT change
- All form state, validation (`validateForm`), OTP flow, country fetch, and submission logic stay exactly as-is.
- The four other `step` branches (`email-verify`, `plan`, `payment`, `face-capture`, `success`) remain untouched.
- No DB / edge function / sync changes.
- No new dependencies.

## Files touched
- `src/pages/CreateStore.tsx` — only the `<main>` wrapper and the `step === "form"` block.

## Acceptance
- On desktop (≥1024px), `/create-store` shows a wide two-column layout: form sections left (fields 2-up), sticky summary right.
- No pink rounded card around the form on the form step.
- Mobile view (<1024px) remains usable: single column, summary card stacks below.
- Subsequent steps (email verify, plan, payment, etc.) look identical to before.
- All existing functionality (validation, OTP send, navigation to plan step) works unchanged.
