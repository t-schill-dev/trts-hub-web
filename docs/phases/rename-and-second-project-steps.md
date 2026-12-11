# Rename to trts-business-hub, and the second Supabase project

> **Update 5 December 2026 (owner): the name is now TRTS Hub, with `hub.` for staff and `portal.` for clients.** Read `docs/phases/naming-and-hostnames-2026-12-05.md` first. Where this file says trts-business-hub, the repository and Worker names, or a single portal address, the new decision wins; the steps below are the mechanics and are not yet updated.

> **Status, 11 December 2026 (checked in Cloudflare and GitHub):** part 2 steps 1, 2 and 6 are done: both repositories are renamed, the four Workers (`trts-hub-web-uat`, `-prod`, `trts-hub-service-uat`, `-prod`) exist and no Worker with an old name is left. Step 4: `hub.` and `portal.` are routed to the UAT Workers. Step 3: the UAT API Worker has its secrets; the prod Workers have none yet. Build settings: each Worker's deploy command carries its `--env` (`--env uat` or `--env prod`); the build command of a Worker is `npm run build` for web and empty for the API.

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

### Create the production project (owner, about 60 to 90 minutes)

**State on 5 December 2026:** the project exists and is empty: **trts-hub-production**, ref `eakneqkmuvpicgnveldl`, Free plan, region us-east-1, in the TR Training Solutions organization (it was created by Claude with the Supabase connector). The QA project is **evgtmsofjqlvulljppcl** (called "uat" below). Nothing else has been done to production. If you ever need a new one: Supabase, New project, Free plan, region near your clients.

Do the steps in this order. Open two browser tabs, one for each project's dashboard (`supabase.com/dashboard/project/<ref>`). Supabase renames menu items now and then: if a page below is not where it says, look for the setting by its name.

**Step 1. Set the database password.** Production tab: Project Settings, Database, "Reset database password". Choose a long random one, save it in your password manager only (never in chat). You need it in step 4 and for the nightly backup and the restore drill.

**Step 2. Make production's sign-in settings match QA, page by page.** QA tab and production tab side by side. For each page below, look at QA, then set production to the same. Do not copy anything that holds the QA address or QA keys (the ones marked "differs").

| # | Page (Authentication menu) | What must be true, as on QA |
| :---- | :---- | :---- |
| 1 | Sign In / Providers, **Email** | Email provider **on**. No password sign-in is used: leave password options as QA has them. **Allow new users to sign up: OFF** (only people you invite can sign in; the portal says "Signups not allowed" for anyone else). Email OTP **length 6**. OTP expiration: same number as QA |
| 2 | Multi-Factor | **TOTP on** (enrol and verify) |
| 3 | Emails, **Templates**: the template that sends the sign-in code (called "Magic Link" in the list) | Open it on QA, copy the subject and the whole body, paste into production. The body must show the code as `{{ .Token }}` and must **not** contain a sign-in link. Also copy the other templates QA has changed |
| 4 | Emails, **SMTP Settings** | **Custom SMTP on** (Supabase's built-in email sends 2 an hour and only to team members). Host `smtp.resend.com`, port `465`, username `resend`, password = a Resend API key (create a separate key for production in Resend, paste it here only), sender email = the address on your verified domain (the same as `MAIL_FROM`), sender name = your brand. **Differs from QA only if you use a separate key** |
| 5 | Rate Limits | Same numbers as QA |
| 6 | URL Configuration | **Differs.** Site URL: `https://portal.traumaresponsive-trainingsolutions.com`. Redirect URLs: add `https://hub.traumaresponsive-trainingsolutions.com/**` and `https://portal.traumaresponsive-trainingsolutions.com/**`. Do not add QA addresses |

Send yourself a test: after the first owner account exists (step 6), ask for a sign-in code and check the email arrives with a 6-digit code and no link.

**Step 3. Get the project's keys and URL** (production tab: Project Settings, API; and the Connect button at the top). Write them into the right places, never in chat:
- Project URL and the **publishable (anon) key**: public values. They go in the `prod` block of `wrangler.jsonc` in the service repo (`SUPABASE_URL`, `SUPABASE_ANON_KEY`). Claude can edit the file once you say the two values are in the Cloudflare notes you keep, or you edit it yourself.
- **Secret key** (service role): a secret. `npx wrangler secret put SUPABASE_SERVICE_KEY --env prod`, paste when asked.
- **Session pooler connection string** (Connect, Session pooler): copy it, replace `[YOUR-PASSWORD]` with the password from step 1. You use it only in step 4. Never paste it into chat or a file.

**Step 4. Apply all migrations to production with the script** (about 10 minutes; the project must still be empty).

1. One-time install of the database tool: `brew install libpq` then `brew link --force libpq`. Check with `psql --version`. (You do **not** need the Supabase command line for this.)
2. In Terminal: `cd` to the API repo (`trts-client-portal-service`), then `git checkout uat && git pull`. The script `scripts/apply-all-migrations.sh` must be there (service pull request 108); if it is not, stop and say so.
3. Put the connection string in a variable without it showing on screen or in your history: type `read -s SUPABASE_DB_URL`, paste the string, press Return, then `export SUPABASE_DB_URL`.
4. Dry run, which touches nothing: `./scripts/apply-all-migrations.sh eakneqkmuvpicgnveldl --dry-run`. It lists the files in order and ends with "63 files, nothing applied" (the number grows as migrations are added).
5. Apply: `./scripts/apply-all-migrations.sh eakneqkmuvpicgnveldl`. It prints one line per file. It stops at the first error and leaves that file unapplied, so nothing is half done. It refuses to run if the connection string is for another project or if production already has data. If it stops, copy the last 10 lines (they hold no secrets) to Claude.
6. Check production is level with the code: `node scripts/migration-status.mjs --applied applied-eakneqkmuvpicgnveldl.txt`. It must print **LEVEL**.
7. Clear the variable: `unset SUPABASE_DB_URL`, then close the Terminal window.
8. In the production tab: Advisors, Security. Read the findings. The same check on QA had no blocking finding on 2 December 2026. Send Claude anything marked as an error.

Later migrations: apply each to QA first, test, then to production **one at a time** (see "Applying migrations to each project" below). The script is only for the first, empty run.

**Step 5. Keep it awake.** The daily keep-awake job (`.github/workflows/keep-awake.yml` in the API repo) pings each distinct `SUPABASE_URL` in `wrangler.jsonc`, so once the `prod` block has its own URL it is covered. Free projects pause after 7 idle days.

**Step 6. Create the first owner account.** Production tab: Authentication, Users, Add user (auto-confirmed, your production email). Then ask the main assistant to add the matching admin row with role owner. Do not delete sign-in users afterwards (README, "Never"). Then sign in on `hub.` and set up the authenticator; save the recovery codes offline.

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
- Apply in number order, one at a time. A new project starts empty, so production needs 0001 to the newest, in order: use `scripts/apply-all-migrations.sh` once for that (step 4 above), then one migration at a time.
- **Why not `supabase db push`:** two files share the number 0042 (both are needed), and the command line keys its history on that number, so it fails. The script avoids that.
- **Claude and production:** Supabase advises against connecting an AI tool to a production project that holds real data. Claude may help while production is empty (and only with your explicit go-ahead); once it holds client data, migrations go through the script or the SQL editor, run by you.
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
