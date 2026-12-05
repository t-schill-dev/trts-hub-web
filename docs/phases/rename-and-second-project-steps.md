# Rename to trts-business-hub, and the second Supabase project

> **Update 5 December 2026 (owner): the name is now TRTS Hub, with `hub.` for staff and `portal.` for clients.** Read `docs/phases/naming-and-hostnames-2026-12-05.md` first. Where this file says trts-business-hub, the repository and Worker names, or a single portal address, the new decision wins; the steps below are the mechanics and are not yet updated.

Written 5 December 2026 by the background run. These are steps for the owner. Nothing here has been done: the run changed code and docs only, and did not touch GitHub repository names, Cloudflare Workers, hostnames or Supabase projects. No step needs a secret in chat.

Both Supabase projects (uat and production) stay on the **Free plan** (decision D1, changed 5 December 2026). There is no move to Pro. Free has no automatic backups you can rely on, so backups and the restore drill are done by hand (part 3).

## Part 1: what the code change already did

The product working name is **trts-business-hub**. In this pull request the following carry the new name: the web `package.json` and lock file (`trts-business-hub-web`), the README titles of both repos, the page `<title>` (`trts-business-hub | <brand>`), and the headings of the plan, architecture and hub docs. Not changed on purpose: the client-facing brand (from the `VITE_*` settings), business names in `src/`, the GitHub repositories, the Worker names, the hostnames and the Supabase project. The API `package.json` name stays `trts-client-portal-service` until the repository is renamed, because the Worker name and CI refer to it.

## Part 2: the rename itself (optional, do it when convenient)

A rename is safe to do, but three things must change together: the repository, the Worker and what points at it. Do it on a quiet day, one repo at a time, and check after each step.

1. **GitHub repositories.** Settings, General, Repository name. Suggested names: `trts-business-hub-service` and `trts-business-hub-web`. GitHub redirects old clone addresses, but update your local copies:
   ```
   git remote set-url origin https://github.com/t-schill-dev/trts-business-hub-service.git
   ```
2. **Cloudflare Workers.** A Worker cannot be renamed in place; its name is part of `wrangler.jsonc`. Create the new one by changing `"name"` in the `uat` and `prod` blocks of `wrangler.jsonc` in both repos, then deploy once per environment:
   ```
   npx wrangler deploy --env uat
   ```
   The web Worker reaches the API through `"services": [{ "binding": "API", "service": "..." }]`. Change `service` to the new API Worker name in the same change, and deploy the API first, then the web.
3. **Secrets do not move with a new Worker name.** Set them again on each new Worker (list in part 3, "Per environment"), with `npx wrangler secret put NAME --env uat`.
4. **Routes and hostnames.** In the Cloudflare dashboard, Workers & Pages, the new Worker, Settings, Domains & Routes: attach `portal.traumaresponsive-trainingsolutions.com` (and `portal-client...`) and the `/api/*` route to the new Workers, then remove them from the old ones. Check `GET /api/health` after.
5. **GitHub Actions secrets** (`SUPABASE_DB_URL`, `BACKUP_PASSPHRASE`, `R2_*`) are per repository and survive a rename. Check the nightly backup ran once after.
6. Keep the old Workers for a day, then delete them.

If any step goes wrong, put the old name back in `wrangler.jsonc` and redeploy; nothing in the database depends on these names.

## Part 3: runbook for two Supabase projects, one repository

One repo, one `supabase/migrations` folder, two projects: **uat** (today's project) and **production** (new, empty, created by you). The same files are applied to both, in the same order.

### Create the production project (owner, about 45 to 60 minutes)

1. Supabase, New project, Free plan, region near your clients. Save the database password in your password manager only.
2. Authentication: copy the settings of the uat project (email code sign-in on, no passwords, signups off, the 6-digit code template, redirect URLs for the production hostname).
3. Keep it awake: the daily keep-awake job (`.github/workflows/keep-awake.yml` in the API repo) pings each distinct `SUPABASE_URL` in `wrangler.jsonc`, so once the `prod` block has its own URL it is covered. Free projects pause after 7 idle days.
4. Create the first owner account in the new project: Authentication, Users, Add user (auto-confirmed, your production email), then ask the main assistant to add the matching admin row with role owner. Do not delete sign-in users afterwards (README, "Never").

### Settings that differ per environment

Public values live in `wrangler.jsonc` (each environment block repeats every variable; `test/config.test.ts` checks they are complete):

| Name | Differs per environment? | Note |
| :---- | :---- | :---- |
| `ENVIRONMENT` | yes | `uat` or `prod` |
| `SUPABASE_URL` | **yes, per project** | uat and production have different URLs |
| `SUPABASE_ANON_KEY` | **yes, per project** | the project's publishable key |
| `PORTAL_URL` | yes | production hostname for prod |
| `MAIL_FROM` | usually the same | the domain verified in Resend |
| `R2_ACCOUNT_ID`, `R2_FILES_BUCKET` | recommended yes | use a separate files bucket for production so uat tests never touch real files |

Secrets are set per Worker and per environment with `npx wrangler secret put NAME --env <uat|prod>` (never in a file, never in chat):

| Secret | Differs per environment? |
| :---- | :---- |
| `SUPABASE_SERVICE_KEY` | **yes, per project** (the project's secret key) |
| `RESEND_API_KEY` | may be the same key, or one per environment. Automations send nothing without it |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | yes if the buckets differ |
| `DOCUMENSO_WEBHOOK_SECRET`, `CALCOM_WEBHOOK_SECRET` | yes: each webhook points at one environment |
| `TURNSTILE_SECRET`, `LEAD_ALLOWED_ORIGINS` | yes: production allows only the live website |

GitHub repository secrets for backups: `SUPABASE_DB_URL` (one project only: the workflow dumps one database), `BACKUP_PASSPHRASE`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`. Once production holds real data, add a second workflow run for it (copy `nightly-backup.yml` with its own `SUPABASE_DB_URL_PROD` secret and file prefix), or do the manual export below.

### Applying migrations to each project

Migrations are applied by the main assistant after you say "apply 00xx", and always **to uat first**, tested, then to production. Never apply to production something that has not run on uat.

- Each project has its own **project ref** (the part of its URL before `.supabase.co`). Always say which one: "apply 0058 to uat". A migration applied to the wrong project cannot be undone by the files.
- Apply in number order, one at a time. A new project starts empty, so production needs 0001 to the newest, in order.
- Never edit an applied migration; add a new one.

### Check both projects are on the same number

1. In each project's SQL editor run: `select version from supabase_migrations.schema_migrations order by version;` and save each result as a text file (`applied-uat.txt`, `applied-prod.txt`). If migrations were applied by hand and that table is empty, write the applied numbers one per line instead.
2. In the API repo run (read-only; it never connects to a database):
   ```
   node scripts/migration-status.mjs --applied applied-uat.txt
   node scripts/migration-status.mjs --applied applied-prod.txt
   ```
   Each prints **LEVEL**, **BEHIND** (lists what is missing) or **UNKNOWN** (SQL that is not in the repo). Both must print LEVEL with the same newest number. `--dry-run` shows the newest file number without any file. Two files share the number 0042 on purpose (both applied); the script notes it.

### Before the first real client

- [ ] Production project is on the same migration number as uat (above), and the production `wrangler.jsonc` block points at it.
- [ ] Production secrets set; `GET /api/health` on the production hostname says `prod`.
- [ ] Production owner account created and the authenticator set up; recovery codes saved offline.
- [ ] A **test client** went through the whole flow on production (invite, sign in, steps, a deliverable, an approval, an invoice), then was deleted from Settings.
- [ ] Automations: every rule is Off, or you have read each email and the opt-out line; `RESEND_API_KEY` is set only when you want them to send.
- [ ] Backups: the manual export below was run on production and the file opens (restore drill).
- [ ] The go-live items in `docs/launch-checklist.md` are ticked.

### Backups by hand (Free has no automatic backups you can rely on)

1. The nightly encrypted dump keeps running for the project whose `SUPABASE_DB_URL` is the GitHub secret. Check in the Actions tab that it is green.
2. A manual export of either project, any time, and always before applying a migration to production:
   ```
   export SUPABASE_DB_URL='postgresql://...'      # Supabase, Connect, Session pooler
   export BACKUP_PASSPHRASE='...'                  # from your password manager
   ./scripts/manual-export.sh prod
   ```
   It writes `export-prod-<date>.sql.gpg` (read-only on the database; the schemas `portal` and `auth`). Move the file to storage off this computer (for example the private backup bucket) and delete the local copy. Close the terminal afterwards so the two values are gone.
3. Keep at least the last 4 weekly exports of production and the last export before each migration.

### Restore drill (by hand, before the first real client, then every quarter)

1. Take a fresh manual export of production (above). Note the date and the size.
2. In the API repo Actions tab run **Backup restore drill** (source `r2`): it restores the newest nightly dump into a throwaway database and compares row counts with the live project. It must pass.
3. For the manual export: decrypt it (`gpg --decrypt export-prod-<date>.sql.gpg > restore.sql`), create a scratch Postgres (local Docker `postgres:17`, never the live project), load it with `psql`, and compare counts of `portal.organizations`, `portal.people`, `portal.steps`, `portal.documents`, `portal.deliverables`, `portal.invoices` with the live project's counts. They should match to the minute the export ran.
4. Check you can sign in as a test account against the scratch copy's data model (not needed every time) and that the sign-in users (`auth.users`) came back.
5. Write the date, who did it, what was compared and the result in the plan's Phase 8 checklist. Delete `restore.sql` and the scratch database.
6. If anything does not match, do not go live: tell the assistant what differed.
