# Migration plan — into new host `anetgvxlfdtyjdtzjmsa`

Secrets now saved in this project:
- `HOST_SUPABASE_URL` = `https://anetgvxlfdtyjdtzjmsa.supabase.co`
- `HOST_PUBLISHABLE_KEY` = `sb_publishable_IfaW_N08qG_9Akl0-HK70A_EqBKN20d`
- `HOST_SERVICE_ROLE_KEY` = (added)

Host project must be **empty** (no tables, no users). Confirm before Phase 1.

---

## Architecture (unchanged from before)

- One Supabase project hosts all 5 softwares.
- Per-software table prefix: `menufy_*`, `hub_*`, `addon1_*`, `expense_*`, `crm_*`.
- Separate auth per software via email-rewrite trick: `john@x.com` in MENUfy stored in `auth.users` as `menufy+john@x.com`. Each software has its own `*-auth-signup`, `*-auth-login`, `*-auth-reset` Edge Functions.
- Per-software storage buckets (`menufy-*`, `hub-*`, …) and edge function name prefixes.
- Per-software RLS using `auth.jwt() ->> 'email' LIKE '{software}+%'`.

---

## Phase 1 — MENUfy (this project) → new host

This project IS MENUfy's source. I already have its `SUPABASE_SERVICE_ROLE_KEY` (source) and now `HOST_*` (destination).

Steps:
1. **Build a one-shot `migrate-to-host` Edge Function** in this project that:
   - Reads every public table via source service-role client.
   - Renames each table to `menufy_<orig>` and POSTs rows in batches to host REST API.
   - Exports `auth.users` via source Admin API; for each user, creates the user in host with email rewritten to `menufy+<orig_email>` and **password hash copied** (Admin API `password_hash` field) so passwords are preserved.
   - Builds `old_user_id → new_user_id` map and rewrites all FK user_id columns before insert.
   - Downloads storage objects from `store-logos`, `bills`, `employee-faces`, `software-logos` and re-uploads into renamed buckets `menufy-*` on host.
2. **Apply host schema first** via a migration file run against the host (tables, RLS, functions, triggers, buckets). I'll generate this from the current MENUfy schema with prefixes added.
3. **Run migrate-to-host** function. Get row-count diff report.
4. **Switch this MENUfy project's `.env`** to point at the new host (you do this in Lovable: disconnect current Cloud → connect to host project at `anetgvxlfdtyjdtzjmsa`). `.env` auto-regenerates.
5. **Rewrite all code references**: every `supabase.from('xxx')` → `from('menufy_xxx')`, every `functions.invoke('yyy')` → `invoke('menufy-yyy')`, every bucket `xxx` → `menufy-xxx`. Replace `signUp` / `signInWithPassword` / `resetPasswordForEmail` calls with calls to new `menufy-auth-*` Edge Functions.
6. **Deploy & smoke test**: signup new user, login existing user (password preserved), CRUD across orders/menu/customers, storage upload/download, edge functions (Razorpay, OTP, email).
7. Stop. Do not touch HUB until MENUfy is green for at least 24h.

---

## Phase 2-5 — HUB, Addon1, Expense, CRM (one at a time)

Same recipe per software. When the current one is verified, I'll ask you for:
- That project's source service-role key (you copy from its Lovable project → Cloud → Secrets).
- Then I run the same `migrate-to-host` flow remotely (Edge Function deployed *inside* that source project, pushing into our host).

After cutover, the old Supabase project for each software can be deleted.

---

## What I need from you right now to start Phase 1

1. **Confirm host is empty.** Open `anetgvxlfdtyjdtzjmsa` Supabase dashboard → Table editor → confirm no tables in `public`. Auth → Users → confirm 0 users.
2. **Confirm password-hash preservation is still the choice** (you said yes earlier). Users keep their existing passwords.
3. **Approve this plan.** On approval, my first concrete deliverable is the host schema migration (the prefixed mirror of MENUfy's current schema + buckets + auth wrapper functions). I'll send it as a single migration you can review before it runs against the host.

Reply "go" + confirmation of #1 and #2, and I'll generate the Phase 1 schema migration.
