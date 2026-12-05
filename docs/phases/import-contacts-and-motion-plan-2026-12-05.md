# CSV import to Contacts, a pipeline that cannot overflow, and motion (plan, 5 December 2026)

Proposed 5 December 2026 from the owner's request. **Owner answers, 5 December 2026:** email is not required (some people are reached only through a contact form); the import columns follow the Macro CRM fields, limited to what the portal's screens show; no client-side animation for now; mass-select contacts and add them to the pipeline together. **Build status:** the import engine (service, migration 0061 draft) is in a pull request; the screens are next. Hours are estimates. Every migration gets a decision card before it is applied. Open questions are at the end of each part.

## What the owner asked for

1. Import a CSV file into the database, and be sure the columns are right.
2. Do not let many open leads blow up the first two Pipeline columns when people do not reply.
3. Add many existing contacts to the funnel without bursting the screen. "Maybe Contacts."
4. No "Add lead" button. People go into **Contacts** instead.
5. Animations that make the portal fun to use.

## 1. How the data is shaped today (checked 5 December 2026 in the UAT database)

- A person is a row in `crm_contacts`: name, email, title, phone, is_main. It belongs to an organization.
- An organization carries `lifecycle` (lead, client, past client), `source` and `tags`.
- A deal is a row in `crm_deals`: title, need, stage, value estimate, next step, follow-up date, proposal sent date and link, lost reason. The stage is one of: to contact, contacted, meeting scheduled, in conversation, proposal sent, won, nurture, lost (shown to you as New, Contacted, Call booked, Qualified, Proposal sent, Closed, Nurture).
- The Pipeline shows deals. Contacts shows people and organizations.

So an import row can become an organization, a person, and optionally a deal. **The key change: a contact can exist with no deal.** It sits in Contacts and never appears in Pipeline until you add it. That is what keeps the Pipeline small. To verify while building: that the Contacts and Today screens cope with an organization that has no deal.

## 2. CSV import into Contacts

### Where it lives

Contacts gets two buttons, **Add contact** (one person, replaces "Add lead") and **Import contacts** (CSV). The "Add lead" button and its form (`AddLeadForm.vue`) go away, and the one-person form creates a contact with no deal. Owner only. The assistant sees imported contacts but cannot import.

### How you know the columns are right (four steps, nothing written until the last)

1. **Download the template.** A CSV with the exact headers and one example row, plus a short "what goes in each column" list on the page.
2. **Upload your file.** Any CSV with a header row, UTF-8, up to 2,000 rows and 1 MB.
3. **Match columns.** The screen lists your file's headers and guesses the field for each (for example "E-mail" or "Email Address" to Email). You change any guess. A column set to "Ignore" is dropped. Required fields that nothing maps to are flagged in red, and Next stays off until they are mapped.
4. **Preview, then import.** A dry run shows: rows that will be added, rows that match someone already in the database, and rows with a problem, each with the reason in plain words ("no email", "date not YYYY-MM-DD", "stage not recognized"). Problem rows can be downloaded as a CSV to fix and re-upload. You press **Import** only when the numbers look right.

### The columns (match the Macro "Outreach" pipeline, limited to what the portal shows)

Read from Macro on 5 December 2026: the Outreach pipeline has 99 entries and these fields. Each goes to the portal field shown, or is left out because no portal screen shows it.

| Template column | Macro field | Goes to (portal) | Notes |
| --- | --- | --- | --- |
| `organization` | Company | organization name | blank = the person's name is used |
| `contact_name` | Main contact | person name | one of organization or contact name is needed |
| `email` | (company's contacts) | person email | **optional**. Lower-cased. Used to spot duplicates when present |
| `title` | (none) | person role | |
| `phone` | (none) | person phone | |
| `stage` | Stage | deal stage | **blank = no deal, stays in Contacts only.** New, Contacted, Call booked, Qualified, Proposal sent, Nurture as in Macro; Client = Won (waits on the Clients tab to be added); Past client = a past client with no deal; Closed = Lost |
| `need` | Program / deal | "What they need" | only with a stage |
| `value_estimate` | Revenue | deal value | a number, USD |
| `next_step` | Next step | deal next step | only with a stage |
| `follow_up_on` | Next follow-up | follow-up date | `YYYY-MM-DD` |
| `last_contacted` | Last contacted | a line in the import note on the timeline | the portal has no field for it |
| `source` | Source | organization source | blank = "Import:" plus the file name |
| `fit` | Fit | a tag, for example "Fit: Strong" | the portal has no Fit field; tags are shown and filterable |
| `channel` | Channel | a tag, for example "Channel: Contact form" | the same |
| `do_not_contact` | Do not contact since | the "do not contact" flag | any date or "yes" sets it |
| `notes` | (none) | a note on the timeline | not shown to the client |
| `tags` | (none) | organization tags | separated by semicolons |

Left out: Owner (one owner), Outcome (all 99 are Open; Stage carries it), Revenue currency (all USD). The **RFPs** pipeline (39 entries) is not imported by this tool: the portal has no RFP screen (see the open question).

### Safety rules

- **Duplicates:** an organization is skipped when the database already has the same email or the same organization name. Nothing existing is overwritten. The same work domain only (for example two schools in one district) is added and marked as a possible duplicate, using the existing duplicate flag and merge.
- **Spreadsheet formulas:** cells are stored as typed. A leading apostrophe would break phone numbers like +1 555 0100; the exports (R38 and any later one) already guard formulas on the way out.
- **No email is sent** by an import, and no automation fires: the import switches the stage automations off for the length of the call only (tested).
- **Every import is a batch.** The import is logged under your name. **Undo import** removes the batch's organizations nobody has touched since (no note, no stage move, no booking, no edit); touched ones stay and are listed. The undo button lasts 7 days.
- **Limits:** 2,000 rows per file. Rows with the same organization name become one organization with several people.

### One engine, two jobs

The Macro import (step 5 of the order of work: contacts, companies, 98 outreach entries and the RFP entries) uses this same importer, with the Macro export mapped to these columns. That makes step 5 about a day of mapping and checking instead of its own tool, and it gets the same dry run and undo. The Macro import still writes to **production** only, towards the end, with its own decision card.

### Build

- **Built (service pull request, not merged):** the browser reads the CSV and maps the columns; the API takes up to 2,000 mapped rows, checks every row in the database and answers row by row (add, duplicate, problem with the reason). A check writes nothing; Import writes the batch; a list of imports; Undo. Owner only, the assistant can see the list. 11 tests.
- **Migration 0061 (draft, decision card):** `import_batches` table (row security on, no policy), `import_batch_id` on organizations, a timeline kind "imported", and the stage automation trigger made silent during an import.
- **Next, web:** Import contacts on Contacts with the four steps, the template download (Macro column names accepted as they are), problem rows download, Undo; Add contact replaces Add lead.
- About 14 to 22 build hours in total, 30 minutes of your time to try it with a small real file on UAT.

**Open questions for you**

- RFPs: leave them in Macro (or a sheet) for now, import them as contacts tagged "RFP" with no deal, or wait for an RFP screen?
  - Decided (see decision-log-2026-12-05.md): A1: not in the CSV tool; they arrive tagged "RFP" with no deal in the Macro import (step 5). No RFP screen for now.
- Fit and Channel as tags: fine, or would you rather have them as real fields (a migration and a column on Contacts)?
  - Decided (see decision-log-2026-12-05.md): A2: tags ("Fit: " and "Channel: "), no migration.
- Does Add contact (one person) stay next to Import? Recommended: yes.
  - Decided (see decision-log-2026-12-05.md): A3: yes.

## 3. A pipeline that cannot overflow

The cause of the problem is that today everyone you add is a deal, so New and Contacted fill up and stay full. The fix is to keep most people in Contacts and let only a small, deliberate number into the Pipeline. Four parts, which you can take one at a time:

1. **Contacts is the holding area.** Hundreds of people can sit there. Filters by tag, source, import batch and "not in pipeline". A column "In pipeline: yes or no". Search stays fast.
2. **Add to pipeline, in small batches (mass edit).** Tick any number of contacts in Contacts (a box on each row, a "select all on this page" box, and filters to narrow first), press **Add to pipeline**, choose the stage (default New). Contacts itself has no limit: hundreds can sit there. The limit is only on the Pipeline columns: **New and Contacted show a count like 18 of 25.** At the limit the button says how many more fit, and asks you to move some to Nurture first. The limit is a setting, default 25 for New and 25 for Contacted. This is a gentle stop, not a hard wall: you can override it with one confirmation.
3. **Columns show a short list.** Each column shows its 8 cards that need you most (follow-up date soonest, then oldest), with a count badge and **Show 31 more**, which opens a scrollable list beside the board. The board never grows taller than the screen, whatever the count.
4. **Quiet leads rest.** A card with no reply for 21 days (setting) is offered for Nurture: Today shows "14 leads have been quiet for 3 weeks" with **Move all to Nurture** and a list to untick people first. It is always your click, never automatic, in line with the plan's rule that stage changes stay a person's decision. Nurture is also collapsed and counted.

Optional, and the best fit for "bring existing contacts in without bursting anything": **Today's few.** Each morning Today suggests up to 5 contacts from the not-in-pipeline pool to reach out to (ranked by tag and source you choose, never more than the daily outreach limit in the Business Hub plan, 20). One click adds a person to New and opens their record. This turns a pile of 500 contacts into a short daily habit.

- No migration for 1, 3 and 4 beyond what the import needs. Part 2's limits need a small settings value (a migration if stored in the database).
- About 10 to 16 build hours for all four parts, about 4 more for Today's few.

**Open questions for you**

- Starting limits: 25 and 25, 8 cards per column, 21 quiet days. Change any?
  - Decided (see decision-log-2026-12-05.md): A4: keep all four numbers; one confirmation overrides the limit.
- Is "move to Nurture" the right place for quiet leads, or do you want a separate "Resting" column?
  - Decided (see decision-log-2026-12-05.md): A5: Nurture, no Resting column.
- Do you want Today's few?
  - Decided (see decision-log-2026-12-05.md): A6: yes, last, up to 5 a day, suggestions only.

## 4. Motion: making the portal fun

Aim: the portal feels alive and satisfying for you and your assistant. **Owner, 5 December 2026: no client-side animation for now**; the rows marked "Client and staff" or "Both" below are staff screens only until you say otherwise. Your clients work with a trauma-responsive practice, so the client side gets quiet, gentle motion only. The staff side can be more playful.

### Rules (apply everywhere)

- **Reduced motion is respected.** With "reduce motion" on in the device, animations become instant changes or soft fades. Tested.
- **Short and interruptible.** Mostly 150 to 300 ms, spring-like settle on dragging, and you can click through an animation, never wait for it.
- **Never the only signal.** Anything an animation shows is also in text, and it never blocks a task. WCAG 2.2 AA and DESIGN.md still hold.
- **No flashing, shaking or sound.** Nothing on the client side celebrates loudly.
- **Light on the phone.** Only transform and opacity are animated, so they stay smooth on a phone.

### Ideas (pick the ones you like)

| Where | Idea | Side |
| --- | --- | --- |
| Pipeline | Cards lift when dragged and settle with a small spring; the column you hover opens up; a Won deal gets a short, small burst (once, skippable) | Staff |
| Import | A progress bar that fills while rows are added, and the Contacts count ticks up to the new number; a clear "All done: 212 added" end state | Staff |
| Today | Items slide away as you finish them; when the list is empty, a calm "all clear" moment | Staff |
| Steps and approvals | A tick that draws itself when a step is done; the progress ring on Home fills smoothly | Client and staff |
| Screens | Gentle fade and slide between pages; lists settle in with a very small stagger | Both |
| Bell | The count changes with a soft pop, no ringing | Both |
| Streak or "week in review" | A small "this week" tally on Today (calls booked, steps done); no scores or rankings | Staff |

### Build

1. **Foundation first (4 to 6 hours, no migration):** motion tokens (durations and curves) in the style sheet, one shared reduced-motion switch, a small set of reusable transitions, and a test that the switch turns motion off.
2. **Then one screen at a time,** your pick of the table above, 2 to 4 hours each, each checked by eye on UAT at desktop and phone width. I cannot judge the feel without you looking: expect two or three rounds of tweaks.
3. Tests check the reduced-motion behavior and that nothing blocks a button. Whether it feels good is for you to judge on UAT.

**Open questions for you**

- Which three ideas first?
  - Decided (see decision-log-2026-12-05.md): B1: Pipeline cards, Import progress, Today items (all staff).
- Is any client-side motion unwanted, even the gentle kind?
  - Decided (see decision-log-2026-12-05.md): B2: no client-side motion for now; "Both" rows become staff only.
- Should the "week in review" tally exist at all?
  - Decided (see decision-log-2026-12-05.md): B3: not now.

## 5. Where it goes in the order of work

- **Import engine and the Contacts-first change (parts 2 and 3.1):** before the Macro import, because step 5 uses it. Suggested slot: after Phase 8 hardening, before step 5. It does not hold up the first client's launch.
- **Pipeline limits, short columns, quiet leads (rest of part 3):** same slot, or earlier if the board is already crowded.
- **Motion foundation (part 4, step 1):** any time, no migration. Screen by screen after go-live critical items.

All three need your go-ahead before any build starts. Nothing here changes the launch checklist.
