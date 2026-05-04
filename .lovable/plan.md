## Fix: Remove duplicate "Business WhatsApp" field in store profile

**Problem:** The Store Profile dialog (HeadAdmin → Store Directory → View Profile) shows two rows in the Store Contact section:
- "WhatsApp Number" → bound to `stores.whatsapp_number` (almost always empty)
- "Business WhatsApp" → bound to `stores.business_whatsapp_number` (the value the store actually sets in MENUfy's "Your Details" tab)

This makes the real WhatsApp number look like a separate/extra field.

**Fix (single file):** `src/pages/HeadAdminDashboard.tsx` (lines 563–564)

Replace the two `<Field>` rows with one:

```tsx
<Field
  label="WhatsApp Number"
  value={s.business_whatsapp_number || s.whatsapp_number}
/>
```

This keeps backward compatibility (falls back to legacy `whatsapp_number` if present) while showing the value the store entered in their Your Details tab under a single "WhatsApp Number" label. No DB or sync changes are needed — both columns continue to exist; we just stop rendering the duplicate row.

No other surfaces reference both fields together, so no further edits are needed.