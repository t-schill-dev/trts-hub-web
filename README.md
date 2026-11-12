# trts-client-portal-web

The client portal web app (Vue 3, TypeScript, Vite, Vue Router, Pinia).
It talks **only** to the API in [trts-client-portal-service](https://github.com/t-schill-dev/trts-client-portal-service),
at the same address under `/api`. It holds no keys and never talks to the database.

Plan: "Client Portal Plan (Combined, November 2026)", including the addendum "Architecture decision B".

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
- **Default onboarding steps** (`/admin/steps`): the list each new client starts from.

All calls go through `src/lib/adminApi.ts` to the API; the API checks admin and authenticator step on every one.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173, /api is proxied to the API on :8787
npm run typecheck
npm test
npm run build      # outputs dist/, served by the Cloudflare Worker in wrangler.jsonc
```

Run the API in the other repo with `npm run dev` so `/api` answers locally.

## Rules for this repo

- No secrets, ever. The session is an httpOnly cookie that page scripts cannot read.
- Never show text a client wrote with `v-html`.
- Route guards only choose which screen to show; the API and database decide access.
- No "Lorem", "Acme", "TODO" or sample names in anything a client can see.

## Branches

`feature/topic` → PR into `uat` → owner tests → `uat` → `main` only after approval.
