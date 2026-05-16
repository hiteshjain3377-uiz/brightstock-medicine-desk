
# Plan: One shared backend, many frontends — with **separate auth per software**

Goal: Keep each software (MENUfy, SUPERADMIN/HUB, Addon1, Addon2/Expense, CRM) as its own Lovable project (separate frontend, separate URL, separate deploy), but point all of them at **one** Lovable Cloud / Supabase project so:

- You pay one Cloud baseline instead of 5.
- All data lives in one DB.
- **Each software has its own independent login system** — a user account in MENUfy is *not* the same account in HUB or CRM. Same email can register separately in each.
- Zero data collisions between softwares.

---

## Decision 1 — Pick the "host" backend

Use **MENUfy's current Supabase project** (`lbewsqjhemkaifdfwebu`) as the single host. It already has the most tables, RLS, edge functions, and storage buckets. Migrating *into* it is less work than migrating *out*.

The other 4 projects' Supabase projects become read-only archives, then deleted once cutover is verified.

---

## Decision 2 — Data isolation: table prefix per software

Each software gets its own table namespace:

```text
menufy_*       → menufy_stores, menufy_orders, menufy_menu_items, …
hub_*          → hub_tickets, hub_leads, hub_platform_softwares, …
addon1_*       → addon1_attendance, addon1_employees, …
expense_*      → expense_entries, expense_categories, …
crm_*          → crm_contacts, crm_deals, …
```

No `shared_*` tables this time — because there is no shared user system. If MENUfy and HUB both need to know about a "store", each keeps its **own** copy in `menufy_stores` and `hub_stores`. (Cross-software references, when they exist, are done by store name / phone / email — not by foreign key.)

Pros: zero collision risk. Each software's code only touches its own prefix. Easy to drop a software later. Auth stays cleanly separated.

---

## Decision 3 — **Separate auth per software (this is the change)**

Supabase only ships **one** `auth.users` table per project — you cannot have 5 of them. So we simulate "5 separate auth systems" on top of the single `auth.users` table using a **software scope** on every account:

### How it works

1. **One `auth.users` table**, but every signup is tagged with which software it belongs to.
2. Email uniqueness becomes **(email + software)** instead of just email. The same person can sign up with `john@x.com` in MENUfy *and* `john@x.com` in CRM — they are two completely separate accounts with separate passwords, separate sessions, separate everything.
3. Each frontend can only see / log into its own software's accounts. A MENUfy login attempt against a CRM account fails as "user not found".

### Why we can't just use Supabase's default auth as-is

Supabase enforces email uniqueness across the whole `auth.users` table. If `john@x.com` signs up in MENUfy, he can't sign up again in CRM with the same email. That breaks the "fully independent auth per software" requirement.

### How we solve it (technical)

We **do not** call `supabase.auth.signUp({ email, password })` directly anymore. Instead each software gets its **own** signup/login Edge Functions:

```text
menufy-auth-signup, menufy-auth-login, menufy-auth-reset
hub-auth-signup,    hub-auth-login,    hub-auth-reset
addon1-auth-signup, addon1-auth-login, addon1-auth-reset
expense-auth-signup,expense-auth-login,expense-auth-reset
crm-auth-signup,    crm-auth-login,    crm-auth-reset
```

Each `*-auth-signup` function:
- Receives `{ email, password, …profile }` from its own frontend.
- Stores the user in `auth.users` with the email **rewritten** as `${software}+${email}` internally (e.g. `menufy+john@x.com`). This makes it globally unique while still being routable.
- Stores the original email + the software tag in a per-software profile table (`menufy_profiles`, `hub_profiles`, …).
- Returns a session JWT.

Each `*-auth-login` function:
- Takes `{ email, password }`.
- Internally tries `signInWithPassword({ email: '${software}+'+email, password })`.
- Returns the session if found, "invalid credentials" otherwise.

Each frontend keeps using `supabase.auth.getSession()` / `onAuthStateChange()` exactly like today — **only** the signup and login calls go through the software-specific Edge Function. Logout, password update, JWT refresh all work natively.

Result:
- `john@x.com` in MENUfy lives as `auth.users.email = 'menufy+john@x.com'` with a row in `menufy_profiles`.
- `john@x.com` in CRM lives as `auth.users.email = 'crm+john@x.com'` with a row in `crm_profiles`.
- They're 100% independent. Different passwords. Different sessions. Either can be deleted without touching the other.

### Roles inside a software

Each software keeps its **own** roles table — `menufy_user_roles`, `hub_user_roles`, etc. — because roles like `superadmin`, `branch_manager`, `cashier` only mean something inside one software. Use the same `has_role()` SECURITY DEFINER pattern (project memory `auth/security-hardening-strategy`) but namespaced per software.

### Email confirmations & password resets

Each software gets its own:
- Email "from" name and template (already supported via `auth-email-hook`; we branch by reading the software prefix on the email).
- Reset-password redirect URL (their own published domain).
- OAuth providers — Google can be enabled, but you'll need separate Google OAuth client IDs per software's domain. (If that's overkill, skip Google for now and use email/password only per software.)

---

## Decision 4 — Storage buckets

Rename existing buckets so each software owns its own:

```text
menufy-store-logos, menufy-software-logos, menufy-bills, menufy-employee-faces
hub-hero-banners, hub-software-logos
addon1-faces
expense-receipts
crm-attachments
```

Bucket policies scope by software via path prefix and JWT claim (`auth.jwt() ->> 'email'` starts with `menufy+` for MENUfy buckets, etc.).

---

## Decision 5 — Edge functions

Edge functions are global per Supabase project. Prefix every function name by software:

```text
menufy-razorpay-create-order, menufy-send-store-otp, menufy-auth-signup, menufy-auth-login, …
hub-receive-hierarchy-data, hub-process-email-queue, hub-auth-signup, hub-auth-login, …
addon1-…, expense-…, crm-…
```

The cross-software webhook dispatcher (`addon-push`, `menufy-webhook-dispatch`) and the API-key system (`installed_addons`, `store_addon_connections`) **can be deleted** after migration — there are no more cross-project HTTP calls; everything is one DB query away.

---

## Per-project changes (what you do in each Lovable project)

For every software project (MENUfy, HUB, Addon1, Expense, CRM):

1. **Swap `.env`** to point at the host Supabase project (in Lovable: disconnect that project's Cloud, then connect to the host project — `.env` regenerates automatically).

2. **Rename every `supabase.from('xxx')`** → `supabase.from('{software}_xxx')`.

3. **Rename every `supabase.functions.invoke('yyy')`** → `supabase.functions.invoke('{software}-yyy')`.

4. **Replace auth calls**:
   - `supabase.auth.signUp({ email, password })` → `supabase.functions.invoke('{software}-auth-signup', { body: {...} })`.
   - `supabase.auth.signInWithPassword({ email, password })` → `supabase.functions.invoke('{software}-auth-login', { body: {...} })` then `supabase.auth.setSession(returned)`.
   - `supabase.auth.resetPasswordForEmail(email)` → `supabase.functions.invoke('{software}-auth-reset', { body: { email } })`.
   - Everything else (`getSession`, `onAuthStateChange`, `signOut`, `updateUser({ password })`) stays unchanged.

5. **Rename storage bucket references** in code (`store-logos` → `menufy-store-logos`, etc.).

6. **Delete cross-software federation code** (only inside MENUfy and HUB): `addon-webhooks.ts`, `installed_addons` queries, API-key issuance UI, Connected Software page.

7. **Delete the old Supabase project** for that software (only after step 8 below confirms cutover).

---

## Migration order

### Phase 0 — Backup
- For each of the 5 Supabase projects: `pg_dump` + per-table CSV. Keep for 30 days.

### Phase 1 — Prepare the host (MENUfy's project)
1. Migration: rename all existing tables `xxx → menufy_xxx`, all buckets `xxx → menufy-xxx`, all functions `xxx → menufy-xxx`.
2. Build the auth wrappers: `menufy-auth-signup`, `menufy-auth-login`, `menufy-auth-reset`. Backfill existing MENUfy users by rewriting their `auth.users.email` from `john@x.com` → `menufy+john@x.com` (one-time SQL on the auth schema via a service-role script).
3. Update MENUfy frontend to use new names + new auth functions.
4. Deploy MENUfy. Smoke test: signup, login, reset password, all CRUD. **Do not proceed until MENUfy works end-to-end on the renamed schema and wrapped auth.**

### Phase 2 — Migrate HUB
1. In the host project, create all `hub_*` tables matching HUB's current schema, plus `hub_profiles`, `hub_user_roles`.
2. Use `pg_dump --data-only` from HUB's old project, rewrite table names to `hub_*`, restore into host.
3. **Migrate HUB's auth users**: export `auth.users` from HUB's old project. For each user, create a new auth user in the host with email `hub+${original_email}` and a fresh random password (the user must reset). Or, if you can capture password hashes (Supabase exposes them via the Admin API), import the hashes directly so users keep their passwords. Build an `(old_user_id → new_user_id)` map. Rewrite all FK columns in the imported `hub_*` rows before inserting.
4. Deploy HUB's auth wrapper functions: `hub-auth-signup`, `hub-auth-login`, `hub-auth-reset`.
5. Migrate HUB's storage to renamed `hub-*` buckets.
6. Migrate HUB's edge functions, prefixed `hub-`.
7. Switch HUB's Lovable project `.env` to host. Update all code references. Deploy.
8. Smoke test (especially: a HUB user logging in does **not** see MENUfy data, and vice versa). Then delete HUB's old Supabase project.

### Phase 3 — Migrate Addon1, Expense, CRM (one at a time, same recipe)
Strictly one project at a time. Never start the next until the current one is verified live.

### Phase 4 — Cleanup
- Delete `addon-push`, `menufy-webhook-dispatch`, `addon-connect`, `addon-revoke`, `addon-install`, `installed_addons`, `store_addon_connections`, `platform_softwares` (federation layer).
- Delete the Connected Software UI in HUB.
- Run `supabase--linter` and fix any RLS warnings.

---

## RLS isolation rule (applies to every prefixed table)

Every `{software}_*` table gets:

```sql
CREATE POLICY "{software} users only"
ON public.{software}_xxx
FOR ALL
USING (
  (auth.jwt() ->> 'email') LIKE '{software}+%'
)
WITH CHECK (
  (auth.jwt() ->> 'email') LIKE '{software}+%'
);
```

Plus the existing finer-grained ownership policies on top. This guarantees a CRM user can never read MENUfy data, because their JWT email starts with `crm+`, not `menufy+`.

---

## What this gives you

| Concern | Today | After |
|---|---|---|
| Cloud baseline cost | 5 × ~$4 = ~$20/mo | 1 × baseline ≈ ~$4/mo |
| Cross-software data | HTTP webhooks + API keys | One SQL JOIN |
| Adding a 6th software | New Supabase project + federation wiring | Just add `newapp_*` tables + `newapp-auth-*` functions |
| Login in MENUfy = login in HUB? | No (separate projects) | **Still no** — separate auth per software, by design |
| Same email allowed across softwares | Yes (separate DBs) | **Yes** — `email+software` rewrite trick |
| Risk of data collision | Impossible (separate DBs) | Prevented by table prefix + RLS using JWT email prefix |

---

## Risks & mitigations

- **The email-rewrite auth trick is non-standard.** Document it clearly. Anyone calling `supabase.auth.signUp` directly will bypass the wrapper and break isolation. Mitigate by lint rule / code review.
- **Password reset emails will show the rewritten address** (`menufy+john@x.com`) unless you customize `auth-email-hook` to strip the prefix before rendering. Plan to customize the hook in Phase 1.
- **Google OAuth needs separate Google Cloud OAuth clients per software** if each frontend has its own domain. Skip OAuth initially if that's too much setup; add it per software later.
- **FK rewriting during data import is error-prone.** Run on a staging copy of the host first, diff row counts.
- **Lovable's `.env` is auto-generated** when you connect/disconnect Cloud. The "swap to host" step is: disconnect Cloud → connect to existing host Cloud (Lovable supports linking to an existing project).
- **One big DB = one big blast radius.** Daily `pg_dump` on the host for the first 30 days post-cutover.

---

## What I need from you to start building

1. **Confirm host project.** Use MENUfy's `lbewsqjhemkaifdfwebu`? Or a brand-new empty Supabase project (cleaner but +1 migration)?
2. **Confirm software list.** The 5 are: MENUfy, SUPERADMIN(HUB), Addon1, Addon2/Expense, CRM. Anything else (ACCOUNTANCY1, BISIONNMENUFY, QAMELL, the two "Remix of …" projects)?
3. **OAuth scope.** Google sign-in: keep per-software (needs 5 OAuth clients) or drop to email/password only?
4. **Password preservation.** During HUB/Addon1/Expense/CRM auth migration: import password hashes (users keep passwords) or force everyone to reset on first login (simpler, but worse UX)?
5. **Migration window.** Auth-migration step needs brief downtime per software. ~1 hour each is realistic.

Once you approve, the first concrete deliverable is the Phase 1 migration SQL for MENUfy (the rename pass + auth-wrapper Edge Functions) — a single reversible step.
