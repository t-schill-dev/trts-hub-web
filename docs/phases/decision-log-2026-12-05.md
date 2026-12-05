# Decision log: open questions answered (5 December 2026)

These decisions were made by Claude on the owner's instruction on 5 December 2026, from the business plan and the owner's earlier answers. Any of them can be changed by saying so. Nothing here is built, no migration is applied, and nothing touches production. Every migration still gets a decision card, and every secret is still added by the owner, never pasted in chat.

**Sources read:** `docs/client-portal-plan.md` (sections 2.2, 2.3, 2.4, "Still to decide", "To do", "At launch", the order of work, the 4 December addenda), `docs/business-hub-plan.md`, `docs/client-lifecycle.md`, `docs/phases/crm-phases-2026-11-24.md`, and the three plans of 5 December: import and motion (on uat), marketing and reports (PR #175 branch), naming and hostnames (PR #174 branch). PR #173 changes no docs.

**Settled owner answers kept as they are:** email is optional on import; import columns follow the Macro fields, limited to what the portal shows; no client-side animation for now; hard cutover to `hub.` and `portal.`; two repositories (`trts-hub-web`, `trts-hub-service`); domain stays `traumaresponsive-trainingsolutions.com`; no data reset; both Supabase projects stay on the Free plan (D1).

## Decisions

### A. Import, Contacts and the Pipeline (import and motion plan, parts 2 and 3)

| # | Question | Decision | Reason | What it changes in the build |
| --- | --- | --- | --- | --- |
| A1 | RFPs: leave them in Macro or a sheet, import them as contacts tagged "RFP", or wait for an RFP screen? | The CSV tool does not take the RFPs pipeline. When the Macro import happens (order of work, step 5) the RFP entries arrive as organizations tagged "RFP" with no deal. No RFP screen for now. | Owner, 2 December 2026: "RFP tracker: not built in the portal for now. A Claude scheduled job keeps adding RFP leads to Macro. Those RFP entries come across in the Macro import." | No new screen. The step 5 mapping adds the "RFP" tag to that file. The import itself still writes real data and still needs its own decision card (see Needs the owner). |
| A2 | Fit and Channel: tags or real fields? | Tags, written as "Fit: Strong" and "Channel: Contact form". | Owner, 5 December 2026: columns are "limited to what the portal's screens show"; tags are already "shown and filterable". Real fields would need a migration and a Contacts column. | No migration. The tag prefixes "Fit: " and "Channel: " are fixed so filters, Today's few and the Source performance report can read them. |
| A3 | Does Add contact (one person) stay next to Import? | Yes. | Owner, 5 December 2026: "No 'Add lead' button. People go into Contacts instead." The plan recommends yes. | Add contact replaces Add lead and creates a contact with no deal. Import contacts sits beside it. Owner only for import. |
| A4 | Starting limits: 25 and 25, 8 cards per column, 21 quiet days. | Keep all four numbers. At the limit the stop stays gentle: one confirmation overrides it. | The plan's own defaults. They keep the board short, which is the owner's goal ("Do not let many open leads blow up the first two Pipeline columns"). | The four numbers live in one settings value so they can change without code. If storing it needs a migration, it gets its own decision card. |
| A5 | Quiet leads: move to Nurture, or a separate "Resting" column? | Nurture. No new column. | The 2 December stage list was approved with nine stages including Nurture, and the plan says "Nurture is also collapsed and counted". It is always the owner's click: stage changes stay a person's decision (business-hub-plan, section 8). | Today shows "N leads have been quiet for 3 weeks" with Move all to Nurture and a list to untick people. No migration. |
| A6 | Do you want Today's few? | Yes, as the last piece of the pipeline work. Up to 5 suggestions a day, ranked by the Fit tag first and then by oldest import, settable. One click adds a person to New. It never adds anyone on its own and skips anyone marked do not contact. | The plan calls it "the best fit for 'bring existing contacts in without bursting anything'". It stays under the 20 first-time sales emails a day from the Business Hub plan, section 4. | About 4 extra build hours. No migration expected. |

### B. Motion (import and motion plan, part 4)

| # | Question | Decision | Reason | What it changes in the build |
| --- | --- | --- | --- | --- |
| B1 | Which three ideas first? | After the motion foundation: (1) Pipeline cards that lift and settle, (2) the Import progress bar and "All done" end state, (3) Today items that slide away and an "all clear" moment. | These three serve the owner's asks directly (the Pipeline and the import) and are staff screens only. | Foundation first (4 to 6 hours, no migration), then 2 to 4 hours per screen, each checked by the owner on UAT. |
| B2 | Is any client-side motion unwanted, even the gentle kind? | No client-side motion at all for now, including the gentle kind. The rows marked "Client and staff" or "Both" (page fades, the bell count) become staff only. Home's progress ring and step ticks stay as they are today. | Owner, 5 December 2026: "no client-side animation for now". Clients work with a trauma-responsive practice. | The shared reduced-motion switch is still built, so any later client motion starts safe. |
| B3 | Should the "week in review" tally exist at all? | Not now. | The owner did not ask for it, and the plan says "no scores or rankings". The Reports plan already lists a one-page monthly summary for later. | Nothing built. Revisit with the monthly summary. |

### R. Reports and Marketing (marketing and reports plan)

| # | Question | Decision | Reason | What it changes in the build |
| --- | --- | --- | --- | --- |
| R1 | Which "more report options" in the first version? | The six base reports plus four extras: Revenue by month, Source performance, Quiet leads, Overdue and late. The rest wait: Approvals and change requests, Imports, Automation run log, Activity log, Client engagement, one-page PDF. | The plan says Reports should be early because it "helps with the import and the pipeline limits (Quiet leads, Source performance)". Revenue by month gives the accountant the Funnel numbers. Overdue and late shows who has the ball. The deferred ones expose logs or need more work. | 12 to 18 hours for the page and six reports, plus 2 to 3 each for the four extras. No migration. |
| R2 | Should the assistant see any report? | No downloads. Owner only for every report. The assistant keeps seeing the same lists on screen (Today, Pipeline, Contacts). | The plan: "Owner only, like the approval export". A CSV carries contact data out of the system, which is different from reading it on screen (decision S3). | The assistant gets a 403 on every report route, tested. Revisit if the assistant needs Quiet leads as a file. |
| R3 | Excel (`.xlsx`) as well as CSV? | CSV only. | The plan: "CSV opens in Excel"; `.xlsx` adds 4 to 6 hours for formatting and several sheets, which the owner did not ask for. | No spreadsheet library. The existing CSV writer and its formula guard are reused. |
| R4 | Marketing order: Stage A first, then Stage B after the proof? | Yes. Stage A (the accounts list, 4 to 6 hours, one migration) any time. Stage B (real connections) only after the platform proof and the owner's account answers. | The plan marks the platform rules as a "proof first item" because the research is from secondary sources. | Stage A is small and has no platform dependency. Stage B is not scheduled until the proof passes. |
| R5 | Should posting from the hub be planned? | No. Read-only, as the plan has it. Posting is revisited after Stage B works. | The plan: "No posting from the hub in this plan" because posting "adds the strictest permissions (Instagram publishing review)". A separate campaign skill already drafts posts. | Stage B reads accounts and numbers only. The owner connects; the assistant sees cards and numbers. |

### D. Names and addresses (naming and hostnames plan)

| # | Question | Decision | Reason | What it changes in the build |
| --- | --- | --- | --- | --- |
| D-N1 | One web Worker or two? | One Worker serving both `hub.` and `portal.`, with the API checking that a staff page is only served on `hub.` and a client page only on `portal.`. `/api/*` is attached to both. | The plan's own recommendation. One deploy keeps the cutover small, and the owner chose a hard cutover with no live client to protect. | Part of rename step 4 (4 to 6 hours). One new DNS record for `hub.`. |
| D-N2 | Webhooks (Cal.com, Documenso, Resend): stay on `portal.` or move to `hub.`? | Stay on `portal.`. | The plan allows either, so fewer changes wins: nothing to update in Documenso's settings. They point at `/api/...`, which both addresses serve. | No webhook setting changes. The e-sign comparison doc needs no edit for this. |

### E. Portal plan items still marked open

| # | Question | Decision | Reason | What it changes in the build |
| --- | --- | --- | --- | --- |
| E1 | D3: default review time per round. | 5 business days, changeable per deliverable. | The plan's recommendation. Business days are US Eastern, Monday to Friday, skipping US federal holidays (section 2.2). | Default value only. Tick D3 in the checklist. |
| E2 | D4: email sender and reply-to. | Sender `notifications@traumaresponsive-trainingsolutions.com`, reply-to the business address. | The plan's recommendation, and the domain stays as is. | Confirms the Phase 1 setting. No change. |
| E3 | D5: a "Client sign-in" link in the website footer? | Yes, footer only, never in the main menu. It points at `portal.`. | The plan's recommendation. Staff sign in at `hub.` and do not need a public link. | A website change made at launch (go-live is the owner's call). Nothing now. |
| E4 | D6: change-request threshold. | More than 2 hours of work, or anything that changes price or timeline, becomes a formal change request. | The plan's recommendation, and the portal already treats "Small" and "Change request" as separate kinds. | Sets the default wording and the check on the change-request screen. The Services Agreement wording is a separate owner item (see below). |
| E5 | C4: morning "Today" email. | On, weekdays only, to staff only, listing counts and links and no private notes. Built after launch. | The CRM plan recommends "On, weekdays only". Private notes are never sent out of the hub. | 2 to 3 hours, no migration. If the Claude daily brief (order of work, step 8) covers the same ground, build only one. |
| E6 | Messages channels (1b): who creates, renames or archives channels; what the assistant can do; can a client ever see one? | The owner creates, renames and archives channels. The assistant reads and writes messages in every channel. Channels are staff only; client messages stay separate as today. | Decisions S2 and S3: the assistant "writes only messages and comments". The plan recommends staff only. | The migration (a channels table, today's chat becomes "General") still needs its decision card. 6 to 10 hours. |
| E7 | 1d: how long Lost cards stay on the board. | Keep 30 days. | The current value is working and a change is a one-line migration. Nothing in the plan or the owner's answers asks for another number. | No change. |
| E8 | Pending invoices in Ledgerline: (a) count as "expected income"? (b) is hand entry fine for the first version? (c) should the portal push invoices later? | (a) Show them apart as "expected", never inside income until paid. (b) Yes, hand entry first. (c) Not planned now; revisit after hand entry has been used. | The addendum already says pending receivables "are not counted as income until paid". The books stay a separate app with a link only (2 December). | Design only. No work in this repo. The cash-basis treatment is an accountant question (see below). |
| E9 | Client-lifecycle: how many business days after the intake form the proposal goes out. | 3 business days. | The built price-estimator rule already sets "Send the proposal" due in 3 business days (business-hub-plan, section 8). One number for both paths. | Documentation only; the intake path uses the same due date. |
| E10 | Passkeys: when? | Wait until Supabase passkeys are out of beta, then add them next to the authenticator. | The plan's recommendation: "wait until it is out of beta". | Nothing now. About 4 to 6 hours later, no migration expected. |

## Needs the owner

These were not decided because they involve legal wording or consent, money, retention of client data, real or production data, or a fact about the business the plans do not give.

| Item | Why it is the owner's |
| --- | --- |
| **D2: how long to keep client uploads, deliverable links and records after a project closes.** The plan's suggestion (12 months, or sooner on request; business records as long as an accountant or lawyer advises) is left as a suggestion only. | Retention of client data is a legal and privacy matter. Phase 8 needs it before the pilot. The email module (paused) also uses D2 for stored message text. |
| **C6: newsletter privacy and consent wording**, and the privacy policy generally. | Legal wording and consent. The plan assigns it to Marketing with a check by Legal. |
| **Outreach opt-out line and mailing address wording** for first-time sales emails. | CAN-SPAM wording. The plan says "Legal to confirm the wording". |
| **Claude summaries and privacy-policy wording** before summaries are switched on. | The plan says "Legal confirms the privacy policy wording". Claude inside the hub is paused. |
| **Confidentiality agreement for the assistant**, including Books access, and the **Services Agreement** wording for change requests. | Contracts. The D6 number above is the portal's default only; the agreement must say the same thing, and the owner or a lawyer should check it. |
| **Cash-basis treatment of pending invoices** (E8 a). | A tax and bookkeeping question for the accountant. |
| **Macro import into production (step 5), including the RFP entries, and any import into the production database.** | It writes real data, so it gets its own decision card. |
| **Closing Macro, merging uat into main, go-live, switching the website forms off Formspree, creating the production Supabase project.** | They touch production or real data and are marked "Your decision" in the plan. |
| **Every database migration** in these plans (import 0061 and later, Marketing Stage A, channels, any settings table). | Each needs its own decision card before it is applied. |
| **C5: add-ons after the core ("phone alerts first").** | Phone alerts may need a paid service, and the plan has no costed basis for them. |
| **Anything paid:** Google Workspace (about $7 a month, Email is paused), Claude API use, Supabase Pro (decided against by D1), any new platform fee for Meta or LinkedIn access. | Spending money or adding paid services. Nothing decided in this log adds one. |
| **Which social accounts exist:** a Facebook Page (not only a profile), Instagram Business or Creator, a LinkedIn company page. | A fact about the business. The Marketing plan cannot size Stage B without it. |
| **Whether any real client or staff bookmark already uses the old combined address.** | The hard cutover assumes none. If one exists, the plan says a redirect would be needed. Also not verified: whether the owner has already done the repository and Worker rename steps. |
| **Meta and LinkedIn developer-app setup and the company-page approval form.** | The owner's accounts and secrets. The wait for approval is the platforms'. |

## Lines to add to the marketing plan once PR #175 merges

That file is not on uat yet, so it is not edited here. Under each open question in `docs/phases/marketing-accounts-and-reports-plan-2026-12-05.md`:

- Accounts you have: "Decided (see decision-log-2026-12-05.md): not decided, needs the owner (a fact about the business)."
- Stage A first, then B: "Decided (see decision-log-2026-12-05.md): yes, Stage B only after the proof (R4)."
- Posting: "Decided (see decision-log-2026-12-05.md): no, read-only; revisit after Stage B (R5)."
- Which more reports: "Decided (see decision-log-2026-12-05.md): Revenue by month, Source performance, Quiet leads, Overdue and late (R1)."
- Assistant and reports: "Decided (see decision-log-2026-12-05.md): owner only for downloads (R2)."
- `.xlsx`: "Decided (see decision-log-2026-12-05.md): CSV only (R3)."

## Build log, 5 December 2026 (decisions made while building, applied on UAT only)

| Ref | Decision made | Why |
| --- | --- | --- |
| N1 | Migration 0062: Add to pipeline (up to 500 a click, default New), the 25/25 limits with one "Add anyway" confirmation, 8 cards per column, quiet leads (21 days, owner unticks, Move to Nurture is always a click). The Pipeline "Add lead" button is gone; Add contact keeps the person in Contacts only unless "Also put them on the pipeline" is ticked. | Decisions A1 to A5. |
| N2 | Migration 0063 holds the Reports: the plan said "no migration", but a read-only database function and the activity-log row need one. Ten CSV reports, owner only, 10,000 rows, no private notes, formula guard. Reports moved from Planned to Finance in the menu. | R1 to R3. The function checks the owner itself. |
| N3 | Marketing Stage A, migration 0064: one table, one account per platform plus any number of Other, status always "not connected", no token column. Marketing moved from Planned to Sales in the menu. | R4: Stage B waits for the platform proof and the owner. |
| N4 | Motion: motion.css tokens, one reduced-motion switch, only transform and opacity. First three screens: Pipeline cards, Import progress (an honest estimate while the server works, with words), Today (slide-away list and an "All clear" line). No client view uses a motion class; a test checks it. | B1, B2. |
| N5 | Today's few, migration 0065: 5 a day in total (what was added from the list today is subtracted), Fit tag first (Strong, then Medium, then other Fit tags, then none), then oldest import. One click adds one person to New through the same limit check. | A6. |
| N6 | The production Supabase project (eakneqkmuvpicgnveldl) exists and is empty. Nothing was applied there. Migrations 0062 to 0065 are applied on UAT only and must be applied to production by the owner's decision. | Hard stop. |
