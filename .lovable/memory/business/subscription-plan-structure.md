---
name: Subscription Plan Structure
description: Duration-based plans across three tiers (Starter, Pro, Local Desktop). Growth tier removed.
type: feature
---
The subscription model has three tiers, each with 3/6/12-month durations:

- Starter (`starter_3`, `starter_6`, `starter_12`) — cloud (Supabase)
- Pro (`pro_3`, `pro_6`, `pro_12`) — cloud (Supabase), includes Pro-only features
- Local (`local_3`, `local_6`, `local_12`) — desktop-only via Tauri shell, SQLite on user's PC

`PlanTier` = `"starter" | "pro" | "local"`. Local plan is for the Tauri desktop build (`__APP_TARGET__ === "desktop"`); the React UI is the same, only the data adapter changes (see `src/data/`).

Pro tier adds: Menu Scheduling, Table Management, Reservations, E-Invoice Sharing, WhatsApp Bill Sharing, Kitchen Display (KDS), CRM + Loyalty, Multiple Cash Counters, Counter Analytics, Multiple Menu Themes, Geo-Fencing & WiFi Lock, Advanced Customer Insights.

Local plan EXCLUDES anything that needs a server / public URL: Scan & QR Order, Digital QR Menu, Multi-Store Management, HeadAdmin/SuperAdmin analytics for that store, WhatsApp Bill, E-Invoice. License is verified online via the `verify-local-license` edge function on launch + once a day, with a 7-day offline grace period.

`PRO_ONLY_TABS` and `LOCAL_HIDDEN_TABS` in `src/lib/subscription-plans.ts` control sidebar visibility.
