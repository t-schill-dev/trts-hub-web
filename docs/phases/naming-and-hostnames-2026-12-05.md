# TRTS Hub: the name and the two addresses (owner decision, 5 December 2026)

**Decision (owner, 5 December 2026):** the whole project is called **TRTS Hub**. It has two front doors on two subdomains:

| Who | Address | What they see |
| --- | --- | --- |
| Staff (owner and assistant) | `hub.` + the business domain | the CRM, Pipeline, Contacts, Today, Messages, Calendar, Settings |
| Clients | `portal.` + the business domain | Home, Getting started, Your project, Messages, Files, Invoices |

This replaces the working name **trts-business-hub** (2 December 2026) and the single address `portal.traumaresponsive-trainingsolutions.com` that serves both sides today. Nothing is built or renamed yet: this file records the decision and what it touches.

## What the owner said, and what is still open

- Said: call the whole repository TRTS Hub; staff side on `hub.`; client side on `portal.`.
- Assumed, to confirm: the business domain stays `traumaresponsive-trainingsolutions.com`, so the addresses are `hub.traumaresponsive-trainingsolutions.com` and `portal.traumaresponsive-trainingsolutions.com`.
- Open, needs your answer:
  1. **One repository or two?** "The whole repository" may mean merging the API and the web app into one repository named `trts-hub`, or keeping two repositories named `trts-hub-web` and `trts-hub-service`. Recommended: keep two (the two Workers, the two CI setups and the contract copy between them already work), named `trts-hub-web` and `trts-hub-service`. Merging is possible but is its own piece of work (history, CI, deploys, the contract sync script).
  2. **What happens when a client opens `hub.` or a staff member opens `portal.`?** Recommended: each address shows only its own side. Opening the other side's page sends the person to the right address with one sentence of explanation, never an error page.
  3. **Does the old combined address keep working for a while?** Recommended: yes, for staff links already in emails or bookmarks, as a redirect to `hub.` for staff pages and a plain pass-through for client pages, for at least 30 days.
  4. **Display name:** "TRTS Hub" in the page title and staff menu. Clients see the business brand as today, not "TRTS Hub".

## What it touches (checked in the docs on 5 December 2026; none of it done)

- **Sign-in:** the session cookie belongs to one address. Staff and clients signing in on different addresses keeps the two sessions apart, which is a good side effect. Redirect URLs in both Supabase projects (uat and production) must list both addresses.
- **Links in emails:** client emails (welcome, notices, reminders, automation starters) point to `portal.`. Staff alerts (new lead, client wrote in Messages, approvals) point to `hub.`. `PORTAL_URL` today is one setting; it becomes two (a client address and a staff address).
- **Cloudflare:** one web Worker can serve both addresses (the page checks which address it was opened on and shows only that side), or two Workers. Recommended: one Worker, two addresses, with a check in the API that a staff page is only served on `hub.` and a client page only on `portal.`. The `/api/*` route is attached to both.
- **Allowed origins and Turnstile:** the website lead form and the price estimator post to the API from the public website, not from either address; their allowed origins do not change. Any list of allowed origins for the app itself gets both addresses.
- **Cal.com, Documenso and Resend webhooks:** they point at the API under `/api/...`. Keep them on `portal.` (or move them to `hub.` in one change), and update the Documenso webhook address in its settings if it moves.
- **DNS and certificates:** one new record for `hub.` in Cloudflare. No new service.
- **Docs and code to update when it is built:** `docs/architecture.md` ("Portal address"), the rename runbook (`docs/phases/rename-and-second-project-steps.md`, steps 1 and 4), the launch checklist, `docs/esign-comparison.md` (webhook address), and every place that says "trts-business-hub" or "the portal address".

## Order of work

- This is a rename and an addressing change, no database migration. It belongs in step 4 of the order of work (Rename), before launch, not during a build phase, and with your go-ahead first.
- Suggested sequence: answer the four questions above, then: DNS for `hub.`; the two address settings and the address check in the API and web; both addresses in both Supabase projects' redirect lists; update the email links; test with a staff account on `hub.` and a test client on `portal.`; rename the repositories and Workers (runbook steps 1 to 3); then the redirect from the old combined address.
- About 4 to 6 build hours on top of the 2 to 3 for the rename (estimate), and about 1 hour of your time for DNS, the Supabase redirect lists and the Cloudflare routes.
