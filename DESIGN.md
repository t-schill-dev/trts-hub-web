# Client Portal Design Decisions

Trauma Responsive Training Solutions · client portal (portal.traumaresponsive-trainingsolutions.com)
Version 2 · November 13, 2026 · Research and design only (no code changed)

This file is the **design master** for the portal. Sections 1 to 10 are shared by every look: the left sidebar, the Home screen, the onboarding steps, the other client screens, phones, the admin console, colors, type and accessibility. Section 11 holds the two **visual variants** (Playful and Soft modern). Each variant lists only what it changes; everything else comes from the master. It builds on the plan doc "Client Portal Plan (Combined, November 2026)", now `docs/client-portal-plan.md` (sections 4 to 7), and keeps the colors of the business website.

Mockup canvas: https://claude.ai/artifact/7CpWyjcQfpuj4PGo9r6PhD (variants in the bottom row)

> **Source of truth:** this file in the trts-client-portal-web repo (moved from Drive on 18 November 2026; the Drive copy is no longer updated). Change it in the same pull request as the screen change it describes. The mockup canvas is a picture of version 2; where it and this file differ, this file wins.

---

## 1. Decisions at a glance (accept or change each one)

Reply with the number and "OK" or your change, for example "D4 OK, D7 change: call it Changes".

| # | Question | Recommended decision |
|---|---|---|
| D1 | Where does navigation go? | A **left sidebar**, always visible on screens 768 px and wider. No top menu bar as well (one menu only). |
| D2 | Sidebar look | **Navy sidebar** (#1F3345) running the full height of the screen, with light text, next to a light linen content area. Same look as the earlier portal mockup. |
| D3 | Client sidebar items and order | **Home, Getting started, Your project, Requests, Messages, Files, Invoices**. Then a separate group at the bottom: **Updates** (notifications), **Help and contact**, **Your account**. |
| D4 | Does "Getting started" disappear after onboarding? | **No.** It stays in the same place and shows "Complete" with a check mark, so the menu never moves. |
| D5 | Icons in the sidebar | Simple outline icons **always next to a written label**. The sidebar never shrinks to icons only. |
| D6 | Which item is "you are here"? | Sea-green highlight (#85ABAB) **plus** bold text **plus** a bar on the left edge, so it never relies on color alone. |
| D7 | Label for the "Requirements" area | **"Requests"** (plain word clients already use). The page title explains: "Ask for something new or a change." |
| D8 | Home screen layout | **"Next step first"**: one column on phones, two columns on wide screens (main column plus a narrow side column). No chart tiles, no number gauges. |
| D9 | Order of blocks on Home | 1 Welcome line and phase strip, 2 **Your next step** (one card), 3 Decisions needed from you, 4 Where things stand, 5 This week note, 6 Recent activity. Side column: your contact and reply time, key dates. |
| D10 | Onboarding screen | A **task list** in three short groups, each step with a status written in words and a note saying if it opens outside the portal. |
| D11 | Onboarding order | Keep the plan's 7 steps in this order. Steps can be done in any order, except **Book your kickoff**, which shows "Can start after your deposit" until the deposit is paid. |
| D12 | Phones (narrower than 768 px) | A **bottom tab bar with 5 labelled tabs**: Home, Project, Messages, Files, More. "More" opens the other items. |
| D13 | Fonts | **Atkinson Hyperlegible** for all portal text and **Montserrat Bold** for page titles (Montserrat is already on the website). Anton only on the sign-in screen with the logo. |
| D14 | The one bold element | The **"Your next step" card** (white card, copper top edge, copper button). Everything else stays quiet. |
| D15 | Admin console | Same sidebar layout. Items: **Needs attention, All clients, Add client, Step templates, Activity log, Settings**. Admin sidebar uses a darker navy and the label "Admin" so you always know which view you're in. |
| D16 | Accessibility target | WCAG 2.2 AA, with the six new 2.2 rules listed in section 10 built in from day one. |
| D17 | Logo | **The click icon** from the websites (cursor with rays), drawn as a vector, in its **own logo section** at the top of the sidebar with the company name and "Client portal". Decided by you on Nov 13. |
| D18 | Visual variant | Pick **Playful** or **Soft modern** (section 11). Both are built the same way, so the other can be added later as a second theme. |

D13 and D14 describe the master. A variant can change the heading font and the look of the next-step card (section 11).

---

## 2. What I studied

### 2.1 The two starting links

**Jet Admin, "Client Portal Design: How to Build a Secure, Intuitive Portal in 2026"** (a vendor blog, so the product pitch is ignored here). The useful design advice:

- Build navigation from the jobs clients come to do, in their words ("Invoices", "Files"), never system words ("Records", "Entities").
- The home screen should show 3 to 5 main actions and let a non-technical client see open tasks, upload, check status or send a message straight away.
- Use familiar patterns: left or top navigation, clear page titles, one obvious main button.
- Avoid crowded dashboards with modules nobody uses, and menus nested more than two levels.
- If clients mix up "assets" and "deliverables", merge them into one Files area.
- Every notification links straight to the exact page, not to the home screen.
- Keep marketing visuals (big hero images, animation) out of the portal. Speed and clarity first.
- The same logo, colors, fonts and tone as the main website, on your own domain.
- A short "first tasks" checklist inside the portal is the best way to onboard clients.

Some numbers in that article (for example "self-service reduces requests by 30%") have no source, so they are not used here.

**99designs, "Portal websites" inspiration gallery.** I looked at a screenshot of the page (the image server blocks direct downloads). Most entries are public "portal" websites (news, a DJ directory, a golf company landing page), not logged-in client portals, so only four are useful:

| Example | What it does | Take or leave |
|---|---|---|
| Insurance member portal (anna.uxui, the page's lead image) | Profile panel on the left, a big welcome photo with the member's name, ring gauges for money used, and the same content stacked on a phone | **Take** the personal welcome line and the clean stacking on phones. **Leave** the ring gauges: they turn a project into numbers to worry about. |
| Trybooking dashboard | Account summary table, bar and line charts, latest bookings table | **Leave** for clients (one project does not need charts). A plain table like this suits the admin "All clients" list. |
| "Bold CRM" web app | Bright blue full-height left sidebar with a long list | **Take** the full-height left sidebar. **Leave** the bright color (ours is navy). |
| "Final-Final" logistics dashboard | Dark left sidebar, a row of number tiles, then a table | **Take** the dark sidebar against a light page. **Leave** the number tiles for clients. |

The gallery shows the common "dashboard look" (number tiles, charts, gauges). It suits people who track numbers every day, not a client who logs in a few times a month to approve work. So the portal borrows the sidebar and the calm stacking, and skips the dashboard tiles.

### 2.2 Further research

- **Nielsen Norman Group, left-side vertical navigation:** put it on the left and make it noticeable; don't have the same menu both on the side and on top; don't hide it behind icons; put less important items at the bottom. It scans faster than a top bar and has room to grow. The cost is less width for content, which is why the sidebar turns into a bottom tab bar on phones. (Supports D1, D3, D5.)
- **Nielsen Norman Group, mobile navigation study (179 people):** hiding navigation behind a hamburger icon made it harder to find on both phone and desktop. Visible navigation works best when there are 4 or 5 main choices; with more, show some and put the rest under a labelled button. (Supports D12: 4 visible tabs plus "More".)
- **GOV.UK Design System, "Complete multiple tasks" (task list):** group the tasks, write each status as a short word ("Completed", "In progress", "Cannot start yet"), and let people do tasks in any order where possible. (Supports D10 and D11.)
- **Nielsen Norman Group, empty states:** an empty screen should say what is going on, teach what the area is for and give a direct way to do the main task. (Section 6.)
- **W3C, "What's new in WCAG 2.2":** Focus Not Obscured, Target Size (Minimum), Dragging Movements, Consistent Help, Redundant Entry, Accessible Authentication. (Section 10.)
- **Our own earlier research in the plan doc:** LaunchBay, ShareFile, Moxo, Sydnee, Assembly, SuiteDash and the "mistakes other portals made" list (plan sections 4 and 6.3). Those rules still apply; this file only adds the visual and ordering layer.

---

## 3. Layout options compared

### 3.1 Desktop frame

| Option | What it looks like | Good | Not so good | Verdict |
|---|---|---|---|---|
| **A. Navy sidebar, full height** | Navy column on the left from top to bottom with logo, project name, menu; linen content area on the right | Strong link to the brand navy; menu is clearly separate from content; very high contrast (11.7:1) | Heavier look than a light sidebar | **Recommended (D2)** |
| B. Light sidebar | Linen or white sidebar with a thin divider line | Very calm, airy | Menu and content blend together; weaker brand feel; the active item needs more styling to stand out | Good second choice |
| C. Top bar plus sidebar | Navy bar across the top with logo and account, light sidebar below | Familiar from many SaaS apps | Two navigation areas, which NN/g advises against; loses vertical space | Not recommended |

### 3.2 Desktop wireframe (1280 px wide)

```
+--------------------+-----------------------------------------------------------+
| [TR logo]          |  Home                                                     |
| Acme Nonprofit     |  Good morning, Dana. Here is where your project stands.   |
| Staff safety course|  ( Getting started )--( Building )--( Wrap-up )           |
|                    |                                                           |
| > Home         <== |  +-------------------------------------+  +-------------+ |
|   Getting started  |  | YOUR NEXT STEP                      |  | Your contact| |
|   Your project     |  | Review Module 2 storyboard          |  | Saige Schill| |
|   Requests         |  | Round 1 of 2 · reply by Nov 20      |  | Replies     | |
|   Messages      2  |  | [ Open the storyboard ]             |  | within 3    | |
|   Files            |  +-------------------------------------+  | business    | |
|   Invoices         |                                           | days        | |
|                    |  Decisions needed from you (2)            +-------------+ |
|                    |  - Approve Module 1 video       Nov 20    | Key dates   | |
|                    |  - Change request CR-1          Nov 22    | Kickoff ... | |
|                    |                                           +-------------+ |
|                    |  Where things stand                                       |
|                    |  Waiting on you: 2 · Saige is working on: 1               |
|                    |                                                           |
|  Updates        1  |  This week (note from Saige)                              |
|  Help and contact  |  Recent activity                                          |
|  Your account      |                                                           |
+--------------------+-----------------------------------------------------------+
   248 px                content column max 720 px + side column 280 px
```

Content is left-aligned, never centered, so the eye always starts at the same spot. Text lines stay under 75 characters.

---

## 4. Sidebar (D1 to D7)

### 4.1 Client sidebar, top to bottom

| Position | Label | What's there | Why here |
|---|---|---|---|
| Top | TR logo, organization name, project name | Who and what this portal is for | Orientation first |
| 1 | **Home** | Next step, decisions, status | Where every visit starts |
| 2 | **Getting started** | The onboarding task list | First weeks; stays in place afterwards, marked "Complete" |
| 3 | **Your project** | Modules in order, each with its deliverables and sign-off | The main work |
| 4 | **Requests** | Ask for something new; see each request's status and change requests | Used less often than reviews |
| 5 | **Messages** | The general project conversation (deliverable comments stay on the deliverable) | Frequent, gets an unread count |
| 6 | **Files** | From you, From Saige, Signed documents | Reference, used when needed |
| 7 | **Invoices** | Label, amount, module, link, status | Least frequent, money last and calm |
| Bottom group | **Updates** (notifications, with count), **Help and contact**, **Your account** (notification settings, sign out) | Less important items at the bottom (NN/g). Help in the same place on every page meets WCAG 2.2 "Consistent help". |

Seven main items are fine for a vertical menu. If the list ever grows, new items go in the bottom group, never in between, so the position of existing items never changes.

Counts appear only on Messages and Updates, as plain numbers with screen-reader text ("2 unread"). No red badges. Waiting tasks are not counted in the menu, because the Home screen already shows them calmly.

### 4.2 Sidebar details

- Width 248 px at 1024 px and wider; 216 px from 768 to 1023 px. Never collapses to icons only.
- Each item is at least 44 px tall (well above the 24 px WCAG minimum), full-width clickable, with a 20 px outline icon (for example the Lucide icon set) and the label.
- Current page: sea background (#85ABAB) with dark text (#13222E, 6.5:1), bold label, a 4 px linen bar on the left edge, and `aria-current="page"`.
- Hover: a slightly lighter navy (#2A4359). Keyboard focus: a 3 px linen outline, fully visible, never hidden under anything.
- The sidebar is a `<nav aria-label="Portal">` landmark, with a "Skip to main content" link before it.
- The sidebar scrolls on its own if a screen is very short, so the content never pushes it away.

### 4.3 Admin sidebar (D15)

`Needs attention · All clients · Add client · Step templates · Activity log · Settings`, with "Admin" written under the logo and a darker navy (#14212D) so you can't mistake it for a client's view. "View as client" (later phase) shows a linen banner across the top: "Previewing as Acme Nonprofit. Read-only."

---

## 5. Home screen (D8, D9, D14)

### 5.1 Options compared

| Option | Description | Verdict |
|---|---|---|
| A. Dashboard tiles | Number tiles, charts or gauges (as in most 99designs examples) | **No.** Creates pressure, adds little for one project, and SuiteDash-style clutter was a known failure. |
| B. Single-column list | Everything stacked in one column | Good on phones; wastes space on wide screens |
| **C. Next step first, two columns on wide screens** | Main column for actions and status, narrow side column for contact and dates | **Recommended.** Same order as B on phones. |

### 5.2 Block order and rules

1. **Welcome line and phase strip.** "Good morning, Dana. Here is where your project stands." The phase strip shows the three phases with words ("Done", "Now", "Later"), not only colored dots.
2. **Your next step.** Exactly one card, calculated from real open steps (plan section 6.3). White card, 4 px copper top edge, title, one line on what happens, where it happens ("Opens in PandaDoc"), and one copper button with a specific verb ("Open the storyboard", not "Go"). When nothing is waiting: "Nothing needs you right now. Saige is working on Module 2. You'll get an email when it's ready."
3. **Decisions needed from you.** Approvals and change requests, each with "reply by" date. Only the named approver sees the buttons; everyone else sees "Waiting on your approver" (the approver's name is not shown, owner decision 18 November 2026).
4. **Where things stand.** "Waiting on you" and "Saige is working on it", in words.
5. **This week.** Your short note, if you posted one. Hidden when empty (no empty box).
6. **Recent activity.** The latest 5 events with a link to Updates for more.

Side column (on phones it moves below block 3): your contact card with "Saige replies within 3 business days", then key dates.

### 5.3 What Home never shows

Countdown timers, red text, percentages of "project health", "overdue" in red, pop-ups on arrival, or "All caught up!" while tasks are open.

---

## 6. Other client screens

**Getting started (D10, D11).** Task list in three groups:

| Group | Steps | Statuses used |
|---|---|---|
| Get to know your portal | 1 Welcome, 2 Your proposal | Done (always) |
| Make it official | 3 Services Agreement (opens PandaDoc), 4 Deposit invoice (opens invoice page) | Not started, Waiting on Saige, Done |
| Get ready to start | 5 Upload your documents, 6 Course material to review, 7 Book your kickoff (opens Cal.com) | Not started, In progress, Can start after your deposit, Done |

Each row: step name as a link, one sentence on what to do, an "Opens outside the portal" note with an icon where it applies, and the status as a word on the right. Above the list: "3 of 7 done". When the last step is done: "You're all set. Saige will move your project to the next phase."

**Your project.** Modules listed top to bottom in order. Each module shows its deliverables, the round ("Round 1 of 2 included"), and its sign-off. A module that can't start yet says "Starts after Module 1 is approved" in grey text, no lock icon. Approved items show "Approved on Nov 20 by Dana Lee".

**Deliverable page.** Left to right on wide screens: the link or file and round info (wide), the comment thread (narrow). Approve and Request changes sit together at the end of the info, only for the approver. Request changes opens a text field on the same page, never a pop-up. Earlier rounds are folded underneath as "Earlier round (read-only)".

**Requests.** "Ask for something" button at the top, then a list with status words: New, Small, In scope, Change request, Done. Change requests show CR number, Saige's note on time and price, and Approve for the approver.

**Messages.** One conversation, newest at the bottom, text box fixed at the bottom of the content area. The reply-time promise sits under the box.

**Files.** Three tabs: From you, From Saige, Signed documents (with a "Read-only" note). Upload area shows accepted types and the size limit before the person chooses a file, and has a "Choose a file" button (no drag-only upload, WCAG 2.5.7).

**Invoices.** A simple table: Invoice, Module, Amount, Status (Paid, Not yet paid), link "View invoice (opens in a new tab)". Unpaid is written in neutral text, never red.

**Empty screens.** Each says what the area is for and gives the next action, for example Files: "Nothing here yet. Files you upload and files Saige shares will appear here. [Upload a file]".

---

## 7. Phones and tablets (D12)

| Screen width | Navigation | Layout |
|---|---|---|
| 1024 px and up | Sidebar 248 px | Two columns on Home |
| 768 to 1023 px | Sidebar 216 px | One column, side column moves under main content |
| Below 768 px | Bottom tab bar, 64 px tall, 5 tabs with icon and label: **Home, Project, Messages, Files, More** | One column, 16 px side margins |

- "More" opens a full-height panel listing Getting started, Requests, Invoices, Updates, Help and contact, Your account. It is a labelled tab, not a hamburger icon.
- During onboarding, Getting started is also reachable from the Your next step card on Home, which is where most clients go anyway.
- At the top of each phone screen: logo on the left, page title, nothing else.
- The bottom bar never covers the focused element or the message box (WCAG 2.4.11): the page gets bottom padding equal to the bar height.
- Groups in Getting started and modules in Your project fold open and closed on phones, with the current one open and a count on each ("2 of 3 done").
- Tap targets at least 44 by 44 px.

---

## 8. Visual system

### 8.1 Colors (from the business website; no new palette)

| Role | Name | Hex | Where |
|---|---|---|---|
| Sidebar, headings, focus on light | Navy | #1F3345 | Sidebar background, page titles, focus outline on light areas |
| Admin sidebar, dark mode | Deep navy | #14212D | Admin only |
| Page background | Linen | #F6F3EE | Content area |
| Panels | White | #FFFFFF | Cards, tables, forms |
| Body text | Charcoal | #1F2A36 | All body text |
| Secondary text | Slate | #4F5B66 | Dates, helper text |
| Current page, done states | Sea | #85ABAB | Active menu item, phase "Done" fill |
| Main buttons | Copper | #C78F57 | Main button fill with dark text #1B1209 |
| Copper text and edges on light | Dark copper | #8A5A28 | Copper text, next-step card edge, copper outlines on linen |
| Links | Deep teal | #2E5E5E | Links, underlined |
| Divider lines | Sand | #D6D1C6 | Decorative lines only |
| Form borders | Pebble | #7A838C | Input borders (needs 3:1) |

Status colors (always with a word, never color alone): Done #2F6B4F on #E2EFE8 · Waiting on you #8A5420 on #F6E7D6 · Saige is working on it #3D5A73 on #E3EAF0 · Later #5E6670 on #ECEAE6. No red anywhere for success, status or money. Error messages use dark copper text with an icon and a sentence saying what to do.

### 8.2 Contrast checks (calculated)

| Pair | Ratio | Needed | Result |
|---|---|---|---|
| Linen text on navy sidebar | 11.73 | 4.5 | Pass |
| Muted label #B9C6CF on navy | 7.44 | 4.5 | Pass |
| Dark text on sea (active item) | 6.49 | 4.5 | Pass |
| Sea against navy (active bar) | 5.20 | 3 | Pass |
| Dark text on copper button | 6.59 | 4.5 | Pass |
| Charcoal on linen | 13.15 | 4.5 | Pass |
| Slate on linen | 6.28 | 4.5 | Pass |
| Link teal on white / linen | 7.29 / 6.59 | 4.5 | Pass |
| Dark copper on linen | 5.31 | 4.5 | Pass |
| Status pills (4 pairs) | 4.84 to 5.95 | 4.5 | Pass |
| Pebble form border on white / linen | 3.85 / 3.48 | 3 | Pass |
| **Copper #C78F57 on linen** | **2.53** | 3 | **Fail.** Use copper only as a fill behind dark text, never as a thin line or icon on linen; use dark copper there. |
| Sand line on white | 1.52 | none | Decorative only, never the only border of a control |

### 8.3 Fonts (D13)

| Option | Headings | Body and interface | Notes |
|---|---|---|---|
| A. Copy the website exactly | Anton | Montserrat / Roboto | Anton is a tall condensed poster face; it's hard to read in a busy interface and at small sizes. |
| **B. Website heading face, legibility body** | Montserrat Bold | **Atkinson Hyperlegible** | Montserrat links to the website. Atkinson Hyperlegible was made by the Braille Institute for low-vision readers, which fits your accessibility and plain-language promise. **Recommended.** |
| C. System fonts (current portal code) | System | System | Fastest, but no brand feel |

Sizes: body 17 px with line height 1.6; page title 28 px; section heading 21 px; small text 15 px (never smaller). Sentence case everywhere, no all-caps labels.

### 8.4 Shape, space and motion

- Spacing on an 8 px grid. Page padding 32 px on desktop, 16 px on phones.
- Corners: 6 px on buttons and inputs, 10 px on panels. Panels use a 1 px border, no drop shadows, so the page stays flat and calm.
- Motion only when the person does something (a group opening, an "Approved" confirmation). Respects "reduce motion" settings. Nothing moves on page load.
- No stock photos or illustrations inside the portal. The only image is the logo; a small line icon may sit in empty states.

---

## 9. Admin console layout

- **Needs attention** (admin start page): one table, whoever has waited longest at the top, items 3 business days overdue moved up and marked "Overdue 3 days" in words. Columns: Client, Phase, Waiting on, Since, Next milestone.
- **All clients:** same table with every client and a search box.
- **Client page:** tabs across the top of the content area (Overview, People, Steps, Deliverables, Requests, Files, Invoices, Notes, Activity), because there are too many sections for the sidebar.
- **Add client:** the 7-step wizard as a numbered step list on the left of the content area, with "Save as draft" always visible.
- Sensitive actions (raise people limit, change approver, remove person) ask for the authenticator code on the same page.

---

## 10. Accessibility rules (D16)

WCAG 2.2 AA, plus these choices:

| Rule | How the portal meets it |
|---|---|
| 2.4.11 Focus not obscured | Bottom tab bar and any sticky bars never cover the focused item; page padding matches their height. |
| 2.5.7 Dragging movements | Every upload has a "Choose a file" button; nothing works by drag only. |
| 2.5.8 Target size | All controls at least 44 by 44 px (rule is 24). |
| 3.2.6 Consistent help | "Help and contact" in the same sidebar spot on every page; in "More" on phones. |
| 3.3.7 Redundant entry | Wizard and forms keep what was typed after an error and prefill known details. |
| 3.3.8 Accessible authentication | The 6-digit code field allows paste and the phone's one-time-code autofill (`autocomplete="one-time-code"`); no puzzles. |
| Landmarks and headings | One `h1` per page matching the menu label; sidebar is a `nav`, content is `main`. |
| Status messages | "Uploaded", "Approved", "Saved" announced to screen readers without moving focus. |
| Color | Every status and current page also shown in words or shape. |
| Keyboard | Full use by keyboard; visible 3 px focus outline (navy on light, linen on navy). |
| Testing | Automated checks during the build, then a manual keyboard and screen-reader pass (VoiceOver and NVDA) on Home, Getting started and a deliverable page. |

---

## 11. Visual variants

### 11.1 How the variants work

Both variants use the same screens, menu, block order, wording, status words, palette and accessibility rules from sections 1 to 10. A variant only changes the "skin". In the build that means one set of Vue components plus one small theme file per variant (CSS variables for background, corners, borders, shadows, heading font, plus an icon set). Switching variants never touches the screens.

Shared by both variants:
- The navy sidebar (#1F3345), the menu items and their order (D3), labels always next to icons.
- The **logo section** (D17): click icon, "Trauma Responsive / Training Solutions", "Client portal". It links to Home and is set apart from the menu.
- A separate **"Your project" block** under the logo with the organization and project name.
- **Option B's phase timeline**: a green check circle (Done), a navy ring with a copper dot (Now), a grey ring (Later), joined by a solid line for done and a dotted line for what's still to come. The words are always shown under each circle.
- Copper main button with dark text, status tags with words, the contact card with "Saige replies within 3 business days".

### 11.2 What each variant changes

| Part | Variant 1: Playful | Variant 2: Soft modern |
|---|---|---|
| Mockup artboard | "Playful: C look, B timeline, cartoon icons" | "Option D: B style, modern icons" |
| Inspired by | Portfolio site (chunky, friendly) and Option C | Option B, cleaner |
| Page background | Cream #F8F4EB with a faint navy dot grid (1.4 px dots every 24 px, 16% opacity) | Linen #F6F3EE with large soft shapes in pale sea (#DCE8E7) and pale copper (#F3E6D8), plus one sea ring outline |
| Logo section | Cream card in the sidebar with a navy click icon, company name in **Anton**, and a 5 px sea-green offset shadow | Full-width **darker navy band** (#14212D) with the click icon on a rounded sea-green tile and the company name in Montserrat Bold |
| "Your project" block | Text under a dashed divider line | Rounded box in lighter navy (#2A4359) |
| Sidebar icons | **Cartoon two-tone icons** on cream "sticker" tiles (36 px, 2 px dark outline): navy outlines, sea and copper fills | **Modern line icons** (20 px, 1.8 px stroke, one color), no tiles |
| Current page | Sea-green row, square-ish corners (10 px) | Sea-green **pill** (fully rounded) |
| Counts (Messages, Updates) | Cream pill, navy number | Copper pill, dark number |
| Cards | White, **2 px navy border**, 12 px corners. Key cards look like **browser windows** (grey-green #D9DFDD title bar with three dots) | White, **no border**, 20 px corners, a soft 2 px bottom edge in #D6D1C6 |
| Timeline | Inside its own framed white card | Sits straight on the background |
| Page and card titles | **Anton** (like the websites); sections in Montserrat Bold | **Montserrat Bold** throughout |
| Main button | Copper, 2 px navy border, **4 px navy offset shadow** (the portfolio "Let's Chat!" look) | Copper **pill**, no border, no shadow |
| Stickers | One tilted label per card at most (for example "Round 1 of 2", rotated 4 degrees) | None |
| Status tags | Outlined (2 px border in the status color, bold text) | Filled soft pills |
| Contact card | Sea-green with navy border, Anton title, cream outlined button | Navy, sea-green pill button |
| Feel | Most like your portfolio; lively and a bit hand-made | Calmer and lighter; modern app feel |

### 11.3 Playful icon set (Variant 1)

Each icon is drawn on a 32 px grid with 2.2 px navy outlines and round joins, inside a 36 px cream tile.

| Item | Icon | Fills |
|---|---|---|
| Home | House with a pointed roof and door | Sea walls, copper roof, navy door |
| Getting started | Flag on a pole | Copper flag |
| Your project | Two stacked layers | Sea top, copper bottom |
| Requests | Lightbulb with small rays | Copper bulb |
| Messages | Speech bubble with three dots | Sea bubble |
| Files | Folder with a sheet sticking out | Copper folder, white sheet |
| Invoices | Receipt with a zigzag bottom | White paper, copper lines |
| Updates | Bell | Copper bell |
| Help and contact | Question mark in a circle | Sea circle |
| Your account | Head and shoulders | Copper-soft head, sea shoulders |

The Soft modern set uses the same pictures as single-color outline icons (for example from the Lucide icon set).

### 11.4 Rules for both variants

- Icons, shapes, dots and stickers are decoration only (`aria-hidden`). Labels carry the meaning.
- Playful details frame the content and stay out of the work itself. Deliverable pages, comment threads and forms stay plain.
- Text placed directly on the dot grid or the soft shapes gets a solid backing, so the background never lowers the contrast.
- No motion is added by either variant.
- Phones: the logo section shrinks to the click icon plus "Client portal" in the top bar, and the bottom tab bar uses the variant's icon set at 22 px.
- New color pairs checked: dark text #13222E on sea #85ABAB is 6.5:1, navy on cream is above 11:1, linen text on #14212D is above 14:1.

---

## 12. Changes this makes to the plan doc

1. Plan 6.1 says "Onboarding (only during onboarding)". This design keeps **Getting started** in the menu permanently, marked Complete (D4), because the plan's own rule is "navigation never moves".
2. Plan 6.1 lists "Project, Requirements" as separate items and a "Notifications" item. This design names them **Your project**, **Requests** and **Updates**, and moves Updates to the bottom group.
3. Plan 6.1 says a bottom tab bar on phones; this design fixes the five tabs (D12).

**Applied 18 November 2026:** the plan (`docs/client-portal-plan.md`, section 6.1) now uses these names and this menu.

---

## 13. Sources

- Jet Admin, Client Portal Design: How to Build a Secure, Intuitive Portal in 2026: https://www.jetadmin.io/blog/client-portal-design-how-to-build-a-secure-intuitive-portal-in-2026/
- 99designs, Portal websites inspiration: https://99designs.com/inspiration/websites/portal
- Nielsen Norman Group, Left-Side Vertical Navigation on Desktop: https://www.nngroup.com/articles/vertical-nav/
- Nielsen Norman Group, Beyond the Hamburger: What Makes Navigation Discoverable on Mobile: https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/
- Nielsen Norman Group, Menu-Design Checklist: https://www.nngroup.com/articles/menu-design/
- Nielsen Norman Group, Designing Empty States in Complex Applications: https://www.nngroup.com/articles/empty-state-interface-design/
- GOV.UK Design System, Complete multiple tasks: https://design-system.service.gov.uk/patterns/complete-multiple-tasks/
- W3C WAI, What's New in WCAG 2.2: https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
- Braille Institute, Atkinson Hyperlegible font: https://www.brailleinstitute.org/freefont/
- Business website colors and fonts: tr-training-solutions repository, css (navy #1F3345, sea #85ABAB, copper #C78F57, linen #F6F3EE, charcoal #1F2A36, link #2E5E5E; Anton, Montserrat, Roboto)
- Client Portal Plan (Combined, November 2026), sections 4 to 7, and the earlier portal mockup (client-portal/sydnee-style/client-portal-mockup.html)
