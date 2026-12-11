# Activepieces for the hub's automations: fit, options and recommendation (11 December 2026)

Planning only. Nothing was built, deployed, connected or signed up for. No account was created. Hours and costs are estimates. Activepieces facts were read from its public pages on 11 December 2026 (see section 9 for what was and was not verified).

## 1. Short answer

**Recommendation: option (b). Build the few missing automations ourselves in the Worker and Supabase stack, and do not add Activepieces as a dependency now.**

Reasons in one breath:

1. The hub already runs its automations in the Worker's 5-minute schedule, and that runs for free. Activepieces' free plan counts one credit per flow run. A flow that checks something every 5 minutes uses about 8,600 runs a month, against 1,000 free credits. The existing jobs cannot move over.
2. It would not retire any app, so it fails the owner's build rule (2026-11-24).
3. To do real work in the hub it needs a database key or a Resend key. Either one puts client data or a powerful secret in a third party's cloud, which is hard to square with a trauma-responsive privacy promise.
4. What is left to build is small (about 8 to 13 hours in total, section 6) and lives next to code that already exists.

**What would change this:** section 8.

## 2. Inventory of the hub's automations

Source: `trts-hub-service` on uat (`wrangler.jsonc`, `src/index.ts` scheduled handler, `src/lib/*`, `src/routes/*`, `.github/workflows/*`), `docs/business-hub-plan.md`, `docs/client-portal-plan.md`, `docs/phases/email-steps-and-rules-2026-12-08.md`, and the project notes. Status was read from the code and plans, not from a running system.

### 2.1 Built

| # | Automation | Trigger | Action | Value to the owner |
| --- | --- | --- | --- | --- |
| 1 | Cal.com booking sync (`routes/calcom.ts`) | Cal.com webhook: booking created, rescheduled, cancelled (HMAC signed) | Find or create the contact, move the deal (Call booked, or back to Contacted on cancel), add to the timeline | Every booked call becomes a lead with no typing |
| 2 | Website and estimator leads (`routes/leads.ts`) | Public form post (origin check, honeypot, Turnstile, rate limit) | New lead in the CRM, owner gets a short alert. Switched on at go-live only | No lead lost when Formspree retires |
| 3 | Rule-based follow-ups (`lib/automations.ts`, migrations 0059, 0069, 0070) | 5-minute cron. Eight triggers, timing list, quiet-deal check | Queue, then send through Resend, or create a Today task. Weekdays 9:00 to 17:00 Eastern only. One email per rule per contact. Do-not-contact respected | Follow-up after a call or proposal, review request after close, quiet-deal nudge |
| 4 | Team message alerts (`lib/teamAlerts.ts`) | 5-minute cron: messages unread 10+ minutes | Email to the staff member | Nothing waits unseen |
| 5 | Event emails and reminders (`lib/notifications.ts`) | 5-minute cron | Email via Resend, claimed first so a retry never double sends | Client and staff notices on time |
| 6 | File expiry | 5-minute cron | Expire and clean files | Housekeeping with no work |
| 7 | Documenso signature counts (`routes/documenso.ts`) | Documenso webhook (shared secret) | Count signatures, no names or content stored | Onboarding steps stay current |
| 8 | Keep-awake (`lib/keepAwake.ts`) | Daily, 09:00 UTC, inside the 5-minute cron | One small request so the free Supabase project does not pause | Avoids a paused database |
| 9 | Hub calendar read-in (`lib/calendar.ts`) | On view: reads each person's iCal links | Show appointments next to Cal.com calls | One calendar view |
| 10 | Nightly database backup (GitHub Actions) | 07:43 UTC daily | pg_dump, encrypt, keep 30 days in R2 | Recovery. Workers cannot run pg_dump, so this stays on GitHub |
| 11 | Restore drill, CI | Manual / pull request | Test restore, run tests | Confidence |

### 2.2 Planned or in flight

| # | Automation | Trigger | Action | Value | Status |
| --- | --- | --- | --- | --- | --- |
| 12 | Email sync and rules layer | Scheduled read of hello@ every 1 to 5 minutes | Match mail to contacts, log on timeline, tag, flag "needs reply", "Looks like a lead" | Business mail handled in the hub | Planned. **Conflict, see section 7** |
| 13 | Kickoff auto-tick | Cal.com booking by a signed client | Tick "Book kickoff", show on Today | One less manual step | In the v3 hub plan (Q9). Check whether built |
| 14 | Invoice follow-ups | Follow-up date reached | Today card, optional reminder email via rule | Money collected on time | Planned (Phase 6 and the invoice addendum) |
| 15 | Intake forms (optional step) | Client submits a form step | Fill record fields, add a context note | Less typing at kickoff | Planned |
| 16 | RFP lead job | A Claude scheduled job | Adds RFP leads to **Macro** today | New work found without searching | Runs now. **Its target (Macro) closes after the import**, so it needs a new destination |
| 17 | Daily summary and brief | Daily, Claude from outside | Read the database or Drive after the import, write a brief | Start the day knowing what matters | Planned, after the import |
| 18 | Macro import | One time, near the end | Contacts, companies, 98 outreach entries, RFP entries into the production database | Macro closes | Planned (decision card first) |
| 19 | Claude connector (MCP) and optional auto summaries | On demand, later | Create leads and notes, summaries | No note typing | Later |
| 20 | Newsletter sign-up | Optional, later | Subscriber becomes a contact | Reach | Optional |

### 2.3 Gaps worth noticing (not in any plan yet)

| # | Gap | Why it matters |
| --- | --- | --- |
| G1 | **No way for an outside job to add a lead safely.** The only public intake is the website form route. The RFP job, and any scheduled Claude task, has no narrow, token-protected "add lead" door once Macro closes | Item 16 breaks at Macro close |
| G2 | **No alert when a scheduled job fails.** Failures go to Cloudflare logs only (`console.error`) | A silent stop in follow-up emails would go unseen |
| G3 | **Bounce and complaint handling from Resend.** Not found in the code read. Not verified in the database | A bad address keeps getting follow-ups. Should flip "do not contact" |

## 3. What Activepieces would cover, and what it would not

### 3.1 Free plan, as shown on its pricing page on 11 December 2026

Page retrieved by the page-reading tool on 11 December 2026 (stored copy dated 05:32 UTC). Check again at signup.

| Item | Free plan |
| --- | --- |
| Price | $0, no card |
| Usage | 1,000 credits a month, resets monthly. A flow run is 1 credit however many steps it has. AI steps cost more (the company's blog says 2, 10 or 20 credits by model tier) |
| Users | Up to 5 |
| Flows | Unlimited on the pricing page |
| Included | Flows, tables, MCP servers, agents, API access |
| Support | Community |
| Not on free | SSO, audit logs, custom roles (higher tiers) |
| Next tiers | Plus $20 a month (10,000 credits), Team $200 a month (50,000 credits) |
| Self-hosting | Free core (MIT licence), you pay for the server and its upkeep. Enterprise features sit under a separate licence |

**Conflicting sources, so treat the limits as unconfirmed until you see your own dashboard:** an older company blog (retrieved 17 November 2026) described a different free plan: 1,000 tasks, 2 active flows, 1 table, 1 MCP server, no AI agents. Another page says its security audit status is "in progress, not certified", while the pricing page says SOC 2 Type 2 is audited. Run history retention, execution time limits and the shortest schedule interval on free were not stated on any page read.

### 3.2 What it could do for us

- Receive webhooks and call other services without code (Cal.com, Gmail, Resend, Google Sheets and many more "pieces").
- Run schedules, and build small multi-step flows in a visual editor.
- Host a form, a table, and an MCP server so Claude could call a flow.

### 3.3 What it would not cover

- **High-frequency work.** Credit math for a free plan: a 5-minute schedule is about 8,640 runs a month, hourly is about 720, daily is about 30. Our five jobs on the 5-minute cron cannot move. Only low-volume jobs fit.
- **Anything that needs transactional safety in the database.** Our automations claim work inside Postgres functions so a retry never double sends (`automation_pull`, `automation_enqueue`, `automation_due`, the Resend idempotency keys). A flow calling those from outside would have to reproduce that care.
- **The nightly backup.** Needs pg_dump.
- **The "weekdays 9 to 5 Eastern" rule and per-contact do-not-contact checks.** These are in our database. Flows would call our code to respect them, which means our code stays.
- **Ownership of the logic.** The rules would sit in a third-party editor, outside Git, tests and the pull-request flow that the hub uses everywhere else.

### 3.4 Where it touches client data and secrets

| Touch point | What passes through | Risk |
| --- | --- | --- |
| Reading or writing the hub's database | Client names, emails, notes, messages, possibly trauma-adjacent project context | Needs the Supabase **service key**, which bypasses row security and reads everything. Storing it in a third party's connection store is the highest risk in this plan. A narrow alternative exists (section 4, option c) |
| Sending email | Recipient, subject, body | Needs the Resend key, or sends through Gmail with the owner's Google sign-in |
| Gmail pieces | Whole mailbox content, including client mail | A restricted Google scope held by a third party |
| Run history | Inputs and outputs of each run are stored by the cloud plan. How long was not stated | Client data kept in a place we do not control. Redaction options not verified |
| Cal.com, Documenso webhooks | Booking and signing data | Lower, but the same store |

The company lists a data processing agreement and sub-processor list "on request" and an EU cloud region (Frankfurt). Neither was reviewed. Legal should read the DPA before any client data goes through it. This is the Legal persona's job, not a conclusion made here.

## 4. Options

### Option (a): adopt Activepieces as a dependency

Move the automations into flows, with the hub as the data store.

| Question | Answer |
| --- | --- |
| Cost | $0 on free, but the free credits do not cover the existing 5-minute jobs. Plus at $20 a month gives 10,000 credits, still too few for 5-minute polling (about 8,640 runs for one job). Realistically the cron stays on Workers, so cost is $0 to $20 plus our time |
| Data handling and privacy | Weakest of the three. Service key or Gmail scope in a third party, client data in run history. Self-hosting fixes the location but adds a server |
| Maintenance | A second system with its own logins, upgrades, flow versions, and failure modes. If self-hosted, a server, database and updates, which Cloudflare Workers cannot host |
| Admin accessibility | The flow builder is a visual canvas. The owner's rule (6 December) is that the admin is not tuned for screen readers, so this is acceptable for the owner, but the assistant would not get an easy view either. The hub's own Automations screen already shows rules, templates and a run log in the hub's style |
| Owner build rule | **Fails.** It retires no app. It would add one. Contacts and pipeline would still sit in the hub, with logic split across two places |

### Option (b): build the missing capability ourselves (recommended)

Add the three gaps (section 2.3) to the existing Worker and Supabase stack.

| Question | Answer |
| --- | --- |
| Cost | $0 running cost. About 8 to 13 build hours (section 6) |
| Data handling and privacy | Best. Client data never leaves Cloudflare, Supabase and Resend, which are already in use and already listed |
| Maintenance | Same code, tests, pull requests and decision cards as the rest. The one extra surface is a small intake route |
| Admin accessibility | Lives in the hub's own screens. A failed-job notice can show on Today |
| Owner build rule | **Passes.** It replaces nothing new and adds no new app. It keeps the RFP job working after Macro closes |

### Option (c): hybrid, with a narrow wall

Use Activepieces only for low-volume jobs that touch no client data, calling the hub through one narrow webhook.

Examples: an RFP feed watcher that finds opportunities and posts a title, link and deadline to the hub's intake route (gap G1). No client names, no service key. The flow holds one revocable token that can only add a lead.

| Question | Answer |
| --- | --- |
| Cost | $0 on free (a daily or hourly schedule fits in 1,000 credits) |
| Data handling and privacy | Acceptable if the wall holds: only public RFP data in, one token out |
| Maintenance | Medium. One more login to keep, and a flow that can break without notice. The failure alert (G2) would need to cover it |
| Admin accessibility | Owner only. The assistant does not need to touch it |
| Owner build rule | **Weak.** It replaces nothing today. The RFP job is a Claude scheduled task that already works. A flow only wins if the owner wants the RFP search to run without Claude |

## 5. Side by side

| | (a) Adopt | (b) Build ourselves | (c) Hybrid |
| --- | --- | --- | --- |
| Running cost | $0 to $20 a month | $0 | $0 |
| Build hours | 15 to 30 (estimate) | 8 to 13 | 8 to 13 plus 3 to 5 |
| Client data outside our stack | Yes | No | No, if the wall holds |
| Secrets in a third party | Service key or Gmail scope | None | One narrow token |
| Fits the free plan's credits | No for 5-minute jobs | Not applicable | Yes (low volume) |
| Passes the build rule | No | Yes | Weak |
| New thing to maintain | A whole app | One route | One app, small |
| Manual work removed (owner priority) | Little more than (b): the gaps are the same, and the existing jobs stay on Workers anyway. Flows are easier to click together but need the service key or Gmail access to touch the hub | Covers M1 to M13 in section 7b, in order. Each runs next to the data, with the hub's own switches and run log | Same as (b) for the gaps, plus the RFP search without Claude. Little extra |

**Manual work, in short:** the owner dislikes manual steps, so this was weighed as well as cost and risk. Activepieces mainly adds a no-code way to connect outside tools. The manual steps found here (section 7b) are inside the hub's own data, so building them in the hub removes the same work with less risk. That is why (b) still comes out ahead.

## 6. What option (b) means in practice

Each item below is one small pull request into uat. Anything that changes the database gets a decision card first.

| # | Work | What it does | Est. hours | Migration |
| --- | --- | --- | --- | --- |
| B1 | **Lead intake for trusted jobs (fixes G1).** One staff-token route, for example `POST /api/intake/leads`. A revocable token the owner creates in Settings, hashed in the database, rate limited. Source field "RFP" or "Outbound". Uses the same dedupe and lifecycle code as the website route | 3 to 5 | Yes (token table) |
| B2 | **Job failure alert (fixes G2).** When a cron job fails or a run produces errors, flag it on Today and send one email to the owner, at most one a day per job | 2 to 3 | Maybe |
| B3 | **Resend bounce and complaint webhook (fixes G3).** Verify the signature, then mark the contact "do not contact" on a hard bounce or complaint, and log it. Only if not already handled: check first | 3 to 5 | Maybe |

Total: about 8 to 13 hours (estimate).

The RFP scheduled Claude job then posts to B1 instead of writing into Macro. This follows the owner's 2 December decision (RFP tracking by a scheduled Claude job, no portal screen) and removes the one dependency on Macro that would otherwise break at close.

## 7. Email direction (settled 11 December 2026)

The owner's 9 December 2026 direction toward Resend for email (no Workspace) is **superseded**. The owner settled it on 11 December 2026: **go with Workspace** (hello@ with the Gmail API, Resend for system mail only). This matches `docs/business-hub-plan.md` and `docs/phases/email-steps-and-rules-2026-12-08.md` (update of 9 December, web PR #232), so no plan file needs correcting.

For this plan it changes nothing: the email sync runs in our Worker every 1 to 5 minutes, which would not fit free Activepieces credits anyway. Activepieces is not needed for mail.

## Owner answer on other tools (11 December 2026)

The owner uses no automation tool besides Claude's own automations (scheduled Claude jobs). So Activepieces would retire nothing, and the recommendation in section 1 stands.

## 7b. Owner direction: plan more automations (11 December 2026)

The owner dislikes manual steps and wants more automation planned, using Claude's own automations and our own stack, not a new tool. This section lists the manual steps found in the plans and notes. It is a **candidate list for the owner to rank**. Nothing is approved or built. Hours are rough estimates. "Check" means I could not confirm from the code whether it already exists.

| # | Manual step today | Automation | Where it runs | Est. hours | Migration | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| M1 | Adding RFP leads by hand or into Macro | RFP job posts to the new lead intake route (B1) | Claude scheduled job, then hub route | 3 to 5 (this is B1) | Yes | Needed when Macro closes |
| M2 | Noticing a failed scheduled job | Failure alert on Today, one email a day per job (B2) | Worker | 2 to 3 | Maybe | |
| M3 | Cleaning bad addresses | Resend bounce and complaint sets do-not-contact (B3) | Worker | 3 to 5 | Maybe | Check if it exists |
| M4 | Ticking "Book kickoff" | Cal.com booking by a signed client ticks the step | Worker, existing webhook | 2 to 3 | No | Check (v3 plan Q9) |
| M5 | Marking an invoice Paid | A matching deposit in Ledgerline suggests "Mark paid"; owner confirms with one click | Worker plus read-only Ledgerline view | 4 to 6 | Yes | Planned. Stays a confirm, never automatic |
| M6 | Setting up a project after a deal is won | Moving a deal to Client creates the project from the step template, sends the welcome email draft, adds a Today task | Worker | 4 to 6 | Maybe | Check what the stage move already does. Sending stays a person's click |
| M7 | Writing the client weekly update | Draft the weekly note from steps done and files added; owner edits and sends | Worker draft, Claude optional | 4 to 6 | No | Uses the weekly updates route |
| M8 | Typing notes after calls | Claude connector writes "Summary by Claude" notes and adds leads | Claude connector (MCP), later | 12 to 20 | Decided later | Already in the email plan, layer 2 |
| M9 | Sorting business mail | Email rules layer: match to contact, tag, flag "needs reply", "Looks like a lead" | Worker, Gmail API | 8 to 14 | Yes | Already planned (email step 4) |
| M10 | Starting the day | Daily brief from the database or Drive, after the Macro import | Claude scheduled job | 3 to 5 | No | Planned |
| M11 | Checking that the backup restores | Monthly scheduled restore drill that reports pass or fail | GitHub Actions | 3 to 4 | No | Restore drill is manual only today |
| M12 | Checking that uat and prod databases match | A check that lists applied migrations in each and fails on a gap | GitHub Actions or script | 2 to 4 | No | Migration 0071 once had to be added to prod by hand |
| M13 | Chasing overdue client steps | Gentle reminder email when a client step has sat past a set number of days, using Settings > Follow-up timing | Worker, existing automations | 3 to 5 | Maybe | Check against existing reminders |

**Rules for every automation here:** nothing sends, deletes or changes a stage without a person's click unless the owner says so for that one item. One email per rule per contact. Do-not-contact is always respected. Each one gets an on and off switch and shows in the run log. Client wording follows the trauma-responsive, no-pressure rules.

**Suggested order if the owner agrees:** M1 to M3 first (they close real gaps), then M4 and M6 (they remove steps the owner does for every client), then M12 and M11 (they protect the data), then M5, M7, M13. M8 to M10 follow the email and Macro steps already planned.

**Open for the owner:** which of M1 to M13 to rank first, and any manual step missing from this list.

## 8. What would change the recommendation

Revisit toward (c) or (a) if any of these become true:

1. The owner wants to build or change automations **without a pull request**, and values that more than keeping logic in Git. Then a hybrid for non-client flows is reasonable.
2. A long list of third-party integrations appears (for example many social, ad or newsletter tools) and each would take more than a few hours to hand-build. Activepieces' piece library is its real strength.
3. The owner starts using another automation tool that Activepieces could replace. As of 11 December 2026 the owner uses none besides Claude automations.
4. The owner self-hosts something already (a server she is comfortable running). Then the location concern drops. Not the case today.
5. Legal reviews the data processing agreement and the privacy policy wording and is comfortable. Even then, keep client data out of it by default.
6. The free plan's limits, read from the real dashboard, are materially better than this page says (for example a free 1-minute schedule and no credit use for webhooks).

## 9. What was verified, and what was not

Verified (11 December 2026): the hub's schedule, jobs and routes, read from `trts-hub-service` on uat. The repo plans and the notes about the 8 and 9 December email decisions. The Activepieces pricing page figures in section 3.1 (stored copy dated 11 December 2026 05:32 UTC).

Not verified: whether migrations 0059 to 0075 are applied to a given database. Whether the kickoff auto-tick (item 13) and bounce handling (G3) already exist (the code read did not show them). Free-plan run history retention, schedule interval, execution time limits, credit treatment of webhook-triggered runs, and the data processing agreement. The two Activepieces pages that disagree (credits and unlimited flows versus tasks and 2 active flows). All hours and costs are estimates.

## 10. Sources

- Activepieces pricing: https://www.activepieces.com/pricing
- Activepieces blog, "Is Activepieces free" (retrieved 9 December 2026): https://www.activepieces.com/blog/is-activepieces-free-automation-plans-and-limits
- Activepieces blog, "We flipped the script on automation pricing" (retrieved 17 November 2026): https://www.activepieces.com/blog/automation-pricing
- Repo: `docs/business-hub-plan.md`, `docs/client-portal-plan.md` (addendum of 4 December 2026), `docs/phases/email-steps-and-rules-2026-12-08.md`; `trts-hub-service` uat code listed in section 2.
