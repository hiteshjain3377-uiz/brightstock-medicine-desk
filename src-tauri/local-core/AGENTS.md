# Native Local storage
- Keep this crate independent of the desktop webview so SQLite transactions, backup/restore and schema upgrades can be tested without a window.
- Keep native store identity and unlock checks on every operational command; never accept arbitrary SQL or authorisation flags from the frontend.
- Preserve current pharmacy payloads as JSON alongside indexed native identity fields, so additive module upgrades and browser import never discard populated fields.
- Desktop test builds may ship before signed licensing; customer release still needs signed licensing and no-business-data network checks, and cloud-plan execution must remain unchanged.
- Schema v3 uses medicolocal internal tables and medicolocal.db; upgrade legacy medico.db through a consistent SQLite copy, retain the source, and accept both legacy and current backup manifests so namespace changes cannot strand pharmacy records.
