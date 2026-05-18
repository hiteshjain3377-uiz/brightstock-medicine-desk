
## Goal
Introduce a 4th optional add-on, **Virtual Wallet**, with the same purchase / gating model as WhatsApp Bill Sharing, Loyalty Card, and Membership. Counter staff can recharge a customer's wallet from POS, deduct from the wallet on future orders, and share a unique wallet link with the customer over WhatsApp. Each customer has a wallet balance + link visible on the Customer tab.

## 1. Database
Add 2 new columns to `public.customers`:
- `wallet_balance numeric(10,2) NOT NULL DEFAULT 0`
- `wallet_link text` (auto-generated, base64url of `storeId:customerId` similar to loyalty-card link)

New table `public.customer_wallet_transactions`:
- `id`, `store_id`, `customer_id`, `type` ('recharge' | 'deduct' | 'refund'), `amount`, `balance_after`, `order_id` (nullable FK to orders), `note`, `created_by`, `created_at`.
- RLS: public access (consistent with existing customer / order tables).

Add `virtual_wallet` to addon catalog. Insert default plan rows in `addon_plans` for `virtual_wallet` (3/6/12 mo) so HeadAdmin Plan Settings → Add-ons shows it.

## 2. Shared catalog
`src/lib/subscription-plans.ts`:
- Extend `AddonKey` with `"virtual_wallet"`.
- Add catalog entry: name "Virtual Wallet", description "Let customers prepay and pay from a digital wallet on every visit."

`useStoreAddons` automatically picks it up (gating works via `hasAddon("virtual_wallet")`).

## 3. UI surfaces

**HeadAdmin / SuperAdmin (`AddonPlanSettings.tsx`)** — already iterates `ADDON_CATALOG`, so the new add-on appears with editable 3/6/12 mo pricing.

**Subscription page (`AddonPurchaseSection.tsx`)** — auto-renders the new card. Add a `Wallet` icon mapping.

**Landing page add-on showcase (`src/components/ui/addon-features.tsx`)** — add the 4th card. Also list in the marketing comparison section that already shows the 3 add-ons (matches the screenshot the user shared).

**POSBilling.tsx**:
- When customer phone is entered and `hasAddon("virtual_wallet")` is active, fetch the customer's wallet balance and show it next to the customer field.
- Add a **"Recharge Wallet"** button (opens dialog: amount + payment mode) that inserts a `recharge` transaction and bumps `customers.wallet_balance`.
- Add a **"Pay from Wallet"** toggle / payment mode at checkout. When chosen, deduct from balance (capped at balance), creates a `deduct` transaction tied to the order, and reduces the amount due. Remaining due falls back to selected payment mode.
- Validation: cannot pay more than current balance.
- Add `virtual_wallet` to the `requireCustomerDetails` derived flag so name + phone become mandatory when the wallet add-on is active.

**CustomerManagement.tsx** (Customer tab):
- New columns **Wallet Balance** and **Wallet Link** (copy button + WhatsApp share button using existing whatsapp helper).
- Detail drawer: show wallet transaction history.
- Gated behind `hasAddon("virtual_wallet")` — column hidden otherwise.

**Public wallet page** `src/pages/CustomerWallet.tsx` at route `/wallet/:walletId`:
- Decodes wallet link, shows store branding, current balance, last N transactions.
- Read-only; no auth (link is the secret, same model as `/loyalty-card/:customerId`).
- Add route in `App.tsx`.

## 4. Sharing helper
`src/lib/customer-wallet.ts` — `buildWalletUrl(storeId, customerId)`, encode/decode using the same base64url scheme as `customer-id.ts`. WhatsApp share message: "Hi {name}, your {store} wallet balance is ₹{balance}. View: {link}".

## 5. Local plan
Wallet add-on is cloud-only (needs public link) → exclude from Local plan UI just like WhatsApp Bill (already filtered in POS / settings for `isLocal`).

## Technical details
- All money math uses `round2` from `src/lib/money.ts`.
- Wallet recharge & deduct go through a Postgres function `apply_wallet_transaction(_customer_id, _type, _amount, _order_id, _note)` that locks the row (`FOR UPDATE`), validates non-negative balance for deduct, inserts the transaction, returns `{ balance_after }`. Prevents race conditions across two terminals.
- `customers.wallet_link` is computed on insert via trigger so existing rows backfill on first read (or we backfill in migration with an UPDATE).
- Realtime: add `customers` and `customer_wallet_transactions` to `supabase_realtime` so POS and Customer tab stay live.

## Out of scope
- Wallet top-up via online payment gateway from the customer link (only counter recharge for now).
- Cross-store shared wallet (each wallet is store-scoped).

Ready to implement on approval.
