# Client lifecycle: one unified version

*Trauma Responsive Training Solutions LLC · Draft, 25 November 2026 · Waiting on owner decisions (section 7)*

This merges three things into one picture:

- the owner's original workflow (Google Doc "Client Onboarding Process", 27 October 2026, six steps),
- what the CRM and client portal actually do today (pipeline stages, lifecycle field, the seven onboarding steps, project phases),
- the owner's new idea of three categories: **Lead**, **Prospect**, **Client**.

Planning only. Nothing here changes code or the database. Where a row says "manual", you (or later the assistant) do it with a click. Where it says "automatic", the system does it without you.

---

## 1. The short version

| Category | Stages, in order | Plain meaning |
| --- | --- | --- |
| **Lead** | To contact, Contacted | We know about them, but no real conversation yet |
| **Prospect** | Meeting scheduled, In conversation, Proposal sent | A real conversation about a project is under way |
| **Client** | Agreed, Signed, Deposit paid, then the portal phases Onboarding, Project, Wrap-up | They said yes to the proposal |
| **Past client** | (none) | The project is finished and the client is archived |

Three side tracks sit outside the main line: **Nurture** (not now, maybe later), **Partner / referral** (sends work, doesn't buy) and **Not a fit / Lost** (stopped).

The owner's idea fits the system well. Two small changes make it complete: the client category needs a **Deposit paid** stage (the original workflow only calls someone an active client after the deposit), and website forms need to be split by type (section 5, item 1).

---

## 2. The unified table: what moves a contact into each stage

"Today" means what the CRM and portal do now (service repo on uat, migrations up to 0019). "Planned" means it's in the plan but not built.

| Category | Stage | Exact action that puts a contact here | Automatic or manual | Where it shows | Owner's original step |
| --- | --- | --- | --- | --- | --- |
| Lead | **To contact** | (a) Someone sends the **general contact form** on the website (public leads route, source "website_form"). A known email adds a note to the existing record instead of a new lead. | Automatic (built, goes live with the website forms change) | New lead, deal in To contact, message on the timeline | 1. Inquiry (general contact form) |
| Lead | To contact | (b) Someone sends a **price estimator request** (same route, source "price_estimator"). | Automatic (same as above) | Same, with the title "Price estimator request" | Not in the original (new) |
| Lead | To contact | (c) You **add a lead by hand**: LinkedIn, referral, event, a list you build. | Manual (Add lead) | New lead with the source you pick | Not in the original |
| Lead | **Contacted** | You send the **first reply or first outreach** (email, LinkedIn message, call). | Manual ("Move to"). Planned: Claude suggests it once Email is in the hub, you accept with one click | Deal stage, stage history | 1. Inquiry ("Contacted, awaiting reply" in the old tracker) |
| Prospect | **Meeting scheduled** | They **book a discovery call on Cal.com**. The Cal.com webhook finds or creates the contact, logs the booking, and moves an open deal from To contact or Contacted to Meeting scheduled. A brand-new person gets a new lead first. | Automatic (built, tested live 24 November) | Timeline "Call booked", Today | 1. Inquiry (book a call) and 2. Discovery call scheduled |
| Prospect | Meeting scheduled | A call is set up **by email** instead of Cal.com. | Manual | Deal stage | Same |
| Prospect | **In conversation** | The **discovery call happened**, you rated the fit Strong or Possible, and they want to move forward. You send the Project Intake Form. | Manual ("Move to"), plus a call note with the fit rating | Deal stage, call note on the timeline | 2. Discovery call, 3. Intake form |
| Prospect | In conversation | They send **"Tell Me About Your Project"** (the custom proposal request, Tally). No call first; proposal due within 3 business days. | Manual today (the Tally form is not connected to the portal). Recommended: connect it so it lands here automatically, with a follow-up date 3 business days out | Deal stage, follow-up date | 1. Inquiry (custom proposal path, skips steps 2 and 3) |
| Prospect | **Proposal sent** | You **send the proposal**. Set the follow-up date for the 3 to 5 business day check-in. | Manual ("Move to" and follow-up date) | Deal stage, Today on the follow-up date | 4. Proposal |
| Client | **Agreed** (pipeline "Won") | They **say yes to the proposal**. You click **Invite to portal**, which opens the Add client wizard. Finishing the wizard sets the deal to Won, changes the record from Lead to Client, and creates the project with the onboarding steps. | Manual click, the rest follows automatically | Contacts tab Clients, client page, portal draft or invitation | 5. Agreement and deposit (start) |
| Client | **Signed** | The **Services Agreement is signed** (portal step 3). You upload the signed PDF and mark the step done. | Manual today. Documenso already sends events to the portal, but they only count signatures; they don't tick the step | Signed documents folder, portal step 3 Done | 5. Agreement |
| Client | **Deposit paid** | The **25% deposit is paid** (portal step 4). You click Mark paid. This unlocks "Book your kickoff" for the client. | Manual | Portal step 4 Paid | 5. Deposit ("Active client" in the old tracker) |
| Client | Onboarding (portal phase) | Starts when the client is invited. Runs through the seven onboarding steps (section 4). | Automatic at invite | Portal phase strip | 5 and 6 |
| Client | Kickoff booked (portal step 7) | The client **books the kickoff on Cal.com** from the portal. | Manual tick today. Planned (Q9): the Cal.com booking ticks the step by itself | Portal step 7, Today | 6. Kickoff meeting |
| Client | **Project** (portal phase) | All onboarding steps are done and you **move the project to the Project phase**. | Manual | Portal phase strip, modules, invoices (75% split across modules) | After 6 (not in the original doc) |
| Client | **Wrap-up** (portal phase) | Last module approved and the last invoice paid. | Not built: the database has only Onboarding and Project. Planned in PRODUCT.md | Not yet | Not in the original |
| Past client | **Past client** | You **archive the client**. Archive sets the record to Past client; Restore sets it back to Client. Sign-in access is separate (Remove access). | Manual click, lifecycle change is automatic | Contacts tab Past | Not in the original |

### Side tracks

| Track | Exact action | Automatic or manual | Counts as | Notes |
| --- | --- | --- | --- | --- |
| **Nurture** | Interested but not now (budget, timing, funding cycle). You move the deal to Nurture and set a follow-up date. | Manual | Lead (record stays a lead) | Funnel shows it under "Other". Recommend a follow-up date is always set. |
| **Partner / referral** | Someone who sends work or partners with you, not a buyer. You move the deal to Partner / referral. | Manual | Lead today | Recommend a contact tag "Partner" instead of a deal stage (question L6). |
| **Not a fit / Lost** | Discovery call rated **Not a fit**, they chose someone else, or no reply after the 4-week close-the-loop message. You move the deal to **Lost** and write the reason. | Manual | Lead (closed deal) | Lost already exists in the database (with lost date and reason) but isn't in the owner's stage list. Lost deals drop off the board. |

---

## 3. Where the intake form and the fit rating land

| Item | Where it lives today | Recommended |
| --- | --- | --- |
| **Discovery call summary** | A "call" note on the contact's timeline (manual) | Keep. Write the summary, open questions and recommended scope there. |
| **Fit rating** (Strong, Possible, Not a fit) | No field. Only in the call note, if you write it | Now: put it in the call note and add a tag (fit-strong, fit-possible). Later, if you filter by it often: a fit field on the deal (one small migration). |
| **Project Intake Form** (Tally, sent after the call) | Tally sends answers to the "Intake Form Responses" Google Sheet. Nothing reaches the portal | Now: paste the link to the response row into a note. Later: Tally sends a webhook to the portal and the answers land as a note on the contact. |
| **"Tell Me About Your Project"** (custom proposal request) | Only in Tally | Connect it to the portal's leads route as its own source (for example "custom_proposal") so it lands in Prospect, In conversation, with a 3-business-day follow-up. Small build. |
| **Portal step 5, "Upload your documents"** | Portal | Not the intake form. This is the client's source material after they've signed. Keep the two apart. |

---

## 4. How the portal's seven onboarding steps map to the owner's six steps

| Owner's step | Category and stage | Portal step | Comment |
| --- | --- | --- | --- |
| 1. Inquiry | Lead: To contact or Contacted (Prospect for a booked call or a custom proposal request) | None (before the portal) | Leads never get portal access |
| 2. Discovery call | Prospect: Meeting scheduled, then In conversation | None | Cal.com booking moves the stage by itself |
| 3. Intake form | Prospect: In conversation | None | Skipped on the custom proposal path |
| 4. Proposal | Prospect: Proposal sent | None yet. Step 2 "Your proposal" shows the approved PDF after they say yes | |
| 5. Agreement and deposit | Client: Agreed, Signed, Deposit paid | 1 Welcome, 2 Your proposal, 3 Services Agreement, 4 Deposit invoice (25%) | Steps 1 and 2 are new (nothing to do for the client) |
| (new, not in the original) | Client: Onboarding | 5 Upload your documents, 6 Course material review | Source material and your review of it |
| 6. Kickoff meeting | Client: Onboarding | 7 Book your kickoff | Unlocks after the deposit |
| (after the original) | Client: Project, then Wrap-up | Modules, deliverables, invoices | 75% split across modules |
| (after the original) | Past client | Archive | |

---

## 5. Gaps and conflicts

1. **Form-fillers: Lead or Prospect?** The new idea says "filled out a form" makes someone a prospect. The system puts every website form message in Lead, To contact. The original workflow has three different entry points that mean different things: a general contact form is often just a question (Lead), while the custom proposal request is a real project (Prospect). Recommend splitting by form type (question L1).
2. **"Prospect" isn't stored anywhere.** The database lifecycle has only Lead, Client and Past client. Prospect can be shown as a group based on the deal stage (Meeting scheduled, In conversation, Proposal sent) with no database change. A separate lifecycle value would need a migration and could drift out of step with the deal (question L2).
3. **When does someone become a client?** Today: when you finish Invite to portal, before they sign (the agreement is signed inside the portal). The original workflow called them an "Active client" only after signing and the deposit. The new idea says "agreed to proposal, signed agreement" and leaves out the deposit. Recommend Client starts at "Agreed", with Signed and Deposit paid as stages after it (questions L3, L4).
4. **Won without inviting.** Moving a deal to Won by hand doesn't make the record a client. Only finishing Invite to portal does. A deal can sit at Won while the record still says Lead.
5. **The custom proposal path has no home.** The "Tell Me About Your Project" form isn't connected, and there's no stage for "Proposal in progress" (the old tracker had one). In conversation with a 3-business-day follow-up covers it (question L9).
6. **No fit rating field** (section 3).
7. **Cancelled calls don't move the deal back.** A cancelled Cal.com booking shows on the timeline, but the deal stays at Meeting scheduled (question L12).
8. **Signing and kickoff aren't automatic.** Documenso events are counted but don't tick step 3. The kickoff booking is matched to the client but doesn't tick step 7 (planned as Q9).
9. **Wrap-up phase is missing.** PRODUCT.md lists Onboarding, Project, Wrap-up. The database has only Onboarding and Project (question L11).
10. **Order of the last onboarding steps.** The original kickoff is where you confirm what the client supplies and by when. In the portal, the upload and material review steps (5 and 6) come before the kickoff (7). Because the kickoff unlocks after the deposit, both can happen at the same time, but the order on screen suggests uploads first (question L10).
11. **Lost isn't in the owner's stage list.** It exists in the database and is the right place for Not a fit.
12. **Past client with new work.** No rule yet. Recommend Restore (back to Client) and a new deal on the same record, so history stays together.
13. **Funnel columns.** The Funnel view groups stages as Lead, Meeting, Proposal, Won, Other. Once the categories are decided, it should read Lead, Prospect, Client, plus the side tracks.
14. **The original doc is out of date in places.** It says to add people to the "Client & Prospect Tracker" and mirror to HubSpot. The CRM in the portal replaces both (no HubSpot). The doc should point to the CRM instead.
15. **Payment schedule in the project instructions.** The original doc says the project instructions still show 40/30/30, while the decided schedule (27 October 2026) is a 25% deposit, then the remaining 75% split evenly across the modules. I couldn't find 40/30/30 in the project files or the repos, so it is most likely in the claude.ai project settings. Please update it there.
16. **Open placeholder:** how soon the proposal goes out after an intake form that follows a discovery call (the original doc leaves this blank).

---

## 6. What would change in the system (only after your answers)

Nothing here is built. Rough sizes, so you can weigh them:

| Change | Needs a database migration? | Size |
| --- | --- | --- |
| Show Lead, Prospect, Client groups (Contacts tabs, board headers, Funnel) based on deal stage | No | Small |
| Client stages Agreed, Signed, Deposit paid shown from the portal steps | No | Small |
| Connect "Tell Me About Your Project" to the leads route as its own source | No (new source value only) | Small |
| Fit rating as a field | Yes | Small |
| Documenso signature ticks step 3; Cal.com kickoff ticks step 7 | Possibly | Small to medium |
| Wrap-up phase | Yes | Small |
| Cancelled booking moves the deal back | Yes (function change) | Small |

---

## 7. Questions for you

- **L1.** Website forms: should the general contact form and the price estimator start as **Lead (To contact)**, and the custom proposal request start as **Prospect (In conversation)**? *Recommended: yes.*
- **L2.** Should "Prospect" be a group worked out from the deal stage (no database change), or its own value on the record? *Recommended: from the deal stage.*
- **L3.** Does someone become a **Client** when they say yes to the proposal (you invite them to the portal), or only after they sign? *Recommended: when they say yes, because signing happens inside the portal.*
- **L4.** Add **Deposit paid** as the last client stage before the work starts? *Recommended: yes, it matches "Active client" in your original workflow.*
- **L5.** Should **Not a fit**, "chose someone else" and "no reply after 4 weeks" all go to **Lost** with a reason? *Recommended: yes.*
- **L6.** **Partner / referral:** keep it as a pipeline stage, or make it a tag on the contact? *Recommended: a tag, since partners aren't buying a project.*
- **L7.** **Nurture:** keep it as a stage that counts as a Lead, always with a follow-up date? *Recommended: yes.*
- **L8.** **Fit rating:** a tag for now, a field later only if you filter by it often? *Recommended: yes.*
- **L9.** Connect the Tally forms to the portal: the custom proposal request now, the Project Intake Form later? *Recommended: yes.*
- **L10.** Should **Book your kickoff** move before the upload and review steps in the portal list? *Recommended: yes, so the kickoff can set what the client supplies.*
- **L11.** Add a **Wrap-up** phase to the portal? *Recommended: yes, small.*
- **L12.** When a discovery call is **cancelled**, move the deal back to Contacted by itself? *Recommended: yes, with a timeline note.*
- **L13.** How many business days after the intake form does the proposal go out? *Your call; 3 business days would match the custom proposal path.*

---

*Sources: Google Doc "Client Onboarding Process" (27 October 2026); repo trts-client-portal-web docs/client-portal-plan.md (section 5), docs/business-hub-plan.md (section 8), docs/phases/crm-phases-2026-11-24.md, PRODUCT.md; repo trts-client-portal-service migrations 0011, 0012, 0014, 0015, 0017, 0019; project files crm/PRODUCT.md and crm/crm-portal-overlap.md.*
