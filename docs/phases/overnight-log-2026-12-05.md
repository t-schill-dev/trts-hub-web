# Overnight build log, 5 December 2026

Written by the overnight build agent. Nothing here was applied to any database, nothing was merged, and nothing was pushed to `main` or `uat`. Every change is in a pull request.

## 1. What to do in the morning (exact order)

Apply these migrations to UAT in this order, one decision card each (all are drafts):

1. **0053** `requirements` (service PR #93)
2. **0054** `weekly_updates` (service PR #94)
3. **0055** `notifications_and_reminders` (service PR #95)
4. **0056** `approvals_export` (service PR #96)

Merge the pull requests in this order. Each stacked PR targets the branch before it, so after one merges, change the next PR's base to `uat` (GitHub offers this on the PR page) before merging it.

| Order | Repo | PR | Needs migration | Stacked on |
| --- | --- | --- | --- | --- |
| 1 | web | #146 Accounting, Invoices, Books and shells | none | `uat` |
| 2 | service | #93 Phase 6b requirements | 0053 | `uat` |
| 3 | web | #147 Phase 6b screens | 0053 | `uat` (needs #93 live) |
| 4 | service | #94 Phase 6c This week | 0054 | #93 |
| 5 | web | #148 Phase 6c screens | 0054 | #147 |
| 6 | service | #95 Phase 7 notifications and reminders | 0055 | #94 |
| 7 | web | #149 Phase 7 screens | 0055 | #148 |
| 8 | service | #96 R38 approvals export | 0056 | #95 |
| 9 | web | #150 R38 screen and launch checks | 0056 | #149 |
| 10 | web | this log (PR below) | none | `uat` |

Do not merge a web PR before the migration it needs is applied and its service PR is live: the screens call endpoints that do not exist until then.

## 2. Pull requests

| PR | What | Tests |
| --- | --- | --- |
| service #93 | 6b requirements and change requests (reviewed, rebased onto `uat`) | service suite, `tsc` clean |
| web #147 | 6b screens (reviewed, two fixes pushed) | 216 web tests, `vue-tsc` clean |
| service #94 | 6c "This week" note, migration 0054 | 369 tests at the time |
| web #148 | 6c screens: Home block, owner composer | 220 tests |
| service #95 | Phase 7 notifications, bell, event emails, reminders, migration 0055 | 383 tests |
| web #149 | Phase 7 screens: Updates, reminders switch, late list on Today | 225 tests |
| service #96 | Approval record export, migration 0056, CSV writer, launch checks | 391 tests |
| web #150 | Download button on the client page, launch checks (placeholder search, wording, noindex) | 230 tests |

## 3. Review of #93 and #147 (left by the stopped run)

Treated as untrusted. Every changed file was read against section 3 "6b" of the Phase 6 plan.

- No secrets, no network calls, no config or workflow changes, no edits outside the feature.
- Named approver only: confirmed (`not_approver`, the 0050 rule). CR numbers are assigned inside the database call under a project row lock with a unique key as backstop. Statuses, append-only decision, comments and attachments, per-organization scoping with two-client tests, assistant read-only, every write logged, no email, DRAFT header, grants block last: all confirmed.
- #93 was behind `uat` (it was branched before the 6a merge commit). Rebased onto current `uat`; order is 0052 (applied), 0053.
- #147 defect fixed: the panel reused the global class `.composer` (a two-column avatar grid in `style.css`) and would have squeezed the message box on every screen. Renamed `.req-composer`. Also removed an unused value and changed the staff wording from "your approver" to "the client's named approver".
- Worktree `wt-service-6c` held unfinished, uncommitted 6c work. It was reviewed (migration, routes, tests), found sound, and became PR #94.

## 4. Decisions I made

- **Stacking.** Because migrations are ordered, 6c, Phase 7 and R38 are stacked on one another and on #93/#147 instead of on `uat`.
- **Notifications by trigger.** Phase 7 watches the tables with triggers rather than editing old functions, so no earlier migration function was replaced. Emails go from a pending list sent by the 5-minute cron, so a Resend failure never fails the action that caused it (3 tries, then it stops).
- **One alert to the owner when a client writes in Messages** is a notification of the same kind as the others (owner email through the same list), not a separate code path.
- **Reminder default.** The plan says reminders are "off by default for a new step and on for the list". The list covers steps, actions and deliverable reviews with a due date, so the switch defaults to 2 days before on all three, and the owner turns off any item (the Reminders card on the client page). The optional survey step needs the switch set to Off by hand.
- **Days are calendar days** before the due date. If a window day is missed, the reminder still goes out on the next window day until the due date.
- **File notices wait 10 minutes** and are dropped if the file belongs to a round, so a posted round is not announced twice.
- **Overdue.** "3 business days overdue" sends no email at all and appears on Today (a list of steps, actions and rounds). Invoice follow-up on Today was not touched.
- **R38 export is CSV only.** PDF is not built. Owner only (assistant gets 403); the export is logged; cells starting with `=`, `+`, `-` or `@` get a leading apostrophe so a spreadsheet cannot run them.
- **Closed project** takes no new note, requirement or comment.

## 5. Items skipped, and why

- **Phase 4b Automations screen (20 to 30 hours).** Not started. The plan leaves the starter email wording and the rule model to review with you ("Your part: review the starter email wording"), and it needs its own 15-minute cron design. Open design question, not built.
- **Phase 4c optional intake form step (8 to 12 hours).** Not started. The plan says you write or approve the first form's questions, and "a different value is held for you to accept" needs a screen design. Open design question, not built.
- **PDF export for R38.** CSV only; PDF layout is a design choice.
- **Per-step reminder switch on step templates.** The column exists on steps, actions and deliverables, with a screen on the client page, but step templates do not carry it yet, so a new step always starts at 2 days. Needs a one-line change to the template copy function in a later migration.
- **Overdue sort in the staff Clients list.** The plan says overdue items move "to the top of your admin list"; this is delivered on Today only.
- **Phone layout at 390 px.** jsdom cannot measure layout. New screens use wrapping flex and single-column grids below 768 px (checked in code, not on a device). Needs an eye check on a phone.
- **Keyboard use.** All new controls are real buttons, links, selects and checkboxes with visible text or screen-reader text; axe tests pass on Updates, Account reminders, This week (client and staff) and the reminders card. No keyboard-only walk-through was possible without a browser.
- **A few full-suite timeouts.** The service suite replays every migration for several tests; with the machine at load average 100 to 150 (other work running), up to 16 tests timed out in the full run. Every one passed when its file was re-run alone. Nothing was skipped or deleted.
- **The two More-menu badges.** On phones the badge on More adds open actions and unread updates together; it does not separate them.

## 6. Risks and things to look at

- A comment from the named approver that comes with a decision creates two owner emails: the existing decision alert and a "wrote in a deliverable" notice. Easy to drop later if it annoys you.
- Reminder email addresses go to every active person on the client team for a team step. If a team has many people, each gets one reminder.
- `notify_org` stamps rows with the database clock, not the clock override; tests set the time explicitly for the 10-minute wait.
- The Worker needs no new settings. If `RESEND_API_KEY` is missing, both new jobs do nothing and mark nothing.

## 7. Failures

No test was skipped or deleted. No failing test remains. The only failures seen were the load timeouts described above.
