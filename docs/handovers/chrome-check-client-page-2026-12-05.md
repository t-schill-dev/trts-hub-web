# Handover for Claude in Chrome: check the staff menu, Settings, Today and the client page tabs

Trauma Responsive Training Solutions LLC · 5 December 2026 · for the person running the browser check. You look and report. You do not fix.

## 1. What changed and what to look at

| Area | Change | Where it lives |
| --- | --- | --- |
| Menu | Finance now has **Invoices** and **Books**, each one click. No "Accounting" item. | Staff sidebar |
| Settings | "Client settings" holds Default onboarding steps; its back link returns to Settings; the old "Planned" block is **Automations** (Not built yet) | Settings |
| Today | Client steps that are the owner's turn read "Add the link: …", "List the documents needed: …", "Confirm it is done: …" under the label "Your move" | Today, Do next |
| Client status | A coloured label per stage: Not invited yet, Invitation pending, Signed in with no project, Onboarding in progress, Project in progress, Project closed, Closed | Clients list and the top of each client page |
| **Client page tabs** | The client page is six tabs: Overview, Getting started, Project, Requirements, Files and invoices, People and settings | Clients, open a client, "Client portal" tab |

The client page tabs are in web pull request 155 (branch `feature/client-page-tabs`). If it is not merged yet, check it on the branch preview or locally (`npm run dev` in `trts-client-portal-web` on that branch). Everything else is on `uat`.

## 2. Ground rules (read first)

- **Read only, with three exceptions.** Do not click: Send invitations, Send invitation again, Remove access, Restore access, Change approver, Change limit, Close project, Archive client, Delete client, Approve, Request changes, Mark paid, Mark sent. Many records here are append-only and cannot be undone.
- The exceptions, on any of the four test clients: open and close folds; type into a box and then clear it without saving; click a tab. Never press a Save, Send or Publish button.
- Use only these four test clients (section 3a). Never open any other client except to confirm it lists.
- If a screen asks for an authenticator code, stop and report it. Do not guess codes.
- File transfer does not work on localhost. If an upload or download fails there, note it and move on.
- Do not paste email addresses, codes or tokens into your report.

## 3. Setup

1. The owner signs in first (emailed code plus authenticator) and leaves the tab open. The client portal on its second hostname uses a separate cookie, so owner and client can stay signed in side by side. Local addresses: staff `http://localhost:5173/admin`, client `http://localhost:5173/`.
2. If you are signed out, stop and ask the owner to sign in. You cannot sign in.
3. Use a normal desktop window first (about 1280 px wide), then repeat the key checks at **390 px wide** (Chrome device toolbar, iPhone-size) and with the keyboard only.

### 3a. The test clients and the browser tabs to open

Three browser tabs are enough. Staff addresses: `http://localhost:5173` plus the path.

| Browser tab | Open | Why |
| --- | --- | --- |
| 1 | `/admin` (Today), and later the menu, Settings and the Clients list | Checks A to D, H. Also open **Second Test Co** from the Clients list: it has no project, so only three tabs should show |
| 2 | `/admin/records/7f17b045-a37d-4ac1-a19b-9ccedb84f32e/portal` (**Test Client Co**) | Onboarding phase, signed in, no deliverables: Overview, Getting started, People and settings |
| 3 | `/admin/records/73f54b63-22bc-453b-96ad-24be2b7b4c19/portal` (**New Panda**) | The only client in the Project phase, with 3 deliverables: Project, Requirements, Files and invoices |

Also named in the checks: **Test three** (onboarding, same as Test Client Co; it appears in Today and the Clients list) and **Second Test Co** (no project; id `90d24f5e-fa5e-4bac-a3f3-b3b5e7445b16`). Where a check says "a client with no project", use Second Test Co.

Expected status labels today: all four have signed in, so none reads "Invitation pending". Test Client Co and Test three read **Onboarding in progress** (blue), New Panda reads **Project in progress** (teal), Second Test Co reads **Signed in, no project yet** (violet).

## 4. Checks, in order

For each check: say **Pass**, **Fail** or **Could not check**, and what you saw. A Fail needs the address, what you did, what you expected and what happened.

### A. Staff menu
1. Sidebar groups, top to bottom: Today, Calendar; **Sales** (Pipeline, Funnel, Contacts); **Clients** (Clients, Project stages); **Finance** (Invoices, Books); **Team** (Messages); **Planned** (Email, Marketing, Reports, each marked "Soon"); then Settings and Preview client view at the bottom.
2. Click Invoices: the page title is "Invoices" and the menu item is marked as the current page. Click Books: the title is "Books" and there is a button that opens the bookkeeping app in a new tab (do not sign in there).
3. There is no item called "Accounting" anywhere. Opening `/admin/invoices` lands on Invoices.

### B. Settings
1. Settings shows sections: Client settings, Team, Security, **Automations**. No section is called "Planned".
2. Client settings contains "Default onboarding steps". Open it. The link at the top says **Back to settings** (not "Back to all clients"). Click it: you are on Settings, and Settings is still the current menu item throughout.
3. Automations lists items each marked "Not built yet".

### C. Today
1. The summary line under the date reads like "… client steps for you to move" (not "waiting on you").
2. Under Do next, rows for Test Client Co and Test three read "Add the link: Pay the deposit invoice (25%)" and "List the documents needed: Upload your documents". The row label is "Your move". None of them says "Waiting on you".
3. Click one: you land on that client, **Getting started** tab.

### D. Clients list and status colours
1. Each client has a coloured label with words, as listed under "Expected status labels today" in section 3a: Onboarding in progress (blue), Project in progress (teal), Signed in, no project yet (violet).
2. The label text is readable against its background (no faint text).
3. The colour is never the only signal: the words are always there.

### E. Client page, the six tabs (the main check)
Use browser tab 2 (Test Client Co) for 1 to 3, 7 to 10 and 12, and browser tab 3 (New Panda) for 4 to 6. Open a client from Clients, then the **Client portal** tab (the record has a Sales tab and a Client portal tab; stay on Client portal).

1. A strip of six tabs sits under the status line: **Overview, Getting started, Project, Requirements, Files and invoices, People and settings**. The current one is bold and underlined. The address changes to `…/portal?tab=…` for every tab except Overview.
2. **Overview:** a note about the Sales tab; a banner about people not invited yet (if any); folded **Private notes** and **Recent activity** with counts. Nothing else. No steps, no people table, no danger zone.
3. **Getting started:** the onboarding steps list only.
4. **Project:** Deliverables, "This week" and the Approval record button (owner only). No steps, no invoices.
5. **Requirements:** the Requirements list and the Project conversation.
6. **Files and invoices:** Files (with the Downloads table) and Invoices. Invoices show an amount with its currency code (USD or CAD).
7. **People and settings:** the People table, Named approver, People limit, **Reminders**, and the Danger zone at the bottom. Do not click any button in it.
8. Reload on the Requirements tab: you stay on Requirements. Press the browser Back button: you return to the previous tab.
9. Change the address to `?tab=nonsense`: you land on Overview.
10. Open `/admin/clients/<id>#steps-heading` for Test Client Co: you land on Getting started.
11. Open **Second Test Co** (no project): only Overview, Files and invoices, People and settings are shown.
12. Switching tabs is quick and does not flash the whole page. Note any tab that takes more than about two seconds to show its content.

### F. Phone width (390 px), client page
1. The tab strip does not push the page wider than the screen. It scrolls sideways by itself, and the current tab can be reached.
2. Every tab's content fits without sideways scrolling of the page. The People table turns into stacked rows.
3. Tabs and buttons are comfortable to tap (about 44 px high).

### G. Keyboard only
1. Tab reaches the tab strip; each tab shows a clear focus ring; Enter opens it.
2. After opening a tab, Tab moves into that tab's content in a sensible order.
3. Folds on Overview (Private notes, Recent activity) open and close with Enter or Space.

### H. Assistant view (if an assistant sign-in is available)
1. A banner says "Read-only access".
2. None of these buttons appear on any tab: Rename client, Add a person, Save note, Send invitations, Archive client, Change approver, Change limit, Remove access.
If no assistant sign-in is available, say "Could not check".

## 5. Report format

Return a short table, one row per check (A1 to H2): check, Pass or Fail or Could not check, one line of evidence. Under it, a list of failures with address, steps, expected, actual. Then any other thing that looked wrong, confusing or too long, even if it is not on this list. Keep it factual; do not suggest code.
