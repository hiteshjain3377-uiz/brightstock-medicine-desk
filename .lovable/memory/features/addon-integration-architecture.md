---
name: Add-on Integration Architecture
description: Bidirectional SALEzy ↔ Add-on integration. SALEzy issues mfy_live_ keys (pull) AND stores add-on-issued keys per branch in installed_addons (push via addon-push). Spec in docs/addon-integration-contract.md.
type: feature
---

Two parallel directions, both supported, both can coexist per (store, software):

PULL (legacy):
- SALEzy issues `mfy_live_<store8>_<random>` per (store, software).
- Stored hashed in `store_addon_connections`.
- Add-on calls `SALEzy-api/{verify,sales,orders,expenses,cash-register,inventory,customers,staff}` with the key.

PUSH (new, add-on owns the key):
- Add-on (Accountancy/Payroll/etc.) generates `acc_live_<store8>_<random>` per branch.
- Client pastes into SALEzy Store → My Softwares → Add Software → \[Add-on\].
- `addon-install` edge function calls `${addon_base_url}/verify` with the key. On 200, saves to `installed_addons` (api_key_hash + AES-GCM-encrypted raw key + granted_permissions).
- `fireAddonEvent` (src/lib/addon-webhooks.ts) → `addon-push` edge function → POST `${addon_base_url}/ingest` with raw key in Authorization header.
- Encryption derives 32-byte key from SUPABASE_SERVICE_ROLE_KEY via SHA-256 (override with ADDON_KEY_ENCRYPTION_SECRET).

Each branch = its own row in `installed_addons`, so one SALEzy store with N branches connecting to one Accountancy account = N rows. Multi-software support is automatic — just add more rows in `platform_softwares` (HeadAdmin → Connected Softwares).

Spec for any future add-on or source software: `docs/addon-integration-contract.md`.
Bootstrap prompt for the Accountancy app project: `docs/accountancy-app-bootstrap-prompt.md`.
