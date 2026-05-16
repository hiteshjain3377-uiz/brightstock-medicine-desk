# Step 3 — Switch MENUfy frontend to SharedBackend

Edge functions stay on the old project for now. App will read/write to SharedBackend (`anetgvxlfdtyjdtzjmsa`), but anything that calls an edge function (checkout, OTP, emails) will keep hitting the old project until those functions are migrated later. That's the trade-off you accepted.

## What changes

### 1. Env vars (`.env` — auto-managed, will add via secrets/env tool)
Add two new vars; keep the existing `VITE_SUPABASE_*` untouched so the auto-generated `client.ts` & `types.ts` (still pointing at old project) don't break edge-function calls.
```
VITE_HOST_SUPABASE_URL=https://anetgvxlfdtyjdtzjmsa.supabase.co
VITE_HOST_SUPABASE_PUBLISHABLE_KEY=sb_publishable_IfaW_N08qG_9Akl0-HK70A_EqBKN20d
```

### 2. New file `src/lib/supabase.ts`
A second, **untyped** Supabase client that points at SharedBackend. This becomes the default app client for all data work.
```ts
import { createClient } from "@supabase/supabase-js";
export const supabase = createClient(
  import.meta.env.VITE_HOST_SUPABASE_URL,
  import.meta.env.VITE_HOST_SUPABASE_PUBLISHABLE_KEY,
  { auth: { persistSession: true, autoRefreshToken: true, storage: localStorage } }
);
```

### 3. Keep `src/integrations/supabase/client.ts` as-is
That file is auto-generated and points at the old project. It will be used **only** for edge-function calls (`supabase.functions.invoke(...)`) until we migrate functions. We'll import it under an alias:
```ts
import { supabase as edgeClient } from "@/integrations/supabase/client";
```

### 4. Codemod across the codebase
A single script will rewrite the entire `src/` tree:

- **Data-client swap**: every `import { supabase } from "@/integrations/supabase/client"` → `import { supabase } from "@/lib/supabase"`.
- **Edge-function calls**: any file that calls `supabase.functions.invoke(...)` keeps a second import line `import { supabase as edgeClient } from "@/integrations/supabase/client"` and the `invoke` call is rewritten to `edgeClient.functions.invoke(...)`.
- **Table prefix**: every `.from("X")` → `.from("menufy_X")` for the 54 MENUfy tables (allow-list driven, not blind replace, to avoid touching `auth.users` etc.).
- **Storage buckets**: `.storage.from("store-logos")` → `.storage.from("menufy-store-logos")` and same for `bills`, `employee-faces`, `software-logos` (assuming the menufy_-prefixed buckets exist in SharedBackend — see Open Question below).
- **Hard-coded URLs**: any `lbewsqjhemkaifdfwebu.supabase.co/storage/...` string → `anetgvxlfdtyjdtzjmsa.supabase.co/storage/...` with the new bucket name.
- **Realtime channels**: `.channel('xyz').on('postgres_changes', { table: 'X' })` → `table: 'menufy_X'`.

### 5. Type safety
The new `@/lib/supabase` client is **untyped** (no `Database` generic). TypeScript will accept any `.from('menufy_*')` name without complaining. We lose autocomplete on column names but avoid having to regenerate types right now.

If you later want types back, we run `supabase gen types` against SharedBackend and rewire.

## Files touched (estimate)

- 1 new file: `src/lib/supabase.ts`
- ~120 files under `src/` rewritten by codemod (every component/page that imports supabase)
- 0 changes to `supabase/functions/*` (those keep their existing imports — they continue to deploy to old project)
- 0 changes to `src/integrations/supabase/client.ts` or `types.ts` (auto-managed)

## Verification after the codemod

1. Login flow — should hit SharedBackend's `auth.users`
2. Open admin dashboard — should read from `menufy_stores`, `menufy_orders`, etc.
3. Realtime: place a test order, watch list update live
4. Storage: upload a store logo, confirm it lands in SharedBackend `menufy-store-logos` bucket
5. Checkout / OTP / email — these will still work through the OLD project's edge functions (expected, will migrate later)

## Open question / risk

**Storage buckets in SharedBackend.** I can see this project's buckets (`store-logos`, `bills`, `employee-faces`, `software-logos`) but I have no visibility into SharedBackend's buckets. If your migration there created them as `menufy-store-logos`, `menufy-bills`, etc. — codemod just works. If they were created without prefix or with different names, image upload/display will 404 after the switch.

**Before I run the codemod, confirm one of:**
- Buckets in SharedBackend are prefixed: `menufy-store-logos`, `menufy-bills`, `menufy-employee-faces`, `menufy-software-logos` → I proceed as planned
- Buckets are unprefixed (same names as here) → I'll skip the storage rename
- Different names → tell me the mapping

Reply with the bucket naming and I'll execute the codemod.
