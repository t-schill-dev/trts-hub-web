# TRTS Hub (web)

> **Name:** the product is called **TRTS Hub** (renamed from "trts-business-hub" on 7 December 2026, owner decision). Since 11 December 2026 the GitHub repositories are `trts-hub-web` and `trts-hub-service`, and the Cloudflare Workers are `trts-hub-web-uat`, `trts-hub-web-prod`, `trts-hub-service-uat` and `trts-hub-service-prod`. Staff reach the app on `hub.` and clients on `portal.`; today both addresses serve the same UAT Workers (the split is described in [`docs/phases/naming-and-hostnames-2026-12-05.md`](docs/phases/naming-and-hostnames-2026-12-05.md)). The production Workers exist but have not been deployed. The name clients see comes from the `VITE_*` settings.

The business hub web app (CRM and client portal; see the hub plan below) (Vue 3, TypeScript, Vite, Vue Router, Pinia).
It talks **only** to the API in [trts-hub-service](https://github.com/t-schill-dev/trts-hub-service),
at the same address under `/api`. It holds no keys and never talks to the database.

## Plan and design

- [`docs/business-hub-plan.md`](docs/business-hub-plan.md): the business hub plan (since 25 November 2026). This app is the hub: CRM, client portal, email inbox, Books view of Ledgerline, Claude automations and lead sources. Start here for scope.
- [`docs/client-portal-plan.md`](docs/client-portal-plan.md): the master plan (scope, decisions, phases, requirements, tests, progress),
  including the addendum "Architecture decision B". Read it before portal work; update it when a decision or checklist item changes.
- [`DESIGN.md`](DESIGN.md): the screen design master (sidebar, Home, client screens, phones, colours, type, accessibility).
- [`docs/architecture.md`](docs/architecture.md): how the system is built (services, routes, environments, config, data flow).
- [`docs/phases/`](docs/phases/): one plan per build phase (Phase 3 so far).
- [`docs/esign-comparison.md`](docs/esign-comparison.md): Documenso vs PandaDoc research and the backup signing decision.
- [`PRODUCT.md`](PRODUCT.md): a short product summary (users, purpose, principles) for design work.

**These files are the source of truth** for both portal repos. They moved here from Google Drive on 18 November 2026;
the Drive copies are no longer updated. Change them in the same pull request as the work they describe.

## What exists (Phase 1 skeleton)

- Sign-in: email, then a 6-digit code. Same calm message for everyone. Entries stay in the form after an error.
- Overview (client): "Your next step" placeholder until Phase 3 brings real steps.
- Admin page: first-time authenticator setup (QR code), then a 6-digit code at each admin sign-in; admin data stays closed until it is done.
- Signs out after 30 minutes without real use (the API slides its cookie the same way).
- Hidden from search engines (`noindex` meta, `robots.txt`, `X-Robots-Tag` header), strict security headers in `public/_headers`.
- Accessible basics: skip link, labelled fields, status and alert messages, 44px targets, visible focus.

## Admin console (Phase 2)

After the authenticator step the Admin page shows **All clients**. From there:

- **Add client** (`/admin/clients/new`): client, project, people and the named approver, the agreement / deposit invoice / kickoff links, this client's copy of the onboarding steps, then **Send invitations** or **Save draft**.
- **Client page** (`/admin/clients/:id`): people with sign-ins and codes this and last month, send or resend invitations, add a person, remove access, change the approver, change the people limit, private notes, onboarding steps and recent activity. Removing access, changing the approver and changing the limit ask for the authenticator code again.
- **Portal invitation** (top of every organization record, both tabs): a lead gets **Invite to portal**; a client gets one line per person (accepted = signed in, invitation sent and not accepted yet, or not invited), with **Send invitations** and **Send again**, and the result of each send right there.
- **Links** (Add client and Start project): **Open PandaDoc** (or Documenso) beside the agreement link, **Open Mercury** beside the deposit invoice link, and the kickoff booking link filled in with the kickoff call (`VITE_KICKOFF_CALL_URL`, else `VITE_PROJECT_CALL_URL`). `VITE_PANDADOC_URL`, `VITE_DOCUMENSO_URL` and `VITE_MERCURY_INVOICES_URL` are optional overrides.
- **Drafts** (Email, Drafts): **Send** opens the draft addressed (the draft's address, else the main contact, else the portal people) and filled in, ready to go from the hub's mailbox; once sent the draft is marked sent. Without the mailbox, Send from Gmail opens Gmail filled in.
- **Default onboarding steps** (`/admin/steps`): the list each new client starts from.

All calls go through `src/lib/adminApi.ts` to the API; the API checks admin and authenticator step on every one.

## Client portal (Phase 3)

Client people get the portal frame from DESIGN.md: navy sidebar with the logo section (768 px and wider),
a 5-tab bar on phones (Home, Project, Messages, Files, More). The menu never changes; areas from later
phases open a calm "Coming soon" page.

- **Home** (`/`): welcome line, phase strip in words, **Your next step** (one card from real open steps;
  external links open in a new tab and are noted as opened), Where things stand, contact card.
- **Getting started** (`/getting-started`): the steps in three groups with status words, "I've reviewed
  this", the documents asked for and which are Received, "Can start after your deposit".
- **Help and contact**, **Your account** (sign out), **More** (phones).
- Admin client page: **Onboarding steps** panel (Mark done / Mark paid, Skip, Reopen, Edit link with
  the signing tool, PandaDoc/Documenso counter, document request items, Move to Project phase). The Add
  client wizard asks which signing tool the agreement link is from.

Words on client screens are in `src/copy/client.ts`; the look is `src/tokens.css` (colours, type, corners), `src/portal.css` (sidebar frame and client screens) and `src/style.css` (base and admin).
`src/test/clientScreens.test.ts` runs the axe accessibility check on Home, Getting started and the steps panel.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173, /api is proxied to the API on :8787
npm run typecheck
npm test
npm run build      # outputs dist/, served by the Cloudflare Worker in wrangler.jsonc
```

Run the API in the other repo with `npm run dev` so `/api` answers locally.

## API contract

`src/contract/index.ts` is a copy of the API's contract (`trts-hub-service/src/contract`), the
zod schemas for every request and response. All types in `src/lib/adminApi.ts` come from it.

- Each request body is checked before it is sent (`requestBody`), with the same rules the API uses.
- Each response is checked before a page uses it (third argument of `api()`). Unknown fields are dropped;
  a wrong shape fails as `unexpected_response` with a plain message, never half-wrong data.
- Never edit the copy. After the API's contract changes, run `npm run sync-contract` (it expects the service
  repo next to this one, or pass its path) and commit the result. `src/test/contract.test.ts` fails on a
  hand-edited copy.

## Environments

Same names as the API: `local` (`npm run dev`), `dev` (pull request previews), `uat` (the `uat` branch,
deployed with `npx wrangler deploy --env uat`) and `prod` (`main`, `--env prod`). The page asks the API which
environment it is (`GET /api/health`) and shows a small label on every environment except prod.

### Cloudflare build settings (Settings, then Builds)

| Setting | uat (today) | prod (from go-live) |
| --- | --- | --- |
| Production branch | `uat` | `main` |
| Deploy command | `npx wrangler deploy --env uat` | `npx wrangler deploy --env prod` |
| Non-production branch deploy command | `npx wrangler preview` | `npx wrangler preview` |

A changed setting applies from the next build. `GET /api/health` shows which environment is live.

## Test mode (UI testing on your own computer)

Off by default. When the API runs on your computer with `TEST_MODE=on` in its `.dev.vars`, the sign-in page
at http://localhost:5173 shows a "Test mode" box: an active admin or client email signs in without the
emailed code or the authenticator, and every page shows a TEST MODE banner. It can never switch on in a
deployed environment. Setup, on and off: the API's README, "Test mode".

## Preview links

Each pull request gets a preview link. On the portal address, Cloudflare sends `/api/*` straight to the API
Worker. Preview links have no such route, so `worker/index.js` passes `/api/*` to the API Worker through a
service binding (`API` in `wrangler.jsonc`). Sign-in works on previews the same way, against the API's main
deployment (today the `uat` branch) and the same database.

## Configuration

Business-specific values live in `.env` (committed; all public, because Vite copies `VITE_*` values into the
built pages, so never put a secret there) and are read by `src/config/site.ts`:

- `VITE_BRAND_NAME`: header and page title (`index.html` uses `%VITE_BRAND_NAME%`)
- `VITE_OWNER_NAME`, `VITE_REPLY_BUSINESS_DAYS`: the footer reply promise and the "You (name)" step label
- `VITE_WEBSITE_URL`: the public website that tracked links on the Funnel page point to.
- `VITE_TIME_ZONE`: dates in the admin console and on client screens
- `DEV_API_URL`: development only, where `npm run dev` sends `/api`

Keep the brand, owner name and reply days in step with the service's `wrangler.jsonc`. A per-mode override
goes in `.env.production` or `.env.development`. `src/test/site.test.ts` fails if a business name or time
zone is written straight into `src/` again. Timing rules (30-minute idle sign-out) are in `src/lib/idle.ts`
and match `src/policy.ts` in the service.

## Rules for this repo

- The plan and design files above are the source of truth. A pull request that changes a decision, a screen or the
  architecture updates the matching file; never edit the old Drive copies.

- No secrets, ever. The session is an httpOnly cookie that page scripts cannot read.
- Never show text a client wrote with `v-html`.
- Route guards only choose which screen to show; the API and database decide access.
- No "Lorem", "Acme", "TODO" or sample names in anything a client can see.

## Branches

`feature/topic` → PR into `uat` → owner tests → `uat` → `main` only after approval.
