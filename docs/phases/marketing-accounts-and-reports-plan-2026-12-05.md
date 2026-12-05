# Marketing accounts and Reports (plan, 5 December 2026)

Proposed 5 December 2026 from the owner's request. **Nothing is built.** Hours are estimates. Every migration gets a decision card before it is applied. Secrets are added by you in Cloudflare or GitHub, never pasted in chat. Open questions are at the end of each part.

## What the owner asked for

1. A **Marketing** screen where social media accounts (Instagram, Facebook, LinkedIn) can be added to the owner's account, "if possible".
2. A **Reports** screen to export data about clients, pipeline, projects and invoices, with more report options if useful.
3. Email marketing (the newsletter, CRM 3b) is still open. It stays after these two, as its own part (part 3).

## 1. Marketing: social accounts

### What is possible (research of 5 December 2026, from public articles and Meta's and LinkedIn's developer pages; to be checked against the platforms' own documents before building)

| Account | What an app can do | What it takes |
| --- | --- | --- |
| **Facebook Page** | Read the Page's basic details and insights; post to it | Your own Meta developer app. Meta asks for App Review before an app is live for other people's accounts; an app used only by people with a role on it (you and your assistant) can work in the app's development mode without review |
| **Instagram** | Read profile and insights; publish photos, video, Reels, carousels | The Instagram account must be a **Business or Creator** account linked to a Facebook Page. Same Meta app and login as Facebook, so one connection covers both. Publishing for accounts you do not own needs Advanced Access (App Review and Business Verification, weeks) |
| **LinkedIn, your own profile** | Post as yourself ("Share on LinkedIn"); sign in | Self-serve: a LinkedIn developer app and a 3-step sign-in. Tokens last about 60 days, then you reconnect |
| **LinkedIn, the company page** | Post as the page, read page analytics | The Community Management API is vetted: LinkedIn approves the app for a registered organization and a Page super admin verifies. Approval time is outside our control |

So all three can be connected for **your own accounts**. Facebook and Instagram come as one connection; LinkedIn's company page is the one that depends on LinkedIn's approval. Everything about App Review and approval wait times is from secondary sources and could be out of date: it is a **proof first** item, as in the November plan (a small test before anything is built on it, with a named fallback).

### Two stages, so something useful exists straight away

**Stage A, no platform approval needed (4 to 6 build hours, one migration).** A Marketing page with an **Accounts** card for each platform (Instagram, Facebook, LinkedIn profile, LinkedIn company page, and "Other" for a YouTube, TikTok or any link). Each account has: the name or handle, the link to the profile, who manages it, a note, and a "connected: not yet" status. It works as the one list of the business's social accounts, shows in the staff menu, and is where the later connection buttons live. Nothing is sent to any platform.

**Stage B, real connections (about 18 to 28 build hours in all, after the proof):**

- **Connect with Facebook** (Facebook Page and its linked Instagram account in one step): the page shows the account name, profile picture, follower count and the last 28 days of reach and posts, read from the platform. Reconnect when the token ends (Meta's long-lived tokens last about 60 days, and the page says how many days are left). 10 to 16 hours.
- **Connect LinkedIn** (your profile first, the company page when LinkedIn approves it): same card, same reconnect notice. 8 to 12 hours.
- Tokens stay in the database on the server side, never in the browser, in encrypted form, with a row-security guard like every other table. A **Disconnect** button deletes the token and tells the platform to revoke it.
- The owner connects; the assistant sees the cards and the numbers but cannot connect or disconnect.
- **No posting from the hub in this plan.** Reading and listing only. Posting (and a calendar of posts) is a later decision: the plan already has a separate campaign skill for drafting posts and designs, and posting adds the strictest permissions (Instagram publishing review). Say if you want it planned.

### Your part (Stage B)

About 60 to 90 minutes: create a Meta developer app and a LinkedIn developer app (Claude gives the clicks), add the app ID and secret as Cloudflare secrets, and convert your Instagram account to Business or Creator and link it to the Facebook Page if it is not already. For the company page: apply for LinkedIn's Community Management API access (a form; the wait is theirs).

### Open questions for you

- Which accounts do you have now: a Facebook **Page** (not only a personal profile), Instagram **Business or Creator**, a LinkedIn **company page**?
- Is Stage A first and Stage B after the proof the right order, or do you want Stage A only for now?
- Read-only is the plan. Do you want posting planned later?

## 2. Reports: export your data

### What it is

A **Reports** page in the staff menu (owner only, like the approval export). You pick a report, choose a date range or filter, press **Download CSV**. The file is built when you ask and is not stored anywhere on the server. Every download is written to the activity log (who, which report, how many rows). It opens in Excel, Numbers and Google Sheets.

### The reports (first version)

| Report | One row per | Main columns |
| --- | --- | --- |
| **Clients** | client organization | name, status, project phase, who has the ball, open and overdue steps, people, last sign-in, last activity, created, closed |
| **Pipeline** | open deal | organization, main contact, stage, days in stage, value, next step, follow-up date, source, tags, created |
| **Closed deals** | won or lost deal | organization, outcome, value, closed date, lost reason, days from first contact to close |
| **Projects** | project | client, name, phase, start, steps done and open, deliverables in review, requirements waiting, change requests, invoices outstanding |
| **Invoices** | invoice | client, project, label, amount, currency, status, sent date, paid date, days overdue |
| **Contacts** | person | name, organization, role, email, phone, category, stage, source, tags, do-not-contact flag, last activity |

### More report options (suggested; pick the ones you want)

| Report | Why it helps |
| --- | --- |
| **Revenue by month** (won, lost, open value) | the same numbers as the Funnel page, in a sheet for your accountant |
| **Source performance** | for each source (website form, Cal.com, referral, LinkedIn, import), how many leads, how many reached each stage, how many won |
| **Quiet leads** | open leads with no activity for a number of days you set: the list the pipeline limits will use |
| **Overdue and late** | client steps, requirements and invoices past their date, with who the ball is with |
| **Approvals and change requests** | across all clients (the existing export is one client at a time) |
| **Imports** | what each import added, skipped and undid |
| **Automation run log** | what fired, for whom, the result |
| **Activity log** | who did what in the hub, for a date range (owner only; no private notes) |
| **Client engagement** | sign-ins per client per month, files uploaded, messages |
| **Monthly summary (one page, PDF)** | a one-page picture of the month for you: new leads, deals moved, revenue, invoices sent and paid, overdue items. Later; CSV first |

### Rules

- **Owner only.** The assistant gets a 403 on every report, as with the approval export. (Say if the assistant should see some, for example Quiet leads.)
- **Private notes are never exported.** Notes written for the owner only and Claude summaries stay out. Imported notes and timeline entries are not in the first version.
- **Spreadsheet safety:** a cell that starts with `=`, `+`, `-` or `@` gets a leading apostrophe, as in the R38 export (phone numbers are left alone).
- **Do not contact** is a column, so a list cannot be used for sales email by mistake; a note on the page says so.
- **Size:** up to 10,000 rows a report. A larger result asks you to narrow the dates.
- **No migration for the reports themselves.** Each report is a read-only database function; the page, the CSV writer and the activity-log entry are code. Date ranges are in US Eastern time, like the rest of the hub.

### Build

- API: one route per report (`GET /admin/reports/:name?from=&to=&...`), owner only, built on the existing CSV writer; database functions for the reads; tests for owner-only access, one-organization scoping where it applies, the formula guard, the row limit, and "no private notes in any column".
- Web: Reports page with a card per report, the filters it needs, and a Download button. Phone layout and keyboard use checked like every screen.
- Hours: the page and the first six reports 12 to 18; each extra report 2 to 3; the one-page PDF summary 6 to 10.

### Open questions for you

- Which of the "more report options" do you want in the first version?
- Should the assistant see any report?
- Excel files (`.xlsx`) as well as CSV, or CSV only? CSV opens in Excel; `.xlsx` adds formatting and several sheets in one file (4 to 6 more hours).

## 3. Email marketing (the newsletter), still later

Unchanged from the plan: CRM 3b, about 10 to 15 hours and a migration, after you decide **C6 (the consent wording)**. It would sit on the Marketing page next to Accounts. Nothing new is decided here. The import's "Do not contact" flag and every automation email's opt-out line already follow the same rule the newsletter will need.

## 4. Where it goes in the order of work

- **Reports:** early. It needs no migration, helps with the import and the pipeline limits (Quiet leads, Source performance), and it is useful the first week of real use. Suggested slot: right after the pipeline mass-select and limits.
- **Marketing Stage A:** any time, small. **Stage B** after the platform proof and your developer-app setup.
- **Newsletter:** unchanged, after C6.

All of it needs your go-ahead before any build starts.
