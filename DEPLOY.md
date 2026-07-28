# Going live

Four steps. Step 1 is the one that matters — the rest is plumbing.

---

## 1. Prove sync works (do this first, locally)

Nothing below is worth doing if goals do not reach the database. Run the app, sign in,
create a goal, tick a task, wait ~2 seconds, then run this in the Supabase **SQL Editor**:

```sql
select
  (select count(*) from public.goals)    as goals,
  (select count(*) from public.tasks)    as tasks,
  (select count(*) from public.entries)  as entries,
  (select username from public.profiles limit 1) as username;
```

`goals` should be at least 1. If everything is 0, sync is failing silently — check the
browser console before deploying anything.

Then the real test: open the site in a private window, sign in as the same user, and
confirm the goal is there. That is the whole promise of having an account.

---

## 2. Push to GitHub

The repo is initialised and committed. `.env.local` is gitignored, so your Supabase keys
stay off GitHub — do not add them.

```bash
gh repo create levelup --private --source=. --push
```

Keep it **private**. Nothing secret is in there, but there is no reason to publish it.

---

## 3. Deploy on Vercel

1. vercel.com → **Add New → Project** → import the repo.
2. Framework preset: **Vite**. Build `npm run build`, output `dist`. It should autodetect.
3. **Environment Variables** — add both, or the app builds fine and then cannot reach
   Supabase at all:

   | Name | Value |
   |---|---|
   | `VITE_SUPABASE_URL` | your project URL |
   | `VITE_SUPABASE_ANON_KEY` | the **anon / public** key |

   The anon key belongs in the browser — RLS is what protects the data. The
   **`service_role` key must never go here**; it bypasses every policy in the schema.

   These are baked in at build time, so changing them later needs a redeploy.

4. Deploy. You get `something.vercel.app`.

`vercel.json` already handles SPA routing, asset caching and a few security headers.

---

## 4. Point Supabase at the real domain

**Authentication → URL Configuration**. Until this is done, every password-reset and
confirmation email sends people to `localhost`.

- **Site URL** → `https://your-app.vercel.app`
- **Redirect URLs** → add `https://your-app.vercel.app/**`

Keep a `http://localhost:5173/**` entry too, so local development still works.

---

## Before other people use it

- **Confirm email** (Authentication → Providers → Email). Off is convenient for testing
  but lets anyone register an address they do not own. Turn it on before it is public.
- **Custom SMTP.** Supabase's built-in mailer is rate-limited to a handful of messages
  per hour and is not for production. Gmail SMTP with an app password is fine at this
  size; Resend costs nothing up to 3,000/month.

## Known gaps

- Sync is last-writer-wins across the whole dataset. Two phones editing at the same
  moment: the later write wins outright. Fine for one person on one device at a time.
- Reminders do not fire yet. The time-of-day field on a task is stored and displayed,
  but nothing notifies you (Phase 4).
- Budget categories are fixed at 8, and income assumes one payment per month.
