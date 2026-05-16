## Option B — Manual Edge Function Migration to SharedBackend

You'll copy each function's code into the Supabase dashboard of the host project (`anetgvxlfdtyjdtzjmsa`). No CLI needed.

### One-time setup on host project

1. Open host Supabase dashboard → **Edge Functions** → **Settings → Secrets**. Add these secrets (most are reused from the old project — copy them from old project's Edge Functions → Secrets page):

   **Always required:**
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — auto-populated by Supabase, skip
   - `LOVABLE_API_KEY` — copy from old project (used by email + AI features)

   **Email stack** (auth-email-hook, send-transactional-email, process-email-queue, preview-transactional-email, handle-email-unsubscribe, handle-email-suppression, send-notification-email):
   - `RESEND_API_KEY` (or whatever email provider key the old project uses — check old secrets)
   - `EMAIL_QUEUE_SERVICE_ROLE_KEY` (if present in old)
   - `SEND_EMAIL_HOOK_SECRET` (for auth-email-hook)

   **Payments** (razorpay-create-order, razorpay-verify-payment):
   - `RAZORPAY_KEY_ID`
   - `RAZORPAY_KEY_SECRET`

   **OTP/SMS** (send-store-otp, verify-store-otp):
   - whatever SMS provider keys old project uses (check old secrets list)

### Migration order (deploy in this order — dependencies first)

**Tier 1 — Core/shared (deploy first, others depend on them):**
1. `process-email-queue` — pg_cron drains the email queue through this
2. `auth-email-hook` — Supabase auth calls this for every signup/recovery email
3. `send-transactional-email` — all app emails go through this
4. `preview-transactional-email`
5. `handle-email-unsubscribe`
6. `handle-email-suppression`
7. `send-notification-email`

**Tier 2 — Payments:**
8. `razorpay-create-order`
9. `razorpay-verify-payment`

**Tier 3 — OTP / store auth:**
10. `send-store-otp`
11. `verify-store-otp`

**Tier 4 — Subscription lifecycle:**
12. `check-subscription-expiry`

**Tier 5 — Add-on integration (the API + webhook system):**
13. `menufy-api`
14. `menufy-webhook-dispatch`
15. `addon-connect`
16. `addon-install`
17. `addon-revoke`
18. `addon-push`
19. `addon-snapshot-tick`
20. `addon-inbound-inventory`

**Tier 6 — Federation receivers:**
21. `receive-hierarchy-data`
22. `receive-platform-order`

**Skip entirely** (not needed on host):
- `migrate-menufy-to-host` — one-shot migration tool, never re-run on host

### Per-function deploy procedure (repeat 22 times)

For each function on the list:

1. **Host dashboard → Edge Functions → Create a new function**
2. Name it **exactly** as in the list above (case-sensitive — code calls them by name)
3. Open the source file in this project: `supabase/functions/<name>/index.ts`
4. Copy entire contents → paste into the dashboard editor
5. If the function has a `deno.json` (auth-email-hook, preview-transactional-email, send-transactional-email, process-email-queue, handle-email-unsubscribe, handle-email-suppression) → in the dashboard, also create a `deno.json` tab and paste its contents
6. If the function imports from `_shared/` (most do) → you'll also need to upload the `_shared/` files. The dashboard supports multi-file functions; create the same folder structure (`_shared/addon-integration.ts`, `_shared/transactional-email-templates/*.tsx`, `_shared/email-templates/*.tsx`)
7. Click **Deploy**
8. Note the function URL → it'll be `https://anetgvxlfdtyjdtzjmsa.supabase.co/functions/v1/<name>`

### Auth hook wiring (critical, easy to miss)

After deploying `auth-email-hook`:
- Host dashboard → **Authentication → Hooks → Send email hook**
- Enable it, point to `auth-email-hook`, paste the `SEND_EMAIL_HOOK_SECRET` value
- Without this, signup/password-reset emails will use Supabase defaults, not your templates

### pg_cron for email queue (critical)

The `process-email-queue` function only runs because pg_cron polls it every 5s on the **old** project. On host, this cron job doesn't exist yet — emails will queue but never send.

Two options:
- **Easier:** I can write a migration that recreates the cron job + vault secret on host (run after function is deployed)
- **Automatic:** Lovable's `setup_email_infra` tool sets this up but requires an email domain be configured on host first

I'll handle this as part of Step 3.

### Verification after deploy

- Host dashboard → Edge Functions → should show all 22 functions
- Click each → Logs tab → should show "booted" entry
- Test one: hit `https://anetgvxlfdtyjdtzjmsa.supabase.co/functions/v1/menufy-api/health` (or any GET endpoint)

---

## Step 3 — Switch the app to host (after functions are deployed)

Once you confirm all 22 functions are deployed and you've added the secrets, I'll execute Option 1 from earlier:

1. Add `VITE_HOST_SUPABASE_URL` + `VITE_HOST_SUPABASE_ANON_KEY` to your `.env` (you'll paste the anon key)
2. Create `src/lib/supabase.ts` — new untyped client pointing at host
3. Global codemod across `src/` and `supabase/functions/`:
   - Every `import { supabase } from "@/integrations/supabase/client"` → `from "@/lib/supabase"`
   - Every `.from("X")` → `.from("menufy_X")` (54 tables)
   - Every `.storage.from("X")` → `.storage.from("menufy-X")` (4 buckets)
   - Hard-coded storage URLs `lbewsqjhemkaifdfwebu.supabase.co/storage/...` → `anetgvxlfdtyjdtzjmsa.supabase.co/storage/...` with new bucket names
4. Recreate pg_cron job for email queue on host
5. Test login flow + a few CRUD pages

---

## What I need from you to proceed

Reply with one of:
- **"start migrating, I'll do tier 1 first"** — I'll wait while you copy-paste; ping me when tier 1 is done so I can give the next batch with any special notes
- **"give me everything at once"** — I'll dump all 22 function file paths + the exact secret list per function in a single message you can work through
- **"actually let's do CLI (option A)"** — switch to scripted deploy
