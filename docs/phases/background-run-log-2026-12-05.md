# Background run log, 5 December 2026

Written by the background agent at the end of its run. No browser was used at any point. Nothing was merged, applied, signed in to, sent, or changed on UAT. Cloudflare, Supabase and GitHub names were not touched.

## Pull requests (all open, none merged)

Stack order, bottom first. Each PR's base is the PR below it until that one merges; then retarget with `gh api -X PATCH repos/t-schill-dev/<repo>/pulls/<n> -f base=uat`.

| # | Repo | What | Migration | Base | Tests run |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 98 | service | Small fixes: reminder switch on step templates, optional intake form step, one owner email per decision comment, owner-only approval record PDF | 0058 (draft) | uat | smallFixes 6, approvalsExport, notifications, migrations, contract, roleMatrix, onboardingSteps, adminConsole: 115 passed in 8 files |
| 99 | service | Automations: rules, emails, run log, do-not-contact mark, 5-minute cron runner, pure rule evaluator | 0059 (draft) | #98 | automations.test.ts 29 passed; with mailer, roleMatrix, launchChecks 46 passed |
| 100 | service | Hardening: table guard tests, migration status script, manual export script | none | #99 | tableGuards 5, migrationStatus 6 passed. **Full service suite on this tip: 44 files, 444 tests passed** (`--maxWorkers=3 --testTimeout=120000`), tsc clean |
| 158 | web | Small fixes: template reminder switch and optional steps in the wizards, tab counts, late items in Clients, contract sync | needs 0058 (tolerant if missing) | uat | vue-tsc clean; 37 files, 246 tests passed |
| 159 | web | Automations screen, do-not-contact box on a contact | needs 0059 | #158 | vue-tsc clean; 38 files, 261 passed (17 new in automations.test.ts) |
| 160 | web | Rename (docs and package names), runbook for two Free Supabase projects, launch checklist, plan status | none | #159 | vue-tsc clean; 38 files, 261 passed (docs only) |
| this PR | web | This log | none | #160 | docs only |

Early in the run the full service suite failed with many timeouts: the machine load average was over 300. Files re-run alone passed; the final full run above is the honest number. An earlier full run before test fixes showed 422 passed, 8 failed, all caused by the new optional step lengthening the default list; fixed by making those tests filter optional steps as the wizard does.

## Merge and apply order for the owner

1. Merge service #98, then say "apply 0058". Merge web #158 (it works before 0058 too, but the template switches only show after).
2. Merge service #99, then say "apply 0059". Merge web #159. The Automations screen only loads after 0059.
3. Merge service #100, web #160 and this log. No migration.
4. Before switching any automation on: read the three starter emails, set `RESEND_API_KEY` where you want mail to go, then switch rules on one at a time.
5. Production project and the restore drill: follow `docs/phases/rename-and-second-project-steps.md`.
Always apply to uat first, with the project named ("apply 0058 to uat").

## What was built, briefly

- **Small fixes (1a to 1e).** Reminder days on each default step (Off or 1 to 14), copied to new steps; optional steps start Off. One email when an approver decides with a comment (the other notice keeps its bell entry, email is set to none; test). Tab counts "needs you" in words only above zero. Late item count per client with a filter and sort, from `admin_overdue_items`. PDF of the approval record, hand-built, text only (no actions, scripts or links; characters escaped); owner only, the assistant refused, same rows and logging as the CSV.
- **Automations (2).** Triggers, conditions and actions as asked. Event triggers write to an append-only event table; the Worker plans runs with the pure function `planRuns`; a unique key per rule and contact makes one email only (also the Resend idempotency key); claimed once under overlap; weekdays 9:00 to 17:00 Eastern; no `RESEND_API_KEY` means nothing is done and nothing marked. Never emails a contact marked do not contact; leads who did not reach out or book are never emailed; every email carries an opt-out line. Starters are all Off.
- **Intake form (3).** One optional "Intake form (optional)" step (external link), off by default, reminder Off, Tally link per client or a default; an existing Tally or survey step is reused.
- **Rename and second project (4, 5).** See the PR. Both projects on Free.
- **Hardening (6).** Guard tests, scripts, launch checklist, plan status.

## Could not be verified

- **No browser.** No screen was looked at: not the 390 px layout, not keyboard order, not focus outlines, not the new Automations screen, not the Clients late filter, not the tab counts. Tests check the markup and text only. Please look at each on a phone width.
- No migration was applied, so 0058 and 0059 have run only on PGlite (in-memory Postgres), not on Supabase. PGlite is close but not identical (roles `anon` and `service_role` do not exist there, so the grants block is exercised only structurally).
- No email was sent; the automation sender was tested against a fake mailer. The real Resend call, its idempotency behaviour and the 5-minute cron were not run.
- The PDF was checked by reading its bytes in tests, not opened in a PDF viewer.
- The Cal.com booking trigger was tested with inserted booking rows, not a real webhook.

## Decisions and why

- **Events and a queue instead of re-scanning tables.** Automations need "once, even if two runs overlap"; an append-only event table plus a unique run key gives that, and the cursor makes a missed cron run safe.
- **Email per rule and organization, other actions per rule and event.** An email is a thing a person should get once; a task or a notice per event is useful.
- **The Free plan stays.** Per the coordinator's correction, "move to Pro" wording was removed and a manual export script and restore drill were added.
- **Tolerant contracts** (`default`) for the new template fields so web or API deployed before 0058 does not break.
- **Starter wording** is in the PR 99 body for the owner; all three are Off.
- **do-not-contact** is readable by all staff and changeable by the owner only.
- **No cold outreach:** a lead is emailable only if they came in through an inbound route or booked a call.

## Skipped or left for the owner

- **`admin_delete_client` (0034) does not know about newer tables.** Deleting a client may leave rows in tables added later, or fail on a foreign key, in: `deliverables`, rounds, comments, decisions, `invoices`, `requirements` and their history, `weekly_updates`, `notifications`, `reminders_sent`, and the automation tables (the automation tables use `on delete cascade` or are purged with the transaction setting; the older ones are not). This existed before this run and is not fixed; it needs its own migration and test. Do not delete a real client with data in those tables until it is.
- Two-client and role tests for older tables were not rewritten; the new guard test is structural, and behaviour stays tested in each feature's own file.
- No web placeholder or noindex test was added; the existing `launchChecks` tests in both repos already run them.
- The optional per-client Tally default link UI beyond "paste it on the step" was not added.
- The plan's Phase 5 open items (real PDF round, 390 px check, "Not needed" versus "Skipped" wording) are still open.
- Renaming GitHub repos, Workers, hostnames and the Supabase project was not done (not allowed); steps are written.
- Migration 0042 still has two files with the same number; both are applied; the status script notes it.
