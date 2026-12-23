# trts-business-hub plan

Trauma Responsive Training Solutions LLC · 25 November 2026 · Agreed with the owner, not built yet.

> **Change of 2 December 2026 (owner, plan v3): the portal CRM is the one place.** Macro closes once its data is imported into the production database. The **order of work** in `docs/client-portal-plan.md` ("Order of work from 2 December 2026") replaces section 10 below. Owner answers of the same day:
>
> - **Name:** the app is renamed **trts-business-hub** (was trts-business-hub). Repos keep their current names until the rename step.
> - **Books:** a link from the hub to the Ledgerline platform only. Section 7 (summary page, numbers, handoff pass, shared client ID, paid status) is not planned. The assistant uses Ledgerline directly with their own login.
> - **Email (section 5):** later. If the integration needs Google Workspace, the move happens then.
> - **Update 8 December 2026 (owner): Email starts now.** Steps, the rules layer (no AI), the later Claude connector and internal chat are in `docs/phases/email-steps-and-rules-2026-12-08.md`. An inbox shell is built first; Workspace comes at step 2 of that file.
> - **Update 9 December 2026 (owner): Workspace saige@ confirmed** (Resend-only for business mail was compared and not chosen). Recommended folders (Clients, Needs reply, Unknown senders, Sent and Outbox, Trash) are in the same file.
> - **Update 11 December 2026 (owner): Workspace stays the email direction** (the 9 December idea of Resend instead of Workspace is superseded). The owner uses no automation tool besides Claude's own automations, and wants manual steps removed. Section 12 lists the automations to take on, all built in our own stack. Activepieces was assessed and is **not** added.
> - **Claude (section 9):** works from outside the hub. After all clients are imported, a summary and a daily brief read from the database or from Drive, whichever is easier. Claude inside the hub stays paused.
> - **RFP tracker:** a Claude scheduled job adds RFP leads to Macro for now; no portal screen.
> - **Macro import:** production data only, into the production database, towards the end.
> - **Website form and price estimator (section 8):** built, enabled at go-live only, so no website lead is lost in the move from Formspree.
>
> Sections 2 to 9 stay as the record of the 25 November decisions.

This file is the master plan for the whole business hub. It replaces the Business Hub Plan of 27 October 2026 and the Hub Suite Plan of 19 November 2026. Those were removed on 25 November 2026. The portal's own build details (phases, requirements, tests, checklist) stay in `docs/client-portal-plan.md`. Where the two files disagree about the hub's scope, this file wins.

## 1. Short answer

The business hub is the app that already exists: the CRM and client portal, working name trts-business-hub. No new shell goes on top of it. Ledgerline stays its own app with its own database, and it shows up in the hub as **Books**.

Four things are new:

1. **Email:** a full inbox in the hub for a Google Workspace saige@ mailbox, with templates and sending from the hub.
2. **Books:** a read-only summary page and transactions list in the hub. Settings, details and every edit open Ledgerline, which asks for the authenticator code.
3. **Claude:** it summarizes each email and portal conversation into the contact's notes, checks new mail for leads and suggests stage changes.
4. **More lead sources:** the website form, the price estimator and email. Cal.com bookings also tick the client's kickoff step.

Estimate: about 80 to 120 extra build hours. Running cost goes up by about $8 to $13 a month (Workspace about $7, Claude API about $1 to $5).

It retires Macro (already planned), handling business mail in Gmail by hand, the Gmail "Send as" workaround (that feature ends in January 2027), and typing notes up after conversations. All hours and costs are estimates.

## 2. Owner decisions (25 November 2026)

| # | Question | Decision |
| --- | --- | --- |
| Q1 | Email in the hub | Whole inbox: read, reply, forward, write new, with templates and sending from the hub |
| Q2 | Mailbox | Move saige@ to Google Workspace (about $7 a month) |
| Q3 | Books with the hub sign-in | Summary page and transactions list, read-only. Settings and all details need the authenticator code |
| Q4 | Second code for Books | The authenticator app code |
| Q5 | Assistant and Books | Full Books access (read and write) with their own Ledgerline login and authenticator. The assistant is responsible for taxes. The hub's admin sign-in, and its Books handoff, are owner-only |
| Q6 | Claude summaries | Saved straight into the contact's notes, labeled "Summary by Claude", editable |
| Q7 | Which conversations get summaries | Emails and portal messages with contacts. Team chat is left out |
| Q8 | Website form and price estimator | Both create leads (reverses the skip of 24 November) |
| Q9 | Client kickoff booking | The hub ticks the client's "Book kickoff" step automatically |
| Q10 | First-time sales emails | Sent from the hub, one at a time from saige@, with the outreach rules in section 4. No automatic sequences |

## 3. What's in the hub

| Menu entry (staff) | Job | Status | Retires |
| --- | --- | --- | --- |
| Today | What needs you today | Built. New: emails waiting for a reply, key Books numbers (owner only) | Macro home |
| Contacts (Leads, Clients, Past) | Every person and organization, with a timeline | Built. New: email threads and Claude summaries on the timeline | Macro contacts |
| Pipeline | Deals by stage | Built | Macro pipeline |
| **Email** | Inbox, templates, reply, write new, linked to contacts | Paused (2 December 2026) | Business Gmail by hand, "Send as" workaround |
| Messages | Team chat with the assistant, comments on records | Built | Macro messaging |
| Clients (delivery) | Portal admin: steps, files, approvals | Phases 1 to 3 built, 4 to 8 planned | Client Onboarding Hub sheet |
| Funnel | Sources by stage, tracked links | Built | Nothing yet (new insight) |
| **Calendar** | Booked calls from Cal.com, plus your own appointments read in from Google or iCloud (read-only). Later: send hub calls out to your calendar, then two-way sync | Decided 3 December 2026 (read in by iCal link); not built | Phone calendar checked by hand |
| **Books** | Link to Ledgerline only (owner, 2 December 2026) | New, small | Opening Ledgerline just to check numbers |
| **Claude** (settings page) | Turn automations on or off, see what Claude wrote | Paused (2 December 2026); Claude works from outside (digest, daily brief) | Typing notes by hand |
| Settings, Team and roles | Owner and assistant | Built | — |

Clients see none of this. They keep the portal screens (Home, Getting started, Your project, Messages, Files, Invoices).

## 4. Prospects and outreach

There is no separate Prospects screen. In the 19 November mockup, **Prospects** meant the people and organizations who hadn't signed yet, each with a stage, a fit rating and a next step. That is now the Leads tab plus the Pipeline board, and it's already built. **Outreach** meant writing short personal sales emails from your own address. It now lives inside Email.

Outreach rules:

- Write from a contact's record, or from a quiet deal on Today. Claude drafts it only if you ask, and you always press Send.
- At most 20 first-time sales emails a day.
- Every first-time sales email has an opt-out line and a mailing address. This is a CAN-SPAM requirement; Legal to confirm the wording.
- A "Do not contact" flag blocks all future sales email to that person.
- No automatic sequences.

## 5. Email

**Chosen: a Google Workspace saige@ mailbox that the hub keeps in sync.** It's the only approach where the hub and Gmail always show the same mail and nothing breaks if the hub is down.

| Approach | How it works | Cost a month | Build hours | Catch |
| --- | --- | --- | --- | --- |
| **1. Hub syncs a Google Workspace mailbox (chosen)** | The hub reads and writes the saige@ mailbox through Google's mail connection. Changes show within seconds both ways | About $7 | 25 to 35 | You move saige@ to Google (about 2 hours of your time) |
| 2. Hub syncs any standard mailbox (Zoho Mail, iCloud+, Fastmail) | A scheduled job checks the mailbox every 1 to 5 minutes using the standard mail protocol (IMAP) | About $1 to $5 | 35 to 50 | Slower, and more upkeep |
| 3. The hub is the mailbox | Resend receives saige@ mail and the hub stores it. Replies go out through Resend | $0 to $20 | 40 to 60 | Resend forbids cold sales email. If the hub is down, you can't read mail anywhere else |
| 4. Gmail shown inside the hub | Not possible: Gmail refuses to be shown inside another website | — | — | — |

Free Gmail is not an option for the connection. Google stops it every 7 days unless the app passes a paid security review.

**What the inbox covers:** Inbox, Sent, Archive, Drafts and labels, plus search, reply, forward and write new. Attachments open from Gmail and aren't copied into the hub. Each thread is linked to its contact. Spam and Trash stay in Gmail. Message text is stored in the hub's database so it can be searched, and kept under the same rule as decision D2.

**Templates:** a library in the hub with fields that fill themselves (first name, organization, deal stage, Cal.com link, signature). Starter templates: first contact, follow-up after a call, proposal sent, gentle check-in on a quiet deal, welcome to the portal. Claude can personalize a template from the contact's notes when asked. About 4 to 6 build hours, included in the estimate above.

**Fallback only, if Workspace is ever dropped:** Cloudflare (which already receives saige@) passes a copy of each incoming email to the hub and still forwards it to Gmail. The hub sends through Resend. This costs $0 and takes about 15 to 22 build hours. The gaps: mail sent from Gmail only shows in the hub if you Bcc a hub address, and cold sales emails can't go through Resend.

## 6. Sign-in

1. **Hub sign-in (owner, as now):** an email code plus an authenticator code, with a 15-minute session that renews while you're active.
2. **Books inside the hub (owner only):** the hub's server reads Ledgerline through a read-only database user that can see only the summary and transactions views. The browser never gets a Ledgerline key, and nothing can be changed this way.
3. **Settings, details or editing in Books (owner):** a button opens Ledgerline with a one-time sign-in pass from the hub (valid for 60 seconds, usable once). Ledgerline then asks for the authenticator code before it shows settings and details or allows any change.
4. **Ledgerline on its own:** keeps its own sign-in, with two-step sign-in added. That was planned before but isn't built yet.
5. **Assistant:** keeps the hub's staff role for Messages and the CRM (read-only plus messages, as built). For Books they sign in to Ledgerline directly, with their own login and authenticator, and get full read and write access. They don't use the hub's Books handoff. Every Books change is logged under the name of whoever made it.

About 10 to 16 build hours, including Ledgerline's two-step sign-in.

## 7. Books (Ledgerline)

Ledgerline stays a separate app with its own database, in its own Supabase account. The hub reads from it but never writes to it, and no data is copied over. Bank files, tax figures and the EIN stay in their own protected space.

| Piece | What it does | Build hours |
| --- | --- | --- |
| Books in the menu | Opens the read-only Books page, with an "Open in Books" button | 1 |
| Read-only views in Ledgerline | Summary (net profit this year, cash, next estimated tax, review queue count, income and expenses by month) and transactions, plus the read-only database user | 3 to 5 |
| Books page and Today numbers | Shows those views in the hub's look | 4 to 6 |
| Shared client ID | Ledgerline's customer payees store the hub's client ID, so income lines up with the right client | 2 to 3 |
| Paid status | When a matched income line comes in, the client's invoice in the hub can show "Paid" (the owner confirms it) | 3 to 5 |
| Assistant access | Members list with owner and assistant roles, and new access rules. Today every Ledgerline row belongs to one owner. One Ledgerline migration, which the owner approves first | 4 to 8 |
| Same look (optional) | Ledgerline takes the hub's colors and fonts (settles its design question D19) | 4 to 8 |

About 17 to 28 build hours without the look. The assistant will see bank files, tax figures and the EIN, so their confidentiality agreement should name Books explicitly (Legal to check).

## 8. Leads and automatic status updates

Which action moves a contact into each stage (Lead, Opportunity, Client, Past client) is in [client-lifecycle.md](client-lifecycle.md).

| Source | How the lead arrives | Status | Build hours |
| --- | --- | --- | --- |
| Cal.com booking | New contact (inbound) plus a deal moved to Call booked. Reschedules show too; a cancelled call with no other call booked moves the deal back to Contacted | Built, tested live 24 November; cancel rule 25 November | — |
| Website contact form | New lead (inbound) in New, with the message on its timeline and a spam check | Built (service #44), enabled at go-live only (2 December 2026) | — |
| Price estimator | New lead (inbound) in Qualified, because it is a custom proposal request, with "Send the proposal" due in 3 business days | Built (service #44 and #46), enabled at go-live only (2 December 2026) | — |
| Email to saige@ | Unknown sender: Claude marks "Looks like a lead", and you add it in one click | New, needs Email | 4 to 6 |
| LinkedIn | Tracked links on posts (built). LinkedIn's notification emails reach saige@ and Claude suggests the lead. Otherwise you add it by hand with source LinkedIn. LinkedIn doesn't let small apps read messages | Partly built | 2 to 3 |
| Newsletter sign-up | Subscriber becomes a contact | Optional, later | 10 to 15 |

Status updates the hub makes on its own:

- A lead books a call: the deal moves to Call booked. Built. A cancelled call with no other call booked moves it back to Contacted. Built.
- A signed client books their kickoff: the "Book kickoff" step is ticked and Today shows the call. New (Q9), 2 to 3 hours. Today a booking is matched to the client, but the step isn't ticked.
- A lead replies to an email: Claude suggests the next stage (for example Contacted after your first reply), and you accept it with one click. Stage changes always stay a person's decision.

## 9. Claude in the hub

**Stage 1: automations inside the hub (10 to 16 build hours, about $1 to $5 a month)**

- **Conversation summaries:** once an email thread or portal conversation with a contact has been quiet for an hour, Claude writes 3 to 5 lines into that contact's notes: what was asked, what was agreed, the open next step. They're labeled "Summary by Claude" and can be edited. Private notes are never sent to Claude.
- **Lead check** on new mail from unknown senders, with the reason in one line.
- **Stage suggestions** that you accept or ignore.
- **Drafts on request** from templates or from scratch.

Rules:

- Claude never sends an email, changes a stage or deletes anything on its own.
- Everything Claude writes is in the activity log, marked "by Claude".
- Each automation has its own on/off switch on the Claude settings page.
- Client messages may mention hard experiences. Anthropic's API terms say business data isn't used for training by default. Legal confirms the privacy policy wording before summaries are switched on.

**Stage 2, optional:** a claude.ai connector, read-only at first (12 to 20 build hours).

## 10. Order of work

**Replaced on 2 December 2026** by the order in `docs/client-portal-plan.md` ("Order of work from 2 December 2026 (plan v3)"). Kept below for the record.

Each step ends with a test on UAT and the owner's go-ahead, as now. Steps 2 to 6 can run alongside portal Phases 4 to 8, and the first real client's launch doesn't wait on them.

1. **Finish the CRM steps already planned** in `docs/client-portal-plan.md` ("CRM: next steps, in order", steps 1 to 8).
1b. **Calendar, read-in by iCal link** (owner decision, 3 December 2026; about 10 to 16 hours, estimate). The owner keeps phone appointments in iCal and syncs them with Google and iCloud. The hub subscribes to those calendars through their private iCal links, read-only, so no Google sign-in or Google app is needed. Shows Cal.com calls and these appointments on a Calendar page and in Today. Each person links their own calendar from Calendar, with a guided "Link my calendar" flow: the page starts empty, and the hub shows each step with the exact menu to open in Apple Calendar or Google, then a box to paste the iCal link, checks it, and shows the calendar's name. Nothing is hardcoded: calendar names come from each link, and each person can add any number of links and tick each calendar on or off. Each person sees only their own calendars. The iCal links are secrets: they are pasted into the hub, never into chat. Later: send hub calls out as an iCal link, and two-way sync last. Gate: phone appointments appear in the hub, and the hub never edits them.
2. **Workspace mailbox** (owner, about 2 hours, about $7 a month). Gate: mail to saige@ arrives in Workspace, and sending passes the domain mail checks.
3. **Email module (whole inbox, templates) plus outreach rules** (25 to 35 hours). Gate: a week of business mail handled in the hub instead of Gmail.
4. **Lead sources plus kickoff auto-tick** (15 to 23 hours). Gate: a test form, estimator and email each create the right lead.
5. **Claude stage 1** (10 to 16 hours, plus a Legal check on wording). Gate: a week of summaries is accurate enough that you stop writing notes by hand.
6. **Books and sign-in** (27 to 44 hours, including Ledgerline's two-step sign-in and the assistant's access). Gate: Books numbers match Ledgerline, the assistant signs in to Ledgerline with their own code, and settings, details and editing ask for the authenticator.
7. **Rename, then portal Phases 4 to 8 and launch**, as already planned.
8. **Macro import and Macro closed**, then optional extras: Claude connector (12 to 20 hours), newsletter (10 to 15 hours), shared look for Ledgerline (4 to 8 hours).

**New work in steps 2 to 6: about 80 to 120 build hours (estimate).**

## 12. Automations to take on (11 December 2026)

The owner dislikes manual steps and uses no automation tool besides Claude's own automations. This section is the list of automations the hub takes on. Every one is built in the existing Worker and Supabase stack, or runs as a Claude scheduled job. Hours are estimates. "Check" means it was not confirmed from the code whether it already exists. The owner ranks the order. Nothing here is built or approved yet. Anything that changes the database gets a decision card first, and nothing sends, deletes or changes a stage without a person's click unless the owner says so for that item.

**Decision: Activepieces is not added.** Its free plan gives 1,000 credits a month with one credit per flow run, so the hub's 5-minute jobs (about 8,600 runs a month) cannot move to it. It would retire no app, which breaks the build rule of 24 November. To work on hub data it needs the Supabase service key or Gmail access held by a third party. Revisit if the owner starts using another automation tool that it could replace, or wants to change automations without a pull request.

**What runs today** (all in the Worker, from `trts-hub-service`): the Cal.com booking webhook, the website and estimator lead route (on at go-live), rule-based follow-ups and the timing list (5-minute schedule), team message alerts, event emails and reminders, file expiry, the Documenso signature webhook, daily keep-awake, the iCal calendar read-in, and the nightly backup (GitHub Actions).

| # | Manual step today | Automation | Runs in | Est. hours | Migration |
| --- | --- | --- | --- | --- | --- |
| A1 | Adding RFP leads by hand, or into Macro | A token-protected lead intake route; the RFP Claude job posts to it. Needed before Macro closes | Worker route, Claude job | 3 to 5 | Yes (token table) |
| A2 | Noticing a failed scheduled job | Failure flag on Today and one email a day per job | Worker | 2 to 3 | Maybe |
| A3 | Cleaning bad addresses | Resend bounce and complaint webhook sets do-not-contact (check first) | Worker | 3 to 5 | Maybe |
| A4 | Ticking "Book kickoff" | A signed client's Cal.com booking ticks the step (v3 plan Q9, check) | Worker | 2 to 3 | No |
| A5 | Setting up a project after a deal is won | Moving a deal to Client creates the project from the step template, drafts the welcome email, adds a Today task (check what the stage move does now) | Worker | 4 to 6 | Maybe |
| A6 | Checking that the backup restores | Monthly scheduled restore check that reports pass or fail | GitHub Actions | 3 to 4 | No |
| A7 | Checking that uat and prod databases match | A check that lists applied migrations in each and flags a gap (0071 once missed prod) | GitHub Actions or script | 2 to 4 | No |
| A8 | Marking an invoice Paid | A matching Ledgerline deposit suggests "Mark paid"; the owner confirms | Worker, read-only Ledgerline view | 4 to 6 | Yes |
| A9 | Writing the client weekly update | Draft from steps done and files added; the owner edits and sends | Worker | 4 to 6 | No |
| A10 | Chasing overdue client steps | Gentle reminder after a set number of days, using Settings > Follow-up timing (check against existing reminders) | Worker | 3 to 5 | Maybe |
| A11 | Sorting business mail | Email rules layer (already planned, section 5 and `docs/phases/email-steps-and-rules-2026-12-08.md`) | Worker, Gmail API | 8 to 14 | Yes |
| A12 | Typing notes after calls | Claude connector writes "Summary by Claude" notes and adds leads (section 9, later) | Claude connector | 12 to 20 | Later |
| A13 | Starting the day | Daily brief from the database or Drive, after the Macro import | Claude scheduled job | 3 to 5 | No |

**Suggested order:** A1 to A3 close real gaps. A4 and A5 remove steps done for every client. A6 and A7 protect the data. A8 to A10 follow. A11 to A13 follow the email and Macro steps already planned. The work for A1 to A10 is about 30 to 45 hours.

**Owner to decide:** the order, any item to drop, and any manual step missing from this list.

### Status on 18 December 2026

- **Built and applied on prod (QA lacks only 0098):** cold outreach drafts with a pause switch, daily cap and opt-out line (section 4, Q10; migrations 0095 to 0098), the Claude connector with a switch and an owner-applied report (section 9), saved quick actions, the Tasks page, the new Today page with business health, steps and deliverables on the client page (0099 to 0107), and the owner's Approve button.
- **Automations:** A2, A4, A5, A9 and A10 built earlier (0089 to 0094); A1, A3, A6, A7, A8 and A11 to A13 not built.
- **Next:** promote `uat` to `main`; check the Books token on prod; decide whether Today's few stays on Today.

## 13. Sources

Business Hub Plan (27 October 2026) and Hub Suite Plan (19 November 2026), both superseded; `docs/client-portal-plan.md` and `docs/phases/crm-phases-2026-11-24.md`; the API's Cal.com webhook (migration 0015); Ledgerline's code on uat (no two-step sign-in, single-owner access rules). Google's 7-day limit for unreviewed apps and Resend's ban on cold email come from earlier project research and weren't re-checked on 25 November.
