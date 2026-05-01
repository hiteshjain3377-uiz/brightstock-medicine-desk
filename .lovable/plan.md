## Goal

Make `store_id`, `software_id`, and the MENUfy API base URL trivially copyable from the **Connect Add-on** dialog, so that when configuring a remixed standalone add-on (step 5 of the integration flow) the cafe admin can paste them in seconds without hunting through the database.

## Where

Single file: `src/components/cafe/SoftwareManager.tsx` — the existing **Connect / Connected** dialog (lines ~568–760). No DB, no Edge Function, no schema changes.

## Changes

### 1. Add an "Integration IDs" panel — visible in BOTH dialog modes

A small bordered card placed at the top of the dialog (above the Add-on URL block in paste mode, and above the masked key block in connected mode) showing three rows, each with a label, a monospace value, and a copy button:

| Label | Value | Copy |
|---|---|---|
| Store ID | `{storeId}` | clipboard icon |
| Software ID | `{ps.id}` | clipboard icon |
| MENUfy API Base URL | `${VITE_SUPABASE_URL}/functions/v1/menufy-api` | clipboard icon |

- Built from values already in scope (`storeId` prop, `ps.id`, `import.meta.env.VITE_SUPABASE_URL`).
- Each copy button uses `navigator.clipboard.writeText(...)` and fires a small `toast({ title: "Copied" })`.
- A short helper sentence at the top of the panel: *"Paste these into your add-on's MENUfy connection settings."*
- Uses existing `Copy` icon from `lucide-react` (add to existing import line).

### 2. Tiny header tweak

In paste mode, after the existing Add-on URL block, add a one-line hint:
*"After generating the key in {ps.name}, also enter the three IDs above into its MENUfy settings."*

### 3. Connected mode — same panel shown

In connected mode the same Integration IDs panel appears (so an admin reopening the dialog later can re-copy them when reconfiguring the add-on), placed above the existing green "Active connection" block.

## What does NOT change

- No changes to `addon-connect`, `addon-revoke`, `menufy-api`, or any DB table.
- No change to the connection flow, hashing, or revoke behaviour.
- The Branches / Aggregate analytics fix from earlier is untouched.
- Security model identical: still no raw key shown, IDs displayed are non-secret identifiers safe to copy.

## Acceptance check

1. Open **My Softwares → Integrations** on any software for a store.
2. Dialog shows a top "Integration IDs" panel with three copy-able rows.
3. Clicking each copy icon copies the correct value and shows a "Copied" toast.
4. Works identically whether the software is currently connected or not.
5. No console errors; existing connect / replace / disconnect actions still work.