# trts-business-hub: architecture and dependencies

> Name since 5 December 2026: **TRTS Hub** (CRM and client portal). The repositories and Workers carry the new names since 11 December 2026 (`trts-hub-web`, `trts-hub-service`, each with a `-uat` and a `-prod` Worker); see `docs/phases/rename-and-second-project-steps.md` for what was done.

> **Source of truth:** this file in the trts-hub-web repo. It was moved from the Google Doc of the same name on 18 November 2026; the Google Doc is no longer updated. Change this file in the same pull request as the change it describes.

*Personal reference. Each section records a decision, why it was made, and how we use it.*

| **Last updated** | 12 November 2026 (first version). Restyled 13 November 2026, content unchanged. Moved into the repo 18 November 2026. |
|---|---|
| **Repositories** | [trts-hub-service](https://github.com/t-schill-dev/trts-hub-service) (API)  ·  [trts-hub-web](https://github.com/t-schill-dev/trts-hub-web) (web app) |
| **Addresses** | `hub.` (staff) and `portal.` (clients) on traumaresponsive-trainingsolutions.com. Both are routed to the UAT Workers today (`/api/*` to `trts-hub-service-uat`, the rest to `trts-hub-web-uat`); previews use workers.dev |
| **Decided 5 December 2026** | Name TRTS Hub (done). Staff on `hub.` and clients on `portal.`: both addresses exist, but each does not yet serve only its own side (see `docs/phases/naming-and-hostnames-2026-12-05.md`) |
| **Database** | [Supabase project evgtmsofjqlvulljppcl](https://supabase.com/dashboard/project/evgtmsofjqlvulljppcl) (free plan) |
| **Hub plan** | [`docs/business-hub-plan.md`](business-hub-plan.md): the whole business hub (email, Books link to Ledgerline, Claude, lead sources), 25 November 2026 |
| **Build plan** | [`docs/client-portal-plan.md`](client-portal-plan.md) (screen design: [`DESIGN.md`](../DESIGN.md)) |

## 1. What the portal is

A private portal for each client. The owner creates a client, its people and its onboarding steps in an admin console. From 24 November 2026 the same app also holds the owner's sales work (contacts, pipeline, team messages with the assistant); see section 16. Each person signs in with a 6-digit email code and sees their own project.

> **DECISION**  **Two repositories.**
>
> **Why**  The browser never holds a secret or touches the database, so client data stays behind the API.
>
> **How**  [trts-hub-service](https://github.com/t-schill-dev/trts-hub-service) is the API (Cloudflare Worker, TypeScript, Hono). [trts-hub-web](https://github.com/t-schill-dev/trts-hub-web) is the Vue 3 web app. The web app only calls `/api`; the API is the only part with the Supabase service key.

## 2. Where things run

*Figure 1 (How the pieces connect) was a picture in the Google Doc; the text version is in section 14.*

> **DECISION**  **One portal address.**
>
> **Why**  The page and the API share one origin, so the sign-in cookie works without CORS.
>
> **How**  portal.traumaresponsive-trainingsolutions.com sends `/*` to the web Worker and `/api/*` to the API Worker, with a route per path in the Cloudflare dashboard. Pull request previews use workers.dev addresses; the web Worker forwards `/api/*` to the API through a service binding.

| **Service** | **What it does** | **Why** | **How** |
|---|---|---|---|
| [Cloudflare Workers](https://developers.cloudflare.com/workers/) | Two Workers: trts-hub-web (screens) and trts-hub-service (API). | One platform for both sites and the portal. | One route per path (see the decision above). |
| [Supabase](https://supabase.com/docs) **(free plan, one project)** | Postgres for data, Auth for sign-in codes and authenticator codes, PostgREST for the API's calls to the database, and public signing keys the API uses to check tokens. | A managed database with built-in Auth, so we do not write our own code or password system. | See sections 5 and 6. |
| [Resend](https://resend.com/docs) | Sends the welcome email through its API, and the sign-in codes through its SMTP, which is configured inside Supabase. | One sending provider with a verified domain (mail.traumaresponsive-trainingsolutions.com); the sign-in codes come from the same domain. | The API sends welcome emails with an idempotency key, so a retry never sends twice. |
| [Cloudflare Email Routing](https://developers.cloudflare.com/email-routing/) | The business contact address forwards to the owner's Gmail. | Clients see a business address, and the owner's Gmail stays private. | This is the contact address in the welcome email. Replies go to it too. |
| [GitHub](https://github.com/t-schill-dev) | Both repositories, pull requests, Actions and Dependabot. | Changes are reviewed on uat before they go live. | See section 8. |

## 3. Environments

> **DECISION**  **Four names everywhere: local, dev, uat and prod.**
>
> **Why**  They match how the owner talks about the work, and they are not confused with Cloudflare's own names for previews.

*Figure 2 (The four environments) was a picture in the Google Doc; the text version is in section 14.*

| **Environment** | **Where it comes from** | **How to deploy** |
|---|---|---|
| **local** | `wrangler dev` with `.dev.vars` (ENVIRONMENT=local). Plain http is allowed here only. | Runs on your computer. |
| **dev** | The top-level settings in `wrangler.jsonc`, and every pull request preview. | Automatic for each pull request. |
| **uat** | The uat branch. Used for the owner's testing. | `npx wrangler deploy --env uat` |
| **prod** | The main branch. | `npx wrangler deploy --env prod` |

**Why each block repeats every variable:** Cloudflare copies nothing between blocks. A test checks that every block is complete.

## 4. Configuration: where each value lives

> **DECISION**  **No business value or URL in the code.**
>
> **Why**  The owner can change a name, an email or a limit without touching logic, and the repositories stay maintainable.
>
> **How**  Each kind of value has one home, listed below.

| **Value** | **Lives in** | **Notes** |
|---|---|---|
| **Service, per environment** | `wrangler.jsonc` vars | ENVIRONMENT, SUPABASE_URL, SUPABASE_ANON_KEY (public), PORTAL_URL, MAIL_FROM. |
| **Service, all environments** | `config/site.json` | brandName, ownerName, ownerTitle, contactEmail. Read and checked by `src/config.ts`. |
| **Service secrets** | `wrangler secret put` | SUPABASE_SERVICE_KEY and RESEND_API_KEY. Never in a file or in chat. |
| **Service limits** | `src/policy.ts` | For example 10 sign-in codes a day per person. |
| **Service email wording** | `src/emails/welcome.copy.ts` | Text blocks with {placeholders}. Layout and colours: `src/emails/layout.ts`. Filling and sending: `src/lib/mailer.ts`. |
| **Service rate limit** | `wrangler.jsonc` | Cloudflare rate-limiting binding AUTH_RATE_LIMIT (10 sign-in requests a minute per visitor). |
| **Web, public values** | `.env` (VITE_*) | Brand name, owner name, reply days, time zone, and DEV_API_URL for local development. Read by `src/config/site.ts`. Vite copies these into the built pages, so they are never secret. |
| **Web Worker bindings** | `wrangler.jsonc` | The API service binding, and run_worker_first for `/api/*`. |
| **Database objects** | `supabase/migrations` (0001 to 0004) | **Why:** a fixed order that the tests replay on an in-memory Postgres. **How:** applied by hand in the Supabase SQL Editor, then recorded. |

## 5. Service: what each piece does and why

Repository: [trts-hub-service](https://github.com/t-schill-dev/trts-hub-service)

### Libraries and tools

| **Piece** | **Role** | **Why / how** |
|---|---|---|
| [Hono](https://hono.dev) | Routing and middleware in the Worker. | Small, built for Workers. |
| [zod](https://zod.dev) | Request and response shapes, in `src/contract/index.ts`. | One definition for both sides. Requests are checked before use. Responses are checked before sending, and fields that are not listed are dropped. A mismatch is logged and returned as a server error, so a wrong shape never reaches the browser. |
| [jose](https://github.com/panva/jose) | Checks sign-in tokens against the Supabase public keys (`src/lib/tokens.ts`). | The API never trusts a token it has not verified. |
| [wrangler](https://developers.cloudflare.com/workers/wrangler/) | Local development, deploys and secrets. |  |
| [vitest](https://vitest.dev) **with** [@electric-sql/pglite](https://pglite.dev) | Tests. | The database tests run the real migration SQL in an in-memory Postgres, so they check the database rules, not a mock. |

### Modules

| **File** | **What it does** |
|---|---|
| `src/index.ts` | The entry point. Builds the real dependencies from the environment. |
| `src/app.ts` | The routes. `/api/health` answers before config is read, so it works even when a variable is missing. `/api/auth/*` is sign-in. `/api/me` and `/api/admin/*` need a session. |
| `src/middleware.ts` | Security headers, JSON-only writes, and the session check. |
| `src/config.ts` | Reads the environment and site.json. A missing setting is named in the error log, never its value. |
| `src/routes/auth.ts` | Request a code, check a code, set up and check the authenticator. |
| `src/routes/adminConsole.ts` | Clients, people, approver, people limit, steps, notes and invitations. |
| `src/lib/supabaseAuth.ts` | Calls Supabase Auth over HTTP. **Why:** Supabase makes and checks the codes, so the API never invents one. Also creates the sign-in account for an invited email, and signs a user out everywhere when access is removed. |
| `src/lib/db.ts` | Calls the portal.admin_* functions over PostgREST. **Why:** all admin reads and writes are in the database, where the rules sit next to the data. Refusals come back as plain reasons such as email_in_use or people_limit. |
| `src/lib/mailer.ts` | The welcome email through Resend, with reply_to set to the contact address. |
| `src/lib/cookies.ts` | The sign-in cookie, httpOnly, so the page cannot read it. |

### API endpoints

The list below covers the main flows. Every route, with who may call it and the old names that still answer, is in `trts-client-portal-service/docs/api-routes.md`, generated from the code.

All under `/api`. Everything except health and sign-in needs a signed-in session, and admin routes need an admin session. Routes marked (code again) ask for the authenticator code again.

| **Area** | **Method and path** | **Purpose** |
|---|---|---|
| **Health** | GET /api/health | Answers before config is read, so it works even when a variable is missing. Returns the environment. |
| **Sign-in** | POST /api/auth/request-code | Sends a code. |
|  | POST /api/auth/verify-code | Checks it and sets the session cookie. |
|  | POST /api/auth/sign-out | Signs out. |
| **Current person** | GET /api/me | Role and email; for a client, also whether they are the named approver. |
| **Authenticator (admin)** | GET /api/admin/mfa | Status. |
|  | POST /api/admin/mfa/enroll | Set-up QR code and secret. |
|  | POST /api/admin/mfa/verify | Checks the code and raises the session to the second step. |
|  | GET /api/admin/ping | Needs the second step; used as a check. |
| **Clients** | GET /api/admin/projects | List. |
|  | GET /api/admin/organizations/:id/project | One client page. |
|  | POST /api/admin/projects | Add client wizard. |
|  | PATCH /api/admin/organizations/:id | Rename. |
| **Invitations and people** | POST /api/admin/organizations/:id/invitations | Send to everyone not yet invited. |
|  | POST /api/admin/organizations/:id/project/people | Add a person, optionally invite. |
|  | POST /api/admin/organizations/:id/people-limit | Change the limit. (code again) |
|  | POST /api/admin/people/:id/invitation | Resend. |
|  | POST /api/admin/people/:id/remove | Remove access. (code again) |
| **Approver** | POST /api/admin/projects/:id/approver | Change the named approver. (code again) |
| **Notes** | POST /api/admin/organizations/:id/project/notes | Add. |
|  | PATCH /api/admin/notes/:id | Edit. |
|  | DELETE /api/admin/notes/:id | Delete. |
| **Default steps** | GET /api/admin/templates/default | Read the default onboarding steps. |
|  | PUT /api/admin/templates/default | Save the default onboarding steps. |

### Supabase endpoints the API calls

Server to server, with the service key unless noted.

| **Area** | **Endpoint** | **Purpose** |
|---|---|---|
| **Auth (/auth/v1)** | POST /otp | Send a sign-in code. |
|  | POST /verify | Check a code. |
|  | POST /token?grant_type=refresh_token | Refresh a session. |
|  | POST /admin/users | Create the sign-in account for an invited email. |
|  | POST /admin/users/:id/logout | Sign out everywhere. |
|  | GET /user | The signed-in user, with the visitor's token. |
|  | GET and POST /factors; POST /factors/:id/challenge and /factors/:id/verify; DELETE /factors/:id | Authenticator set-up and checks. |
|  | GET /.well-known/jwks.json | Public keys for checking tokens (by jose; no call per request after the keys are cached). |
| **Data (PostgREST, /rest/v1, schema portal)** | POST /rpc/portal.admin_* | Each admin read and write, one JSON argument. |
|  | GET or POST on tables | Directory lookups (`src/lib/directory.ts`). |

The API opens no direct database connection. Hyperdrive is not used.

## 6. Database (Supabase Postgres)

> **DECISION**  **All portal tables sit in a portal schema, with no access for the anon and authenticated roles.**
>
> **Why**  The browser can never query data directly.
>
> **How**  Only the API, with the service role, reads and writes. Row-level security stays on as a second lock. Every admin read and write is a portal.admin_* function that takes one JSON argument and returns JSON.

| **Table** | **Holds** |
|---|---|
| **organizations** | The clients. |
| **people** | One client per person; invited_at gates sign-in. |
| **projects** | Each with the one named approver. |
| **step templates** | With the seeded default steps. |
| **steps** | Each project's onboarding steps. |
| **private notes** | The owner's notes on a client. |
| **activity log** | Cannot be changed. |
| **sign-in log** | Sign-in records. |

**Limits in the database:** 1 to 50 people per client, and a client's people cannot exceed its people limit. **Why:** the rule holds even if the API has a bug.

## 7. Web app: what each piece does and why

Repository: [trts-hub-web](https://github.com/t-schill-dev/trts-hub-web)

| **Piece** | **What it does and why** |
|---|---|
| [Vue 3](https://vuejs.org) **and** [Vite](https://vitejs.dev) | The app and its build. **Why:** the owner's chosen frontend. Kept apart from the backend, so the API stays one Worker. |
| [vue-router](https://router.vuejs.org) | Pages for home, sign-in, admin, the Add client wizard, the client page and default steps. |
| [Pinia](https://pinia.vuejs.org) | The signed-in session (`src/stores/session.ts`). |
| **zod** | The contract copy in `src/contract/index.ts`. Made by `npm run sync-contract`, and a test checks its checksum, so nobody edits it by hand. |
| `src/lib/api.ts` | The one way to reach the API. Checks the request and response against the contract. A mismatch shows as unexpected_response, never as half-wrong data. |
| `src/lib/adminApi.ts` | Admin calls and the plain-language message for each error code. |
| `src/lib/idle.ts` | Signs the admin out after a period with no activity. |
| `src/views/admin/AddClientView.vue` | The Add client wizard, six sections, with Back, Next and clickable section names. |
| `src/views/admin/ClientView.vue` | One client's page. |
| `worker/index.js` | Serves the built app through Workers static assets, with single-page routing. Forwards `/api/*` to the API only where no route does (previews). |
| **Tests** | Vitest with jsdom and @vue/test-utils. |

## 8. Hosting, branches and deploys

> **DECISION**  **Feature branches go into uat by pull request. uat goes into main only at go-live, after the owner approves on uat.**
>
> **Why**  The owner tests the real site before anything is public.
>
> **How**  Workers Builds deploys uat with --env uat and each pull request gets a preview.

*Figure 3 (Release path) was a picture in the Google Doc; the text version is in section 14.*

The service repository's default branch is uat, so its scheduled workflows run. **Why:** GitHub runs scheduled workflows only from the default branch.

## 9. Automation

| **Workflow** | **Where and when** | **What it does** | **Why** |
|---|---|---|---|
| **ci.yml** | Both repositories, every change | npm ci, a security audit (service: fails on a high or critical issue in a shipped package), typecheck, tests and, for web, the build. | A broken or vulnerable change cannot pass review unnoticed. |
| **keep-awake.yml** | Service, daily | Asks each environment's database API for a description. | Supabase's free plan pauses a project after 7 idle days. |
| **nightly-backup.yml** | Service, daily | Dumps and encrypts the database, and uploads the result as a workflow artifact named portal-db-backup. | Supabase's free plan has no automatic backups. |
| **dependabot.yml** | Service | Dependency update pull requests. |  |

## 10. Sign-in flow

*Figure 4 (Sign-in flow) was a picture in the Google Doc; the text version is in section 14.*

1. The visitor enters an email. The web app calls `POST /api/auth/request-code`.
1. The API asks Supabase Auth to send a code. Supabase sends it through Resend SMTP. Requests are rate limited per visitor by Cloudflare.
1. The visitor enters the 6 digits. The web app calls `POST /api/auth/verify-code`. Supabase checks the code and returns tokens.
1. The API verifies the access token (jose) and sets the httpOnly session cookie.
1. Staff (the owner and the assistant) also need an authenticator app code before the staff screens open. The assistant's screens are read-only. The code is asked again for risky actions: removing a person, changing the approver, changing the people limit.
1. Clients never see admin screens. The API decides on every request. The web app's route guard is only for convenience.

> **DECISION**  **Codes, not passwords or magic links.**
>
> **Why**  Corporate email scanners open links early and break them, and a code needs no password to remember.

## 11. Invitation flow (Add client wizard)

*Figure 5 (Invitation flow) was a picture in the Google Doc; the text version is in section 14.*

1. The admin fills in the wizard. The web app checks each section, and the whole form, before sending.
1. `POST /api/admin/projects`: the API checks the body against the contract, then calls portal.admin_create_client. The database creates the client, project, people, links and steps in one transaction.
1. The API makes sure each invited person has a sign-in account (Supabase Auth admin call).
1. A welcome email goes to each person through Resend, with an idempotency key. If sending fails, the client is still saved as a draft and the page says so.
1. Each invited person signs in with a code (section 10).

## 12. Free plans in use

| **Plan** | **Limits** | **Why we use it, and what covers the gaps** |
|---|---|---|
| [Supabase Free](https://supabase.com/pricing) | 500 MB database, 1 GB storage, no automatic backups, pauses after 7 idle days. | The portal starts with no running cost. The keep-awake and backup workflows cover its gaps. |
| [Resend Free](https://resend.com/pricing) | 3,000 emails a month and 100 a day. | Enough for invitations and sign-in codes at the expected volume. |
| **Cloudflare Workers and Email Routing** | Free plan. |  |

## 13. Change log

| **Date** | **Change** |
|---|---|
| **12 Nov 2026** | First version. Decisions recorded: two repositories and one portal address; four environments; configuration and email wording kept out of code; a shared zod contract; codes instead of links; Email Routing for the contact address. |
| **13 Nov 2026** | Restyled into this formatted version with diagrams, tables and links. No decisions changed. The original plain-text doc is kept unchanged. |
| **18 Nov 2026** | Moved into the web repo as `docs/architecture.md`; this file is now the source of truth. Figures kept as text (section 14). |
| **12 Dec 2026** | Section 19 added: LaunchBay-style upgrades (projects overview, shared filter bar, Inbox, project templates, intake webhook, stage windows and email choice, new automation triggers and actions, daily brief). Migrations 0077 to 0087 on UAT. |
| **12 Dec 2026** | Section 19.7 added: owner feedback on the LaunchBay upgrades (Inbox as a table of single items with per-item read and done marks, shared data table and link rule, Projects switch, Project templates table, intake panel always shown, Books link). Migration 0088 written, not applied. |
| **12 Dec 2026** | Section 19.8 added: three small automations (A4 kickoff booking ticks the step, A2 failure flag for scheduled jobs, A10 starter rules for steps past their date). Migrations 0089 to 0091 written, not applied. |
| **18 Dec 2026** | Sections 19.11 to 19.14 added: cold outreach and the Claude connector (0095 to 0098), client page steps and deliverables (0099 to 0107), the Tasks page, Today and business health (0108, 0109), Books and local setup. Migrations 0099 to 0109 are applied on QA and prod; 0095 to 0098 are on prod, and QA lacks 0098. |
| **28 Dec 2026** | Statuses of sections 15 and 16 corrected to built. Section 20 added: email on Workspace, one Messages screen and new menu, invoices and Books, client lifecycle, state of uat and production. |

- 24 Nov 2026: decisions S1 to S5 in the plan (section 2.4). CRM added inside the portal (section 16); `admins` becomes `staff` with roles owner and assistant; diagrams and sign-in text updated.

## 14. Diagrams in text form

The same flows as the figures above, in plain text, for quick copying or screen readers.

### How the pieces connect

```text
Browser (client or admin) → portal address
/*      → web Worker (Vue app, static files)
/api/*  → API Worker (Hono, zod, jose)
→ Supabase Auth: sends and checks sign-in codes, issues tokens
→ Supabase PostgREST: calls portal.admin_* functions (service key)
→ Resend API: welcome email
→ Resend SMTP (inside Supabase): sign-in code emails
Preview links: web Worker → service binding → API Worker
Contact address → Cloudflare Email Routing → owner's Gmail
```

### Sign-in

```text
email → POST /api/auth/request-code → Supabase Auth → code email
6 digits → POST /api/auth/verify-code → Supabase tokens → API checks token (jose)
→ httpOnly cookie → GET /api/me gives the role (owner, assistant or client)
Owner and assistant: authenticator code before staff screens; asked again for risky actions (owner only for the risky ones)
```

### Invitation

```text
Add client wizard → POST /api/admin/projects → checked against the contract
→ portal.admin_create_client (one transaction)
→ Supabase Auth account per invited person → Resend welcome email per person
```

### Release

```text
feature/topic branch → pull request into uat → Workers Builds deploys uat (--env uat)
→ owner tests on the portal address → approves → uat into main → --env prod
```

## 15. Phase 3 additions: steps and onboarding (approved and built, 17 November 2026)

Added November 17, 2026. Scope, screens and the exit test are in phase-3-plan-2026-11-17.md (project files, client-portal folder). This section lists only the technical parts. It becomes final when the owner approves the plan; sections 5 to 7 are then updated to match what is built.

### Database change 0005_onboarding_steps.sql

- steps: add completed_by_admin (references admins), because steps marked done by the owner are not done by a client person. Exactly one of completed_by or completed_by_admin is set when status is done.
- steps: add signing_provider (pandadoc or documenso, only on the agreement step) and link_sent_at (when the owner saved the link). The monthly counter counts agreement steps by provider and link_sent_at in the current month (US Eastern).
- steps: add unlocks_after_step_id (optional). Book your kickoff points at the deposit step; the client sees "Can start after your deposit" until that step is done.
- New table upload_request_items: step_id, label, sort_order, status (still_needed, received), received_at, document_id (empty until Phase 4 adds files).
- New functions, same pattern as Phase 2 (jsonb in, jsonb out, called by the API through PostgREST rpc): client_overview, client_steps, client_acknowledge_step, admin_set_step_status, admin_set_step_link, admin_signing_counter, admin_upload_items_save, admin_mark_item_received, admin_move_to_project_phase. Each function checks that the person or admin is active and belongs to the project before it reads or writes.
- Row-level security stays on as the second lock. Steps for_whom owner are never returned to clients. Every change writes one activity_log row.

### New API endpoints (all deny by default, contract in src/contract)

- GET /api/me/overview (client team): phase, next step, waiting-on summary, contact card values from config.
- GET /api/me/steps (client team): steps grouped for Getting started, with status words and upload item lists.
- POST /api/me/steps/:id/acknowledge (client team): only for acknowledge steps that are open; saves person and time.
- PATCH /api/admin/steps/:id (admin): status done, skipped or open; link and signing provider.
- GET /api/admin/organizations/:id/signing-counter (admin): agreements sent this month per provider and the suggested provider.
- PUT /api/admin/steps/:id/upload-items and POST /api/admin/upload-items/:id/received (admin).
- POST /api/admin/projects/:id/phase (admin, authenticator re-check not needed): onboarding to project, only when no step is open.

### Next step and status rules (tested with open, half-done, finished and empty projects)

- Your next step = the first open step in sort order that is for this person (client_team, or approver when the person is the named approver) and is not locked. No open step = "Nothing needs you right now".
- Status words come from the API, not the colour: Not started, Waiting on Saige (external link opened, owner has not marked it done), In progress (upload items partly received), Can start after your deposit, Done.

### Web app

- New client layout: navy sidebar with logo section, bottom tab bar under 768 px, Home and Getting started views, "Coming soon" view for later areas. One look for every screen, applied 24 November 2026 from the clickable mockup (navy sidebar, Source Serif 4 titles, Atkinson body, flat cards). The Playful and Soft modern variants and VITE_PORTAL_VARIANT were removed; colours, type and corners are tokens in `src/tokens.css`. The staff frame (`StaffLayout.vue`) uses the same sidebar as the client frame.
- Admin client page: steps panel with Mark done, Skip, Reopen, Edit link, signing provider and counter, document request items, Move to Project phase.

### Not in Phase 3

- Files (proposal PDF, signed agreement, client uploads): Phase 4 with R2. Emails for step changes: Phase 7. Automatic status from PandaDoc, Documenso, invoices or Cal.com: not planned.

## 16. CRM additions (decided 24 November 2026, built and merged to uat by 25 November 2026)

The sales CRM lives in this same app, same Supabase project, same Worker API and same web app. It replaces Macro for contacts, the pipeline and team messages. Build plan: `docs/phases/crm-phases-2026-11-24.md`.

### 16.1 Roles

Three roles: owner, assistant and client. The approver is a flag on a client, not a role. Staff (owner and assistant) sign in with an email code plus an authenticator code. Clients use an email code only. Who may do what: plan section 12.7.

### 16.2 Database changes (proposed, one migration per phase)

| Table | Change | Purpose |
| :---- | :---- | :---- |
| organizations | add lifecycle (lead, client, past_client), source, tags | One record for leads and clients |
| people | add phone, title, linkedin, tags (optional) | Contact details for leads |
| staff | replaces admins: auth_user_id, role (owner or assistant), active | Internal accounts |
| deals, deal_stage_history | new; history is append-only | Pipeline and time in stage |
| tasks | new | Follow-ups and Today |
| timeline_entries | new (or extend activity_log) | Notes, calls, bookings, form messages |
| channels, messages, message_mentions, message_reads | new; staff only | Team messages and comments on records |
| sources, tracked_links | new | Source list and per-post links |
| subscribers, newsletter_sends, email_events | new | Opt-in list with consent record; sends, opens, clicks |
| inbound_events | new; raw website-form and Cal.com records, kept 30 days | Troubleshooting |

Every new table has row-level security, tested for read, insert, update and delete, for each role, allowed and refused.

### 16.3 New endpoints

- `/api/crm/*`: contacts, deals, tasks, timeline (owner write; assistant read).
- `/api/team/*`: team messages and comments (owner and assistant). Never shares a route or a table with client messages.
- `/api/hooks/website-form` and `/api/hooks/calcom`: signed or verified, rate-limited, spam-checked. Deny by default.

### 16.4 Separation rules

- Client database rules never read team tables; team rules never return client-only rows.
- The client menu never shows team messages, even in preview.
- Owner-only components are not in the client bundle (checked in CI).



## 19. LaunchBay-style upgrades (built on UAT 12 December 2026)

Source: the research report "Hub and portal upgrades: what to copy from LaunchBay" (12 December 2026) and the owner's go-ahead the same day. One branch name, `feature/launchbay-style-hub`, in both repos; service PR #151 and web PR #264, merged into `uat`. Migrations 0077 to 0087 were applied to the UAT database (trts-hub-uat) after the owner approved them; **production is not changed.**

> **DECISION**  **Copy LaunchBay's outcomes on data we already hold, not its screens.**
>
> **Why**  Clients should see where things stand; the owner should see what needs them today. Most of this is a view over existing tables.
>
> **How**  One database function per new screen, no query per row; shared components; filters kept in the web address; no saved views, no assign or mentions, no realtime, no in-app chatbot, no automatic sentiment scoring, no loginless links.

### 19.1 Database changes (migrations, in order)

| **No.** | **File** | **What it does** |
|---|---|---|
| 0077 | projects_overview | Read function `admin_projects_overview`: one row per client project with next step, who has the ball and five milestones. Active only by default. |
| 0078 | files_for_step | File lists now carry `forStep` and `forStepId`; new "still needed" lists for client and staff. |
| 0079 | inbox_threads | Table `inbox_thread_done`; `inbox_events()` (one union of the four comment sources); list, mark and done functions. |
| 0080 | inbox_private_notes | `private_notes.author_admin_id`; `admin_inbox_add_note`. Notes are never read by any client function. |
| 0081 | inbox_message_to_task | Table `inbox_task_links`; make-task, task-links and thread functions. |
| 0082 | project_templates | `step_templates.service` and `description`, `step_template_items.due_day_offset`; three seeded service templates; save, delete, apply functions. |
| 0083 | intake_answers | Tables `intake_submissions` and `intake_events_seen`; `crm_intake_answers` (called by the Tally webhook) and a staff read. |
| 0084 | stage_windows | Table `project_phase_windows` (expected window per stage, with the old wording kept when it moves); client stage plan. |
| 0085 | stage_email_choice | `people.stage_email` (off, act, every; default off) and a trigger on `projects.phase` that creates one notification per person per stage. |
| 0086 | automation_triggers_actions | Triggers `file_uploaded`, `step_overdue`, `client_message`, `stage_completed`; actions `change_stage`, `add_steps_from_template`; `action_config`; once-only queue key `item:<rule>:<event key>`; timing row `step_nudge`; a starter nudge email. |
| 0087 | daily_brief | Columns on `automation_settings`; brief data, claim and result functions. Default Off. |

All new tables have row-level security on and no policies, so a client's own queries can never read them. The grants block is repeated at the end of each file, as before. On UAT, 0082 was applied in three parts (0082a, 0082b, 0082c) because the connector's confirmation prompt timed out; the result matches the file.

### 19.2 New API endpoints

Admin routes need an admin session at the second step. Owner only is marked.

| **Area** | **Method and path** | **Purpose** |
|---|---|---|
| **Projects** | GET /api/admin/projects/overview | Overview table (`activeOnly=1\|0`). |
| **Files** | GET /api/me/files, GET /api/admin/organizations/:id/files | Now also return `outstanding` and `forStep`. |
| **Inbox** | GET /api/admin/inbox | Conversation list (tabs, search). |
|  | GET /api/admin/inbox/:id | One conversation with notes and task links. |
|  | POST /api/admin/inbox/:id/read, /done, /notes | Mark read or unread, done, add a private note (note and reply: owner only). |
|  | POST /api/admin/inbox/messages/:id/task | Make a task from a client message (owner only; same message returns the same task). |
|  | GET /api/admin/inbox/task-links | Where open tasks from messages lead. |
| **Templates** | GET/POST /api/admin/templates, GET/PUT/DELETE /api/admin/templates/:id | List, read, save, retire (write: owner only). |
|  | POST /api/admin/projects/:id/apply-template | Copy a template's steps into a project. |
| **Stages** | GET /api/admin/projects/:id/stage-windows, PUT .../stage-windows/:phase | Staff set the expected window. |
|  | GET /api/me/stage-plan, GET and PUT /api/me/stage-email | The client's stage strip and email choice. |
| **Intake** | POST /api/webhooks/tally | Signed webhook (HMAC-SHA256, `Tally-Signature`), replay-safe by event id. |
|  | GET /api/admin/organizations/:id/intake-answers | Saved answers for staff. |
| **Daily brief** | GET and POST /api/admin/daily-brief | Read (all staff); switch on or off (owner). |

### 19.3 Service pieces

- `src/lib/templates.ts`: `applyTemplateToProject(db, …)`, used by routes and automations. Due dates are the kickoff date plus the offset at noon US Eastern. Steps are copied, not linked.
- `src/lib/automationTemplates.ts`: the automation wrapper around it. A refusal (closed project, unknown template) is recorded once in the run log and not retried.
- `src/lib/dailyBrief.ts`: runs on the existing 5-minute cron; the database hands the day out once (weekdays from 7:00 Eastern, up to 3 tries), the email goes only to the site contact address and holds names and titles, never message text.
- `src/routes/tally.ts`: strips markup, control and bidi characters; limits 200,000 bytes, 80 answers, 2,000 characters per value; answers are never logged.
- New environment variable: `TALLY_SIGNING_SECRET` (Worker secret, optional; the webhook answers 503 without it).

### 19.4 Web pieces

| **Piece** | **What it is** |
|---|---|
| `FilterBar.vue`, `lib/useListFilters.ts` | One filter bar: `?q=` search, `?status=`, extra filters; defaults left out of the address; replaces older ad-hoc filters (the old toggle row is now `FilterBoxes.vue`). Used on Clients, Invoices, Files. |
| `ProjectStagesView.vue` | "All projects" is the overview table with the Active only switch. |
| `InboxView.vue`, `InboxThread.vue`, `InboxFilterRow.vue` | Staff Inbox (replaces Notifications; the old address redirects). Polls every 45 seconds while visible. The client's Messages tab reuses the thread component. `InboxFilterRow` is a local filter row that can be swapped for the shared bar later. |
| `ProjectTemplatesView.vue`, `TemplatePicker.vue` | Settings > Project templates; picker in Add client, Start project and the client page. |
| `StageTracker.vue`, `StageWindowsEditor.vue` | The client's stage strip (ordered list, "current stage" in words, expected windows, Right now and Next) and the staff editor. |
| `IntakeAnswers.vue` | Staff panel "What their project is about". |
| `DailyBriefCard.vue` | Plain brief card on Today. |
| Automations screen | Six recipe cards, rules written as "When X, then Y", new trigger and action choices. |
| `staffMenu.ts` | Sidebar groups: Clients, Pipeline and contacts, Finance, Team, Planned. |

### 19.5 Rules these pieces keep

- Client pages stay fully accessible (real table headers, labelled controls, 44 px targets, axe tests); calm wording, never "Overdue" or "Missing", no red on client pages. Staff pages use an amber mark with words.
- Client messages, intake answers and emails are untrusted text; nothing here sends them to an AI. The daily brief is plain code.
- The automation queue key makes every new trigger fire once per rule and item, however often the cron runs (tested by running it twice).
- Private notes and message-to-task are owner only; the assistant can read, mark read and mark done.

### 19.6 Not built

Quick "add task" button (no task screen exists yet), Gmail inside the Inbox, AI-written brief, Claude drafts with an approval queue, the Claude connector (MCP), assign and mentions (not recommended). See the plan addendum of 12 December 2026.

### 19.7 Owner feedback round (branch `feature/launchbay-feedback`, 12 December 2026)

- **Inbox (migration 0088, written, not applied).** The Inbox lists single items, newest first: comments (step, project part, requirement), messages (project Messages) and tasks made from a message. Views All, Comments, Messages, Tasks with counts; filters Open, Unread, Waiting on you (a client item with no staff reply after it), Done. Each item has its own read and done mark per staff member, kept in the existing `client_item_states` (a comment's `is_deleted` means done; a task's own done is `crm_tasks.done_at`, shared and owner only). No new table. New functions `admin_inbox_items`, `admin_inbox_item_state`, `admin_inbox_update_task`, `admin_inbox_edit_note`; routes GET `/api/admin/inbox/items`, POST `/api/admin/inbox/items/:id/state`, PUT `/api/admin/inbox/tasks/:id`, PUT and DELETE `/api/admin/inbox/notes/:id` (owner only for the last three). The per-conversation functions stay: opening a conversation in the Inbox no longer marks it all read (the opened item is marked); "Mark all read", "Mark unread" and "Mark done" on the conversation remain as the secondary, whole-thread option.
- **Shared list look.** `src/ui/lists.css`: `.data-wrap` + `.data-table` (tight rows, thin separators, sticky header, one line per row, sideways scroll on a phone) used by Contacts, Clients, All projects, Invoices, Files (staff), Team, Messages unread list, Inbox and Project templates. The same file holds the link rule (see DESIGN.md, Links).
- **Smaller changes.** All projects: Active only is a labelled switch (`.switch-row` in `ui.css`) in the filter bar. Client page: "What their project is about" always shows, with an empty state that explains the Tally webhook and the same-email rule. Books: the button opens `VITE_LEDGERLINE_URL` (`books.traumaresponsive-trainingsolutions.com`, the Ledgerline custom address); the visible "Opens in a new tab" line is gone, a screen-reader note stays.

### 19.8 Small automations (branch `feature/small-automations`, 12 December 2026)

Plan items A4 (also Q9), A2 and A10 of the automation list in `docs/business-hub-plan.md` section 12. Three migrations, one per concern, written and not applied; each ends with the usual grants block.

- **A4, kickoff booking ticks the step (migration 0089).** `crm_calcom_event` (the Cal.com webhook's function, same as 0040) now ends by calling the new `crm_kickoff_from_booking`. For a contact whose lifecycle is Client (not Lead, Past client or archived), the open "Book your kickoff" step (`link_slot = 'kickoff'`) of their newest project that is not closed is marked done. Skipped when the step is locked (deposit not paid), already done or skipped, or when no owner account is active. The step is stored as done by the owner account (the same convention as the Change stage automation); the activity log says `step_done_by_booking` with the booking id, so the booking and not a person is on record. A cancelled booking reopens the step only if that booking ticked it, the completion time is unchanged, and no other future call is booked (`step_reopened_by_booking`). A reschedule keeps the tick. The step's normal events fire (`step_done`, and `stage_completed` when it was the last step), so rules react as they do to a hand-made tick. The webhook now passes the app clock as `now`. Today already lists the booked call.
- **A2, failure flag for scheduled jobs (migration 0090).** New table `job_status` (one row per job: last ok, last failed, failures in a row, a short reason code, acknowledged, last emailed day) and `automation_settings.job_alert_email_on` (default On). `src/lib/jobHealth.ts` runs the Worker's scheduled jobs side by side (team alerts, file expiry, event emails, reminders, automations, daily brief, keep-awake), and after each tick calls `job_report` once. A job that throws is recorded with a reason code (the database refusal reason, a code such as `status_503`, or `error`); never an error message. Functions: `job_report` (Worker), `admin_job_flags`, `admin_job_flag_ack` (any staff), `admin_set_job_alert_email` (owner). Routes GET `/api/admin/job-flags`, POST `/api/admin/job-flags/:job/ack`, POST `/api/admin/job-flags/email` (owner). Today shows "Scheduled jobs that need a look" as a compact table with an amber mark and words, only when something is flagged: "Failed" stays until a staff member presses Got it (and shows "running again" once it works); "Not running" appears when a job has not reported for 60 minutes (keep-awake: 36 hours) and clears by itself. The email (`sendJobAlert`, existing Resend sender, to the owner address in `config/site.json`) goes at most once a day per failed job; if the database itself is down it is still sent, with the day as the Resend idempotency key. The nightly backup and restore drill run in GitHub Actions, not the Worker, so they are not covered here (GitHub's own failure email is the alert for them).
- **A10, overdue client steps (migration 0091).** The engine already had the trigger `step_overdue` (0086: follows the timing row `step_nudge`, once per step, only for steps waiting on the client, a contact can have their own number or none). This adds data only: two starter rules, both Off: "Tell me when a client step has passed its date" (`notify_owner`: bell and email to the owner) and "Gentle nudge about a waiting step" (`send_email` with the calm starter email; the only rule that can reach a client). Web: a new recipe for the staff rule. The client email keeps the calm-words rule (no "Overdue", "Missing" or red); nothing is sent to a client unless the owner switches that rule on. Today's separate "Late for 3 or more business days" list is unchanged.
- **Tests.** Service: `kickoffBooking`, `jobHealth`, `overdueStepRules` (real migrations on in-memory Postgres). Web: `jobFlags`, plus additions to `automations`.

### 19.9 Your tasks on Today (branch `feature/plan-next`, 12 December 2026)

Web only, no migration and no service change. The owner's quick "add task" button from the 12 December plan item is built on Today, using the endpoints that already existed (`POST /api/admin/tasks`, `POST /api/admin/tasks/:id/done`, both owner only; `GET /api/admin/today` already returns every open task).

- `components/TasksPanel.vue`: section "Your tasks" as a compact table (task, contact, due, Done) and a form (title, optional due date, optional contact). Tasks made from a client message stay in "Messages to answer"; every other open task, including those the automations create, is listed here. The assistant sees the list with no form and no buttons; with no tasks the panel is hidden from the assistant.
- `TodayView.vue` reads the contact list it already loads for "New from your website" to fill the contact choice, and re-reads the task lists after an add or a Done.
- Sign-in wording: the emailed code is "a code" (6 to 8 digits, as the contract already accepted); the sign-in field pattern is `[0-9]{6,8}`. The authenticator code stays 6 digits.
- Tests: `src/test/tasksPanel.test.ts` (list, add, empty title, Done, assistant, axe); `today.test.ts` updated because Today is no longer free of controls for the owner.

### 19.10 Plan batch 3 (branch `feature/plan-batch-3`, 12 December 2026)

Plan items A5, A9 and tracked link visit counts. Three migrations, written and not applied (0092 to 0094; each has a WHERE on every UPDATE and the grants block last). Nothing here sends an email or message, creates a project, or changes what a client sees.

- **Visit counts (0092).** `crm_links` gets `visit_count` and `last_visit_at`; `crm_record_link_visit` adds one visit for a known slug and does nothing for an unknown one. Public route `POST /api/public/links/visit` (body `{ ref }`): same allowed origins and rate limit as the lead form, no captcha because only a number changes. No address, visitor or browser detail is stored. `crm_funnel` (replaced, same as 0072) returns `visits` and `lastVisitAt` per link. The Funnel page shows tracked links as a table (link, visits, last visit, leads, Copy). **The website must call the route** (once per page view that has `?src=`); until it does the count stays 0.
- **A5, Won set-up draft (0093).** New table `staff_drafts` (kind `welcome` or `weekly_update`, once-only key, status draft, sent or discarded, RLS on, no client function reads it). A trigger on `crm_deals` fires when a deal becomes Won (board, batch move, drop) and the contact has no project yet: it writes a welcome draft (calm text, first name from the main contact, the matching service step list when a service name appears in the deal's title or need), one Today task "Review the welcome draft for X", and the log line `won_setup_drafted`. The project itself is still made by the Invite step, which needs people and an approver; making one earlier would be a second project and would show the client an early portal. Undo: Discard (ticks the task, logs `draft_discarded`), Restore (`draft_restored`). Functions `admin_list_drafts` (any staff), `admin_resolve_draft` (owner). Routes `GET /api/admin/drafts`, `POST /api/admin/drafts/:id`.
- **A9, weekly update drafts (0094).** Plain code, no AI, like the daily brief. `weekly_drafts_generate` runs from the Worker's 5-minute tick (job `weekly_drafts`, `src/lib/weeklyDrafts.ts`) and does nothing except on Fridays from 12:00 US Eastern. For each project that is not closed (client, active, not archived) it writes one staff-only draft per week from the steps completed and files added in the last 7 days, plus the next open steps due within 14 days. No draft for a quiet project, or when a "This week" note was published in the last 3 days. The owner reads it on Today, edits, and sends it by hand (Messages or the "This week" note).
- **Web.** `components/DraftsCard.vue` on Today ("Drafts to review": a compact table with the text under each row, Copy text, and for the owner Sent and Discard); the Funnel links table; `weekly_drafts` named in the failed-job card.
- **Not built.** Lost-card window (the decision log of 5 December says keep 30 days, and the plan names no other number).
- **Tests.** Service `planBatch3.test.ts` (visits, Won draft, once-only, resolve and restore, roles, weekly generation and its skips); `crm` and `automations` tests updated for the new Won task. Web `drafts.test.ts`, `funnel.test.ts`.

### 19.11 Cold outreach and the Claude connector (migrations 0095 to 0098)

Applied on prod on 18 December 2026. On QA, 0095 to 0097 are applied and 0098 is not.

- **0095 cold outreach.** `outreach_settings` (one row: pause switch, On at the start; daily cap 10, 1 to 25, counted per US Eastern day; the opt-out line) and the draft kind `outreach`. Functions: overview, settings, save draft, sent. A lead is drafted once, never when do-not-contact or archived, and the opt-out line is added in `save_draft`. Nothing sends email; the owner sends each draft by hand.
- **0096 Claude status report.** `admin_outreach_report` applies a pasted JSON report (drafted, sent, replied, opted out, bounced, skipped) after a preview. Owner only.
- **0097 Claude connector.** `connector_on` switch (Off at the start; the connector refuses every call while Off) and `outreach_pending_reports`. A report from Claude only ever waits; the owner's Apply runs it. At most 50 wait.
- **0098 saved quick actions.** The owner's saved shortcuts (note, task or follow-up text recipes, at most 30). A shortcut only fills the command box.
- **Where it lives in the web app.** Outreach button and Claude reports on the Pipeline page (owner only); the connector switch on Settings > Claude; drafts in Email > Drafts.

### 19.12 Client page steps, templates and deliverables (migrations 0099 to 0107)

Applied on QA and on prod (18 December 2026).

- Add, edit, move and remove a step (0099, 0100); move a deliverable to a place, approved ones included, with a confirm (0101, 0106); onboarding templates (0102); the Design document handled like every other deliverable (0103); four step kinds: Information, Review and approve, Send documents, Client action (0104); a file or a link on each deliverable round (0105).
- **Owner approves a deliverable (0107).** `admin_approve_deliverable`, `POST /admin/deliverables/:id/approve`, owner only. It needs one posted round, freezes open rounds and unlocks the next deliverable. The client's own approval still works.
- Client page tabs: Overview, People, Messages, Requirements, Files. Drag and drop uses native HTML5 (`lib/dragReorder.ts`, `DragHandle.vue`).

### 19.13 Tasks page, Today and business health (migrations 0108 and 0109)

Applied on QA, and on prod on 18 December 2026.

- **0108 tasks overview.** `crm_tasks_overview`: every open task and those finished in the last 7 days, with who and when. `GET /admin/crm/tasks`, any active staff member.
- **0109 edit task.** `crm_update_task`: words, date and contact. `PATCH /admin/crm/tasks/:id`, owner only. A finished task can be edited; its finish time stays.
- **Tasks page** (`/admin/tasks`): four count tiles that filter (Open, Due today, Overdue, Finished in 7 days), search and the shared Filters button, a sortable table, add, edit in place, Done (owner only). "Quick add with a command" holds the old Quick actions; `/admin/quick` redirects here. Message tasks link back to the message.
- **Today** is the staff landing page. It shows Business health, then "These tasks need your attention": three columns (Clients, Pipeline, Tasks), each capped at four, most urgent first, with "See all" links. Each item is its own tile and has one link. There is no add-task form on Today; tasks are added on the Tasks page. The Calendar page has an Upcoming view (`?view=upcoming`).
- **Business health** (`components/BusinessHealth.vue`, `lib/businessHealth.ts`): three small rings for open projects, open leads and open invoices. Each ring splits into going well, neither and worth a look, and every slice is named in the legend. No red, no scores. Invoices: sent, past due, and paid in the last 30 days; drafts are left out.
- **Navigation.** The first sidebar section is Productivity (Today, Tasks, Calendar). The browser tab reads "Client Portal" on client addresses and "TRTS Hub" otherwise (`tabTitleFor` in `lib/addressSide.ts`).
- **Tests.** Web `taskStats`, `tasksPage`, `businessHealth`, updated `staffMenu`, `today`, `tasksPanel`; service `crm` (overview and edit).

### 19.14 Books (Ledgerline) and local work

- On QA and prod the service reaches Books through the service binding `LEDGERLINE` (worker `ledgerline-ai`) with the secret `LEDGERLINE_API_TOKEN`. Locally there is no binding: set `LEDGERLINE_API_URL` and `LEDGERLINE_API_TOKEN` in `.dev.vars` (see `.dev.vars.example`). The token is made in Books under Settings > TRTS hub access.
- The QA service logged Books answering 502 on 13 December 2026 and nothing since. The `books-qa` address does not answer.
- Cloudflare R2 CORS on `trts-hub-files-uat` now allows the QA hub and portal addresses; client uploads on QA failed before that.

## 20. Changes since 18 December 2026 (added 28 December 2026)

Written from the project notes of 19 to 22 December 2026; check each item against the code when you change it.

### 20.1 Email (Google Workspace and the Gmail API)

> **DECISION**  **Hub email runs on Google Workspace and the Gmail API, not Resend.**
>
> **Why**  The owner confirmed Workspace on 19 December 2026. This replaces the Resend-only idea of 9 December. Resend still sends the portal's own system emails and sign-in codes.
>
> **How**  One business mailbox on a separate email domain. The service reads and sends through the Gmail API with no stored key: a Cloudflare federated-credentials binding (`GMAIL`) is trusted by a Google workload identity pool, and a service account with domain-wide delegation acts for the mailbox.

| **Part** | **What it does** |
|---|---|
| Connection | `GET /api/admin/email/connection` shows whether the mailbox is connected. The Email screen says "Not connected" when it is not. |
| Read sync (0110) | Polls the mailbox and stores thread data. The first read covers the last 30 days. Page bodies in HTML are read live from Gmail, never stored. |
| Actions (0111) | Star, mark read or unread, Delete (moves to Gmail Trash), Restore. Needs the `gmail.modify` scope in the Google admin console. |
| Folders and filters (0112) | Folders are Gmail labels; filters are hub rules that apply to new mail only. |
| Leads from mail (0113) | The Email Leads tab lists senders who are not contacts yet; Add creates an organization. |
| Send check (0114) | Guard before a message is sent. A reply is always a draft until Send is pressed. |
| Templates and draft editing (0116) | 18 templates seeded from the owner's outreach templates. Gmail has no templates, so they live in the hub. |
| Signatures (0117) | Several signatures; the sent message holds both plain text and HTML. |
| Rules for HTML mail | Sanitized in the web app, shown in a sandboxed frame, web pictures hidden until asked for. |
| AI wording help | Only on when `ANTHROPIC_API_KEY` is set on the service. Default model is the small, fast one; Ask Claude input is capped at 2,000 characters. |

Not built: an Email tab on the client page (matching mail to a contact by address).

### 20.2 One Messages screen, new menu

- **Messages** is one screen for team channels and clients, in a chat layout: a left list (Team, then Clients with their projects), a thread, and a fixed reply box. Client projects have Messages and Comments tabs; comments are read-only there (reply on the step).
- **All unread** shows everything waiting, with Unread, Waiting on you and Done filters, search, and per-message Mark unread or read.
- **Mute** per channel or project (migration 0118, `channel_mutes`); a muted item stays listed but is not counted in the menu badge, the bell or All unread.
- The bell is back in the top bar. The separate Client inbox page was removed; `/admin/inbox` redirects to Messages.
- **Menu groups:** Productivity (Today, Tasks, Calendar, Ask Claude), Growth (Marketing, Funnel, Pipeline), Clients (Organizations, Projects), Communication (Messages, Email), Finance (Invoices, Books, Reports). Contacts and clients are one list, Organizations; a client's Project tab sits inside it.

### 20.3 Invoices and Books

- **Invoices** are entered by hand on the client's Project tab (draft, then Mark sent, then Mark paid) and listed for all clients under Finance. The client sees an invoice once it is marked sent, and sees whether it is paid. There is no automatic matching of payments.
- **Books** (Ledgerline) is linked, read only: the hub service calls the Ledgerline API through a service binding and a token (`LEDGERLINE_API_TOKEN`). Three causes of the early 502 errors were fixed on 13 December (key header, missing service binding on uat, missing database grants).

### 20.4 Client lifecycle

Lead, Opportunity, Client and Past client are decided by what happened, not by who reached out first. Source holds Inbound or Outbound. Stage names: New, Contacted, Get to know call, Qualified, Proposal, Won, plus Nurture and Lost (with a reason) and RFP stages. See `docs/client-lifecycle.md`.

### 20.5 State of uat and production (22 December 2026)

- Production already runs from `main` (Workers `trts-hub-service-prod` and `trts-hub-web-prod`). The uat branch was 34 commits ahead in the service repo and 86 in the web repo.
- The production database has migrations up to 0112; it still needs 0113 to 0118 before `uat` is merged into `main`. Check by looking at tables, because the migration history table is not reliable.
- Blockers listed in the go-live checklist: a `SUPABASE_ANON_KEY` secret on the production service Worker, an 8-digit sign-in code length in production Supabase, Google trust for the production Worker, a `GMAIL` binding in the production block of `wrangler.jsonc`, and a decision on `CONNECTOR_SECRET` and `ANTHROPIC_API_KEY`. The full list is in the go-live checklist in Drive and the project files.

### 20.6 Naming and screens that changed

Web screens are named by the owner's words: Organizations (was Contacts and Clients), Messages (was Notifications and Client inbox), Finance (was Accounting). The admin hub is not tuned for screen readers by the owner's decision; client pages stay fully accessible.
