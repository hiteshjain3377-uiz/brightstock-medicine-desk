# Native Local storage
- Keep this crate independent of the desktop webview so SQLite transactions, backup/restore and schema upgrades can be tested without a window.
- Keep native store identity and unlock checks on every operational command; never accept arbitrary SQL or authorisation flags from the frontend.
- Preserve current pharmacy payloads as JSON alongside indexed native identity fields, so additive module upgrades and browser import never discard populated fields.
- Do not enable desktop cutover until signed licensing, pharmacy transaction parity and zero-business-data network checks pass; cloud-plan execution must remain unchanged.