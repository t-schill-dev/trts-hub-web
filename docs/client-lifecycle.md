# Client lifecycle

*Trauma Responsive Training Solutions LLC · Decided 25 November 2026 by the owner · Replaces the earlier draft of the same day*

This is how every contact is sorted, from first touch to finished project. It merges the owner's original workflow (Google Doc "Client Onboarding Process", 27 October 2026) with what the CRM and client portal do, and follows the common CRM convention (HubSpot, Salesforce, Pipedrive), kept as simple as possible.

Planning document. The system changes it needs are listed in section 6 and are not built yet.

---

## 1. The rule

A contact's category depends on **what has actually happened**, never on who reached out first.

- **Source** says how they came in. **Inbound**: they contacted you (website form, price estimator, portfolio form, Cal.com booking, email). **Outbound**: you reached out first (LinkedIn, email, event, referral you followed up). Source never changes the category.
- **Category** says how far they've gone: Lead, Opportunity, Client, Past client.

Inbound and outbound contacts climb the same ladder. The Funnel compares the two by source.

---

## 2. The four categories

| Category | Stages | A contact moves here when | Automatic or manual |
| --- | --- | --- | --- |
| **Lead** | New | Any new contact. Website contact form, price estimator or portfolio form (leads route); a Cal.com booking from someone new; or you add them by hand (outbound). | Automatic for forms and bookings, manual for outbound |
| Lead | Contacted | You send the first reply or first outreach. | Manual |
| Lead | Call booked | They book a discovery call on Cal.com (the webhook moves an open New or Contacted deal here). A call arranged by email: you move it. | Automatic through Cal.com, otherwise manual |
| **Opportunity** | Qualified | The discovery call showed a real fit (Strong or Possible) and they want to move forward. You send the Project Intake Form. A custom proposal request ("Tell Me About Your Project") also lands here, because the form already describes the project; proposal due within 3 business days. | Manual (the custom proposal form is not connected to the portal yet) |
| Opportunity | Proposal sent | You send the proposal. Set the follow-up date: check-in at 3 to 5 business days, value-add touch at about 2 weeks, close-the-loop at about 4 weeks. | Manual |
| **Client** | Won (the portal takes over) | They say yes to the proposal and you click **Invite to portal**. That one click marks the deal Won, changes the record to Client and creates the project with its onboarding steps. | Manual click, the rest is automatic |
| **Past client** | (none) | The project is finished and you **archive** the client. Restore brings them back to Client, for example for new work (add a new deal on the same record, so the history stays together). | Manual click |

### Closed labels (off the ladder)

| Label | When | Notes |
| --- | --- | --- |
| **Nurture** | Interested, but not now (budget, timing, funding cycle). | Counts as a Lead. Always set a follow-up date. |
| **Lost** | The call showed it's not a fit, no reply after the 4-week close-the-loop message, or they chose someone else. | Always write the reason. "Not a fit" is the only fit rating you need to record. |

### Tags, not stages

- **Partner**: someone who sends work or partners with you but isn't buying a project.
- Any other grouping you like (sector, event, campaign).

---

## 3. After they become a client

Signing, the deposit and the kickoff are **onboarding steps in the portal**, not sales stages. The portal already tracks them one by one:

| Portal step | What happens | How it's done |
| --- | --- | --- |
| 1 Welcome | How the portal works, who to contact | Nothing to do |
| 2 Your proposal | The approved proposal, read-only | Nothing to do |
| 3 Services Agreement | Signed in PandaDoc or Documenso | You upload the signed PDF and mark it done |
| 4 Deposit invoice (25%) | Reserves the project | You click Mark paid; this unlocks the kickoff |
| 5 Upload your documents | The client's source material | Each item shows Received |
| 6 Course material review | You review the material | You mark it done |
| 7 Book your kickoff | Kickoff call on Cal.com | You mark it done (planned: ticks itself when booked) |

Then the project moves through the portal phases **Onboarding, Project** (modules, review rounds, the remaining 75% split evenly across the modules) and **Wrap-up** (planned). When it's done, archive the client: **Past client**.

---

## 4. The owner's six steps in this model

| Owner's step | Category and stage |
| --- | --- |
| 1. Inquiry (book a call, contact form, custom proposal request) | Lead: New, Contacted or Call booked. A custom proposal request goes straight to Opportunity: Qualified |
| 2. Discovery call | Lead: Call booked, then Opportunity: Qualified (fit) or Lost (not a fit) |
| 3. Intake form | Opportunity: Qualified |
| 4. Proposal | Opportunity: Proposal sent |
| 5. Agreement and deposit | Client: portal steps 3 and 4 |
| 6. Kickoff meeting | Client: portal step 7 |

Notes on where things are kept:

- **Discovery call summary:** a call note on the contact's timeline.
- **Project Intake Form answers:** in the Tally "Intake Form Responses" Google Sheet. Paste the link into a note on the contact. A later option: Tally sends the answers to the portal.
- **Payment schedule:** 25% deposit to reserve the project, then the remaining 75% split evenly across the modules (decided 27 October 2026). The old 40/30/30 wording is likely still in the claude.ai project settings and should be updated there.

---

## 5. Old names and new names

| Earlier name (pipeline, draft or old tracker) | Now |
| --- | --- |
| To contact | Lead: New |
| Contacted / "Contacted, awaiting reply" | Lead: Contacted |
| Meeting scheduled / "Discovery scheduled" | Lead: Call booked |
| In conversation / "Proposal in progress" | Opportunity: Qualified |
| Proposal sent | Opportunity: Proposal sent |
| Won / "Active client" | Client |
| Nurture | Nurture (closed label, counts as Lead) |
| Partner / referral | Tag "Partner" |
| Lost | Lost (with reason) |
| "Prospect" (earlier draft) | Opportunity. In sales, "prospect" often means someone you target who hasn't engaged yet, so the word is not used |
| Client & Prospect Tracker, HubSpot mirror | Replaced by the CRM in the portal |

---

## 6. System changes

Built and merged into uat on 25 November 2026 (service #46, web #46; migration 0020 applied with the owner's OK): the stage words, the Lead, Opportunity and Client groups on the board, Contacts and Funnel, inbound or outbound on every lead, Lost reasons, Partner as a tag, price estimator requests starting as Qualified, and a cancelled call moving the deal back. The price estimator's "Request my custom proposal" button now plays the custom proposal role on the website; the Tally form behind other "Request a custom proposal" links is still not connected.

The original list:

| Change | Database migration? | Size |
| --- | --- | --- |
| Rename stage labels: To contact to New, Meeting scheduled to Call booked, In conversation to Qualified | Yes (the label function), or labels in the app only | Small |
| Show the categories Lead, Opportunity, Client, Past client (Contacts tabs, board headers, Funnel columns), worked out from the stage | No | Small |
| Partner / referral stage becomes a tag; move existing deals | Yes | Small |
| Inbound or Outbound shown next to each source, and as a Funnel filter | No | Small |
| Lost asks for a reason (Not a fit, No reply, Chose someone else, Other) | No (reason field exists) | Small |
| Connect "Tell Me About Your Project" so it lands in Opportunity: Qualified with a 3-business-day follow-up | No | Small |
| Cancelled Cal.com call moves the deal back to Contacted | Yes (function change) | Small |
| Kickoff booking ticks portal step 7 (already planned as Q9) | Possibly | Small |
| Wrap-up phase in the portal | Yes | Small |

Still open: how many business days after the intake form the proposal goes out (the original doc leaves this blank).

---

*Sources: Google Doc "Client Onboarding Process" (27 October 2026); docs/client-portal-plan.md section 5; docs/business-hub-plan.md section 8; docs/phases/crm-phases-2026-11-24.md; PRODUCT.md; service migrations 0011, 0012, 0014, 0015, 0017, 0019.*
