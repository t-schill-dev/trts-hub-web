# Launch checklist (trts-business-hub)

For the owner, before the first real client. Tick each box yourself. Items marked **auto** are checked by tests that run on every pull request; the rest need a person. Written 5 December 2026; no browser was used to write it.

**Build status, checked 5 December 2026 with `gh pr list --state all`:** web #146 to #169 and service #93 to #101 are all merged into `uat` (Phases 6a to 7, R38, small fixes, Automations, Client inbox, rename of docs and package names, hardening scripts and guard tests). Nothing is merged into `main`. Migrations 0052 to 0056 are recorded as applied on UAT (the owner's statement); 0057 to 0060 are merged, migration status to confirm. The boxes below stay unticked until you have done them; nothing here has been checked in a browser.

## Safety and data
- [ ] Migrations 0057 to 0060 are merged, migration status to confirm: list each project's applied versions (`select version from supabase_migrations.schema_migrations`) and compare with `scripts/migration-status.mjs` in the service repo.
- [ ] Both Supabase projects are on the same migration number (`docs/phases/rename-and-second-project-steps.md`, "Check both projects are on the same number").
- [ ] **auto** Every table added since migration 0043 has row security on and no policy; history tables refuse update and delete; no function is open to everyone (`test/tableGuards.test.ts`).
- [ ] **auto** One client never sees another client's rows (two-client tests in each feature's test file).
- [ ] **auto** The assistant role can read but not write where the owner alone may (`test/roleMatrix.test.ts` and per feature).
- [ ] Restore drill done by hand on production (runbook). Both projects stay on the Free plan, so nothing backs up for you.
- [ ] Recovery codes for the owner account saved offline.

## Wording and search
- [ ] **auto** No placeholder text, no em dash, never the word "rejected" in client wording, and the pages and API answers are hidden from search engines (`launchChecks` tests in both repos; `robots.txt`, `noindex` meta and `X-Robots-Tag`).
- [ ] Read every email once: welcome, notices, reminders and the three automation starters (Settings, Automations, Emails).
- [ ] Open the client side at 390 px wide on a real phone: Home, a step, a deliverable review, Messages, Invoices.
- [ ] Keyboard only: sign in, open a step, approve a deliverable, switch an automation on.

## Email
- [ ] The sending domain is verified in Resend, and `MAIL_FROM` uses it.
- [ ] `RESEND_API_KEY` is set on the production Worker only when you want mail to go out. Without it nothing is sent and nothing is marked sent.
- [ ] Automations: all rules Off until you have read them. A contact marked "do not contact" is never emailed (**auto**). Every automation email carries the opt-out line (**auto**). Only clients, and leads who reached out or booked a call, can be emailed (**auto**).

## Pilot
- [ ] A test client goes through the whole flow on production, then is deleted.
- [ ] Decide D2 (how long to keep things after a project closes).
- [ ] You approve going live.
