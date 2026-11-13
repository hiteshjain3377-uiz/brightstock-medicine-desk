# Plan: Rename everything to MEDIco (`medico_`) + one complete install file

## What you get
1. **One complete database file** you paste into your shared project's SQL editor. It creates everything MEDIco needs from scratch, all named with `medico_`, alongside your `menufy_`, `crm_`, `salezy_` items, without touching them.
2. **The app switched to the new names**, so once you run the file, MEDIco reads and writes only its own `medico_` data. SALEzy keeps working untouched on its `salezy_` data.

## What the file contains
Everything the app uses today, with all changes from the Drug License update onwards included in the main setup (no separate patches needed):
- **About 70 tables** renamed `salezy_*` to `medico_*`: stores, catalog items, categories, orders, order items, customers, dues, wallet, returns, stock-outs, deletions, counters, admin sessions, subscriptions, plans, add-ons, support tickets, and others.
- **Pharmacy updates included:** drug license number, manufacturer, rack location, medicine units, packing (strip/loose), batches with expiry, extra pack sizes, batch use per bill, FEFO stock deduction, 21 default medicine categories, GST/price-includes-GST settings, signup states, order deletion audit.
- **Database functions and automatic actions** renamed `medico_*`: wallet/dues application, stamps, access code generation, stock deduction, order deletion, refunds.
- **Security rules and access grants** for every table, same rules as SALEzy today.
- **Storage folders** named `medico-*`: store logos, bills, ticket attachments, banners, and employee faces, with their access rules.
- **Reference data:** default subscription plans, supported countries/states, and the 21 medicine categories.
- The file can be run again safely (it skips anything that already exists) and copies no SALEzy data.

## Server functions
The app's server functions run on Lovable Cloud, not on your shared project, so their names stay the same and nothing changes for them. I will update their code to use the `medico_` tables and storage folders. If you also host copies on your shared project, I can rename those to `medico-*` too. Tell me if you want that.

## Optional: copy existing SALEzy data
Off by default. If you want MEDIco to start with your current stores' data, I can add a separate optional section that copies `salezy_*` rows into `medico_*`.

## Steps
1. Write `docs/host-migrations/medico_full_install.sql`, starting from the current full SALEzy install plus every later change, with all names switched to MEDIco.
2. Change every table, function and storage-folder reference in the app and server functions to the `medico_` names. Saved login and offline-data keys in the browser stay the same, so nobody is logged out.
3. Check that the file has no leftover `salezy_` names. Test-run it on a blank scratch database to confirm it runs cleanly from start to finish.
4. Run the existing tests and confirm the app builds. Give you the file as a download.

## Important
- After this change, **the live app needs the file to have been run** on your shared project. Until you run it, live stores will show errors (the demo keeps working).
- The file will not drop or change any `salezy_`, `menufy_` or `crm_` items.
