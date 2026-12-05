# TRTS Hub: the name and the two addresses (owner decision, 5 December 2026)

**Decision (owner, 5 December 2026):** the whole project is called **TRTS Hub**. It has two front doors on two subdomains:

| Who | Address | What they see |
| --- | --- | --- |
| Staff (owner and assistant) | `hub.` + the business domain | the CRM, Pipeline, Contacts, Today, Messages, Calendar, Settings |
| Clients | `portal.` + the business domain | Home, Getting started, Your project, Messages, Files, Invoices |

This replaces the working name **trts-business-hub** (2 December 2026) and the single address `portal.traumaresponsive-trainingsolutions.com` that serves both sides today. Nothing is built or renamed yet: this file records the decision and what it touches.

## What the owner said, and what is still open

- Said (5 December 2026): call the whole repository TRTS Hub; staff side on `hub.`; client side on `portal.`.
- **Answers, same day, to the open questions:**
  1. **Two repositories stay.** Names: `trts-hub-web` and `trts-hub-service`.
  2. **A hard cutover, not a gradual move.** Everything is on UAT today, so there is no live client to protect. The old combined address is not kept and nothing redirects from it. The owner signs in on `hub.`. Every client needs an **invitation** to `portal.`; there are no existing client sign-ins to carry over. "Hard reset" here means the cutover only: no data is wiped by it.
  3. **Display name:** "TRTS Hub" in the page title and the staff menu. Clients see the business brand as today, not "TRTS Hub".
- **Domain confirmed (owner, 5 December 2026): it stays `traumaresponsive-trainingsolutions.com`.** The addresses are `hub.traumaresponsive-trainingsolutions.com` and `portal.traumaresponsive-trainingsolutions.com`.
- **No data reset (owner, 5 December 2026).** The hard cutover changes addresses and names only. The production database is a second, new Supabase project that is being built anyway (Phase 8); UAT data is not touched by this.
- **The wrong address:** no special page or redirect is built. Each address serves only its own side, and a page that belongs to the other side is the normal "not found" page. The one exception is the sign-in screen: if an email that belongs to the other side is entered, the message says which address to use ("Staff sign in at hub.", "Clients sign in at portal."). It is a one-line message, not a feature, and it only appears when someone actually makes the mistake.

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
- Sequence (hard cutover, no redirect from the old address): DNS for `hub.`; the two address settings and the address check in the API and web; both addresses in both Supabase projects' redirect lists; update the email links; rename the repositories to `trts-hub-web` and `trts-hub-service` and the Workers (runbook steps 1 to 3); test with the owner on `hub.` and a test client invited to `portal.`; then remove the old combined address.
- Because nothing is live, the old address can be dropped in the same change. If a real client or a staff bookmark exists by then, say so first: that is the one case that would need the redirect back.
- About 4 to 6 build hours (a little less without the redirect) on top of the 2 to 3 for the rename (estimate), and about 1 hour of your time for DNS, the Supabase redirect lists and the Cloudflare routes.
