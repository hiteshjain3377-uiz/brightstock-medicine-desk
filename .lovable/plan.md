# Why the admin dashboard redirects to /subscription

The `SubscriptionGate` component wraps the admin dashboard. On mount it queries `store_subscriptions` to check for an active plan. In the SharedBackend project that table is named `menufy_store_subscriptions`, but the codemod from the last step did **not** prefix it. The query therefore fails (or returns no rows), `SubscriptionGate` concludes "no active subscription", and runs `navigate("/subscription")`.

The same issue affects 13 other tables the codemod missed. Anywhere in the app that touches one of these tables is currently broken against SharedBackend.

## Missed tables (still unprefixed in `src/`)

```
addon_plans
bills
categories
contact_query_comments
membership_plans
store_addon_subscriptions
store_settings
store_softwares
store_subscriptions
support_tickets
supported_countries
table_reservations
ticket_replies
webhook_logs
```

## Fix

1. Re-run the codemod with these 14 names added to the allow-list, so every `.from("store_subscriptions")` → `.from("menufy_store_subscriptions")` (and same for the others).
2. Also rewrite any matching `realtime` channel subscriptions on these tables (`{ table: 'store_subscriptions' }` → `'menufy_store_subscriptions'`).
3. Verify with `rg` that no unprefixed MENUfy table names remain in `src/`.
4. Reload `/admin/dashboard` — `SubscriptionGate` should find the active subscription and render the dashboard instead of redirecting.

## Assumption to confirm

All 14 tables exist in SharedBackend with the `menufy_` prefix (same convention as the 102 already prefixed). If any of these tables has a different name in SharedBackend (e.g. `bills` might be `menufy-bills` storage bucket but a differently-named table, or `supported_countries` might be a shared/global table without prefix), tell me and I will exclude it from the rewrite.

## Not in scope

- No edge function changes (they still run on the old project).
- No schema/migration changes — only client-side table-name rewrites.
