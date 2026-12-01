# Head Admin subscription correction

Rule: Add Store requires an explicitly selected 3-, 6-, or 12-month Local subscription. Creating an account alone does not grant a free trial. Only this software's records determine its plan.

## Checked paths
- Add Store dialog: read and exercised with a disposable 6-month store; plan is required and sent with account creation.
- Head Admin assignment/change: read and exercised for PHARMA LOCAL, assigned the owner-selected 3-month plan. Saved row reads back after reload.
- Verified creation/assignment service: reads active medicolocal plan price/duration, verifies Head Admin credentials, writes exact Local keys. New-store subscription failure attempts account cleanup and reports cleanup failure explicitly. This is compensating cleanup, not an atomic database transaction.
- Head Admin subscription list/counts: no-row case now reads No subscription, never Free Trial. Historical subscriptions are unchanged.
- Store Admin login, cached sign-in and shared access gate: code reviewed; missing or future subscriptions cannot authorize access. Disposable Local store login reached its dashboard.
- Store subscription status: code reviewed; removed synthesized Starter trial and aligned active checks with saved payment status/start/expiry.
- Entitlement refresh/background interval and main-subscription reader: code reviewed; saved active rows determine access, future starts rejected.
- Desktop data gate: code reviewed; Local entitlement remains required; no Starter/Pro fallback. Windows/native folder activation was not exercised.
- Store Directory/Head Admin overview and subscription history: code reviewed; use actual account/subscription rows. Settled history remains readable and untouched.
- Public Create Store and Store Signup plan selection: code reviewed; selection resolves only offered Local plans and no longer advertises a trial.
- Plan settings/shared plan reader and renewal selections: code reviewed; only Local plans are offered; historical plan lookup remains readable.
- Paid signup callback, payment-link creation, payment verification and licence service: prefixed sources and release checks reviewed. These actions remain gated and are not activated by this change; full payment/licence acceptance remains separate work.
- Platform SQL validation: read; non-legacy subscriptions require local_3/local_6/local_12, which explains why the former Starter alias failed. No schema changes were required or applied.

## Validation
- Focused Local/entitlement tests passed.
- Real Head Admin assignment and saved readback passed.
- Disposable store creation, subscription readback and real store sign-in passed with no browser page errors; temporary records were removed.
- No payment charged, no pharmacy business data uploaded, no historical settled subscriptions edited.