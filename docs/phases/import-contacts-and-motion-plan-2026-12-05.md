# CSV import to Contacts, a pipeline that cannot overflow, and motion (plan, 5 December 2026)

Proposed 5 December 2026 from the owner's request. **Nothing is built.** Hours are estimates. Every migration gets a decision card before it is applied. Open questions are at the end of each part.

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

### The columns

| Column | Required | Goes to | Notes |
| --- | --- | --- | --- |
| `contact_name` | yes | person name | up to 200 characters |
| `email` | yes | person email | lower-cased, used to spot duplicates. Same rule as Add lead today |
| `organization` | no | organization name | blank = the person's own name is used as the organization, as Add lead does today |
| `title` | no | person title | |
| `phone` | no | person phone | |
| `source` | no | organization source | up to 60 characters. Blank = `import` plus the file name and date |
| `tags` | no | organization tags | separated by semicolons |
| `notes` | no | note on the contact's timeline | one note, not shown to the client |
| `stage` | no | deal stage | **blank = no deal (stays in Contacts only).** Recognized words: the seven stage names above |
| `next_step` | no | deal next step | only used when a stage is given |
| `follow_up_on` | no | deal follow-up date | `YYYY-MM-DD` |
| `value_estimate` | no | deal value | a number |
| `do_not_contact` | no | the "do not contact" flag | yes or no. Blocks all sales email, as the plan's outreach rules say |

Not in the first version: website, address and other fields that have no column in the database today. Adding one is a migration, so say if you need it before the template is final.

### Safety rules

- **Duplicates:** matched on lower-cased email. The preview asks one question for the whole file: skip matches (default), or fill in blank fields on the existing person. Existing values are never overwritten.
- **Spreadsheet formulas:** a cell starting with `=`, `+`, `-` or `@` is stored with a leading apostrophe, as the R38 export does.
- **No email is sent** by an import, and no automation fires for imported contacts until they are added to the pipeline.
- **Every import is a batch.** Each row remembers its batch. The import is logged under your name. **Undo import** removes the batch's contacts that have had no activity since (no deal moved, no note added, no email); anything touched stays and is listed. The undo button lasts 7 days.
- **Limits:** one import at a time, 2,000 rows per file. Bigger files are split by you.

### One engine, two jobs

The Macro import (step 5 of the order of work: contacts, companies, 98 outreach entries and the RFP entries) uses this same importer, with the Macro export mapped to these columns. That makes step 5 about a day of mapping and checking instead of its own tool, and it gets the same dry run and undo. The Macro import still writes to **production** only, towards the end, with its own decision card.

### Build

- API: parse and validate in the Worker, one import call that takes the mapped rows in batches of 200, one call to undo. Rows are checked in the database, not only in the browser.
- **Migration (decision card):** `import_batches` table, a `batch_id` on organizations and people, row security on and no policy (as the table guard test requires), history that cannot be edited. Allow an organization without a deal if the screens need it.
- Web: Import contacts page with the four steps, the template download, problem-rows download, Undo.
- Tests: duplicate handling, formula guard, role (assistant gets 403), one-organization scoping, undo only touches untouched rows, and the usual wording checks (no em dash, never "rejected").
- About 14 to 22 build hours, 30 minutes of your time to try it with a small real file on UAT.

**Open questions for you**

- Should **Add contact** (one person) stay as a button next to Import? Recommended: yes.
- Is email required for every contact? Recommended: yes. Rows with no email go to the fix-and-re-upload list.
- Any column you need that is not in the table (for example website, city)?

## 3. A pipeline that cannot overflow

The cause of the problem is that today everyone you add is a deal, so New and Contacted fill up and stay full. The fix is to keep most people in Contacts and let only a small, deliberate number into the Pipeline. Four parts, which you can take one at a time:

1. **Contacts is the holding area.** Hundreds of people can sit there. Filters by tag, source, import batch and "not in pipeline". A column "In pipeline: yes or no". Search stays fast.
2. **Add to pipeline, in small batches.** Select some contacts, press **Add to pipeline**, choose the stage (default New). A limit per column keeps it honest: **New and Contacted show a count like 18 of 25.** At the limit the button says how many more fit, and asks you to move some to Nurture first. The limit is a setting, default 25 for New and 25 for Contacted. This is a gentle stop, not a hard wall: you can override it with one confirmation.
3. **Columns show a short list.** Each column shows its 8 cards that need you most (follow-up date soonest, then oldest), with a count badge and **Show 31 more**, which opens a scrollable list beside the board. The board never grows taller than the screen, whatever the count.
4. **Quiet leads rest.** A card with no reply for 21 days (setting) is offered for Nurture: Today shows "14 leads have been quiet for 3 weeks" with **Move all to Nurture** and a list to untick people first. It is always your click, never automatic, in line with the plan's rule that stage changes stay a person's decision. Nurture is also collapsed and counted.

Optional, and the best fit for "bring existing contacts in without bursting anything": **Today's few.** Each morning Today suggests up to 5 contacts from the not-in-pipeline pool to reach out to (ranked by tag and source you choose, never more than the daily outreach limit in the Business Hub plan, 20). One click adds a person to New and opens their record. This turns a pile of 500 contacts into a short daily habit.

- No migration for 1, 3 and 4 beyond what the import needs. Part 2's limits need a small settings value (a migration if stored in the database).
- About 10 to 16 build hours for all four parts, about 4 more for Today's few.

**Open questions for you**

- Starting limits: 25 and 25, 8 cards per column, 21 quiet days. Change any?
- Is "move to Nurture" the right place for quiet leads, or do you want a separate "Resting" column?
- Do you want Today's few?

## 4. Motion: making the portal fun

Aim: the portal feels alive and satisfying for you and your assistant, and stays calm for clients. Your clients work with a trauma-responsive practice, so the client side gets quiet, gentle motion only. The staff side can be more playful.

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
- Is any client-side motion unwanted, even the gentle kind?
- Should the "week in review" tally exist at all?

## 5. Where it goes in the order of work

- **Import engine and the Contacts-first change (parts 2 and 3.1):** before the Macro import, because step 5 uses it. Suggested slot: after Phase 8 hardening, before step 5. It does not hold up the first client's launch.
- **Pipeline limits, short columns, quiet leads (rest of part 3):** same slot, or earlier if the board is already crowded.
- **Motion foundation (part 4, step 1):** any time, no migration. Screen by screen after go-live critical items.

All three need your go-ahead before any build starts. Nothing here changes the launch checklist.
