## UX fix: Connect dialog shows existing connection state

When a store admin reopens the **Connect** dialog for a software that's already connected, instead of showing a blank "Paste the key here" field (which makes it look like the saved key was lost), show a clear "Connected" view with the masked key prefix and explicit Replace / Disconnect actions.

The raw API key is intentionally never stored (only its SHA-256 hash is) — so it can't be re-displayed. This fix makes that obvious instead of confusing.

### File changed
- `src/components/cafe/SoftwareManager.tsx` (only)

### Changes
1. **Lookup existing connection on dialog open** — query `store_addon_connections` for the active row matching `store_id` + `software_id`, store result in new `existingConnection` state.
2. **Two render modes inside the dialog**:
   - **Connected mode** — green ✓ "Connected" header, masked key (`mfy_live_aefe2ddd••••••••••••` built from stored `api_key_prefix`), connection label, connected date, granted permissions as read-only chips. Buttons: **Replace key**, **Disconnect**, **Close**.
   - **Paste mode** — current paste UI; header shows "Replace API key" when triggered from Replace.
3. **Replace key** flips to paste mode and reuses existing `submitConnect` → `addon-connect` (it already upserts, so the new hash overwrites the old one).
4. **Disconnect** — calls existing `addon-revoke` Edge Function, marks the row `status='revoked'`, refreshes, closes dialog.

### What does NOT change
- No DB migrations
- No Edge Function changes
- Security model unchanged: raw key still never stored, never re-shown
- Branches/Aggregate test tab untouched