# trts-business-hub: client portal plan (master)

**This file is the master plan for the client portal.** It moved here from the Google Doc "Client Portal Plan (Combined, November 2026)" on November 16, 2026, and that doc is no longer updated. On November 18, 2026 it moved from Drive into the web repo, together with the screen design, the architecture doc and the e-signing comparison.

**Source of truth:** the files in the trts-hub-web repo listed below. The Drive and Google Doc copies are no longer updated; never edit them. Read this file before any portal work, and change it in the same pull request as the decision, phase or checklist item it records. A change that only touches the API repo still updates these files, in a web pull request.

| What | Where |
| :---- | :---- |
| Business hub plan (the whole system: hub, email, Books link to Ledgerline, Claude, lead sources; decisions of 25 November 2026) | `docs/business-hub-plan.md` |
| This plan (scope, decisions, phases, requirements, tests, progress) | `docs/client-portal-plan.md` (this file) |
| Architecture and dependencies | `docs/architecture.md` |
| Phase plans | `docs/phases/` (Phase 2: `docs/phases/phase-2-plan-2026-11-12.md`, Phase 3: `docs/phases/phase-3-plan-2026-11-17.md`) |
| Screen design (one master, the look of the clickable mockup) | `DESIGN.md` |
| Product summary for design work | `PRODUCT.md` |
| E-signing comparison (Documenso vs PandaDoc) | `docs/esign-comparison.md` |
| Code | t-schill-dev/trts-hub-service (API) and t-schill-dev/trts-hub-web (web), feature branches into uat |

**Business hub:** since 25 November 2026 the portal and CRM are the business hub. `docs/business-hub-plan.md` sets the hub's scope (email, Books, Claude, lead sources) and wins on those; this file keeps the build details.

**Which one wins:** for how the system is built (services, routes, environments, config, data flow) `docs/architecture.md` is the reference; section 10 and the addendum "Architecture decision B" below are the original decisions. For scope, phases, requirements, tests and progress, this file wins. For screens and the visual system, `DESIGN.md` wins. When the architecture changes, update `docs/architecture.md` and add one line here.

**Progress:** see "Build progress checklist" near the end. Phase 3 is done (18 November 2026). Since 2 December 2026 the portal CRM is the one place for clients, leads and prospects, and Macro closes after its data is imported (owner decision, plan v3). The order of all remaining work is under "Order of work from 2 December 2026 (plan v3)" at the end of the checklist. Your own to-dos are in the same checklist, under "To do (portal)", "Still to decide" and "At launch".

---

Trauma Responsive Training Solutions LLC · November 11, 2026 · Draft for owner review.

**What this is:** one plan that merges the two research documents in Drive folder 03 Marketing / ideas and features:

- "Client Portal Plan (November 2026)": the owner-facing plan with your decisions, the LaunchBay, ShareFile and Moxo research, login control, and the agent brief.
- "client-portal-implementation-plan.md": an independent implementation plan with deeper security, testing and launch research.

Both originals stay in Drive unchanged. Where the two disagreed, this document says which way it went and why (section 3). From now on this file is the one to build from. Where this file and older portal plans differ, this file wins.

**How to read it:** sections 1 to 9 are for you (what the portal does and what it costs). Sections 10 to 18 are for the build (architecture, data, security, phases, tests). The appendices keep the research notes and every source.

**The 90% rule:** everything in the plan is something we are at least 90% sure works with this stack. Three technical items are marked **Proof first**: they are very likely to work, but each gets a small test in Phase 1 before anything is built on top of it, and each has a named fallback.

---

## 1. Short answer

Build one branded portal at portal.traumaresponsive-trainingsolutions.com, with one login per person and no password. Clients sign in with a 6-digit code sent to their email. Everything for one project lives in one place: the approved proposal, signed documents, invoice links, their own files, deliverables to review, comments, approvals and change requests.

- **Stack:** Vue 3 app and a separate API (two repos, decided November 12, see the addendum at the end), both on Cloudflare Workers, Supabase for login and data, Cloudflare R2 for files, Resend for emails. PandaDoc stays for signing, Cal.com for booking, Tally for intake.
- **How it works inside:** every onboarding and project item is a "step" of one of five types (upload request, external link, acknowledge, approval, info). The client always sees one clear next step. This idea comes from Moxo.
- **Running cost:** $0 a month while building and testing. Both Supabase projects (uat and production) stay on the Free plan, with our keep-awake job and backups taken by hand (section 13, decision D1). Everything else stays at $0 at your volume.
- **Direction change (24 November 2026):** the owner's sales work (contacts, pipeline, team messages with the assistant) is built inside this portal, replacing Macro. Section 2.4 has the decisions; the CRM phases are in `docs/phases/crm-phases-2026-11-24.md`.
- **Build:** about 135 to 190 hours with the separate API (option B), mostly written by Claude, in 8 phases plus one later phase. Plan on about 25 to 35 hours of your own time for decisions, reviews and UAT testing. The estimate is higher than the first plan's 90 to 140 hours because security tests, a backup restore drill and an accessibility check are now full steps rather than extras.
- **Most important rule:** the hard part is not the screens. It is keeping each client's data separate, controlling logins, protecting files and keeping approvals unchangeable. Those are built and tested first, before any client screens.

---

## 2. Your decisions

### 2.1 Decisions you made (November 11, 2026)

| Topic | Decision |
| :---- | :---- |
| Proposal | Not sent through the portal. Once the client approves it, you upload it to their portal as a read-only document. |
| Access | Clients get their invitation only after the proposal is approved. |
| Signing | Clients sign the Services Agreement in PandaDoc. You upload the signed PDF to the portal (about 1 minute). When PandaDoc Free's 5 documents for the month are used up, the agreement goes out from Documenso's free hosted plan instead (see the addendum "Backup signing provider"). |
| Files | Stored in Cloudflare R2. Deliverables for review are shared as links (for example Review 360 or a demo link). |
| Database cost | Supabase Free while building and testing, with a daily keep-awake job and a nightly backup. Production is a second Free project in the same repository; both stay on Free (D1, changed 5 December 2026). Backups and the restore drill are done by hand. |
| Login | 6-digit code by email. No passwords, and no sign-in links (corporate email scanners use them up). |
| People per client | Several people per client can sign in. One named approver approves deliverables and change requests. |
| Comments | One comment thread per deliverable and per review round, with Approve and Request changes. Pinned comments on slides stay in Review 360. |
| Where and code | Two new GitHub repos you create: trts-portal-web (Vue 3 app) and trts-portal-api (API on a Cloudflare Worker), decided November 12 (option B). At portal.traumaresponsive-trainingsolutions.com, reusing the existing Supabase project. |
| "Learning documents" | The client's own documents (their source material). |
| Money | Invoices show as a link plus a status. No payments inside the portal. |
| Login control | Done for security, because signed documents are stored. Limit how many people each client can have, count codes and sign-ins, never limit being signed in at the same time. |

### 2.2 Decisions made while merging (change any of these if you disagree)

The independent plan listed 12 open questions. Most can be answered from what you already decided, so I answered them rather than asking again.

| Question | Answer used in this plan | Why |
| :---- | :---- | :---- |
| What does the "login limit" limit? | The number of people a client can have with access (for example 3). Codes and sign-ins are counted and shown to you, but they do not lock anyone out, apart from the cap of 10 code requests a day. | This is what you asked for: "how many logins to give out" plus "how many codes were used", not a cap on sign-ins. Blocking a client mid-project for signing in too often would cause stress and support work. |
| Does the counter reset? | Seat limit: no reset, it is a fixed number you change by hand. Code and sign-in counts: shown for this month and last month. Code cap: resets daily. | Simple and predictable. |
| Can you override the limit? | Yes. You raise the number on the client page at any time; the change is logged. | Matches section 12 of the first plan. |
| Can one email belong to two clients? | No. One email address belongs to one client. If it ever happens, you invite a second address. | Keeps the access rules simple and safe. Can be relaxed later without rebuilding. |
| Exactly one approver? | Exactly one active approver per project at a time. You can switch it to another client contact (for example when the approver is away); every switch is logged. | Your "one named approver" decision plus ShareFile's delegation idea. |
| Download log: "started" or "fully downloaded"? | The portal logs when it hands out the download link (who, which document, when). It cannot prove the whole file arrived, and the screen says "downloaded" only in that sense. | Proving a complete download needs paid tooling. A logged, named, 5-minute link is the honest record. |
| Business days and time zone | US Eastern time, Monday to Friday, skipping US federal holidays. | Matches your Cal.com window (1 to 4 pm Eastern). |
| Separate test environment | A second, free Supabase project for UAT with test data only. Real client data never goes into UAT. | Supabase Free allows two projects. The existing project tr-training-solutions becomes production. |
| Where the server code runs | DECIDED Nov 12 (option B): two repos. The browser talks only to our API (trts-portal-api, Cloudflare Worker at /api). Only the API reaches the database, and database rules still apply per person. No Supabase Edge Functions. | Client data: two locks on every request and the database is not reachable from the internet. Same domain, so no cross-site setup. About 25 to 35 more build hours. |
| Accepted file types | PDF, Word, PowerPoint, Excel, plain text, CSV, common images, MP3/WAV/M4A audio, MP4/MOV video, SCORM or other ZIP packages. No programs or scripts. | eLearning work needs media and course packages. Without virus scanning, the list is kept to known types and checked by file content, not only the name. |
| Large files | Up to 1 GB per file. Bigger than that: share a link. Large uploads are tested on a phone in Phase 4; if they are unreliable, the pilot starts at 250 MB and the screen says so. | Keeps your 1 GB goal but tests it before promising it. |
| Frontend framework | DECIDED Nov 12: Vue 3 (latest stable) with TypeScript, Vite, Vue Router and Pinia. Versions pinned on the day the repo is created. | Owner switched from Angular to Vue on November 12 (familiar and lighter; same security, because the API and database decide access). Never preview versions. |
| Backup location | An encrypted nightly database copy saved to a separate private R2 bucket, kept 30 days. A restore is rehearsed before launch. | Stays free, separate from the live data, and the restore is actually tested. |

### 2.3 Still yours to decide (none of these block the start)

| # | Question | Needed by | Recommendation |
| :---- | :---- | :---- | :---- |
| D1 | DECIDED Nov 11, CHANGED 5 December 2026: both Supabase projects (uat and production) stay on the Free plan. There is no move to Pro before the first real client. Free has no automatic backups to rely on, so backups and the restore drill are done by hand (`scripts/manual-export.sh`, the nightly job, `docs/phases/rename-and-second-project-steps.md`). | Phase 8 (launch) | Decided: stay on Free. Reasons and the gaps this leaves are in section 13. |
| D2 | How long to keep things after a project closes? | Phase 8 | Client uploads and deliverable links: 12 months after close, or deleted sooner on request. Signed agreements, approvals, change requests and invoice records: kept as long as your accountant or lawyer advises for business records. |
| D3 | Default review time per round | Phase 5 | 5 business days, changeable per deliverable. |
| D4 | Email sender and reply-to | Phase 1 | Sender [notifications@traumaresponsive-trainingsolutions.com](mailto:notifications@traumaresponsive-trainingsolutions.com), reply-to your business address. |
| D5 | Show a "Client sign-in" link in the website footer? | Phase 8 | Yes, footer only, never in the main menu. |
| D18 | CLOSED 24 November 2026: neither Playful nor Soft modern. The look of the clickable mockup ships (navy sidebar, serif titles, flat cards). The variant switch is removed. | Phase 3 UAT | `DESIGN.md` regenerated from the shipped code on 24 November 2026. |
| D6 | Change-request threshold | Phase 6 | More than 2 hours of work, or anything that changes price or timeline, becomes a formal change request. |

---

### 2.4 Decisions made 24 November 2026 (CRM inside the portal)

The owner decided that the sales CRM is part of this same system, not a separate app. Read the rest of this plan with these decisions:

| # | Decision | Effect on this plan |
| :---- | :---- | :---- |
| S1 | The CRM is built inside this portal, one system, one database. It replaces Macro for contacts, pipeline and team messages. | Section 11 (new tables), section 12.7 (matrix), section 15 (CRM phases) |
| S2 | Three roles only: owner, assistant, client. The approver is a flag on a client, not a role. | `admins` becomes `staff` with a role (section 11.1); matrix simplified to three columns (section 12.7) |
| S3 | The assistant reads everything the owner reads, and writes only messages and comments. Private notes are owner-only. | Section 12.7 |
| S4 | The CRM starts after the portal's first real client is live (decision C1). | Section 15 |
| S5 | One design master for the app, `DESIGN.md`, and one product summary, `PRODUCT.md`, both merged 24 November 2026. | Repo root |
| S6 | The app is named **trts-business-hub** (working short name in links: `trts-hub`). The client-facing screens keep the name "Client portal" for clients, unless the owner decides otherwise. | Repo names and interface text (checklist, "Rename") |

The full CRM plan, with its build phases, costs and open decisions (C1 to C7), is in `docs/phases/crm-phases-2026-11-24.md`.

## 3. How the two plans were merged

| Topic | First plan | Independent plan | Combined plan |
| :---- | :---- | :---- | :---- |
| Overall approach | Owner-facing, features borrowed from LaunchBay, ShareFile, Sydnee, Moxo | Security-first engineering plan with official docs | Both. Your features and decisions stay; the security, testing and launch detail is added. |
| Supabase plan | Free plus keep-awake and own backup | Pro required for production | Both projects stay on Free (D1, changed 5 December 2026). Backups and restore drills are done by hand. |
| Server code | API inside the Cloudflare Worker | Supabase Edge Functions | Cloudflare Worker (one deploy, R2 keys stay at Cloudflare). |
| Login limit | Limit on number of people per client | Treated as an open question about sign-in caps | Limit on people, plus visible counts (section 2.2). |
| Code cap of 10 a day | In the app | Must be enforced server-side | Enforced server-side through Supabase's email hook (Proof first, section 12.2). |
| 30-minute sign-out | In the app | In the app plus server-side | App sign-out plus short sessions; Supabase's built-in inactivity timeout is not available on Free, so the app and cookie enforce it (section 12.5). |
| File types | Broad list | Narrow list, check file content | Your eLearning list, checked by file content, no programs or scripts. |
| 1 GB files | Promised | Test before promising | Promised after a Phase 4 test, with a 250 MB fallback. |
| Phases | 6 phases, 90 to 140 hours | 9 phases, no hours | 8 phases plus a later one, about 110 to 155 hours, each with a UAT exit test. |
| Testing | Two test clients, placeholder check | Full test lists and launch gates | Full test lists (section 16) plus the placeholder check. |
| Research notes | LaunchBay, ShareFile, Moxo (Appendices A, B) | Angular, Supabase, R2, OWASP (official docs) | All kept (Appendices A to C). |

---

## 4. What we borrowed, and how we made it ours

| Platform | Feature worth borrowing | Our version |
| :---- | :---- | :---- |
| LaunchBay | Clear stages; the client sees exactly what they are responsible for; internal tasks hidden | Phase strip plus one calm "Your next step" card. Your internal notes live in a table clients can never read. |
| LaunchBay | Deliverable proofing with versions | Numbered review rounds ("Round 1 of 2 included"), with Approve or Request changes. |
| LaunchBay | A requests tab clients can use anytime | The Requirements tab, with statuses the client can see. |
| ShareFile | Structured document requests with due dates | "Upload your documents" lists each item: Still needed or Received, optional due date. |
| ShareFile | Signing tasks move from open to completed; signed copy cannot change | Agreement step shows "Ready to sign", then "Signed", with the PDF under Signed documents (read-only). |
| ShareFile | Each person only sees their own portal | Enforced by the database itself, tested with two test clients. |
| Sydnee | Passwordless sign-in, one hub, best mobile layout | Email code sign-in; bottom tab bar and collapsible phases on phones. |
| Moxo | Every step is a typed action, saved as templates | One "steps" table with five types; templates are saved step lists. |
| Moxo | Sign-off gates, change requests, decisions box, weekly update | Module sign-off gates, CR-1/CR-2 change requests, "Decisions needed from you", optional "This week" note. |
| Moxo | Audit of what the approver saw | Each approval stores the exact link and round shown. |
| Kitchen | Approved items clearly marked | "Approved on [date] by [name]" label. |
| ChurnZero | Engagement health score | Only a simple "waiting on" and "last sign-in" view for you. No scores. |
| SuperOkay | Approve button on the document | Approve sits next to each deliverable link. |
| Dock, Assembly | Preview what the client sees | "View as client" read-only preview (later phase). |

**What makes it ours:** trauma-responsive design. Predictable layout, plain language, one clear next step, no countdown timers or red alarm colors, gentle reminders the client can turn off, a visible "Saige replies within 3 business days", and WCAG 2.2 AA accessibility. The portal itself shows clients how you design learning.

---

## 5. How the client lifecycle works

> **Decided 25 November 2026:** contacts are sorted as Lead, Opportunity, Client and Past client, by what has happened, not by who reached out first (source holds inbound or outbound). Stages, entry actions and the system changes it needs are in [client-lifecycle.md](client-lifecycle.md).

### Before the portal (no change)

Inquiry, discovery call, intake form (Tally) and proposal stay as they are in the Client Onboarding Process doc.

### Step 0: proposal approved, so you invite the client

In the admin console, the **Add client** wizard:

1. Organization name.
2. Project name and the step template (default onboarding steps).
3. Contacts (name, email, role) and the one named approver. The wizard shows the client's people limit (default 3).
4. Upload the approved proposal PDF (read-only for the client).
5. Paste the signing link (PandaDoc, or Documenso once PandaDoc's 5 a month are used), the deposit invoice link and your Cal.com link.
6. Review the onboarding steps.
7. **Send invitation.** You can save a draft and send later.

Each contact gets a welcome email: "Your project space is ready. Go to portal.traumaresponsive-trainingsolutions.com, enter this email address, and we'll send you a 6-digit code." The email uses Moxo's kickoff headings: what happens next, who to contact, how quickly you reply, and "the portal is the place for files, approvals and questions".

### Onboarding phase (client view)

A progress strip with one next step at a time. Each step is a row in the steps table:

| # | Step | Step type | Who it's for | Done when |
| :---- | :---- | :---- | :---- | :---- |
| 1 | Welcome (how the portal works, who to contact, response time) | Info | Client team | Always shown, nothing to do |
| 2 | Your proposal (view or download) | Info | Client team | Always shown |
| 3 | Services Agreement | External link (PandaDoc, or Documenso as backup) | Signer | You upload the signed PDF and mark it done; it appears under Signed documents |
| 4 | Deposit invoice (25%) | External link (invoice) | Client team | You set the status to Paid |
| 5 | Upload your documents (their source material, listed item by item; each item shows accepted file types and/or a link field) | Upload request | Client team | Every listed item shows Received |
| 6 | Course material review | Info (admin reviews; client sees status) | Client team | You review the material and mark it done; the client sees "Saige is reviewing" and then Done. Clients can comment on requests; they cannot approve |
| 7 | Book your kickoff | External link (Cal.com) | Client team | You mark it done after the call is booked |

**Optional step 5b, intake form (added 4 December 2026):** a short form step (Form step type) that you can add to a project's steps from the step templates. It is never on by default. Details in the addendum "Automations, intake forms and invoice list" at the end of this plan.

The screen always says whether an action happens outside the portal (PandaDoc, invoice, Cal.com) or inside it. When all steps are done, you move the project to the Project phase.

### Project phase (client view)

- **Overview:** phase strip, "Your next step", "Decisions needed from you" (open approvals and change requests with reply-by dates), and who has the ball ("Waiting on you" or "Saige is working on it").
- **Modules:** in order. Each module ends with an Approval step (sign-off gate). The next module shows "Starts after approval" until then. Each module has its own invoice link and status.
- **Deliverables:** you post a link (Review 360, demo link) or a file. The client sees the round ("Round 1 of 2 included", later "Extra round"), the due date, and one comment thread for that round. Everyone on the client team can comment. Only the named approver sees **Approve** and **Request changes**. After a decision, the round is frozen and kept as "Earlier round" (read-only). You decide when a new round opens.
- **Requirements:** "Add a requirement" (text plus files or links, optional module). You mark each one New, Small, In scope, Change request or Done. A change request gets a number (CR-1, CR-2), your impact note (extra time and price) and an Approve button for the named approver. Work is only treated as authorized once the approver approves.
- **Project conversation:** one general thread for questions that don't belong to a deliverable.
- **This week (optional):** a short note you post: summary, progress, next milestone, decisions needed. You write it; it is never generated.
- **Files:** three folders: *From you* (client uploads), *From Saige*, and *Signed documents* (read-only, only you can add).
- **Invoices:** each invoice as label, amount, module, link and status (75% split across modules).
- **Notifications:** a bell in the portal and one email per event (section 8).

---

## 6. Client experience rules

### 6.1 Navigation

Updated 24 November 2026 to match the Layout section of DESIGN.md (one design master). DESIGN.md no longer has numbered sections or a decisions table: it was regenerated from the shipped code on 24 November 2026, and the design decisions that still bind are written into it as rules.

- **Sidebar (768 px and wider):** Home, Getting started, Your project, Requests, Messages, Files, Invoices. Bottom group: Updates, Help and contact, Your account.
- **Getting started** stays in the menu after onboarding, marked "Complete", so the menu never moves.
- **Phones (narrower than 768 px):** a bottom tab bar with five labelled tabs: Home, Project, Messages, Files, More. "More" opens the other items. Groups and modules fold open and closed with counts ("2 of 3 done").
- New items go in the bottom group, never between existing items.
- **Staff menu (owner and assistant, desktop):** Today, Pipeline, Contacts, Clients, Messages, Funnel, Settings. Phones: Today, Pipeline, Contacts, Clients, More (Messages and the rest sit under More). The whole menu is built and every item is always shown; Settings partly and Preview client view still open a "Not built yet" page. The client menu above is unchanged.

**Names used elsewhere in this plan:** "Overview" is now **Home**, "Onboarding" is **Getting started**, "Project" is **Your project**, the "Requirements tab" is **Requests**, and "Notifications" (the bell) is **Updates**. Requirement IDs (R16, R19, R23 and so on) keep their old wording; the screens use the new names.

### 6.2 Trauma-responsive design and accessibility (these are test criteria, not decoration)

- Predictable layout; navigation never moves.
- Plain-language labels; every action says what happens next.
- No countdown timers or urgency cues. Success is calm green or neutral with a checkmark and text, never red. Errors say what to do next.
- Status always written in words, not color alone.
- "Saige replies within 3 business days" visible.
- No surprise pop-ups for routine tasks. Destructive actions are confirmed and say whether they can be undone.
- Form entries are kept after an error.
- Upload limits and accepted file types shown before choosing a file.
- **Comments on a step (decided 2026-11-18, owner):** each step can have one comment thread, shared by the client team and you. It is off by default; you turn it on per step. When off, the client does not see the thread. Comments are kept when the thread is turned off. Comments replace email about a step. Each new comment sends one notification email without the comment text (notification emails are not built yet). Comments are append-only: no edit or delete. Per-item comments on document requests can come later. Database change: migration 0008_step_comments.sql (run in the Supabase SQL Editor before the API PR is merged).
- **Each request says what is accepted (added 2026-11-18, owner):** every upload item shows its accepted file types (for example, "PDF only" for a handbook, or "PDF, Word or slides") and the size limit, before the client picks a file. Some items accept a **link as text** instead of a file (for example, a current course link or a shared folder), entered in a text field. Items can accept a file, a link, or both. The item's accepted inputs are set by you when you create the request, and the same rules apply to the later upload work in Phase 4 (file type and size checked on the server, not only in the browser).
- First sign-in starts with zero unread notifications, without marking real tasks as done.
- WCAG 2.2 AA: headings, labels, contrast, visible focus, target size, error identification, status messages announced to screen readers, full keyboard use.
- Automated accessibility checks during the build, then a manual keyboard and screen-reader review. Automated checks alone don't prove WCAG conformance.

### 6.3 Mistakes other portals made that we avoid (from LaunchBay's 7-portal test)

| Seen in | Problem | Our rule |
| :---- | :---- | :---- |
| Assembly | Stages in scrambled order; internal tasks visible to the client with "Mark as done" | Stages always in order; internal items in a separate table clients cannot read |
| SuiteDash | Flat list, first step buried 7th, 20 notifications on first login, forced password | Grouped by phase, only the current phase open, zero unread at first sign-in, no passwords |
| Sydnee | "All caught up!" while 23 tasks waited; empty form task | The next-step card is calculated from real open steps and tested with open, half-done and finished projects |
| LaunchBay | Success message shown in red | Success never red |
| Rocketlane | "Congratulations on choosing !" with a blank name | Every email and screen tested with real and empty values; no placeholder text before launch |

---

## 7. Admin console (your view)

Same email code sign-in, plus an authenticator app code (two-step sign-in), because the admin sees all clients. The owner and the assistant (staff) use the same sign-in. The assistant sees the same screens read-only: no buttons that change anything. Internal team messages are on their own screen and never appear in the client views.

- **All clients:** stage, waiting on (client, approver or you), last client sign-in, open items, overdue items, next milestone. Whoever has waited longest is at the top; items 3 business days overdue jump to the top. (Built: the Clients list puts clients with late items first by default, most late first, and keeps the list order for ties; it can be switched back to the list order.)
- **Client page:** project phase and modules; people, approver and people limit; codes and sign-ins this month and last month; invitations and remove access; documents and read-only flags; deliverables and rounds; requirements and change requests; invoice links and statuses; private notes; weekly note; activity, sign-in and download logs.
- **Add client wizard:** section 5, step 0.
- **Default step templates:** edit the standard onboarding list once; each new client starts with a copy.
- **Actions:** send or resend invitation, remove person, change approver, raise people limit, upload document (folder and read-only), post deliverable, start next round, set invoice status, move phase, close project.
- **Sensitive actions** (raise the people limit, change approver, remove person) ask for your authenticator code again.
- **View as client (later phase):** a read-only preview with a clear "Previewing as client" banner. It never signs in as the client, and each preview is logged.

---

## 8. Notifications

| Event | Who gets an email |
| :---- | :---- |
| Invitation | Each new contact |
| You post a deliverable or a new round | Client team |
| You upload a file or signed document, or change an invoice | Client team |
| You publish a "This week" note | Client team |
| You post a comment on a step (comments on) | Client team |
| Client uploads, comments, adds a requirement, approves or requests changes | You |
| Client posts a comment on a step (comments on) | You |
| Client completes a step | You |
| Due in 2 days | The person the step is for, one gentle reminder (they can turn reminders off) |
| 3 business days overdue | No email to the client; the item moves to the top of your admin list |

Rules: one email per event, from your domain via Resend. The email says what happened and links to the portal; comment text is never copied into emails. Each event has an ID so a retry never sends the same email twice. Internal status changes that clients don't need to know about send nothing.


### Reminders: how they are invoked (added 5 December 2026)

Reminders are the one email that no person triggers, so this is how they run. It uses the scheduler that already exists: the Worker has a Cloudflare cron every 5 minutes (`wrangler.jsonc` "triggers"), and its `scheduled()` handler in `src/index.ts` already runs the team-message alert and the file-expiry sweep. Reminders become a third job in that handler, `runReminders`. No new service, queue or tool.

**Each run (every 5 minutes):**
1. `runReminders` asks the database one question through a function, `due_reminders(now)`: which reminders are due right now?
2. The database answers only inside the **send window: 9:00 to 17:00 US Eastern, Monday to Friday** (R32 business days). Outside it the answer is empty, so nobody is emailed at night or on a weekend.
3. For each due reminder the database writes a row into a `reminders_sent` table in the same step, with a unique key on kind, target, person and due date. That row is the guarantee that a reminder goes out **once**, even if two runs overlap or a retry happens. The row id is also the Resend idempotency key.
4. The Worker sends the email through Resend. If the send fails, the row is marked failed and the next run tries again (up to 3 tries), then it stops and shows on the owner's list instead of repeating.
5. Every reminder is written to the activity log.

**Who is skipped:** a person with `reminders_on` off (the setting on Your account), an inactive person, an archived or closed project, and anything already done or decided.

**What a reminder says:** what is waiting, since when, and one button to the portal. No comment text and no countdown wording ("no pressure" rule). One reminder per item, never a series.

**Which steps and items get one (you choose per step):** a step or deliverable only sends a reminder if it is switched on for that step. Reminders are off by default for a new step and on for the list below, so nothing is sent that you did not choose. The switch is a field on the step template and on each step (days before due, empty means no reminder), set when you add or edit the step.

| Item | Who is reminded | When | Default |
| --- | --- | --- | --- |
| Onboarding step with a due date (agreement, deposit, documents, kickoff booking) | The person the step is for | 2 days before due | On |
| Round waiting for review (5 business days) | The named approver only | 2 days before the review date | On |
| A client action with a due date (Requests, Phase 6) | The person it is assigned to | 2 days before due | On |
| Optional survey step | The person the step is for | None | Off |
| Invoice follow-up date (Phase 6) | You, on Today, not by email to the client | On the date | On |
| 3 business days overdue | Nobody by email. The item moves to the top of your admin list | | Always |

**Testing a reminder without waiting:** the function takes the time as a parameter (the same clock override the rest of the system uses), so tests run "two days before due" instantly. A staff-only "Send me a test reminder" is not planned.

**Build rule (owner, 5 December 2026):** the reminders are built in **Phase 7** on this design, and the Phase 7 exit test fails if any row marked On above does not send. Each earlier phase that adds a due date (5 rounds, 6 actions and invoices) must store its due date in a form `due_reminders` can read, so nothing needs reworking later. Claude is responsible for building them and for listing any row not yet wired in the phase hand-over, so none is forgotten.

---

## 9. Login control and security (plain version)

Why: the portal holds signed agreements and client documents.

- **People limit per client:** each client has a number of people allowed (for example 3). The database refuses one more active person, so a mistake in the screens can't get around it. You can raise it any time (logged).
- **Invite only:** only invited emails can get a code. Anyone else sees the same neutral message: "If this email has access, a code is on its way." The portal never reveals who is a client.
- **No limit on being signed in at the same time.** A code goes only to that person's own inbox.
- **Codes:** expire quickly, work once, one per minute per email (Supabase), and at most 10 requests a day per person (ours, enforced on the server).
- **Our own sign-in log:** every code requested and every sign-in, with person, date and time. You see counts per person and per client and the last sign-in. Codes and session tokens are never stored in the log.
- **Remove access instantly:** "Remove person" turns them off in the database. Every data request and every file link checks that flag, so access ends on their next click even if they are signed in. Their sessions are also signed out.
- **Signed documents:** read-only for clients; every download is logged; download links expire after 5 minutes.
- **Sign out after 30 minutes of inactivity.**
- **Admin:** authenticator app code required for everything in the admin console.
- **Admin backup and recovery (planned, section 12.6a):** one-time recovery codes that reset the authenticator; not built yet.
- **Later (optional):** email the person when they sign in from a new device.

---

## 10. Architecture (build section)

```
Client or admin browser
   |
   v
Cloudflare Worker  (portal.traumaresponsive-trainingsolutions.com)
   |-- serves the Vue app (static files)
   |-- small API: code requests, file links, emails, admin-only actions
   |        |                         |                    |
   v        v                         v                    v
Supabase Auth            Supabase Postgres          Cloudflare R2       Resend
email code + admin TOTP  row-level security,        private bucket,     sign-in codes (SMTP
                         steps, audit, logs          5-minute links      or email hook) and
                                                                         notifications
External links only: PandaDoc (signing), Cal.com (booking), Review 360 and demo links
```

### 10.1 Trust boundaries

1. The Vue app is untrusted. IDs, roles and organization choices sent from the browser are never believed; the database and the Worker check them.
2. The API is the first data boundary (option B, see addendum); row-level security in Postgres stays as the second.
3. The Supabase service key, R2 keys and Resend key live only as Worker secrets. Never in the Vue app, never in Git.
4. Every Worker endpoint checks who is calling and whether they are allowed before using a secret.
5. R2 is private. Files are reached only through 5-minute links handed out after a membership check.
6. External links are stored as data, checked to be https, and shown with their destination.

### 10.2 Components

| Part | Tool | Notes |
| :---- | :---- | :---- |
| App | Vue 3 (latest stable) with TypeScript, Vite, Vue Router (lazy-loaded routes) and Pinia; forms checked with a schema validator | Admin code loads only for admins. Route guards are for convenience only; the database decides access. |
| Hosting and API | Cloudflare Workers (static assets plus API in one Worker) | Free tier: 100,000 requests a day. Auto-deploy like the two websites. |
| Login | Supabase Auth: email code (shouldCreateUser false), TOTP for admin | Custom SMTP through Resend is required; Supabase's built-in email only sends 2 an hour and only to team addresses. |
| Data | Supabase Postgres with row-level security | Helper functions in a private schema; tests in CI. |
| Files | Cloudflare R2 private bucket | 10 GB free, no download fees, payment method on file. |
| Email | Resend | Free: 3,000 a month, 100 a day. Domain records (SPF, DKIM, DMARC) at Cloudflare. |
| Backup and keep-awake | GitHub Actions, nightly | Encrypted database copy to a separate private R2 bucket (30 days); a small daily query so Free doesn't pause. |

### 10.3 Environments

- **Local:** developer machine with test data.
- **UAT:** second free Supabase project with test data only, Worker preview URL from the uat branch.
- **Production:** existing Supabase project tr-training-solutions, Worker on the portal subdomain from main.
- Each environment has its own secrets. Database changes are migrations in the repo, applied to UAT first, then to production together with the matching app release.

### 10.4 Repository

Two repos (option B, see addendum): trts-portal-web gets src/; trts-portal-api gets worker/ (as the API) and supabase/. Main is protected; uat cannot be deleted.

```
trts-client-portal/
  src/app/
    core/        (auth, Supabase client, API client, guards)
    shared/      (design system components)
    features/    auth, overview, onboarding, projects, deliverables,
                 requirements, files, invoices, notifications, admin
  worker/        (Cloudflare Worker API: code requests, file links, email, admin)
  supabase/
    migrations/
    tests/       (row-level security tests)
    seed/        (test data for local and UAT only)
  docs/          architecture, decisions, runbooks (backup restore, remove access)
  .github/workflows/  (tests, nightly backup, keep-awake)
```

### 10.5 Git flow (your rule)

feature/topic-name → pull request into uat → UAT preview → you test and approve → uat into main. Never a feature straight into main.

### 10.6 Existing work

The October Supabase project is reused. New tables are added next to the old ones. Old tables, the old "portal" function and the Sheets welcome page are removed only with your OK. Old branches and PRs stay as reference.

---

## 11. Data model

UUID keys, created_at and updated_at on every table, foreign keys, check constraints for allowed values, indexes on organization, project, status and due date. Workflow state lives in normal columns, not loose JSON.

### 11.1 Identity and access

| Table | Purpose | Key fields |
| :---- | :---- | :---- |
| organizations | One client | name, status, people_limit |
| people | Client contacts | auth_user_id, organization_id, email (unique), display_name, role, active, reminders_on |
| staff | Owner and assistant (internal accounts) | auth_user_id, role (owner or assistant), active |
| sign_in_log | Codes requested and sign-ins | person_id, organization_id, event (code_requested, code_refused_cap, signed_in, signed_out_idle), created_at, safe request ID |

The approver is stored on the project (approver_person_id), not as a flag people can set on themselves. Roles and active status come only from these tables, never from editable user metadata.

### 11.2 Projects and steps

| Table | Purpose | Key fields |
| :---- | :---- | :---- |
| projects | One engagement | organization_id, name, phase (onboarding, project, closed), approver_person_id, included_rounds (default 2) |
| modules | Project modules | project_id, name, sort_order, status |
| step_templates | Saved step lists | name, stage, active |
| step_template_items | Steps in a template | template_id, type, for_whom, title, body, sort_order, default link |
| steps | The action queue | project_id, module_id (optional), type, for_whom, title, body, link, sort_order, due_at, status, completed_by, completed_at |
| upload_request_items | Items asked for in an upload step | step_id, label, due_at, status (still_needed, received), document_id |

Step types: upload_request, external_link, acknowledge, approval, info. For whom: client_team, approver, owner. Statuses are a fixed list checked by the database. "Your next step" = the first open step in order that is for this person.

### 11.3 Documents, deliverables, decisions

| Table | Purpose | Key fields |
| :---- | :---- | :---- |
| documents | File in R2 or a link | organization_id, project_id, folder (from_client, from_owner, signed), display_name, r2_key or url, size, type, read_only, uploaded_by, status (pending, ready) |
| deliverables | Something to review | module_id, title, status |
| deliverable_rounds | One review round | deliverable_id, round_no, link, due_at, extra_round, frozen |
| comments | Thread messages | round_id or project_id (general thread), author, body |
| decisions | Approvals (append-only) | round_id or requirement_id, approver_person_id, decision (approve, request_changes), note, link_shown, round_no, created_at |

One decision per round (unique rule). A new round gets its own thread; earlier rounds stay readable and cannot be changed.

### 11.4 Requirements, invoices, communication

| Table | Purpose | Key fields |
| :---- | :---- | :---- |
| requirements | Client requests | project_id, module_id, submitted_by, description, status (new, small, in_scope, change_request, done), cr_number, impact_note |
| requirement_attachments | Files or links | requirement_id, document_id or url |
| invoices | Invoice references only | project_id, module_id, label, amount, status (draft, sent, paid), url |
| notifications | In-app bell | person_id, event, title, link, read_at, event_key (unique, prevents duplicates) |
| weekly_updates | Optional "This week" note | project_id, summary, progress, next_milestone, decisions_needed, published_at |

### 11.5 Private and audit

| Table | Purpose | Key fields |
| :---- | :---- | :---- |
| private_notes | Your notes (no client access at all) | organization_id, project_id, body |
| activity_log | Everything that changes (append-only) | organization_id, actor, event, target, created_at, safe details |
| download_log | Every file link handed out | document_id, person_id, organization_id, created_at |
| code_request_counter | Daily code cap | person_id, day, count |

Clients can never change or delete decisions or log rows. If you correct something, a new log row records the correction; history is never rewritten.

---

## 12. Security implementation

### 12.1 Invite-only sign-in

1. You add a person; the Worker creates them in Supabase Auth (admin call) and sends the invitation.
2. The client enters their email. The screen always shows the same neutral message.
3. The app asks Supabase for a code with shouldCreateUser false, so unknown emails are never registered.
4. The code email goes out through Resend (section 12.2).
5. The client types the 6-digit code; Supabase checks it (single use, short expiry). No home-made code system.
6. The sign-in is logged once (not on every background token refresh).
7. Row-level security checks on every request that the person is active and belongs to the organization.

### 12.2 Code cap of 10 a day — Proof first

Because the browser can ask Supabase for a code directly, the cap has to sit on the server. Plan: Supabase's **Send Email hook** points to the Worker. For each code, the Worker checks the person is invited and active, adds one to today's counter, writes the sign-in log row, and sends the code through Resend. At 10, it sends nothing and logs "code_refused_cap"; the screen still shows the neutral message.

Proof in Phase 1: confirm the hook covers sign-in codes, how it behaves on errors, and that the counter can't be raced. **Fallback:** Supabase's own limits (one code per minute per email, project-wide hourly cap) plus logging of code requests from the app; the 10-a-day rule then becomes a warning on your client page instead of a hard block.

### 12.3 Sign-in logging — Proof first

Plan: Supabase's **Custom Access Token hook** (a database function) logs a sign-in only when the method is a new code sign-in, not a token refresh, and refuses a token if the person is inactive. Proof in Phase 1 confirms the exact input fields and error behavior. **Fallback:** the app calls a logging function right after a successful code check, and row-level security still blocks inactive people.

### 12.4 People limit

A database trigger refuses to insert or reactivate a person when the organization already has people_limit active people. It locks the organization row first, so two invitations sent at the same moment can't both slip through. Only admins can change people_limit, and each change is logged.

### 12.5 Remove access and 30-minute sign-out

- **Remove:** set active to false. Every row-level security rule and every Worker endpoint checks it live, so access ends on the next request. The Worker also signs out the person's sessions through the Supabase admin API. Logged.
- **Restore (added 2026-11-17, PR #23 / #12):** "Restore access" sets the same person row back to active. Same row, so the email stays theirs and the history stays intact. Refused if the client is closed, the person is already active, or the people limit is full. Asks for the authenticator code.
- **Archive a client (added 2026-11-17, PR #24 / #13):** archiving sets archived_at on the client. Archived clients are hidden from the list until "Show archived clients" is ticked. Archiving does not change sign-in; use Remove access for that. Restore brings it back. No authenticator code (reversible).
- **Permanent delete: not built.** Sign-in and activity logs are append-only and reference the person, so a hard delete needs a decision first (see the note in section 12.9).

**Client lifecycle (how the admin should use these):**
1. Add client: the email must be unused. The portal refuses an email already on any record, even a removed one.
2. Stop access, keep the record: Remove access on the person. Use this for paused or ended work, or a client who wants access off.
3. Undo: Restore access on the same person. Do not add a second record with the same email.
4. Hide a client from the list: Archive. Nothing is deleted.
5. Deletion request from a client: remove access first so access stops at once, then decide with the owner whether to erase. Erasure needs the logs rule settled first.
6. Never delete sign-in accounts or rows by hand in the Supabase dashboard. Changes go through the portal or a reviewed migration.
- **30 minutes idle:** the app signs out and clears its data after 30 minutes without real interaction (clicks, typing, navigation; background checks don't count). Access tokens are kept short (for example 15 minutes), so an abandoned token stops working soon after.
- **Server enforcement — Proof first:** Supabase's built-in session inactivity timeout (30 minutes) is not available on the Free plan, which both projects use (D1). The 30 minutes are enforced by the app and by the API's own sliding cookie. Tested with an idle tab, a sleeping phone and a refresh after the deadline.

### 12.6 Admin two-step sign-in

Staff = an active row in staff (role owner or assistant) plus a verified authenticator code (Supabase "aal2" level). Every staff rule in the database and every staff Worker endpoint requires both. Owner-only actions (invites, access, settings, deletes) also check the owner role. A client can never make themselves staff.

### 12.6a Admin backup sign-in and recovery (planned 4 December 2026, not built)

**Why:** an admin signs in with an emailed code plus an authenticator app (TOTP, section 12.6). Today, losing the phone locks the admin out. The only way back is a manual change in the Supabase dashboard. The owner is the only owner, so this is a real lockout risk, and the fix must not weaken the second step.

**How sign-in works now (checked in the service code):** the person gets an email code, which gives a normal (aal1) session. Admin routes then need `aal2`, which only Supabase gives after a correct TOTP code (`requireAal2`, `src/middleware.ts`). Enrolment is `POST /admin/mfa/enroll`, and it refuses with `already_enrolled` if a confirmed factor exists. Nothing in the portal can remove or replace a factor, and the portal cannot create `aal2` itself. Any recovery path therefore has to either remove the old factor so the person can enrol a new one, or use a second real factor.

| Option | What it is | Takeover risk | Hours | Migration |
| :---- | :---- | :---- | :---- | :---- |
| A. One-time recovery codes | 8 single-use codes shown once at setup. Entering one (after the emailed code) removes the old authenticator and forces a new setup in the same visit. | Low. Attacker needs the inbox and a code that was stored offline. | 9-14 | Yes (one table, plus new log event names) |
| B. Second authenticator (device or passwords app) | Admin enrols a second TOTP factor while signed in. Either one gives `aal2`. | Low. Same strength as today. | 5-7 with the Security tab | No (Supabase allows several factors; code that reads "the" factor must handle a list) |
| C. Passkey or security key as second factor | Supabase passkeys have been in beta since May 2026. Wait for stable. | Low, and phishing-resistant. | 4-6 once stable | Probably not |
| D. Owner re-enrolment by email link with a waiting period | Link to the owner address, 48 h wait, notice sent. | **Highest.** The email inbox is already the first factor. A link to that same inbox would let anyone who owns the inbox skip the authenticator, so it turns two steps into one. The notice also goes to the same inbox. | 10-16 | Yes |

**Recommendation (updated 4 December 2026, owner): build a Security tab in Settings, in this order.** First B (add and switch authenticators), then A (recovery codes), then C (passkey) when Supabase passkeys are stable. D is not recommended: it removes the second step for anyone who controls the inbox. Why this order: the owner wants to move from the phone app to a passwords app (Apple Passwords, 1Password, Bitwarden and similar, which can make the same TOTP codes), and the QR code is only shown once at setup, so there must be a way to add a new authenticator later. A is still the safety net for the day every authenticator is gone.

**Security tab (Settings, staff only; needs the current `aal2` session for every change)**
1. **Authenticators list:** each registered authenticator with a name the admin gives it ("Phone app", "Passwords app"), date added and last used.
2. **Add an authenticator:** shows a new QR code and the text secret (once, with a "Copy secret" button), asks for a correct 6-digit code to confirm. Either authenticator then signs in. Names the passwords-app option on screen.
3. **Remove an authenticator:** allowed only if at least one other confirmed authenticator remains, so the admin can never remove their last way in by accident. Logged.
4. **Switching:** add the new one, sign out and back in with it once as a check, then remove the old one.
5. **Recovery codes:** make or replace the 8 codes (section below).
6. **Later:** a passkey row when available.
Needs from the service: list, add (enrol with a name), confirm and remove calls; `getVerifiedTotpFactor` becomes a list and the sign-in step accepts any confirmed factor (`already_enrolled` is only refused for the first set-up). Size: B about 5-7 h, no migration. A about 9-14 h, one migration. Total about 14-21 h.

**How A works**
1. At authenticator setup, after the first correct code, the portal shows 8 recovery codes once (also "Copy" and "Print"), and asks the admin to confirm they saved them. They are never shown again. "Make new codes" (needs a current `aal2` session) voids all old codes and shows a fresh set.
2. If the authenticator is lost: sign in with the emailed code as usual, choose "I can't use my authenticator", enter one recovery code.
3. The server checks the code, marks it used, **deletes every authenticator factor for that admin** through the Supabase admin API, ends all other sessions, and sends a notice email to the admin address. The admin goes straight to the normal authenticator setup (which already exists) and gets a fresh set of codes. The recovery code never grants admin access by itself; only a newly confirmed authenticator does.
4. Codes are stored only as keyed hashes (HMAC with a server secret), never in plain text. Wrong guesses: 5 in 15 minutes locks recovery for that admin for 15 minutes. Every code use, failure, lock and regeneration goes in the sign-in log. Codes and secrets never appear in logs.

**Assistant (second staff role):** the owner can "Reset authenticator" for the assistant in Settings. It needs the owner's `aal2`, deletes the assistant's factor, logs it, and emails the assistant. The assistant cannot reset the owner, and cannot reset themself. The assistant gets their own recovery codes the same way.

**If the owner loses the authenticator AND all codes (last resort, no code needed):** the owner proves identity to themself in the Supabase dashboard (Authentication, Users, the owner's user, delete the authenticator factor). This is written into the runbook and tested once. It is deliberately manual: no portal screen can do it, so a hacker cannot reach it. Keep the Supabase login itself protected by its own 2-step.

**Security risks and how the design handles them**
- Someone with the inbox only: cannot use recovery without a code. Same as today.
- Codes stolen from where they are kept: attacker still needs the inbox. Owner should store them offline (printed, or a password manager), not in the same email account.
- Guessing: codes carry about 50 bits each, are single use, and recovery locks after 5 failures.
- A client or the assistant becoming owner: recovery only exists for rows in `admins`, owner-only reset checks the owner role, and clients have no route to it.
- Silent takeover: the notice email and the log entry go out on every use, and all other sessions end, so a real owner notices at once.
- Test mode (`TEST_MODE`) stays local only and does not touch recovery.

**Migration:** one new table, for example `portal.admin_recovery_codes` (admin id, code hash, created at, used at), no access for browser roles (API service key only, like the other portal tables), plus any new sign-in log event names. This needs the owner's approval before it is applied, as with every migration.

**Build steps (when approved):** (1) migration, (2) service: generate, hash, verify, rate limit, factor removal, notice email with copy in `src/emails/*.copy.ts`, contract entries, (3) web: codes screen at setup, "I can't use my authenticator" screen, "Make new codes", Settings reset for the assistant, (4) tests: wrong code, reused code, lock, assistant cannot reset owner, old codes void after regeneration, sessions end, (5) runbook for the last resort plus one real dry run on UAT.

**Owner questions (answer before any build):**
1. Decided 4 December 2026: Security tab first (B), then recovery codes (A). Still open: confirm the order.
2. How many codes, and are 8 right?
3. Should the portal email a notice to a second address (for example a personal one) as well as the admin address?
4. Should the assistant be able to see only their own codes, with the owner able to reset them (as above)?
5. Where do you keep offline copies (printed, password manager)? The screen wording will name it.
6. Build when: before the first real client, or at Phase 8 with go-live?

---

### 12.7 Who can do what (row-level security matrix)

| Item | Client (approver is a flag on the client) | Owner | Assistant |
| :---- | :---- | :---- | :---- |
| Organization, contacts, deals, pipeline | Own organization, limited fields | Full | Read only |
| Project and steps (phase, modules, next step) | Own project; complete own client steps; approver also approves | Full | Read only |
| Client documents and files | Read own organization; upload where requested | Full | Read only; each download logged |
| Signed documents | Read only | Upload and manage | Read only; each download logged |
| Deliverable comments and rounds | Comment on current round; approver decides | Full; may record a decision for the approver, logged as such | Read only |
| Approve or request changes | Approver only, current round of own project | Records on the approver's behalf, logged | No |
| Requests and change requests | Submit; approver approves change requests | Triage and update | Read only |
| Invoices | Read own organization | Manage | Read only |
| Private notes | No access | Full (only the owner sees them) | No access |
| Team messages and comments on records | No access | Read and write | Read and write |
| Invites, people limit, access, approver, settings, deletes | No | Full; authenticator asked again for risky actions | No |
| Logs (sign-in, activity, downloads) | No access | Read | Read |

Default is deny. Each table is tested for read, insert, update and delete, for both allowed and refused cases.

### 12.8 File controls (R2)

- Private bucket; no public URLs; object keys are random IDs under org/project paths, never the client's file name.
- Upload: create a "pending" document row, check type and size, hand out a 5-minute upload link, then confirm the stored size and type and mark it "ready".
- Download: check membership and active status, log it, hand out a 5-minute download link.
- File type checked by extension, declared type and the file's first bytes. Programs and scripts refused.
- Full signed links, keys and tokens never appear in logs.
- A link can't be cancelled once handed out; 5 minutes keeps that window small.
- No virus scanning (out of scope). You open client files the way you do today, and the accepted type list stays narrow.

### 12.9 Logging rules

Log: person, organization, event, time, result, a safe request ID. Never log: codes, access or refresh tokens, signed file links, file contents.

**Append-only (2026-11-17):** the sign-in log and activity log refuse updates and deletes (database triggers), and they reference people. So a permanent delete of a person or client is blocked as the schema stands. Erasing a client's data on request needs a decision from the owner first: keep the logs with the person's identity removed, or change the log rules for erasure. Until then, use Remove access and Archive.

---

## 13. Costs

| Item | Building and UAT | Production (recommended) | Notes |
| :---- | :---- | :---- | :---- |
| Supabase | $0 (Free), both projects | not planned | Free pauses after 7 idle days (our daily job prevents it) and has no automatic backups (our nightly job and the manual export cover it). Pro would add daily backups, no pausing and the server inactivity timeout; we are not moving to it (D1). |
| Cloudflare Workers | $0 | $0 | Free tier |
| Cloudflare R2 | $0 | $0, then $0.015 per GB over 10 GB | Payment method required even on free |
| Resend | $0 | $0 | 3,000 emails a month, 100 a day |
| GitHub Actions | $0 | $0 | Nightly jobs fit free minutes |
| PandaDoc Free | $0 | $0 | 5 documents a month, 2 signers each. Backup: Documenso Cloud Free, $0, 5 more documents a month |
| Cal.com, domain | already have | already have | Subdomain is free |
| **Total** | **$0** | **about $25 a month** (or $0 if you stay on Free, with the limits above) | Recheck all prices before launch |

**Why both projects stay on Free (D1, changed 5 December 2026):** the owner decided that neither project moves to Pro. That leaves three gaps we cover ourselves: no automatic backups (the nightly encrypted dump and the manual export, plus a restore drill done by hand before the first real client), the pause risk (the daily keep-awake job), and no server-side inactivity timeout (the app and cookie enforce the 30 minutes).

Cost controls: files in R2, not Supabase Storage; only file details in the database; no constant polling; one email per event; monthly usage check; spending alerts on where the provider offers them.

---

## 14. Not in this plan (less than 90% sure, or later)

- Texting and phone calls (not part of the CRM).
- Signing inside the portal (needs a lawyer's OK first). If wanted later, the preferred route is Documenso Cloud Teams at $40 a month (see `docs/esign-comparison.md`).
- Automatic PandaDoc status sync (needs PandaDoc's paid API).
- Comments pinned to a spot on a slide or video (Review 360 does this).
- Payments in the portal.
- Sign in with Google or Microsoft.
- Daily summary emails.
- Live chat (creates an expectation of instant replies).
- Virus scanning.
- AI agents, branching workflows, sub-flows (from Moxo).
- Native mobile apps.
- In-house LMS (BACKLOG item 5).
- Later, nice to have: email on sign-in from a new device, announcement banner on the Overview, calendar or Kanban views, project reporting.

---

## 15. Build phases

Each phase ends with a demo on UAT and your go or stop. Inside each phase the order is always: database change, access rules and their tests, API endpoints, Vue data services, screens, logs and notifications, UAT test, merge only after your OK. Security is never "added later".

| Phase | What you get | Exit test (you approve) | Build hours |
| :---- | :---- | :---- | :---- |
| 0. Setup | You create the repo (main, uat), Resend account and domain records, R2 bucket, second Supabase project for UAT, portal subdomain. Claude gives step-by-step help. Decisions D4 confirmed. | Everything connected | 1 to 2 hours of your time |
| 1. Secure foundation | Vue app shell with your brand; invite-only email code sign-in; neutral message; admin authenticator code; the three Proof-first tests; sign-in log; people limit; remove access; 30-minute sign-out; first tables with two-client access tests; nightly backup and keep-awake | Unknown email gets nothing, removed person is locked out, two test clients can't see each other | 20 to 28 |
| 2. Admin core | All clients list, client page, Add client wizard, invitations, approver, people limit and sign-in counts, private notes, step templates | You add a test client end to end | 15 to 20 |
| 3. Steps and onboarding | Steps engine, Overview with next step and decisions box, proposal, agreement link and signed PDF, deposit invoice, itemized document requests, acknowledgement, Cal.com, welcome step | A test client completes onboarding, tested with real and empty values | 15 to 22 |
| 4. Files and audit | R2 uploads and downloads with 5-minute links, file type checks, 1 GB phone test, three folders, read-only signed docs, download and activity logs | Cross-client file access refused; logs correct | 10 to 15 |
| 4b. Automations screen (added 4 December 2026) | One staff screen to see, switch on or off, edit and add automations (rule: trigger, optional wait, action), editable email templates, run log; follow-up emails after a discovery call or proposal; review-request email after a project closes. See the addendum below | A test rule fires on a test contact, the email arrives from the template, and the run log shows it; switching it off stops it | 20 to 30 |
| 4c. Optional intake forms (added 4 December 2026) | Optional form step in onboarding; the answers fill the client or contact record and a context note. See the addendum below | A test client fills a form and the note and fields appear on the record | 8 to 12 |
| 5. Project and approvals | Modules and sign-off gates, deliverables, rounds, comments, Approve or Request changes, frozen rounds, extra round, project conversation | A full review cycle with changes requested and a second round | 20 to 28 |
| 6. Requirements, invoices, weekly note (started 5 December 2026) | Invoices (staff list first, then the client's view), requirements and change requests CR-n with approver approval, "This week" note. Built in three steps, each with its own migration. Plan: `docs/phases/phase-6-plan-2026-12-05.md` | A change request and a module invoice shown end to end | 8 to 12 |
| 7. Notifications and polish | Bell, one email per event, reminders (invoked by the 5-minute cron, see "Reminders: how they are invoked"; every row marked On there must send), overdue sorting, phone layout, accessibility review, wording review | Notification tests and accessibility review passed | 10 to 15 |
| 8. Hardening and launch | Backup restore drill, full security test list, placeholder search, noindex, production settings, D1 and D2 decided, pilot with a test client start to finish | You approve going live with the first real client | 10 to 15 |
| 9. Later | "View as client" read-only preview | Separate approval | 4 to 6 |
| CRM 1 to 7 (after launch, decision C1) | Contacts and pipeline, Today and follow-ups, inbound website form and Cal.com, sources and funnel, newsletter, staff roles and assistant, team messages, Macro import and switch-over, hardening | See `docs/phases/crm-phases-2026-11-24.md` | 90 to 140 in total |

**Total for phases 1 to 8:** about 110 to 155 build hours for the one-repo design; about 135 to 190 with option B (chosen November 12; extra hours in Phases 1 to 6, see addendum).

### First sprint (Phase 0 and the start of Phase 1)

1. Read the brand and context files in /mnt/project-files/context/.
2. You create trts-client-portal with main and uat; protect main.
3. Create the Vue 3 app (Vite, TypeScript) on the current stable version; Worker serving it on a preview URL.
4. Set up Resend with your domain and connect it to Supabase; send a test code.
5. Test email code sign-in with shouldCreateUser false.
6. Test admin authenticator sign-in and the admin-only rule.
7. Run the three Proof-first tests (12.2, 12.3, 12.5) and write down the results.
8. First migration: organizations, people, admins, sign-in log, people-limit trigger.
9. Access tests with two test clients before any client screen.
10. Demo on UAT.

Phase 1 is done when invite-only access, client separation, admin two-step sign-in and login control have been shown working, not when the app shell appears.

---

## 16. Tests and launch checklist

### 16.1 Sign-in and access

- Unknown email: neutral message, no account created, no email sent.
- Invited email gets a code; code expires and can't be reused.
- 11th code request in a day is refused (or flagged, if the fallback is used).
- Inviting one person over the people limit is refused, also when two invitations are sent at once.
- Admin areas refuse access without the authenticator code.
- Removed person loses access on their next click and can't get file links.
- A token refresh does not count as a new sign-in.
- Idle for 30 minutes signs out.

### 16.2 Client separation

- Two test clients, several people each, one approver each.
- Client A can't read any of Client B's records, files, comments, decisions, invoices or notifications, even by changing IDs in requests.
- A non-approver can't approve. An approver can't approve another client's deliverable or an earlier round.
- No client can read private notes.

### 16.3 Files

- Unauthorized upload or download refused; expired link refused.
- Client can't overwrite a signed document.
- Wrong file type and oversized files refused; a renamed program is refused by its content.
- Odd file names can't change where the file is stored.
- No signed links or keys in logs.
- Download log shows the right person, document and client.
- An interrupted upload doesn't leave duplicate records.

### 16.4 Workflow

- Steps show in order; "Your next step" is always the first open step for that person.
- A module can't count as signed off without its approval.
- Round 1 freezes after a decision; round 2 has its own thread and decision; "Extra round" appears after the included rounds.
- A change request isn't authorized until the approver approves.
- Invoice status shows, with no payment button.

### 16.5 Accessibility and usability

- Onboarding and a review round done with the keyboard only.
- Screen reader labels and status messages.
- Contrast and focus checked; phone layout and phone upload checked.
- You review the wording; a first-time portal user tries it.

### 16.6 Before launch

- Backup exists and a restore has been rehearsed.
- No service key in the app bundle; all keys are secrets.
- Failed emails and errors are visible to you.
- No "Lorem", "Acme", "TODO" or sample names anywhere.
- Portal is noindex and not in the website menu.
- Production and UAT are separate; prices rechecked.

---

## 17. Risks

| Risk | Effect | What we do |
| :---- | :---- | :---- |
| A gap in access rules | One client sees another's data | Default deny, two-client tests for every table, review of every migration |
| Email hook or token hook behave differently than documented | Code cap or sign-in log weaker | Proof-first tests in Phase 1; named fallbacks |
| Supabase Free pauses or loses data | Portal down or data lost | Keep-awake and nightly backup; backups and the restore drill are done by hand (Free, D1) |
| File link shared on | Someone else downloads within 5 minutes | Short links, membership check, private bucket, links never logged |
| No virus scanning | A harmful file is uploaded | Narrow type list checked by content; you open files as you do today |
| 1 GB uploads fail on phones | Frustrated client | Tested in Phase 4; 250 MB fallback with a clear message |
| Code emails land in spam | Client can't sign in | Verified domain with SPF, DKIM, DMARC; you can resend the invitation; delivery failures shown to you |
| Sign-out only in the browser | Token works a bit longer | Short tokens, live active checks; no server timeout on Free |
| "View as client" turns into signing in as the client | Privacy and audit problem | Read-only preview with a banner, logged, never uses their session |
| Too many features | Hard for a solo practice to run | Five fixed step types, no branching, scope changes only with your OK |
| Too many emails | Client stress | One email per event, no comment text, reminders can be turned off |
| Unclear extra work | Unpaid work | Change requests with impact note and approver approval |

---

## 18. Requirements (build against these IDs)

R1 to R27 keep their numbers from the agent brief so earlier references still work. R3 is clarified, and R28 to R32 are new from the merge.

**Access and security**

- R1 Invite-only accounts; codes only for invited emails (shouldCreateUser false); neutral message for unknown emails.
- R2 Sign-in by 6-digit email code via Supabase Auth and Resend; single use, short expiry; no passwords, no sign-in links.
- R3 (clarified) Per-client people limit stored on the organization, enforced by a database trigger with row locking; changeable only by admin; changes logged. Codes and sign-ins are counted, not capped (apart from R5).
- R4 Own sign-in log: code requested, code refused, signed in, idle sign-out; person, client, time. Admin view: per person and per client counts this month and last month, last sign-in.
- R5 Code cap 10 per person per day, enforced on the server (Send Email hook), plus Supabase's own limits.
- R6 Remove person = access ends on the next request (active flag checked by every access rule and Worker endpoint) and sessions signed out.
- R7 Row-level security: a person reads only their own organization's rows; private notes in a separate table; tested with two test clients for read, insert, update and delete.
- R8 Admin requires authenticator code (aal2) for all admin data and actions; sensitive admin actions ask again.
- R9 Sign out after 30 minutes of inactivity in the app; short access tokens; server inactivity timeout is not available on Free (D1).
- R10 Files in a private R2 bucket; 5-minute upload and download links after a membership check; max 1 GB (subject to the Phase 4 test); allow-listed types checked by content; random storage names.
- R11 Signed documents read-only for clients; every download logged.
- R12 Activity log (append-only) for uploads, approvals, status changes, access changes and first views of deliverables.
- R13 Portal is noindex and not in the website menus.

**Data design**

- R14 Core model is the typed steps table (upload request, external link, acknowledge, approval, info), with for whom, order, due date and status; templates are saved step lists.
- R15 Other records as in section 11, including deliverable rounds, decisions with exact link shown, requirements with CR numbers, notifications with a unique event key, and the logs.

**Client experience**

- R16 Overview: phase strip, "Your next step", "Decisions needed from you", who has the ball.
- R17 Onboarding steps: welcome, proposal (read-only), Services Agreement (PandaDoc link, then signed PDF), deposit invoice (25%), itemized document requests, course material review (admin reviews; client comments on requests, cannot approve), book kickoff (Cal.com).
- R18 Project phase: modules with sign-off gates; deliverable rounds ("Round 1 of 2 included", "Extra round"); one thread per round; only the named approver decides; decided rounds frozen.
- R19 Requirements tab: New, Small, In scope, Change request (CR-n, impact note, approver approval), Done.
- R20 Files: From you, From Saige, Signed documents.
- R21 Invoices: label, amount, module, link, status; no payments.
- R22 Optional "This week" note written by you.
- R23 Notifications: bell plus one email per event; no comment text in emails; reminder 2 days before (can be turned off); 3 business days overdue goes to the top of your list; no duplicate emails.
- R24 Trauma-responsive UI and WCAG 2.2 AA as in section 6.2, with the phone layout from section 6.1.

**Admin console**

- R25 As in section 7, including change approver, raise people limit, logs, step templates, and "View as client" as a read-only, logged preview (Phase 9).

**Quality gates**

- R26 No placeholder text before launch; all templates tested with real and empty values.
- R27 Each phase demoed on UAT and approved by you before the next.

**New from the merge**

- R28 Secrets only in Worker or Supabase settings; never in the app or Git; nothing sensitive in logs (section 12.9).
- R29 Separate UAT and production environments; no real client data in UAT; database changes as migrations.
- R30 Proof-first tests (12.2, 12.3, 12.5) done and written up before Phase 1 is approved.
- R31 Backups: nightly encrypted copy kept 30 days in a separate bucket, plus a restore drill before launch.
- R32 Business days are Monday to Friday, US Eastern, skipping US federal holidays.

**Out of scope** (do not build without new approval): see section 14.

### Where each requirement is built

| Requirements | Phase |
| :---- | :---- |
| R1 to R9, R28 to R30, R31 (backup job) | 1 |
| R3, R4 admin views, R25 core | 2 |
| R14 to R17 | 3 |
| R10 to R12, R20 | 4 |
| R18 | 5 |
| R19, R21, R22 | 6 |
| R23, R24, R32 | 7 |
| R13, R26, R31 (restore drill) | 8 |
| R25 (View as client) | 9 |
| R27 | Every phase |

---

## Appendix A. LaunchBay and ShareFile research notes

Full reads of the feature pages, kept for reference during the build. "Use" is in scope; "Later" and "Skip" are recorded on purpose so they don't creep back in.

**A1. LaunchBay client portal page**

- Use: progress tracker with all stages, current stage, done and next. Ours: phase strip plus "Your next step".
- Use: stages built once from a template. Ours: default step templates.
- Use: tasks carry the documents and approvals the client needs. Ours: each step holds its own button (PandaDoc, upload, invoice, Cal.com).
- Use: messages tied to a task or deliverable. Ours: thread per round plus one project conversation.
- Use: own domain and sending address. Ours: portal subdomain and Resend from your domain.
- Use: audit-ready record. Ours: activity log.
- Later: custom pages or embedded dashboards per project.
- Skip: loginless magic links (corporate email scanners break them).

**A2. LaunchBay test of 7 portals** (Rocketlane, Dock, Content Snare, Assembly, SuiteDash, Sydnee, LaunchBay; one 10-week onboarding brief tested as a non-technical client on desktop and phone). Their lessons and our answers:

- "Money and sign-offs are where portals break": keep both simple and clear (invoice link and status, signed PDF, logged approvals).
- "AI builders are fast and confidently wrong": every phase tested by you on UAT.
- "The client view is where the grades were lost": build and test the client view first, on a phone too.
- "Default content leaks to clients": placeholder search before launch.
- "Recurring work is only half solved": not needed now; noted for future retainer clients.
- Failures to avoid are in section 6.3. Positive patterns: Sydnee's phone layout; Dock's and Assembly's client preview; LaunchBay's proofing with versions (ours: rounds; pinned comments stay in Review 360; team-only replies are your private notes).

**A3. LaunchBay pricing** ($29 / $59 / $79 per team member a month; $19 / $49 / $69 yearly). In this plan: branded portal, templates, reminders, client directory, service requests, team 2FA, custom domains, no "powered by", proofing, versioning. Later: announcement banner, calendar or Kanban views, task dependencies, reporting, Zapier or Slack, AI meeting summaries. Skip: payments, time tracking, conditional intake forms (Tally stays), AI builders.

**A4. LaunchBay client requests** — Use: a tab for asking for more work anytime; each request lands on your list tied to the right project and module; the client sees its status. Ours: Requirements tab.

**A5. ShareFile client portal** — Use: structured document requests with due dates; one dashboard of tasks and due dates; reminders about what is outstanding; clients reach only their own data; works in any browser and on phones; audit of views, comments and approvals (ours includes "first viewed" for deliverables). Skip: mobile apps, document scanning, HIPAA or FINRA compliance.

**A6. ShareFile e-signature in the portal** — Use: signing tasks move from open to completed (ours: "Ready to sign", then "Signed"); requests visible to the signer (ours: everyone sees "Waiting for [signer name]", only the signer gets the PandaDoc email); signed copy can't change and includes its certificate (ours: PandaDoc's signed PDF, read-only). Skip: making the client create a password before signing.

**A7. ShareFile approval workflow guide** — rules for deliverables: name who does what (you post, team comments, approver approves, approver can be switched); define what counts as a change (a change request never silently changes an approved deliverable); make the current version obvious (round number and date; older rounds "Earlier round"); due dates with one reminder, overdue to the top of your list; "Request changes" sends it back for the next round, "Extra round" after the included ones; keep review, approval and signed records in one place, not email. An approval record stores who, which decision, date and time, deliverable and round, the link reviewed, and their note.

## Appendix B. Moxo research notes

Moxo is a workflow platform for larger firms (from about $5,000 a year). An independent review says it doesn't fit solo consultants, so we borrow ideas, not the product. Product screens are behind a login and were not seen.

- **B1. Typed actions** (task, form, file request, acknowledgement, decision, approval, e-signature, payment), each with an assignee, due date and reminder rules, saved as templates. Ours: the five step types (R14). Keeps the app small, lets you change checklists without code, makes "next step" easy to calculate.
- **B2. Sign-off gates** at milestones. Ours: an Approval step ends each module; the next shows "Starts after approval"; the module invoice can appear once approved.
- **B3. Change requests** with a threshold (Moxo suggests more than 2 hours or $500) and a record of ID, who and when, description, reason, impact on scope, time and budget, approval and effective date. Ours: Small vs Change request, CR-n, impact note, approver approval (D6 sets your threshold).
- **B4. Weekly update** at a fixed time: summary, progress, next milestone, decisions needed, links. Ours: the optional "This week" note.
- **B5. Decisions list** visible to clients. Ours: "Decisions needed from you" (no separate risk log).
- **B6. Audit of what the approver saw.** Ours: decisions store the exact link and round shown.
- **B7. Kickoff email headings**: goals, timeline, roles and response times, communication rhythm, "the portal is the source of truth", next 7 days, items to confirm. Ours: invitation email and the Welcome step.
- **B8. Reminders and escalation.** Ours: one reminder 2 days before; 3 business days overdue escalates to you, not more emails to the client.
- **B9. Not taken:** AI agents, branching and sub-flows, payments, native apps, office hours (Cal.com covers it), multi-team features.

## Appendix C. Technical research findings (official docs)

- **Frontend: (switched** to Vue on November 12) Use the latest stable Vue 3 with Vite and TypeScript, pin versions in the lockfile and keep dependencies few. Vue escapes text by default; never show client-written text with v-html. Route guards are not security; the API and database decide access. The Angular support-policy notes from the independent plan no longer apply.
- **Supabase email codes:** shouldCreateUser false stops unknown emails being registered. The built-in email sender is for testing only (2 emails an hour, team addresses only), so custom SMTP (Resend) is a launch requirement; custom SMTP starts with a conservative rate limit you can raise.
- **Supabase row-level security:** turn it on for every exposed table, grant only what is needed, keep helper functions in a private schema with a fixed empty search_path and schema-qualified names, and test allowed and refused cases.
- **Supabase MFA:** TOTP factors; the token carries the assurance level (aal2) that access rules can require.
- **Supabase auth hooks:** Send Email hook (take over sending auth emails) and Custom Access Token hook (runs when tokens are issued, can add claims or refuse). Basis of the Proof-first items.
- **Supabase plans:** Free pauses after about 7 days of low activity and has no automatic backups; Pro from $25 a month, not paused, daily backups kept 7 days (not planned, see D1).
- **Cloudflare R2 presigned links:** GET, HEAD, PUT, DELETE; expiry from 1 second to 7 days; anyone holding the link can use it until it expires; they work on the R2 S3 endpoint, not a custom domain; they can't be revoked individually.
- **OWASP file upload:** allow-list extensions, check real file type not just the browser's claim, generate storage names, limit size, check authorization, store files away from the app.
- **OWASP session management:** log sign-in and session events, never raw session IDs or secrets.

## Appendix D. Owner prompts and answers (record)

**Prompts (November 11, 2026):**

- P1 Research the best client portal features from other platforms and make them our own; use Business Hub, Client Onboarding and BACKLOG IDEAS; create "ideas and features" and move BACKLOG IDEAS there; write a plan.
- P2 Goal: clients get access to my documents and theirs, signed docs and project comments.
- P3 Barrier-free; nothing new to learn; one place, one login.
- P4 Robust stack like Angular and Supabase.
- P5 Lifecycle: Onboarding (proposal, service agreement, learning documents, course material to review), then Project (upload links, comment on deliverables, upload extra requirements, notifications). Admin console plus client login.
- P6 Ask before assuming; only include what is 90% sure to work; no to low monthly cost.
- P7 Pull everything useful from the LaunchBay and ShareFile pages.
- P8 Control of logins per client and how many codes were used (not simultaneous sessions), for security because of signed documents.
- P9 Insights from moxo.com.
- P10 Agent-format summary.
- P11 Merge the current plan with the independent implementation plan into one best version; ask only what can't be decided.

**Answers:** A1 to A11 are in section 2.1. Merge decisions are in section 2.2; open items in section 2.3.

## Appendix E. Sources

**Internal:** BACKLOG IDEAS (item 1 names LaunchBay, ChurnZero, Sydnee, ShareFile); Client Onboarding Process (25% deposit, 75% across modules, 2 review rounds, 3-business-day replies, Tally intake); Business Hub Plan (one database, Cloudflare and Supabase, Resend for portal notices); earlier portal plans and the October 27 Sydnee study; the independent implementation plan (client-portal-implementation-plan.md, November 11, 2026).

**Read in full:**

- [https://launchbay.com/client-portal](https://launchbay.com/client-portal)
- [https://launchbay.com/blog/5-best-client-portal-software](https://launchbay.com/blog/5-best-client-portal-software)
- [https://launchbay.com/pricing](https://launchbay.com/pricing)
- [https://launchbay.com/blog/automate-client-requests](https://launchbay.com/blog/automate-client-requests)
- [https://www.sharefile.com/product-feature/client-portal](https://www.sharefile.com/product-feature/client-portal)
- [https://docs.sharefile.com/en-us/sharefile/client_portal/esign_client_portal](https://docs.sharefile.com/en-us/sharefile/client_portal/esign_client_portal)
- [https://www.sharefile.com/blogs/document-approval-workflow-practical-guide-review-routing-revisions-sign-off](https://www.sharefile.com/blogs/document-approval-workflow-practical-guide-review-routing-revisions-sign-off)
- [https://www.moxo.com](https://www.moxo.com) and [https://www.moxo.com/product](https://www.moxo.com/product)
- [https://www.moxo.com/blog/client-facing-project-management](https://www.moxo.com/blog/client-facing-project-management)
- [https://www.moxo.com/blog/onboarding-automation-best-practices](https://www.moxo.com/blog/onboarding-automation-best-practices)
- [https://thedigitalprojectmanager.com/tools/moxo-review/](https://thedigitalprojectmanager.com/tools/moxo-review/)

**Official technical documentation (from the independent plan):**

- [https://angular.dev/reference/releases](https://angular.dev/reference/releases)
- [https://angular.dev/reference/versions](https://angular.dev/reference/versions)
- [https://supabase.com/docs/guides/auth/auth-email-passwordless](https://supabase.com/docs/guides/auth/auth-email-passwordless)
- [https://supabase.com/docs/guides/auth/auth-smtp](https://supabase.com/docs/guides/auth/auth-smtp)
- [https://supabase.com/docs/guides/auth/rate-limits](https://supabase.com/docs/guides/auth/rate-limits)
- [https://supabase.com/docs/guides/auth/auth-hooks](https://supabase.com/docs/guides/auth/auth-hooks)
- [https://supabase.com/docs/guides/auth/auth-mfa](https://supabase.com/docs/guides/auth/auth-mfa)
- [https://supabase.com/docs/guides/database/postgres/row-level-security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [https://supabase.com/docs/guides/database/functions](https://supabase.com/docs/guides/database/functions)
- [https://supabase.com/pricing](https://supabase.com/pricing)
- [https://supabase.com/docs/guides/platform/free-project-pausing](https://supabase.com/docs/guides/platform/free-project-pausing)
- [https://supabase.com/docs/guides/platform/backups](https://supabase.com/docs/guides/platform/backups)
- [https://supabase.com/partners/catalog/resend](https://supabase.com/partners/catalog/resend)
- [https://developers.cloudflare.com/r2/api/s3/presigned-urls/](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [https://developers.cloudflare.com/r2/pricing/](https://developers.cloudflare.com/r2/pricing/)
- [https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)
- [https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

**Search excerpts only:** clinked.com, droova-workflow.com, appdeck.com, launchthedamnthing.com (Kitchen), clientproof.app, assembly.com, softr.io, churnzero.com; github.com/supabase/auth/issues/1214 (sign-in links used up by email scanners); resend.com/pricing; PandaDoc Free plan guide.

**Not accessed:** any product's logged-in screens or trials. Prices and limits were checked November 11, 2026 and must be rechecked before launch.

## Addendum: Architecture decision B, two repos (November 12, 2026)

Decision (owner, November 12, 2026): because the portal holds client data, the browser never talks to the database. All data goes through our own API, and the code lives in two repos. This addendum overrides sections 10 to 12 and 15 wherever they say "one Worker", "one repo" or "the browser reads through Supabase".

### B1. The two repos (you create both, each with main and uat)
- trts-portal-web: the Vue 3 app. Screens only; no keys, no database access; talks only to /api. Deployed as static files on a Cloudflare Worker at portal.traumaresponsive-trainingsolutions.com.
- trts-portal-api: a TypeScript API on a second Cloudflare Worker (Hono framework), served at portal.traumaresponsive-trainingsolutions.com/api through a Cloudflare route, so the app and API share one address (no cross-site setup). Holds all secrets (database connection, R2 keys, Resend key, Supabase keys) and owns the database: migrations, rules and their tests live here.

### B2. How a request works
1. The browser calls /api with the person's session (kept in a secure, httpOnly cookie that page scripts cannot read; a second safety gain from having our own API).
2. The API checks the session token with Supabase's public signing keys, then checks the person is active and belongs to that client (and for admins: the authenticator step).
3. The API runs the query as that person (it sets the person's identity in the database session), so row-level security still applies as a second lock. The master service key is used only for the few admin jobs that need it (creating sign-in accounts, signing out a removed person).
4. The API returns only the fields that screen needs.

### B3. Database exposure
- App tables live in a schema that Supabase's public Data API does not expose. Only the API reaches them, through a direct database connection (Cloudflare Hyperdrive). Check in Phase 0 that Hyperdrive is included in the Workers free plan; fallback: the API calls Supabase's Data API with the person's token, and the rules still apply.
- Sign-in still uses Supabase Auth (email code, admin authenticator). The browser asks /api for a code and sends the code to /api; the API talks to Supabase Auth. The 10-a-day cap stays on Supabase's Send Email hook (pointed at the API), because Supabase Auth itself stays reachable on the internet.

### B4. Keeping the two repos in step
- The API publishes an endpoint list (OpenAPI). The web app generates typed calls from it, so a mismatch fails the build, not the client.
- A feature that touches both repos gets two PRs, each feature/topic into uat. The API PR ships first and stays backward compatible, so the live app never breaks.
- UAT: web uat preview talks to api uat preview, which talks to the UAT Supabase project. Production: main to main to the production Supabase project.

### B5. Security rules that come with B
- Every endpoint declares who may call it (client team, approver, admin) and is denied by default.
- Input checked on every endpoint (types, lengths, allowed values) before any query.
- Rate limits on sign-in endpoints and file-link endpoints.
- No secrets, tokens, codes or signed file links in logs.
- Automated tests per endpoint: allowed caller, wrong client, removed person, non-approver, no session.

### B6. Effect on phases and hours
- Phase 0: create both repos; set up the /api route; check Hyperdrive.
- Phase 1: API skeleton (session check, membership check, error handling, logging, rate limits, endpoint list) next to the sign-in work: about +8 to 10 hours.
- Phases 2 to 6: one endpoint group per feature (clients, steps, files, deliverables, requirements, invoices): about +17 to 25 hours in total.
- New total for phases 1 to 8: about 135 to 190 build hours (was 110 to 155). Monthly cost unchanged: $0 until go-live.

### B7. New requirements
- R33 The browser never calls the database directly; all data goes through trts-portal-api.
- R34 App tables are not exposed by Supabase's public Data API.
- R35 Each API endpoint checks session, active status, membership and role before any query, and the database rules apply as a second lock.
- R36 Sessions kept in secure httpOnly cookies on the portal domain.
- R37 Two repos with an OpenAPI contract and generated typed client; API changes ship first and stay backward compatible.
- R38 (added November 12, from the Assembly comparison) Approval record export: on the client page, the admin downloads one client's approvals, change requests and activity log as PDF or CSV (who, what, when, round number and the exact link shown). Each export is itself logged. Built in Phase 5, about 4 to 6 extra hours.
- R39 (added November 12) "What you've approved" list for clients: a read-only list of every approval and change request decision on the project, newest first, each linking to its frozen round. Built in Phase 5, about 2 to 3 extra hours.
- R40 (added 24 November 2026) Three staff roles: owner and assistant inside `staff`, client; the approver is a flag on a client. Deny by default.
- R41 (added 24 November 2026) The assistant can read everything the owner can read except private notes, and can write only team messages and comments. Tested for read, insert, update and delete, allowed and refused, for each role.
- R42 (added 24 November 2026) Team messages and comments live in their own tables and routes (`/api/team/*`). Client messages stay on `/api/me/messages`. Neither role's rules read the other's tables.
- R43 (added 24 November 2026) Lead and client are one organization record, with a lifecycle field (lead, client, past client). Winning a deal opens the Add client wizard with the details filled in.
- R44 (added 24 November 2026) The website form and the Cal.com webhook are signed or verified, rate-limited, spam-checked, and stored raw for 30 days for troubleshooting.
Payments in the portal and in-portal signing (November 12): options and effort were researched but not decided; both stay out of scope (section 14) until you choose.

### Note, 12 November 2026: go-live reminder for the default branch
The API repo's default branch was switched from main to uat on 12 November 2026, because GitHub runs scheduled and manual workflows (keep-awake and the nightly backup) only from the default branch, and main is still empty. At go-live: merge uat into main with a pull request, switch the default branch back to main, protect main, switch the Cloudflare production branch from uat to main for both Workers, and check that the two scheduled jobs still appear in the Actions tab.

## Build progress checklist (updated 3 December 2026)

> 12 December 2026: the LaunchBay-style upgrades are tracked in the addendum at the end of this file (checklist C).

- [x] = done, - [ ] = still to do

### Phase 0: Setup
- [x] Two code repositories created: trts-hub-web (screens) and trts-hub-service (API)
- [x] Branch rule set: feature branch, then pull request into uat, then uat into main only after you approve
- [x] Supabase project created (trts-hub-service) and the portal tables added
- [x] Sign-up turned off, 6-digit email code turned on
- [x] Resend account and sender domain verified (mail.traumaresponsive-trainingsolutions.com), connected to Supabase
- [x] Cloudflare Workers created for the web app and the API, secrets added, routes set (portal address and /api)
- [x] Pull-request preview builds turned on
- [x] Decision: one Supabase project until launch; add the second (production) project, on Free, at the start of Phase 8
- [x] Decision: Hyperdrive skipped for now; revisited at Phase 2 and still skipped (the API reaches the database through Supabase's REST interface with the service key)
- [ ] R2 file bucket (needed in Phase 4)
- [ ] Protect the main branch and keep uat undeletable, in both repos (Settings > Branches; needs GitHub Pro or a public repo, until then a rule we follow by hand)

### Phase 1: Secure foundation
- [x] Web app shell with sign-in screen
- [x] Email code sign-in for admin and clients; same neutral message for everyone
- [x] Unknown email gets no code and no hint
- [x] Sign-in log written (code requested, signed in, signed out)
- [x] People limit per client enforced in the database
- [x] Every request re-checks the person is still active
- [x] 30-minute sign-out
- [x] Admin authenticator app step built, tested live and working
- [x] Two test clients signed in and each saw only their own name (Test Client Co and Second Test Co)
- [x] Client sent away from the admin page
- [x] Supabase rate limits set: 20 emails an hour, 10 sign-ins per 5 minutes, 60 seconds between codes per person
- [x] Daily keep-awake job so the free database does not pause
- [x] Nightly encrypted database backup (kept 30 days), tested
- [x] Default branch of the API repo switched to uat so the scheduled jobs run (switch back at launch)
- [x] Git history cleaned: no AI credit in any commit or pull-request text
- [ ] Practice restoring a backup (Phase 8 drill)
- [ ] Sign-in log for direct Supabase sign-ins (access-token hook); low priority, can be skipped
- [ ] Send Email hook for a true 10-codes-a-day cap per person (parked to Phase 8)
- [ ] Server-side idle timeout (not available on Supabase Free, which both projects use); the browser and cookie enforce the 30 minutes
- [ ] Two-client data separation test (needs client data from Phases 2 and 3)

### Phase 2: Admin console (started and passed 12 November 2026)
- [x] Phase 2 plan approved (12 November): `docs/phases/phase-2-plan-2026-11-12.md`
- [x] Database change written: projects with the named approver, default onboarding steps, steps, private notes, activity log that cannot be changed, invitations
- [x] Admin API: all clients, client page, Add client wizard, invitations, add and remove people, approver, people limit, notes, default steps (API pull request #8, 62 tests passing)
- [x] Removing a person, changing the approver and changing the people limit ask for the authenticator code again
- [x] Admin screens: all clients, Add client wizard, client page, default onboarding steps (web pull request #5, 19 tests passing, checked on phone width)
- [x] Database change applied to Supabase (12 November, run in the SQL Editor) and checked
- [x] Resend API key added to the API Worker as RESEND_API_KEY
- [x] Both pull requests reviewed and merged into uat (API #8 to #11, web #5 to #8): config files instead of hardcoded values, email wording in text blocks, shared request and response checks, environments local, dev, uat and prod
- [x] Exit test on UAT passed (12 November): test client added with the wizard, welcome email received, client signed in with the 6-digit code, client page showed 1 code and 1 sign-in
- [x] Follow-ups from the test: wizard sections are clickable links (web #10, merged); welcome email reworded with a contact address (API #13, waits on Cloudflare Email Routing for hello@)

### Phase 3: Steps and onboarding (DONE 18 November 2026, owner asked to mark complete; exit evidence below)
- [x] Phase 3 plan written: `docs/phases/phase-3-plan-2026-11-17.md` (17 November); technical parts added as section 15 of `docs/architecture.md`
- [x] Phase 3 plan approved by you (17 November 2026)
- [x] Database change written: 0005_onboarding_steps.sql (copy in client-portal/migrations/)
- [x] Steps engine: step types, order, status in words (Not started, Waiting on Saige, In progress, Can start after your deposit, Done), "Your next step" card (API pull request #22, 112 tests)
- [x] Client Home and Getting started screens, built against DESIGN.md, with the sidebar and phone tab bar (web pull request #11, 48 tests, accessibility check passes at desktop and phone width)
- [x] Services Agreement link with signing tool (PandaDoc or Documenso), deposit invoice link with Mark paid, kickoff unlocks after the deposit
- [x] Itemized document requests, acknowledgement step, Cal.com step, welcome step
- [x] Signing provider counter on the admin client page and in the Add client wizard
- [x] Two-client data separation test with real step data (automated)
- [x] Added: the portal notes when a client opens an outside link, so the step reads "Waiting on Saige"
- [x] 0005 applied in Supabase (checked 17 November); API #22 and web #11 merged into uat (17 November)
- [x] Exit evidence (18 November, on UAT, confirmed by owner): comments on a step work for both sides (owner switches a step's comments on, client sees and posts), and the client page refreshes itself, so owner changes show without a reload. Service #28 and web #18 and #19 merged into uat; migration 0008 in place (checked 18 November).
- [x] Onboarding run-through on UAT by a test client with real and empty values: owner confirmed on 18 November 2026 that onboarding is complete for one client. Client: New Panda (owner confirmed the name on 18 November 2026).
- Moved to Phase 4 (as decided): proposal PDF, signed agreement PDF and client uploads. Until then clients email requested documents to the contact address and you mark them Received.

### Phase 4: Files and audit (DONE 5 December 2026)
- [x] Migrations 0027 (documents, download log) and 0028 (caller checks) applied 3 December 2026; API routes and tests in service PR 59, screens in web PR for feature/portal-files-screens
- [x] R2 setup done by owner 3 December 2026 (buckets `trts-portal-files` and `trts-portal-backup`, tokens, Worker and GitHub secrets, CORS on the files bucket)
- [x] R2 setup, done once for both uses (owner decided 16 November 2026 to do this in Phase 4): payment method on R2, private bucket for client files, private bucket `trts-portal-backup` with a 30-day delete rule, an R2 API token limited to the backup bucket, GitHub secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY
- [x] Nightly backup copies to the `trts-portal-backup` bucket (encrypted, 30 days). Files confirmed in the bucket and the restore drill passed from the R2 copy (owner, 5 December 2026; service PR 86 added the `source` choice). The GitHub artifact copy can be dropped whenever wanted.
- [x] Upload test from a phone with a 1 GB file (4 December 2026, owner): the 1 GB file uploaded and the file list showed it; the 1 GiB boundary was checked. The over-limit case is covered by an automated test (exactly 1 GiB accepted, 1 GiB + 1 byte refused; no real file needed because the declared size is checked at the start), added 4 December 2026. The 250 MB fallback is not needed.

### Phase 5: Project and approvals (DONE 5 December 2026)
- [x] 5a deliverables, migration 0048 (a deliverable is a module; the design document is created empty when the project enters the Project phase)
- [x] 5b rounds, migration 0049 (a file, or on the final delivery an https link; "Round N" is only counted, with the owner-only note "usual: 2")
- [x] 5c decisions and comments, migration 0050 (one decision per round, only the named approver; Request changes hands the deliverable back; frozen rounds; "What you've approved" list, R39)
- [x] 5d project conversation, migration 0051 (Messages on the client side, "Project conversation" on the client page for the owner)
- [x] Migrations 0048 to 0051 applied by the owner and checked by SQL (tables, functions, row security on, append-only triggers, no access for anon or signed-in users)
- [x] Owner tested on UAT (5 December 2026): review cycle, messages and all test steps worked
- [x] Browser validation on desktop with Claude in Chrome (4 December 2026, two sessions on two addresses): no failures; findings fixed in web PR 142 and 143 (stray line on comment cards, message for a refused upload, stale validation note, owner label "Saige, TRTS")
- [x] Optional "Project survey" step added to the default onboarding steps (step 8, link to the Project Intake Form, skippable; owner, 5 December 2026)
- [x] Second address for the client side, `portal-client.traumaresponsive-trainingsolutions.com`, so owner and client can sit in one browser without sharing a login (same Workers, same build; remove before go-live if not wanted)
- [ ] Still open from the validation: post a real PDF as round 1 and run the approver screen (Approve, Request changes) and the owner's comment on an open round; check the 390 px phone layout; check "Round 3 (usual: 2)" once a third round exists
- [ ] Decision pending: wording "Not needed" (client) against "Skipped" (owner) for a skipped step

### Phases 6, 7, R38, 4b, 4c and 8: status on 5 December 2026 (written by the background run, no browser was used)

**Merge update (checked with `gh pr list --state all` in both repos, 5 December 2026).** Every pull request below is MERGED into `uat`; none is merged into `main`. Web #146 to #169 and service #93 to #101 are all merged (all on 5 December 2026). That covers Phases 6a to 7, R38, Today's owner reason, the small fixes, Automations, the Client inbox, the rename of docs and package names, and the review-fix rounds. **Migration status:** migrations 0052 to 0056 are recorded as applied in the lines below (the owner's statement). Migrations 0057 (Today owner steps, service #97), 0058 (small fixes, #98), 0059 (Automations, #99) and 0060 (Client inbox, #101) are merged, migration status to confirm: list the applied versions from each Supabase project (`select version from supabase_migrations.schema_migrations`) and compare them with `scripts/migration-status.mjs` in the service repo before relying on them. The lines below were written earlier the same day and say "not merged" for items that have since merged; the merge update above wins.

| Area | Web PR | Service PR | Migration | State |
| --- | --- | --- | --- | --- |
| Accounting (Invoices, Books tabs), staff shells, Finance menu | #146, #152 | none | none | merged |
| 6b requirements and change requests | #147 | #93 | 0053 | merged; migration applied per the owner |
| 6c "This week" note | #148 | #94 | 0054 | merged; migration applied per the owner |
| 7 notifications, bell, reminders, late list on Today | #149 | #95 | 0055 | merged; migration applied per the owner |
| R38 approval record export (CSV) and launch checks | #150 | #96 | 0056 | merged; migration applied per the owner |
| Today: reason on steps waiting on the owner | #152 | #97 | 0057 | merged, migration status to confirm |
| Small fixes: template reminder switch, optional intake step, one owner email, approval PDF, tab counts, late items in Clients | #158 | #98 | 0058 | merged, migration status to confirm |
| 4b Automations screen and runner | #159, #162 | #99 | 0059 | merged, migration status to confirm |
| Client inbox on Messages | #165 | #101 | 0060 | merged, migration status to confirm |
| Phase 8 hardening (table guard tests, migration status and export scripts) | #160 | #100 | none | merged |
| Rename to trts-business-hub (docs and package names), runbook, launch checklist | #160 | none | none | merged; repository, Worker and hostname rename not done by these PRs |
| Client status, stage colours, six-tab client page, phone tap targets, handover | #153 to #157 | none | none | merged |
| Design and review fixes | #163 to #164, #166 to #169 | none | none | merged |
| Overnight and background run logs | #151, #161 | none | none | merged |

Migrations 0001 to 0057 are applied on UAT (the owner's statement at the start of the run). Nothing below 0058 is applied by the run; the owner says "apply 00xx" and the main assistant applies it.

- [x] **Phase 6, requirements, invoices and weekly note** (0052 invoices, 0053 requirements, 0054 weekly updates): built, merged and applied. Owner testing of each screen is not recorded in this file; tick it here when done.
- [x] **Phase 7, notifications and reminders** (0055): built, merged and applied. The 5-minute cron sends the emails and reminders. The one open bug found later, a double owner email when an approver decides with a comment, is fixed in migration 0058 (service PR 98): merged, migration status to confirm.
- [x] **R38, approval record export** (0056): CSV built and applied. The owner-only PDF beside it is built (service PR 98, web side in #158) and is merged (5 December 2026); it needs no migration of its own.
- [~] **4b, Automations** (addendum A): built. Migration 0059 (service PR 99) holds the rules, emails, run log and the do-not-contact mark; the screen is web PR 159 (follow-ups #162, #166). Both are merged; migration status to confirm. Three starter rules exist and are all Off. Nothing is sent until 0059 is confirmed applied, a rule is switched on and `RESEND_API_KEY` is set. Not checked in a browser; look at it at 390 px.
- [~] **4c, Optional intake form**: built as the optional "Intake form (optional)" step, off by default, reminder Off, with a Tally link set per client (or a default in Settings > Default steps). The existing "Project survey (optional)" step is reused when present. Migration 0058 (merged, migration status to confirm). Tally is the only intake form; there is no form inside the app.
- [~] **Phase 8, hardening**: automated guard tests over every table added since migration 0043 (row security on, no policies, history tables guarded, no function open to everyone), a launch checklist (`docs/launch-checklist.md`), the migration status and manual export scripts, and the placeholder, em dash and noindex checks that already run in both repos. Still the owner's: create the production project, run the restore drill by hand, decide D2, and the pilot with a test client. Both Supabase projects stay on Free (D1).

### To do (portal)
This checklist is also the owner's to-do list. The separate Drive file `portal-owner-todo-2026-11-12.md` was folded in here on 18 November 2026: its open items are under Phase 0, Phase 4, "Still to decide" and "At launch"; everything else on it was already done.

- [x] Owner to-do list (12 November) folded into this checklist (18 November 2026)
- [x] Plan, screen design, architecture doc and e-signing comparison moved from Drive into the web repo on 18 November 2026; the repo files are the source of truth. Section 6.1 updated to the DESIGN.md menu names
- [x] Phase 3 plan moved from Drive into `docs/phases/` (18 November 2026)
- [x] API repo README: point to these files instead of Drive (service PR, 25 November 2026)
- [x] Home approver fields (18 November 2026): GET /me/overview says which steps are for the named approver (migration 0009, `approverStep`, `waitingOnApprover`, `type` and `linkSlot` on list items); Home no longer calls GET /me/steps
- [x] 0009 applied in Supabase, then the service and web pull requests for the approver fields merged into uat (service #29, web #24, owner confirmed 18 November 2026)
- [x] Decision (owner, 18 November 2026): Home never shows the approver's name to the rest of the client team; it says "your approver"
- [x] SUPABASE_SERVICE_KEY and RESEND_API_KEY added as Previews Base secrets on the API Worker (owner, 17 November 2026). Applies to previews built from now on; first check is the next pull request preview.

### Still to decide (none block Phase 1)
- [x] Security tab (Settings, Sign-in security): list, add, name and remove authenticators, built 4 December 2026 on UAT (service + web PRs); sign-in and sensitive-action codes accept any confirmed authenticator. Not yet logged in the sign-in log (needs the migration with recovery codes)
- [x] Recovery codes built 4 December 2026 (service + web PRs, migration 0042 written, applied only after owner approval): 8 one-time codes in Sign-in security, "I can't use my authenticator" on the admin code screen; a used code voids the set, removes authenticators, signs out everywhere and emails a notice; 5 wrong tries lock it for 15 minutes. Owner decision: no sign-in log entries for authenticator changes or recovery use
- [ ] (old line, superseded) Admin backup sign-in and recovery (plan in section 12.6a: Security tab with add/switch authenticators first, then recovery codes; 14-21 h, one migration for the codes): owner answers the open questions there
- [x] D1 Supabase plan: both projects stay on Free (changed 5 December 2026). Backups and the restore drill are done by hand.
- [ ] D2 how long files are kept
- [ ] D3 review days per round
- [ ] D5 sign-in link in the website footer
- [ ] D6 change request threshold

### At launch
- [ ] **Before anything else:** step 4b (sign-in hardening) is finished: new Supabase key in place and the old one revoked, legacy keys checked, both repositories private, 8-digit sign-in code, watch for direct calls running
- [ ] Merge uat into main, switch default branch back to main, protect main
- [ ] Switch the Cloudflare production branch from uat to main for both Workers
- [ ] Add the second project (production), at the start of Phase 8; it stays on Free. The free plan allows two active projects per owner; the slot was freed when ledgerline-books moved out. Set the new project up like the current one:
  - [ ] Authentication > Sign In / Providers > Email: Email on, "Allow new users to sign up" off, email code length 8, expiry 300 seconds (step 4b; the first plan said 6 and 600)
  - [ ] Authentication > Emails: the sign-in template shows the code (`{{ .Token }}`) and has no link
  - [ ] Authentication > SMTP: Resend (host smtp.resend.com, port 465, user `resend`), sender at mail.traumaresponsive-trainingsolutions.com
  - [ ] Authentication > Sessions / JWT: asymmetric signing keys on, access token lifetime 15 minutes (900 seconds)
  - [ ] Authentication > Multi-factor: TOTP on (admin authenticator)
  - [ ] Authentication > Rate limits: 20 emails an hour, 60 seconds between codes, token verifications about 30 per 5 minutes, token refreshes and sign-ins at the defaults (step 4b: all the Worker's calls come from one Cloudflare address, so a low per-address limit would block everyone)
  - [ ] Project Settings > Data API: `portal` in Exposed schemas, with no access for anon or signed-in browser users (only the API's service key reads it)
  - [ ] All migrations applied in order, then the two-client separation tests run against it
  - [ ] Cloudflare API Worker secrets and the GitHub keep-awake and backup secrets point at the right project for uat and for production (keys are never pasted in chat)
- [x] Move the ledgerline-books project into your private Supabase account (done 13 November 2026)

## CRM (added 24 November 2026, built on UAT 24 and 25 November 2026)

Build plan: `docs/phases/crm-phases-2026-11-24.md`. The CRM was built ahead of the portal's first real client, so decision C1 ("start after the first real client") was overtaken by the build. Everything below runs on the one UAT database; nothing is live yet.

- [ ] Rename to trts-business-hub (decided 24 November 2026 as trts-relationship-management; renamed to trts-business-hub on 2 December 2026), done before launch and not during a build phase:
  - [ ] Rename both GitHub repos (service and web) and update the links in the docs
  - [ ] Reconnect the Cloudflare Workers Builds and check the preview URLs
  - [ ] Check the GitHub Actions secrets and scheduled jobs after the rename
  - [ ] Change the app title, page titles and staff menu text in the interface (the public address stays portal.traumaresponsive-trainingsolutions.com)
  - [x] Update DESIGN.md and PRODUCT.md titles
  - [ ] Rename the Supabase project label (the project ID does not change)
- [ ] Decisions C1 to C7 answered by the owner (C7: what the assistant may see of client projects)
- [x] CRM 1: contacts and pipeline, with lifecycle on organizations (board, list, stage history, notes, tags, search; Won or Invite to portal opens the Add client wizard prefilled)
- [x] CRM 2: follow-ups and Today (tasks with due dates, follow-up dates on deals, booked calls). Not built: the optional morning email
- [x] CRM 3: Cal.com webhook built and tested live on 24 November 2026 (a real booking made a lead from source Cal.com (website), with its contact, a timeline entry and the deal moved to Meeting scheduled, now called Call booked; Cal.com's test ping answers 200). A booking shows on Today from 7 days before the call. Website contact form skipped by owner choice (24 November 2026)
- [x] CRM 3a: sources and funnel with tracked links (link builder with Copy link, source on every lead, Funnel page). Not built: visit counting per link
- [~] CRM 4: staff roles built (owner full access, assistant read only and can send team messages, both need the authenticator step); refused-change tests exist; Settings > Team and roles page built 25 November 2026 (add or remove the assistant). Left: file download logging for the assistant, which waits for Phase 4 (there are no file downloads yet)
- [x] CRM 5: team messages (team chat, comments on records, unread counts). Left: the owner's one-week test with the assistant before Macro is closed
- [x] CRM portal integration (owner priority, 25 November 2026; service #39, web #41, migrations 0017 and 0018 applied): one record per client (sales panel on the client page, portal panel on the contact page), portal activity on the contact timeline, Archive = Past client, client steps waiting on the owner on Today, Preview client view with real data, Settings team and roles page
- [~] CRM simple lifecycle (owner, 25 November 2026; docs/client-lifecycle.md): stage words New, Call booked, Qualified; Lead, Opportunity, Client groups on the board, Contacts and Funnel; inbound or outbound on every lead; Lost needs a reason; Partner stage became a tag; price estimator requests start as Qualified with a 3-business-day follow-up; a cancelled call moves Call booked back to Contacted. Built and merged into uat on 25 November 2026 (service #46, web #46; migration 0020 applied with the owner's OK). Not built: Tally "Tell Me About Your Project" form into the portal, kickoff booking ticks step 7, Wrap-up phase
- [ ] CRM 7: hardening, then Macro closed (broken into steps 3 to 7 below)
- [ ] CRM 6 Macro import and switch-over: step 5 of the v3 order, production data into the production database only, towards the end (owner, 2 December 2026). No real data imported yet
- [ ] RFP tracker in the portal: not now (owner, 2 December 2026). A Claude scheduled job adds RFP leads to Macro; they come across in the Macro import. Revisit after launch
- [ ] Optional, later: CRM 3b newsletter (skipped for now by owner choice, 25 November 2026; consent wording decision C6 first). The Funnel page says "Not built yet"

**Where the CRM build stands (25 November 2026):** CRM 1, 2, 3, 3a and 5 and the portal integration are built (CRM 3 is the Cal.com half; the website form was skipped by choice). CRM 4 is built except the assistant's download logging (Phase 4). CRM 7 (hardening) is not started. On 25 November 2026 the owner put the CRM and portal integration first, moved the Macro import (CRM 6) to a one-time task at the end, and made the newsletter (CRM 3b) optional. Migrations 0010 to 0018 are applied. Open item for the owner: use Messages with the assistant for a week before Macro is closed. `[x]` done, `[~]` partly, `[ ]` not started.

### Order of work from 2 December 2026 (plan v3, reworked the same day with the owner's answers)

Owner decision, 2 December 2026: the portal CRM is the one place for every client, lead and prospect. Macro is closed once its data is imported into the **production** database. Claude works from the outside (a summary and a daily brief) instead of inside the hub. Draft that records the reasons: project files `business-hub/portal-crm-single-place-draft-v3-2026-12-02.md`.

Each step ends with a test on UAT and your go-ahead. A step marked **Migration** changes the database, and Claude asks with a decision card before it is applied. The Macro import writes real data, so it gets a decision card too. Secrets are always added by you in Cloudflare, GitHub or Supabase, never pasted in chat. Hours are estimates.

**Owner answers of 2 December 2026 (20:48 UTC) now in the plan:**
- **Macro import:** only production data, only into the production database, towards the end (after the second Supabase project exists). Not before.
- **RFP tracker:** not built in the portal for now. A Claude scheduled job keeps adding RFP leads to Macro. Those RFP entries come across in the Macro import.
- **Email:** later. If the integration needs Google Workspace, the move happens then.
- **Books (Ledgerline):** a link from the hub to the Ledgerline platform. No Books pages, numbers or handoff in the hub.
- **Name:** the app is renamed **trts-business-hub** (replaces trts-business-hub).
- **Website forms:** switched on at go-live only.
- **Summary ("today's summary") and Claude's client questions:** read from the database or from Drive, whichever turns out to be easier, once all clients are imported.
- **Macro stages:** cut down now, so the later import is simpler (Claude proposes the list; you approve before anything changes in Macro).
- **Drive cleanup:** mostly done by the owner (audit: project files `business-hub/drive-cleanup-audit-2026-12-02.md`).

**Status check, 3 December 2026:** migrations 0001 to 0024 are applied in the one database (checked 3 December; 0021 checked in the database itself). No web pull requests are open. Open on the API: dependency updates #15 and #16 (GitHub Actions) and #51, #52 and #53 (new on 3 December, not reviewed yet). The lead intake and owner email alert (API #45) was merged into uat on 3 December; the website and portfolio forms (website #78, portfolio #38) still send to Formspree until go-live, so nothing changed for visitors.

**Also built and merged into uat on 3 December 2026** (each still needs your look on UAT): Calendar read-in by iCal link and Cal.com bookings on Calendar and Today (API #54, web #57 to #59, migration 0022); Proposal stage with the Send proposal button and the sent date (API #55, web #60, migration 0023); pipeline drag and drop, a drop zone on Lost with a reason, Lost cards can be dragged back, Nurture popup can be closed or undone (web #54, #61, #63, #65 to #69); Add lead needs an email (web #55); staff menu grouped into sections (web #53).

**Status check, 2 December 2026:** migrations 0001 to 0020 are applied. Test mode is merged and only runs on your own computer (`ENVIRONMENT=local`), so it is already off on UAT. The restore drill workflow and the security tests by role exist (API #44) but the drill has never been run. Website and portfolio form changes (website #78, portfolio #38) and the lead alert (API #45) stay open until go-live.

**Status check, 5 December 2026 (verified from the pull request lists in both repos; migration status not verified):** step 3 is mostly built. Phases 4 and 5 are done. Phases 6a to 6c, 7 and R38 are merged into `uat` (web #146 to #150, service #93 to #96), then Automations (web #159, #162; service #99), the Client inbox (web #165; service #101), the small fixes (web #158; service #98), Phase 8 hardening (service #100) and the rename of docs and package names (web #160) as well. No pull request is merged into `main`. Migrations 0057 to 0060 are merged, migration status to confirm. The "Next step, proposed 3 December 2026" section below is out of date: Messages channels were not built, but Phases 4 to 7 were. Still open: the owner's UAT checks, step 3's second Supabase project and Phase 8 owner items, the repository and Worker rename, Macro import, go-live and the summary.

- [ ] 1. **Finish the CRM checks** (about 10 to 15 build hours in total). No migration unless a security gap needs one.
  - [x] Test mode off on UAT (local only by design; API #40, web #42 merged)
  - [x] Restore drill. Run by the owner on 2 December 2026, passed (rebuilt a scratch database from the encrypted backup)
  - [ ] Assistant one-week Messages test. Assistant added and signed in on 2 December 2026 (sign-in code fix, API #49). You: get the confidentiality agreement signed, use Messages instead of Macro for a week
  - [x] Security tests by role: role matrix tests exist; Supabase security advisor and audit checked 2 December 2026 with no blocking findings. Dependency updates on the API repo: #47 fine to merge, #48 on hold (needs a vite dependency), #15 and #16 passed checks (run the nightly backup once by hand after merging #15). Optional later: index 15 foreign keys (needs a migration)
  - [x] Accessibility check on every staff screen at desktop and phone width, fixes in the same PR (web #50, 2 December 2026, zero automated findings on 14 screens). You: optional 15-minute VoiceOver check
  - [ ] Phone layout: screenshots of every staff screen at phone width are in project files `crm/screens/checks-2026-12-02/`. You: look at them on your phone (20 minutes)
- [~] 1b. **Messages channels and iMessage-style chat**. Look part done: chat bubbles, your messages on the right, grouped by sender, no list bullets (web #52, merged 3 December 2026, no migration; check on UAT still to do). Channels and the migration still wait for your answers below.
  - Earlier note (2 December 2026): (owner, 2 December 2026; also in the "BACKLOG IDEAS" Google Doc). Owner's words: "I want to improve the message functionality. I want to have different channels which resemble topics and messages go in there. Don't show unordered list bullet points for messages and make the UI rather like iMessage in those channels." Nothing is built until you say go.
  - What it means: (1) several team channels, each one a topic, with messages posted inside a channel (today there is one team chat plus comments on each contact's record); (2) no list bullets in front of messages; (3) iMessage-like chat inside a channel: bubbles, your own messages on the right, timestamps, messages grouped by sender, works at phone width, accessible (WCAG 2.2 AA and DESIGN.md).
  - Rough estimate: about 8 to 12 build hours, 30 minutes of your time to test on UAT. Points 2 and 3 alone (look only, the current team chat and record comments) are about 2 to 3 hours with no migration and could go first.
  - **Migration:** yes, probably (a channels table and a channel on each team message; the existing team chat becomes the first channel, "General"). Decision card before it is applied.
  - Open questions for you: who can create, rename or archive channels (owner only, or the assistant too); what the assistant can do in channels (read and write in all, or only some); staff only, or could a channel ever be shown to a client (recommended: staff only, client messages stay separate as today).
- [~] 1c. **Hub shows what the client sees** (owner, 3 December 2026: "I want it to be reflecting what the client stage is showing"). No migration: the hub reads the same steps and project phase as the client's portal, so nothing is copied and the two cannot disagree. Merged into uat on 3 December 2026 (API #56, web #62): a Won lead waits on top of the Clients tab as "Won, waiting to be added as a client" with an Add client button, and leaves the Pipeline once it is added; the Stage column in Contacts shows the client's phase and who has the ball ("Onboarding · waiting on the client", "Project · waiting on you · 1 overdue"); the contact record has a "What the client sees now" panel (phase strip, their next step, who has the ball, all steps in the client's own words); the Project stages menu item is now a real page that groups every open client project by phase. Steps are still managed on the client page. You: check on UAT with a test client (10 minutes). Not built, ask first: hiding single steps from the client (needs a migration, decision card), and moving a client to the next phase from the contact record
- [~] 1d. **Proposal value, Closed column and revenue** (owner, 3 December 2026; merged into uat 3 December: API #57, web #64; migration 0024 applied). **Your decision:** Lost cards stay on the board for 30 days today. Keep 30, or pick another number; a change is a one-line migration (decision card). The Proposal card's "Yes, sent" step now asks for the proposal value; the contact record has a "Proposal value" box and an optional link to the proposal file (Drive). The value stays on the deal when it is Won, so it is the client's contract value. Won and Lost share one small Closed column (Won above Lost; Lost shows for 30 days with its reason). The Funnel page shows revenue by month (Won and Lost) and what is still open. Not built: reading the value from your sent proposal emails (a scheduled Claude job later; it would only suggest a value, never save one)
- [x] 2. **Macro stages cut down** (done 2 December 2026, owner approved the list). The Outreach pipeline now has 9 stages: New, Contacted, Call booked, Qualified, Proposal sent, Client, Past client, Nurture, Closed. All 98 entries kept (27 New, 43 Contacted, 3 Qualified, 1 Proposal sent, 1 Client, 19 Nurture, 4 Closed). On hold, No response and the two Partner entries went to Nurture (Partner entries start their Next step with "Partner / referral source."); Not a fit and Do not contact went to Closed. The RFPs pipeline is unchanged. Nothing in the portal changed
- [~] 3. **Portal Phases 4 to 8**, as in section 15 (files and audit, project and approvals, requirements and invoices, notifications, launch prep). Phase 4 brings the assistant's download logging (finishes CRM 4). You: R2 payment method, buckets and secrets for Phase 4; decisions D1 to D6. **Each phase has migrations** (decision card each) **Update 5 December 2026:** Phases 4 and 5 done; 6a to 6c, 7 and R38 merged (migrations 0052 to 0056 recorded as applied by the owner); Phase 8 partly built (guard tests, scripts, launch checklist, merged). Not done: the second Supabase project, restore drill on production, D2, the pilot.
  - [ ] Second Supabase project (Free plan), at the start of Phase 8. You: create it and set it up from the "At launch" list above (45 to 60 minutes). This becomes the production database
- [~] 4. **Rename to TRTS Hub, with `hub.` for staff and `portal.` for clients** (owner decision, 5 December 2026, replaces the name trts-business-hub; details and owner answers in `docs/phases/naming-and-hostnames-2026-12-05.md`; rename done 11 December 2026, address split not built). Before launch and not during a build phase, with your go-ahead first (checklist under "CRM" above). About 2 to 3 build hours, 45 minutes of your time **Update 5 December 2026:** docs, package names and page title are renamed (web #160, merged). The GitHub repositories, Cloudflare Workers and hostnames are not renamed by that pull request; steps are in `docs/phases/rename-and-second-project-steps.md`. **Update 11 December 2026:** done and checked in Cloudflare: both repositories renamed (`trts-hub-web`, `trts-hub-service`); Workers `trts-hub-web-uat`, `trts-hub-web-prod`, `trts-hub-service-uat`, `trts-hub-service-prod`; `hub.` and `portal.` have DNS records and routes to the UAT Workers (web #233, #234; service #132). Still open: each address serving only its own side, the two address settings, links in emails, both addresses in the Supabase redirect lists, and the first production deploy (the prod Workers have no variables, secrets or routes yet).
- [~] 4b. **Sign-in hardening** (security check of 11 December 2026; owner decision, 11 December 2026: the open items below are a **before prod** step, done before step 7, Launch, and before any real client or real data). Why: the Supabase project address and public key sit in a public repository, so someone can call Supabase Auth directly and skip the API's protections; a 6-digit code is only 1,000,000 values.
  - [x] Wrong-code lockout per account: 5 wrong tries refuse the code until a new one is requested (service #135, migration 0075 applied on UAT)
  - [~] Turnstile check on the sign-in screen (web #237, service #136; widgets and secrets for uat and prod exist; merge the web pull request first, then the service one; look at the box on UAT afterwards)
  - [~] Address split `hub.` and `portal.` (service #134 merged; web #236 open)
  - [ ] **Before prod. Replace the exposed Supabase key.** You: create a new publishable key (Project Settings, API Keys); set it as the secret `SUPABASE_PUBLISHABLE_KEY` on both service Workers and the previews base config; after UAT sign-in works, revoke the old key. Claude: a small pull request so the Worker reads that secret and `wrangler.jsonc` no longer holds the key (the key is only used by the Worker, never by the browser; also used by the keep-awake job). The old key stays in git history, so treat it as copied.
  - [ ] **Before prod. Check the other keys.** You: in API Keys, disable the legacy `anon` and `service_role` keys if unused. First find out whether the Worker's `SUPABASE_SERVICE_KEY` is a legacy key or a new `sb_secret_` key; if legacy, replace it before disabling.
  - [ ] **Before prod. Make both repositories private** (GitHub, Settings, Danger zone). Hides the project address and docs from scraping; it does not remove the old key from history.
  - [~] **Before prod. Longer sign-in code.** You: Supabase, Authentication, Email: code length 8 and expiry 300 seconds (the 6-digit and 600-second values in the "At launch" list change with it, for both projects). Claude: the app accepts 6 to 8 digits (contract, sign-in screen) with tests: done, checked 15 December 2026. Left: your dashboard setting for production.
  - [ ] **Before prod. Watch for direct calls:** in the Supabase logs, a `/auth/v1/verify` request from outside Cloudflare's address range means someone went around the Worker. Claude can write the check and run it on a schedule.
  - [ ] Supabase rate limits (owner dashboard check, 11 December 2026): all the Worker's calls reach Supabase from one Cloudflare address, so Supabase's per-address limits are one shared bucket for the whole app. Keep token verifications at about 30 per 5 minutes (not 10), token refreshes and sign-ins at the defaults, emails at 20 an hour. The "At launch" list for the second project says 10 sign-ins per 5 minutes; use these values instead.
  - [ ] Supabase Attack Protection captcha (optional): covers direct code requests; a Turnstile token works once, so the API and Supabase cannot both check the same token. Decide only if the key replacement is not done.
- [ ] 5. **Macro import into the production database** (one-time, towards the end): contacts, companies, 98 outreach entries and the RFP entries the scheduled job added. Import into a copy first, compare counts, duplicate check, spot-check list for you. About 4 to 6 build hours plus 2 to 3 hours of your time. You: export from Macro. Writes real data, so it gets a decision card
- [x] 5b. **CSV import into Contacts, a pipeline that cannot overflow, and motion** (built 5 December 2026 on uat: import engine 0061, Add to pipeline and limits 0062, motion foundation with Pipeline cards, Import progress and Today items, Today's few 0065; Macro import into production still waits for the owner; full plan in `docs/phases/import-contacts-and-motion-plan-2026-12-05.md`). Replaces the Add lead button with Add contact and Import contacts; imported people sit in Contacts with no deal until you add them to the pipeline in small batches; limits and quiet-lead rules keep New and Contacted short; the same importer does the Macro import (step 5). Motion: a reduced-motion-safe foundation first, then screen by screen. **Migration** for the import (decision card). About 14 to 22 hours for the import, 10 to 16 for the pipeline limits, 4 to 6 for the motion foundation. Needs your answers in the plan first
- [~] 5c. **Marketing accounts (Instagram, Facebook, LinkedIn) and Reports (CSV exports of clients, pipeline, projects, invoices and more)** (Reports built 5 December 2026, migration 0063, ten CSV reports, owner only; Marketing Stage A accounts list built, migration 0064; Stage B real connections and the newsletter NOT built, they wait for the platform proof and the owner; full plan in `docs/phases/marketing-accounts-and-reports-plan-2026-12-05.md`). Reports need no migration (12 to 18 hours for the page and six reports, owner only, logged). Marketing Stage A, a list of the business's accounts, is 4 to 6 hours with one migration; Stage B, real connections to Meta and LinkedIn, is 18 to 28 hours after a proof of platform access and your developer-app setup. The newsletter (CRM 3b) stays later, after decision C6. Needs your answers in the plan first
- [ ] 6. **Close Macro** after one week of work in the CRM, with Macro kept read-only that week. Your decision
- [ ] 7. **Launch (go-live):** (needs step 4b done first) merge uat into main, switch the default branch and the Cloudflare production branch (see "At launch"). Website form and price estimator switch to portal leads at the same moment (website #78, portfolio #38, API #45). Formspree stays on until the portal form is tested on the live domain. You: Turnstile keys and allowed origins. About 2 to 3 hours
- [ ] 8. **Summary and daily brief** once all clients are imported. Claude reads the database or a Drive file, whichever is easier (decided when this starts). First a short summary on request (3 to 5 hours), then a scheduled morning email to you and your assistant (8 to 14 hours). Private notes are never sent to Claude. The full claude.ai connector (12 to 20 hours) only if this falls short
- [~] 9a. **Email in the hub, started 8 December 2026** (owner). Steps, rules layer (8 to 14 h, no AI), Claude connector (MCP, 12 to 20 h) and internal chat later: `docs/phases/email-steps-and-rules-2026-12-08.md`. Step 1, the inbox shell, is on a feature branch; Workspace (owner, 1 to 1.5 h) and the sync migration are next, each with a decision card.
- [ ] 9. **Later, if wanted:** Email in the hub (needs the Google Workspace hello@ move, $7 a month, then 25 to 35 hours); RFP tracker screen if the scheduled job is not enough (6 to 10 hours, Migration); newsletter (CRM 3b); visit counts per tracked link (Migration)

### Next step, proposed 3 December 2026 (waiting for your OK; nothing built yet)

> **Out of date (5 December 2026):** kept for the record. Phases 4 to 7 listed below were built and merged; see the status check above. Messages channels (item 1) were not built.

**Owner's choice, 3 December 2026: Messages channels first** (rest of 1b), then Phase 4. Claude's recommendation had been Phase 4, files and audit, for the reasons below.

**Phase 4, files and audit (now second).** It is the first step on the path to launch that is not built yet, and every later step (Phases 5 to 8, rename, Macro import, go-live) waits behind it. Today a client has to email documents to you; Phase 4 lets them upload into the portal and lets you share signed documents. It also finishes CRM 4 (the assistant's download log).

- What gets built: private R2 storage, uploads and downloads with 5-minute links, file type checks, three folders per client, signed documents read-only, a log of every download and upload, and the test that one client can never open another client's file. Nightly backup moves to its own R2 bucket.
- About 12 to 18 build hours (Phase 4 plus the two-repo extra). **Migration:** yes, one (file records and the download log), decision card before it is applied.
- You, before the build starts (about 30 to 45 minutes): add a payment method to Cloudflare R2, create the two private buckets and an R2 token, add the R2 secrets in Cloudflare and GitHub (Claude gives the steps). After the build: the 1 GB phone upload test and a cross-client check on UAT (about 30 minutes).
- No decision needed before Phase 4. D2 (how long files are kept, section 2.3) is needed by Phase 8; the upload screens are built so the retention period can be set later.

**Then, in this order** (hours are build hours; your time in brackets):

1. Messages channels (rest of 1b, chosen to go first): about 6 to 10 h now the look is done (30 min test). **Migration** (channels table, today's team chat becomes "General"). Needs your 3 answers in 1b first. Can run while the assistant's one-week Messages test is going.
2. Portal Phase 4, files and audit: 12 to 18 h (45 min setup, 30 min test). **Migration.**
3. Portal Phase 5, project and approvals: 22 to 32 h (1 h test). **Migration.**
4. Portal Phase 6, requirements, invoices and weekly note: 9 to 14 h (30 min test). **Migration.**
5. Portal Phase 7, notifications and polish: 10 to 15 h (30 min test). **Migration** likely (notifications table).
6. Second Supabase project (Free plan; D1: no Pro), then Phase 8 hardening and launch prep: 10 to 15 h (45 to 60 min setup). Migrations run on the new, empty project. Follow `docs/phases/rename-and-second-project-steps.md`.
7. Rename to trts-business-hub: 2 to 3 h (45 min). No migration.
8. Macro import into production, close Macro, go-live, then the summary and daily brief (steps 5 to 8 above). The import writes real data: decision card.

**Small items, any time (no build step of their own):**
- Your UAT look at everything merged on 3 December (Calendar with your real links, Send proposal and value, Closed column, client stage panel, chat bubbles) and the phone screenshots in step 1. About 30 to 40 minutes.
- Lost cards: keep 30 days or change it (see 1d). A change is a one-line **migration**.
- Dependency updates on the API: Claude reviews #15, #16, #51, #52 and #53 and tells you which are safe to merge (about 1 hour, no migration). Run the nightly backup once by hand after #15.
- Assistant one-week Messages test: confidentiality agreement signed, then a week in Messages instead of Macro.
- Passkeys: Supabase added passkey sign-in as a beta in May 2026 (the API may still change). Recommended: wait until it is out of beta, then about 4 to 6 h to offer passkeys to you and the assistant alongside the authenticator. No migration expected (Supabase stores the keys).
- Books link to Ledgerline in the menu: about 1 h, no migration.

**Books:** only a link to Ledgerline from the hub menu (about 1 hour, no migration), added whenever convenient.
**Paused:** Email module, Claude inside the hub, newsletter, Books pages in the hub.

<details>
<summary>Replaced: CRM next steps of 25 November 2026 (kept for the record)</summary>


Pick these up one at a time, in this order. Hours are build hours (mostly Claude) plus your own time. A step marked **Migration** changes the database: Claude asks with a decision card before it is applied, as with every migration so far. Secrets are always added by you in Cloudflare, GitHub or Supabase, never pasted in chat.

- [ ] 1. Test mode finished (thread "Temporary login bypass for UI testing", open PRs service #40 and web #42). You: merge when that thread says it is ready. Before steps 4 to 6 and before launch, test mode is off. No migration.
- [ ] 2. Invite your assistant and start the one-week Messages test. You: add the assistant in Settings > Team and roles, get the confidentiality agreement signed, then use Messages instead of Macro for a week. About 0 build hours, 30 minutes to set up plus the week. No migration.
- [ ] 3. Second Supabase project for tests. You: create it (the free plan has a free slot) and set it up from the "At launch" list above; add its connection string as a GitHub secret. This is the Phase 8 test project, made earlier so the restore drill never touches the live data. About 1 build hour (help and check), 45 to 60 minutes of your time. Migrations run on the new, empty project only, so no card for the live database.
- [ ] 4. Backup restore drill (CRM 7). Claude adds a manual "restore drill" GitHub workflow that decrypts last night's backup and loads it into the test project, then counts rows against the live one. You: run it once from the Actions tab and read the result. About 1 to 2 build hours, 30 minutes of your time. No migration on the live database.
- [~] 5. Security tests by role (CRM 7): owner, assistant and client. **Built:** role matrix tests (401 for nobody, 403 for a client on every staff route, assistant limits) and archived/removed lock-out tests; security advisor checked again 15 December 2026 on the UAT database (only the deliberate "RLS on, no policies" notes and leaked-password protection, which does not apply to emailed codes); no open dependency updates on the API repo (hono 5 upgrade is service PR #161). **Left for you:** the 30-minute click-through on UAT. Automated tests for every staff and client endpoint (assistant refused on every change except messages; client refused on every staff and CRM route; two clients cannot see each other; archived and removed people locked out), Supabase security advisor check, the three open dependency updates on the API repo reviewed. You: a 30-minute click-through on UAT with a written script (owner, assistant test account, Test Client Co). About 2 to 4 build hours, 1 hour of your time. **Migration only if a test finds a gap** (decision card first).
- [ ] 6. Accessibility check (CRM 7): automated check and keyboard pass on Today, Contacts, a contact record, Pipeline, Funnel, Messages, Team and roles and Preview client, at desktop and phone width; fixes in the same PR. You: optional 15-minute check with VoiceOver. About 2 to 3 build hours. No migration.
- [ ] 7. Phone layout (CRM 7): screenshots of every staff screen at phone width, fixes. You: look at them on your phone (20 minutes). About 1 to 2 build hours. No migration.
- [ ] 8. You approve closing Macro: when steps 2 and 4 to 7 pass. You: decide. Macro data stays until the import in step 12.
- [ ] 9. Before launch: rename to trts-business-hub (checklist above). You: go-ahead first, then rename the repos and reconnect Cloudflare Workers Builds. About 2 to 3 build hours, 45 minutes of your time. No migration.
- [ ] 10. Portal Phases 4 to 8 (files and audit, project and approvals, requirements and invoices, notifications, launch), as in section 15. Phase 4 brings the assistant's download logging (finishes CRM 4). You: R2 payment method, buckets and secrets for Phase 4; decisions D1 to D6. **Each phase has migrations** (decision card each).
- [ ] 11. Small CRM extras, only if you want them: visit counts per tracked link (**Migration**, 2 to 4 h) and the morning Today email (decision C4, 2 to 3 h, no migration).
- [ ] 12. One-time task at the end: Macro import and switch-over (CRM 6). You: export contacts, companies and pipeline from Macro as CSV and spot-check the result. About 4 to 6 build hours, 2 to 3 hours of your time. No schema change, but it writes real data into the live database, so it gets a decision card too.
- [ ] 13. Optional, later: newsletter (CRM 3b). You: decision C6 (consent wording) first. About 10 to 15 build hours. **Migration** (decision card).
- [ ] 14. Proposal stage and Send proposal button (owner request 3 December 2026): the stage is now called Proposal; each Proposal card and the contact record show "Proposal sent <date>" or "Proposal not sent yet". Send proposal opens a Gmail compose window with the draft filled in (no secrets, no email API); you attach the proposal file, send it, then press "Yes, sent" so the date is stored and logged on the timeline. The portal cannot see whether the email really went out, and a link cannot attach files. **Migration** 0023 (adds the sent date, board and record fields): You: approve before it is applied. Draft wording lives in src/lib/proposalEmail.ts; replace it with your own template text. Later, when the Email module exists, the same button can use its templates.

- [ ] 15. Automations screen (owner request 4 December 2026), placed after Phase 4 files and audit. One staff screen to see, switch on or off, edit and add automations; email template editing; run log; follow-up emails and review-request email. About 20 to 30 build hours. **Migration** (automation rules, templates, run log): You: approve before it is applied. See the addendum.
- [ ] 16. Optional intake forms in onboarding (owner request 4 December 2026). About 8 to 12 build hours. **Migration** (form definitions and answers): You: approve before it is applied. See the addendum.
- [ ] 17. Invoice list per project with Unpaid and Paid (owner question 4 December 2026): not built, no table exists yet. Planned as part of Phase 6 (section 11.4). Staff-only first version 4 to 6 build hours; the client view is already part of Phase 6. **Migration** (decision card). See the addendum.
- [x] 18. Follow-up timing settings (owner request 7 December 2026). **Done 7 December 2026:** service PRs 118 and 122 (migrations 0069 and 0070, both applied), web PRs 210, 211, 212 and 214, checked by the owner on UAT. Each rule now chooses its wait in the rule form: a timing from the list (number greyed out, set in Settings), its own number, or a new timing added on the spot. Owners can add timings and delete the ones they added when no rule uses them. a Settings section that holds the default wait for every follow-up moment, plus a per-contact override that can be reset to the default. Also fixes the starter rules so a check-in stops when the stage has moved. About 10 to 15 build hours. **Migration** (timing defaults, contact overrides; decision card first). See addendum "December 7, 2026".
- [x] 19. Three more starter rules, all Off (owner request 7 December 2026). **Done 7 December 2026** (migration 0069 seeded five rules and two emails, all Off; applied): A, rebooking email after a cancelled or missed call; B, task on Today when a deal goes quiet; C, a gentle referral ask after a project closes. About 6 to 11 build hours, in the same migration as item 18. See the same addendum.

- [ ] 20. Automations to take on (owner request 11 December 2026): the list A1 to A13 in `docs/business-hub-plan.md` section 12. You: rank the order and add any manual step that is missing. Each item that changes the database gets a decision card first. Activepieces is not added.

</details>

## Addendum, November 13, 2026: Backup signing provider

**Decision:** Keep PandaDoc Free for the Services Agreement. When its 5 documents for the month are used up, send further agreements from Documenso's free hosted plan (another 5 a month, up to 10 signers each). That allows up to 10 free agreements a month.
**Why:** PandaDoc Free blocks new documents after 5 a month until the limit resets. Upgrading (Starter, $19 a month billed yearly or $35 monthly) is the other choice for a busy month. Documenso's hosted service signs with a certificate Adobe trusts, according to Documenso's own blog (August 2026).
**How it works in the portal (about 2 to 4 build hours, in the admin console phase):**

* The signature step stores which provider was used (PandaDoc or Documenso) and the date it was sent.
* The admin console shows a counter, for example "PandaDoc: 4 of 5 used this month".
* When you prepare an agreement, the portal suggests PandaDoc until 5 have been sent that month, then Documenso.
* You create the agreement in that provider and paste its signing link, as today. The client's step says "Opens in PandaDoc" or "Opens in Documenso". You upload the signed PDF as today.
* No automatic sending or status sync: on the free plans PandaDoc's API counts toward the same 5 and has no webhooks, and Documenso's free plan API access is not confirmed.

**Set up once (owner):** put the same Services Agreement as a template in both tools; make sure the lawyer's OK covers signing with either provider; test sends count toward the 5, so test with drafts.
**Open check (owner):** open an agreement signed in PandaDoc in Adobe Acrobat Reader. "Signed and all signatures are valid" means PandaDoc is trusted by Adobe. If it is not, consider making Documenso's hosted service the main tool ($0 for 5 a month, $25 a month unlimited).
**Later option:** signing inside the portal with automatic status uses Documenso Cloud Teams ($40 a month, Vue embed component and webhooks). Self-hosting Documenso is not recommended. Details: `docs/esign-comparison.md`.

## Addendum, December 4, 2026: Automations, intake forms and invoice list

Owner requests of 4 December 2026. This is planning only: no migration is applied and no code is written until you approve each step.

### A. Automations screen (after Phase 4, about 20 to 30 build hours)

**What you get:** one staff screen called Automations where you can see every automation, switch it on or off, edit it, and add a new one without a code change. The assistant role can view the screen but not change anything.

**An automation is a rule with three parts:**

| Part | Choices |
| :---- | :---- |
| Trigger | Discovery call booked or held (from Cal.com), proposal sent, stage changed, client step done, project closed, no reply after a set number of days |
| Wait (optional) | Minutes, hours or days, counted in business time (Eastern) |
| Action | Send an email (from an editable template), create a task on Today, change the stage, add a tag |

**Also on the screen:**
- **Email templates:** edit subject and body in plain text with fields such as the contact's first name and project name. Wording follows the brand voice (warm, plain, no pressure). A "Send me a test" button sends to your own address only.
- **Run log:** every time a rule fires, one line with the rule, the contact, what happened and when. Failed sends show the reason. A skipped run (for example, contact asked not to be emailed) is logged too.
- **Safety rules:** emails go through Resend from the existing sending domain; one email per rule per contact; never email a contact marked do-not-contact; every marketing-style email carries the opt-out line; a "Pause all automations" switch at the top.

**Two gaps this closes (shipped as starter rules, off until you switch them on):**
1. **Follow-up after a discovery call or proposal:** a short note one day after a discovery call, and a gentle check-in a few days after a proposal is sent if the stage has not changed. Stops when the contact replies or the stage moves.
2. **Review request after a project closes:** one email a set number of days after you close a project, asking for feedback or a short review. Nothing is published without the client's permission (this matches the no-testimonials-without-permission rule).

**How it runs:** a scheduled job (Cloudflare Workers cron, every 15 minutes) reads due rules and sends through Resend. No new paid service.

**Migration (needs your approval before it is applied):** new tables for automation rules, email templates and the run log, with staff-only access rules and tests that a client can read none of them. **Hours:** 20 to 30, including the two starter rules and their wording (about 3 to 5 of those hours).

**Your part:** approve the migration, review the starter email wording, and switch each rule on yourself.

### B. Optional intake forms in onboarding (about 8 to 12 build hours)

**What you get:** an optional Form step type. You add it to a project's onboarding steps from the step templates; it is off by default, so existing onboarding is unchanged.

- A form is a short list of questions you define (short text, long text, choice, yes or no, date). Each question is written in plain language, can be skipped, and says why you ask.
- The client fills it in on the portal, can save and come back, and can see what they sent.
- **Filling the record:** each question is mapped to a field on the client or contact record (for example job title or organization size). Every answer is also written to a context note on the record, headed "What their project is about", with the date and the form name, so you see it on the contact and on the timeline.
- Answers never overwrite a field you filled in yourself: a different value is held for you to accept, with the old and new value side by side.
- Trauma-responsive rules apply: no sensitive questions by default, every question skippable, a "Why we ask" line, nothing asked twice.
- Staff can read answers; clients see only their own organization's; the assistant role is read-only.

**Migration (needs your approval before it is applied):** new tables for form definitions and answers, plus a context-note link on the record, with access rules and two-client separation tests. **Hours:** 8 to 12. **Your part:** write or approve the first form's questions.

### C. Invoice list per project with Unpaid and Paid

**Answer: yes, it is possible in the current setup, but it is not built yet.**
- **What exists today:** only the deposit invoice step (step 4 of onboarding). It stores a link slot for the invoice link and you mark the step done once the payment arrives. There is no invoices table and no per-project list in the database or the screens.
- **What is planned:** section 11.4 already defines an `invoices` table (project, module, label, amount, status draft, sent or paid, link) and Phase 6 (8 to 12 hours, together with requirements and the weekly note) includes the client's invoice list. Payments stay outside the portal (PDF or Mercury pay link); you mark Paid by hand.
- **Where it lives (owner, 4 December 2026):** a **Finance** group in the staff navigation bar with two sub-items:
  - **Invoices:** one global list across all projects. Columns: client, project, label, amount, sent date, follow-up date, Unpaid or Paid, link. Filter by project or client, and sort overdue follow-ups first. Each project page shows the same list filtered to that project. Staff only at first; the client view stays in Phase 6.
  - **Accounting:** a link that opens Ledgerline Books in a new tab (Ledgerline stays a separate system for bank and tax data). A later option is a read-only summary per client inside the portal, which needs a read-only database user and the planned Ledgerline move to a private Supabase project (about 6 to 10 more hours, not part of this first version).
- **Today:** "Invoice follow-ups due" and an overdue count, using the same approach as the existing follow-up tasks. The follow-up date can also trigger a reminder email through the Automations screen.
- **Link with Ledgerline:** Ledgerline records money that has already moved (it has no sent-invoice or pending-revenue tracking). The shared client id on Ledgerline's customer payees lets a matching deposit suggest "Mark paid"; you confirm. No automatic sync in the first version.
- **Size:** about 6 to 9 build hours (Finance nav, Invoices list, follow-up date, Today card) and one migration (the planned `invoices` table plus a follow-up date, staff-only access rules; needs your approval before it is applied).
- **Decision for you:** build the staff-only list early (after Phase 4), or leave it inside Phase 6. Recommendation: build it together with Phase 6 unless you are already sending invoices that need tracking now.

## Addendum, December 4, 2026 (evening): Invoice files, the all-invoices list and Ledgerline pending invoices

**Owner decision (4 December 2026):** invoices are saved per client and also listed in one place, and Ledgerline records pending invoices. All three are wanted.

### 1. Per client: Invoices group in Files (built)

- Files has a third group, **Invoices**, on both ends. You pick "Invoices" in the upload menu, or send the deposit invoice as a file from the onboarding step. The client can read and download it, and cannot remove it.
- The deposit step offers **A link** or **A file** (for example an ACH form to sign). A file is saved as an Invoices file and sent to the client as an action in one go. The step shows the file name with Download and Remove.
- Needs migration 0046 (deposit invoice action without a link) and 0047 (invoice purpose, file kept on the action), both applied by the owner.

### 2. All invoices in one place (Phase 6, as in addendum C)

The staff-only Finance > Invoices list stays planned for Phase 6. When it is built, it reads the Invoices files and the `invoices` table together, so a file sent from a step already appears as a row (client, label, amount, sent date, Unpaid or Paid). Amount and status are entered by hand until Ledgerline is linked.

### 3. Ledgerline records pending invoices (to design, not built)

Today Ledgerline records money that has already moved, so there is no place for an invoice that is sent but unpaid. Proposed shape, to confirm before any build:

- A **receivable** record in Ledgerline: customer (the existing customer payee), invoice number, amount, date sent, due date, status Pending or Paid, and an optional portal client id and link back to the portal invoice.
- Pending receivables are shown separately from bank transactions and are not counted as income until paid (cash basis stays as today; confirm with your accountant).
- When a matching deposit arrives, Ledgerline suggests marking the receivable Paid and you confirm. The portal's Invoices list can show the same status.
- First version: entered by hand in Ledgerline, or copied from the portal list. A later version can send an invoice from the portal to Ledgerline through an API (needs a design for sign-in between the two systems).
- Rough size: 8 to 12 build hours in the Ledgerline repository, one migration there. This is an estimate to be confirmed after Ledgerline's own plan is reviewed.

**Open questions for you:** (a) should pending invoices count in Ledgerline reports as "expected income", shown apart from actual income; (b) is hand entry acceptable for the first version; (c) do you want the portal to push invoices to Ledgerline later.

## Addendum, December 7, 2026: Follow-up timing and three more starter rules

Owner request of 7 December 2026, after comparing 15 HubSpot sample workflows with this plan (report: `business-hub/hubspot-workflows-vs-plan-2026-12-07.md` in the project files). Planning only: no migration is applied and no code is written until you approve each step.

### What I checked in the code first (trts-hub-service, uat, 7 December 2026)

- The Automations screen (migration 0059) has eight fixed triggers: stage reached, call booked, proposal sent, step done, deliverable approved, project closed, invoice sent, invoice paid. There is **no trigger for a cancelled call, a missed call or a quiet deal**. Adding one means a migration, because the list is fixed in the database.
- Cal.com sends the cancel event to the portal already (`BOOKING_CANCELLED`), and the deal moves back to Contacted. Cal.com's no-show event is **not** handled. The wait on a rule is 0 to 60 days.
- The three starter rules are Off: 1 day after a call (counted from the call), 5 days after a proposal is sent, 7 days after a project closes.
- Pipeline limits live in one database function with fixed numbers (New 25, Contacted 25, 8 cards per column, **quiet after 21 days**). They cannot be changed without a migration.
- **A gap to fix first:** a rule's conditions (for example "the deal is still in Proposal sent") are only checked when the event is read, not when the email is due. So the proposal check-in, 5 days later, would still send if the deal was won or lost in between. The plan above says it "stops when the stage moves". It does not yet. This must be fixed before anyone switches that rule on. Stopping when a contact replies cannot be done yet, because replies arrive in Gmail and not in the hub, until the Email module exists.
- Each deal already has an exact follow-up date (`follow_up_on`) that shows on Today. That stays as it is: a date you pick by hand for one deal.

### A. Settings > Follow-up timing (the one place for timing)

**Name:** Follow-up timing. **Who:** the owner can change it, the assistant can see it, clients can never read it.

**What it is:** a short list of follow-up moments. Each row has one default number of days that applies to everyone. Contacts with their own number are listed below it.

| Moment | What happens | Default wait | Built on |
| :---- | :---- | :---- | :---- |
| After a discovery call | Thank-you email | 1 day after the call | Starter rule 1 |
| Proposal sent, no change | Check-in email | 5 days | Starter rule 2 |
| Call cancelled or missed | Rebooking email (A) | 1 day | New |
| Qualified, nothing happening | Task on Today (B) | 14 days | New |
| Proposal sent, nothing happening | Task on Today (B) | 7 days | New |
| New, Contacted or Call booked, quiet | Shown in the quiet-leads list | 21 days | Pipeline limits, now fixed in the database |
| Project closed | Review request email | 7 days | Starter rule 3 |
| Project closed | Referral ask (C) | 14 days | New |

Rules for the list:
- Each row shows the days, whether its rule is on or off (the switch stays on the Automations screen), and a "Reset to default" button for the row itself.
- Allowed range is 0 to 60 days, the same as rules today. A 90-day win-back check-in would need a wider range, which is one reason that idea is on hold.
- Emails still go out only between 9:00 and 17:00 Eastern on weekdays, and nothing is sent to a contact marked do-not-contact.
- Changing a default writes a line to the activity log.

**One source of truth:** a starter rule does not keep its own number. It points at its row in this list, and the Automations screen shows "Uses the default: 5 days" with a link to Settings. A rule you build yourself on the Automations screen keeps its own number as it does today.

### B. Per-contact timing that overrides the default

- On a contact's page, a small **Follow-up timing** card lists the same moments. Each shows either "Default (5 days)" or "Custom (3 days)" with **Reset to default**.
- You can set a custom number of days, or **No follow-up for this contact** for one moment.
- **Settings > Follow-up timing** shows, under the list, a small table of every contact that has a custom value: contact, moment, custom value against default, and a Reset button. A "Reset all to default" button asks first and says it cannot be undone for the custom numbers.
- **Order of rules:** a contact's custom value wins over the default. A deal's exact follow-up date (above) is separate: a task for "Qualified, nothing happening" is skipped while a future date is set on that deal.
- Changing a default or resetting an override applies to waiting items too: the due time is worked out again when the item comes due, not frozen when it was queued. You can reverse this choice before build.
- Overrides and resets are logged with who changed them and when.

### C. The three new starter rules (all Off, wording follows the brand voice)

1. **A. Rebooking email.** Trigger: a call is cancelled (the Cal.com cancel event we already receive), or you press **Call missed** on the contact or deal (new small button, because Cal.com's no-show event is not connected and connecting it needs a Cal.com webhook change on your side). Action: one short email with your booking link. Stops if they book again. One email per contact.
2. **B. Quiet-deal task.** Trigger: a deal has had no activity for the days in the table, in Qualified or Proposal sent. Action: a task on Today, "Follow up with {organization}". A task for you, never an email to them. The daily check runs on the existing scheduled job.
3. **C. Referral ask.** Trigger: project closed, after the review request. Action: one email asking if they know anyone who could use the same help. No reward wording, no pressure, an easy way to say no. This is a separate template so you can leave it off.

**Also in this step:** re-check the stage when an item is due (the gap above), so the proposal check-in and the quiet-deal task stop when the stage has moved.

**Not in this step (hold):** the 90-day win-back check-in for deals lost for timing or budget, and a yearly check-in for past clients. They can use the same Follow-up timing list later by adding a row.

### D. Migration, size and your part

**Migration (decision card before it is applied; next number after 0068):**
- Widen the list of triggers (call cancelled, call missed, deal quiet).
- A table of default timings (one row per moment above) and a table of per-contact overrides (contact, moment, days or "none", who set it, when). Both staff-only, with tests that a client can read neither.
- A key on each rule that points at its timing row.
- Move the quiet-leads number (21) out of the fixed function into the same defaults table.
- The three new rules and their templates, all Off.

**Build steps:** (1) migration; (2) service: timing lookup with override, due-time re-check, quiet-deal and call-missed events, contract entries; (3) web: Settings > Follow-up timing list, override table and resets, contact card, "Call missed" button, Automations screen shows "Uses the default"; (4) tests: override beats default, reset returns to default, "No follow-up" skips, a moved stage stops the check-in, a client sees none of it, the log records each change.

**Size (rough, not checked against more code):** timing list and overrides 8 to 12 hours, rules A to C and the due-time fix 6 to 11 hours, so 14 to 23 hours together. Checklist items 18 and 19 are the same migration and best built together.

**Your part:** approve the migration; read the wording of the two new emails (A and C); choose your own default numbers; switch each rule on yourself. If you want the Cal.com no-show event connected later, add it in Cal.com's webhook settings (small change, no migration).


## Addendum, December 12, 2026: LaunchBay-style upgrades (built on UAT)

**Source:** the research report "Hub and portal upgrades: what to copy from LaunchBay" (12 December 2026) and the owner's request the same day to build the plan, write the migrations on one branch and simplify the screens. Both repos use the branch name `feature/launchbay-style-hub`; service PR #151 and web PR #264 are merged into `uat`. Migrations 0077 to 0087 are applied to the UAT database only. Technical detail: `docs/architecture.md`, section 19.

### A. What was decided (and why)

1. **Copy outcomes, not screens.** Build only what replaces an existing tool or manual step. Skipped on purpose: saved views, owner filter, Assigned to me, @mentions, emoji reactions, loginless links, an in-app chatbot, a native form builder, realtime updates, automatic sentiment scoring.
2. **Automations are built by us**, not with Activepieces (the plan PR on that was closed; we add the few missing pieces ourselves).
3. **Intake stays in Tally.** A signed webhook saves the answers on the record; the native form step planned on 4 December is not needed for this.
4. **The daily brief is plain code**, not AI. It is Off by default.
5. **Client wording stays calm.** One nudge per item at most, off by default, never to the whole team.
6. Decisions made while building: the Inbox reply, private note and "Create task" are owner only (the assistant reads, marks read and marks done); stage emails for "only when I need to act" also reach the named approver when a project enters the Project stage; replies from the Inbox go to the project conversation.

### B. What was built (all on UAT)

| **#** | **Item (research ID)** | **Status** |
|---|---|---|
| Q1 | Client tracker: expected window per stage, "Right now / Next", opt-in stage-change email (off by default) | Built |
| Q2 | Projects overview table with Active only switch and five milestone columns | Built |
| Q3 | One filter bar (search, status, extras, kept in the address) on Clients, Invoices, Files, Inbox | Built |
| Q4 | Message to task | Built (owner only) |
| Q5 | Tally intake answers saved on the client page | Built (needs the signing secret) |
| N1 | Inbox (replaces Notifications) with All, Unread, Waiting on you; per-client Messages tab; private notes | Built |
| N2 | Project templates (three seeded services, due dates from kickoff) | Built |
| N3 | Automation triggers (file uploaded, step overdue, client message, stage completed), actions (change stage, add steps from a template), six recipe cards | Built |
| N4 | Daily brief (Today card and optional weekday email) | Built, Off by default |
| N5 | Files with "For which step", "Uploaded by", Outstanding filter; client "Still needed" and "Received" | Built |
| UX | Sidebar regrouped; Today quick links; clients searchable by name | Built |
| L1 to L3 | Claude watcher with approval queue, Claude connector (MCP), Gmail in the Inbox | Not built (later) |
| - | Quick "add task" button | Not built: no task screen exists yet |

### C. Build checklist (12 December 2026)

- [x] Branch `feature/launchbay-style-hub` in both repos; four areas built in parallel and merged into it (overview, inbox, templates, automations)
- [x] Migrations 0077 to 0087 written, numbered without gaps, tested on the in-memory database
- [x] Service #151 and web #264 merged into `uat`; tests green (service 589, web 422 at merge)
- [x] Migrations 0077 to 0087 applied to the UAT database after the owner's approval (0082 in three parts)
- [ ] Owner test on UAT (list in D)
- [ ] Set `TALLY_SIGNING_SECRET` in Cloudflare and add the Tally webhook
- [ ] Remove the "Generated by Claude Code" footer from the two PR descriptions (GitHub adds it again on every edit and the session cannot strip it)
- [ ] Before a `uat` to `main` release: owner approves applying 0077 to 0087 to the production database, with a backup first
- [ ] Decide on the later items (L1 to L3) after one real client has used the portal

### D. Owner test list on UAT

1. **All projects:** Active only switch, milestones against a real client, sort and filter, keyboard.
2. **Inbox:** the three tabs, search, open a row, reply, mark done (it returns when the client writes again), add a private note and check the client portal never shows it, create a task from a message and open it from Today. View as the assistant: read only.
3. **Settings > Project templates:** open each seeded template, change a due day; start a project from a template and check the due dates.
4. **Client page:** set stage windows, change one, then check the client's Home shows "This window moved".
5. **As a client:** pick each stage-email choice, move the stage, check one email arrives for the right person only.
6. **Automations:** use a recipe; run the gentle-nudge rule on a step due two or more days ago (one email, and a second cron run sends nothing); switch the daily brief on.
7. **Filters:** bookmark `/admin/accounting/invoices?status=paid&q=x` and reload.

### E. Risks and notes

- The UAT and production databases are separate; only UAT has 0077 to 0087.
- Gaps found in review: the old per-row "What the client sees" expander is gone from All projects (Preview client view covers it); `client_message` email rules send one email per message, so a task or notify rule suits that trigger better.
- Time spent against the research estimate (31 to 49 hours quick wins, 46 to 66 next phase) was not tracked; the whole set of Q and N items was built in one day.

## Addendum, December 12, 2026 (later): owner feedback on the LaunchBay upgrades

Branch `feature/launchbay-feedback` in both repos. Technical detail: `docs/architecture.md`, section 19.7.

- **Inbox:** a compact table of single items (comments, messages, tasks), newest first, with views and filters and counts. Read and done are per item, toggled on each row; marking a whole conversation stays as a secondary option. Tasks made from a message can be edited (title, due date, done); private notes can be changed or deleted. Needs migration 0088 (functions only, no new table); written, **not applied**: the owner approves it on a decision card.
- **Lists:** Contacts, Clients, All projects, Invoices, Files (staff), Team and the Inbox share one compact table (tight rows, thin separators, sticky header, one line per row). Project templates is a table like Automations.
- **Links:** main items are not underlined on staff screens; prose links keep the underline; client pages keep underlined links. Rule added to DESIGN.md.
- **Smaller:** All projects Active only is a labelled switch; the intake panel always shows with an empty state; Books opens the real Ledgerline address with no visible new-tab hint.
- [ ] Owner approves migration 0088, then it is applied to the UAT database; owner retests the Inbox on UAT.

## Addendum, December 12, 2026 (later still): small automations

Branch `feature/small-automations` in both repos. Technical detail: `docs/architecture.md`, section 19.8. Plan items A4, A2 and A10 from `docs/business-hub-plan.md` section 12.

- [x] A4 (Q9): a signed client's Cal.com booking ticks their "Book your kickoff" step (migration 0089); a cancelled booking undoes its own tick.
- [x] A2: scheduled jobs that fail are flagged on Today, and the owner gets one email a day per failed job (migration 0090; switch in Automations, default On). The nightly backup is not covered (it runs in GitHub Actions).
- [x] A10: two starter rules for a step past its date, both Off: a staff-only reminder and the calm client nudge (migration 0091).
- [ ] Owner approves migrations 0089 to 0091, then they are applied to the UAT database; owner retests on UAT.
- [ ] Owner answers: keep the failed-job email On by default? Tick the kickoff step even while the deposit is unpaid? Make the backup report in (needs a token route)?
## Addendum, December 12, 2026 (evening): next plan items that need no approval

Branch `feature/plan-next` in the web repo. Technical detail: `docs/architecture.md`, section 19.8.

- **Built:** the quick "add task" (Today > Your tasks: title, optional date, optional contact, Done on each row; owner adds, assistant reads). It uses the existing endpoints, so no migration. The sign-in wording no longer says "6-digit" for the emailed code (6 to 8 digits are accepted, ready for the 8-digit setting in step 4b).
- **Still waiting on the owner (decision cards):** migration 0088 (Inbox items, written, not applied); the Supabase code length 8 setting; Gmail inside the Inbox, the Claude watcher, the Claude connector and AI daily brief (cost and secrets); kickoff booking ticks step (migration); production release of 0077 to 0088.
- [x] Add task on Today (web, branch `feature/plan-next`)
- [ ] Owner checks Today > Your tasks on UAT: add a task with and without a date and contact, mark one Done, view as the assistant (read only)

## Addendum, December 12, 2026 (night): plan batch 3

Branch `feature/plan-batch-3` in both repos. Technical detail: `docs/architecture.md`, section 19.10. Plan items A5 and A9 from `docs/business-hub-plan.md` section 12, and visit counts per tracked link.

- [x] A5: a deal moved to Won leaves a staff-only welcome draft, a Today task and a log line (migration 0093). Nothing is sent and no project is created; the Invite step makes the project. Discard undoes it.
- [x] A9: Friday weekly update drafts per active project, from finished steps and new files, shown on Today for the owner to send by hand (migration 0094). No AI, no automatic sending.
- [x] Visit counts per tracked link (migration 0092): count and last visit in the Funnel links table. Needs the website to report visits (route `POST /api/public/links/visit`).
- [ ] Lost-card window: not changed (decision log 5 December: keep 30 days). Say a new number if wanted; it is a one-line migration.
- [ ] Owner approves migrations 0092 to 0094, then they are applied to the UAT database; owner retests on UAT. Owner answers: should A5 also create the project row itself? Is Friday noon the right time for the weekly draft?
