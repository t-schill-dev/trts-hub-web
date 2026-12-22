---
name: TRTS Hub
description: One calm app for the practice's sales and client work. Staff screens are dense and quick; client screens are guided, plain and phone-first. One token set, one type system, one frame.
colors:
  navy: "#1f3345"
  navy-deep: "#16283a"
  navy-hover: "#2b4459"
  navy-line: "#36506a"
  on-navy-muted: "#b3c6c7"
  sea: "#85abab"
  sea-soft: "#dce8e8"
  sand-bg: "#f8ecdc"
  sand-hover: "#f1dcc0"
  sand-edge: "#a9773f"
  linen: "#f6f3ee"
  ground: "#efeae1"
  white: "#ffffff"
  warm-soft: "#fbf7ef"
  warm-line: "#e3d3bc"
  avatar: "#f3e6d7"
  muted: "#51666a"
  line: "#b4bdbf"
  row-line: "#d3d9d8"
  pebble: "#7a838c"
  accent: "#8a5a28"
  done-fg: "#2f6b4f"
  done-bg: "#e2efe8"
  waiting-fg: "#8a5420"
  waiting-bg: "#f6e7d6"
  working-fg: "#3d5a73"
  working-bg: "#e3eaf0"
  later-fg: "#5e6670"
  later-bg: "#ecebe6"
  problem-fg: "#8a3b12"
  problem-bg: "#fbf3ec"
  overdue-fg: "#9b3b32"
  overdue-bg: "#f6deda"
  caution-fg: "#5c4700"
  caution-bg: "#fbf0c2"
  caution-hover: "#f7e6a6"
  caution-edge: "#a88a1c"
  danger-fg: "#9b3b32"
  danger-bg: "#f6deda"
  danger-hover: "#f1cdc7"
  danger-edge: "#b46f65"
typography:
  display:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "2.25rem"
    fontWeight: 600
    lineHeight: 1.2
  display-phone:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.75rem"
    fontWeight: 600
    lineHeight: 1.2
  headline:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.625rem"
    fontWeight: 600
    lineHeight: 1.25
  title:
    fontFamily: "Source Serif 4, Georgia, serif"
    fontSize: "1.375rem"
    fontWeight: 600
    lineHeight: 1.25
  subtitle:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.4
  ui:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.45
  caption:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  micro:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  input: "10px"
  nav: "10px"
  button: "10px"
  panel: "16px"
  card: "16px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "40px"
  sidebar: "248px"
  sidebar-tablet: "216px"
  sidebar-staff-wide: "264px"
  tabbar: "64px"
components:
  sidebar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.linen}"
    width: "{spacing.sidebar}"
    padding: "20px 14px"
  sidebar-logo:
    backgroundColor: "{colors.navy-deep}"
    textColor: "{colors.linen}"
    rounded: "{rounded.panel}"
    padding: "12px"
  nav-item:
    textColor: "{colors.linen}"
    rounded: "{rounded.nav}"
    height: "44px"
    padding: "10px 12px"
  nav-item-hover:
    backgroundColor: "{colors.navy-hover}"
    textColor: "{colors.linen}"
  nav-item-current:
    backgroundColor: "{colors.linen}"
    textColor: "{colors.navy}"
    rounded: "{rounded.nav}"
  tabbar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.linen}"
    height: "{spacing.tabbar}"
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    height: "44px"
    padding: "0 18px"
  button-primary-hover:
    backgroundColor: "{colors.navy-hover}"
    textColor: "{colors.white}"
  button-secondary:
    backgroundColor: "{colors.sand-bg}"
    textColor: "{colors.navy}"
    typography: "{typography.label}"
    rounded: "{rounded.button}"
    height: "44px"
  button-secondary-hover:
    backgroundColor: "{colors.sand-hover}"
    textColor: "{colors.navy}"
  button-caution:
    backgroundColor: "{colors.caution-bg}"
    textColor: "{colors.caution-fg}"
    rounded: "{rounded.button}"
    height: "44px"
  button-danger:
    backgroundColor: "{colors.danger-bg}"
    textColor: "{colors.danger-fg}"
    rounded: "{rounded.button}"
    height: "44px"
  chip:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    height: "40px"
  chip-selected:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.white}"
  section-link:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.button}"
    height: "48px"
    padding: "0 20px"
  section-link-hover:
    backgroundColor: "{colors.sea-soft}"
    textColor: "{colors.navy}"
  section-link-current:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.white}"
  card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "22px 28px"
  next-step-card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.card}"
    padding: "24px 28px"
  contact-card:
    backgroundColor: "{colors.sea-soft}"
    textColor: "{colors.navy}"
    rounded: "{rounded.card}"
    padding: "22px 28px"
  phase-tile:
    backgroundColor: "{colors.linen}"
    rounded: "{rounded.panel}"
    padding: "14px"
  phase-tile-current:
    backgroundColor: "{colors.sea-soft}"
    textColor: "{colors.navy}"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.navy}"
    rounded: "{rounded.input}"
    height: "44px"
    padding: "8px 12px"
  tag-done:
    backgroundColor: "{colors.done-bg}"
    textColor: "{colors.done-fg}"
    rounded: "{rounded.pill}"
  tag-waiting:
    backgroundColor: "{colors.waiting-bg}"
    textColor: "{colors.waiting-fg}"
    rounded: "{rounded.pill}"
  tag-working:
    backgroundColor: "{colors.working-bg}"
    textColor: "{colors.working-fg}"
    rounded: "{rounded.pill}"
  tag-later:
    backgroundColor: "{colors.later-bg}"
    textColor: "{colors.later-fg}"
    rounded: "{rounded.pill}"
  notice-problem:
    backgroundColor: "{colors.problem-bg}"
    textColor: "{colors.problem-fg}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  notice-ok:
    backgroundColor: "{colors.done-bg}"
    textColor: "{colors.done-fg}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  notice-info:
    backgroundColor: "{colors.sea-soft}"
    textColor: "{colors.navy}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
  confirm-box:
    backgroundColor: "{colors.warm-soft}"
    rounded: "{rounded.panel}"
    padding: "12px 16px"
---

# Design System: TRTS Hub

## Overview

**Creative North Star: "The Working Desk"**

One desk for the practice's sales work and its client work. The staff side is dense enough to read a client list or a step list at a glance. The client side is quieter and shows one clear next step. Both sides sit in the same frame and use the same few pieces, so learning one side teaches the other.

Navy holds the structure: the sidebar, the titles, the buttons and the outline on the one card that matters. Linen is the ground, white is the working surface, and sea marks where things are and who to talk to. Dark copper is the only accent. It is small, used for eyebrow words, link hovers and the focus ring, and never fills an area. The mood is calm, plain and sure, the same as the business website. Source Serif 4 gives the titles a considered, editorial voice; Atkinson Hyperlegible keeps everything else easy to read for anyone.

Components are plain and sure: flat, bordered, solid fills, no effects. Confidence comes from clear order and plain words, not from depth or motion. Every source code value comes from `src/tokens.css`. `src/style.css` (base and staff screens) and `src/portal.css` (the frame and client screens) use only those tokens.

**Key Characteristics:**
- A navy sidebar that never moves. Client and staff sidebars differ only in their items and the "Staff" marker.
- Source Serif 4 for page and card titles, Atkinson Hyperlegible for all other text.
- Flat white cards with 1px borders on linen. No shadows, gradients, blur or glass.
- One prominent card per screen, outlined 2px in navy.
- Every status is a word first, with colour second.
- One look. There are no visual variants or themes.

## Colors

A quiet, warm-neutral palette taken from the business website: deep navy structure, sea for place, a linen-toned ground, and a dark copper accent used sparingly.

### Primary
- **Harbour Navy** (`navy`): the sidebar, the phone top bar and tab bar, all body and heading text (it is also the `--ink` token), primary button fills, the next-step card's outline, and the focus ring on inputs. It is the most-used colour after the grounds.
- **Night Navy** (`navy-deep`): the logo block at the top of the sidebar and the signed-out footer. Gives the sidebar a darker head without adding a new colour.
- **Navy Hover** (`navy-hover`): hover fill for sidebar items, tabs and primary buttons.
- **Navy Rule** (`navy-line`): divider lines inside the sidebar, above the bottom group and the signed-in person.
- **Mist on Navy** (`on-navy-muted`): secondary text on navy: "Client portal" under the brand name, the "Staff" marker, group labels, the project name, the person's role.

### Secondary
- **Sea Glass** (`sea`): the logo tile and the 3px rule under the phone top bar and signed-out header.
- **Sea Wash** (`sea-soft`): the "Your contact" card, the current phase tile, info notes, inline code and neutral badges. It marks "where you are" and "who to talk to".

### Tertiary
- **Dark Copper** (`accent`): the one accent. Eyebrow words such as "Your next step", link hover colour, and the default 3px focus ring on light grounds. It is never a fill and never body text. Its contrast on linen is about 5.3:1.

### Neutral
- **Linen** (`linen`): text on navy, and the fill of the current sidebar item and tab.
- **Ground** (`ground`, also `--bg`): the page ground on every screen, and inset tiles inside white cards (phase tiles, pipeline cards, comments, fieldsets). One step deeper than linen, so a white card reads as its own section (1.2:1) instead of melting into the page (1.1:1). Copper (4.9:1), Slate Teal (5.1:1) and Pebble (3.2:1) all still pass on it.
- **White** (`white`): cards, tables, inputs and unselected toggles.
- **Slate Teal** (`muted`): hints, captions, table headers, counts and secondary lines. About 6:1 on white.
- **Card Line** (`line`): 1px card, fieldset and stacked-row borders. About 1.9:1 on white and 1.6:1 on the ground, so every section edge stays visible on a phone in daylight.
- **Row Line** (`row-line`): the lighter dividers between list rows and table rows inside a card (about 1.4:1 on white).
- **Pebble** (`pebble`): input borders only, so fields keep 3:1 against white and linen.
- **Warm Paper** (`warm-soft`) and **Warm Rule** (`warm-line`): the confirm box before an irreversible staff action, and the environment banner on local, dev and UAT.
- **Peach Avatar** (`avatar`): the initial circle for the signed-in person in the staff sidebar.

### Status pairs
Each status is an ink (`-fg`) on its soft ground (`-bg`), and is always shown with its word.

| Status | Words on screen | Tokens |
| :---- | :---- | :---- |
| Done | Done, Complete, Won | `done-fg` on `done-bg` |
| Waiting | Waiting on you, Draft | `waiting-fg` on `waiting-bg` |
| Working | Saige is working on it | `working-fg` on `working-bg` |
| Later | Later, Not started | `later-fg` on `later-bg` |
| Problem | A plain sentence saying what to do | `problem-fg` on `problem-bg` |
| Overdue | Overdue (staff screens only) | `overdue-fg` on `overdue-bg` |
| Caution | Close project, Archive (staff, can be undone) | `caution-fg` on `caution-bg`, edge `caution-edge`, hover `caution-hover` |
| Danger | Delete (staff, cannot be undone) | `danger-fg` on `danger-bg`, edge `danger-edge`, hover `danger-hover` |

### Named Rules
**The Words Before Colour Rule.** Every status, phase, due date and badge carries a word. Colour only reinforces it. A screen that loses its colour must still say the same thing.

**The Copper Whisper Rule.** Dark copper is the only accent, and it stays small: eyebrow words, link hover, focus ring. It never fills a button, a band or a card.

**The Red Stays Home Rule.** `overdue-fg` appears only on staff screens, only next to the word "Overdue". Client screens never use red for money, progress, deadlines or errors. Errors use `problem-fg` with a sentence.

**The One Token Set Rule.** Components never use a raw hex value. A new colour is added to `src/tokens.css` first, or it is not used.

## Typography

**Display Font:** Source Serif 4 (with Georgia, serif), self-hosted weight 600
**Body Font:** Atkinson Hyperlegible (with system-ui, sans-serif), self-hosted weights 400 and 700

**Character:** A calm, considered serif for the things a person reads first, paired with a typeface designed for legibility for everything they read next. The serif gives warmth and authority; Atkinson makes sure nobody struggles.

### Hierarchy
Every size is one of eight `--text-*` tokens in `src/tokens.css`, set in rem so the reader's browser text size and zoom carry through. The root size is 100%, never a fixed pixel value. Nothing is smaller than micro (13px).

- **Display** (Source Serif 4, 600, 36px, line height 1.2): the page title, one `h1` per page. 28px on phones (`--text-display` changes below 768px, so signed-out pages follow too).
- **Headline** (Source Serif 4, 600, 26px, 1.25): the next-step card's title only ("Sign the Services Agreement").
- **Title** (Source Serif 4, 600, 22px, 1.25): card and section headings (`h2`).
- **Subtitle** (Atkinson, 700, 18px, 1.3): sub-section headings inside a card (`h3`), the client name in staff lists, the contact's name, the progress line ("2 of 7 done").
- **Body** (Atkinson, 400, 16px, 1.55): all running text. Notes and descriptions stop at 70 characters (`max-width: 70ch`, or 640px in the next-step card).
- **Label** (Atkinson, 700, 16px): form labels, button text, bold list items.
- **UI** (Atkinson, 15px): sidebar items, tables, the facts line under a client, wizard progress, the brand name in the sidebar, the comments heading. The dense staff size.
- **Caption** (Atkinson, 14px): hints, status tags and badges (bold), counts, table headers (bold), timestamps, the "where it opens" line, the environment banner. Muted unless it is a tag.
- **Micro** (Atkinson, 700, 13px, 0.08em tracking, uppercase): the dark-copper eyebrow above the next-step title, the sidebar's group labels and "Staff" marker in Mist on Navy, and the phone tab labels (regular weight, sentence case).

**Wrapping and numbers.** Headings use `text-wrap: balance`; paragraphs, list items and definitions use `text-wrap: pretty`. Tables and counts use tabular numbers. Atkinson's zero has a slash by design, for legibility; keep it.

### Named Rules
**The Two Faces Rule.** Source Serif 4 for `h1`, `h2`, the next-step title and the brand name. Atkinson for everything else, including `h3`. No third family; no Montserrat, Anton or Roboto. Load only the weights in use: Source Serif 4 600, Atkinson 400 and 700.

**The Eight Steps Rule.** Font sizes come only from the eight `--text-*` tokens (display, headline, title, subtitle, body, ui, caption, micro). A new size is a new token and a line in this section, or it is not used.

**The Plain Words Rule.** Headings and labels say what the thing is ("Your contact", "Where things stand"). Sentence case everywhere. Uppercase is reserved for the small eyebrow and sidebar group labels.

## Layout

**The frame.** Every signed-in screen uses one frame: a fixed navy sidebar on the left and a linen content column on the right.
- **Desktop, 1024px and up:** sidebar 248px (264px on staff screens, so most of an email fits on the first line), sticky and full height. Content padding 32px top and bottom, 40px left and right, up to 1100px wide.
- **Tablet, 768 to 1023px:** sidebar narrows to 216px; content padding 28px.
- **Phone, below 768px:** the sidebar is replaced by a navy top bar (logo and name, 3px sea rule underneath) and a fixed 64px bottom tab bar with five labelled tabs. Content padding 16px, with room at the bottom for the tab bar. Navigation never hides behind a hamburger.

**Sidebar order.** The logo block, then (client) the organization and project or (staff) the "Staff" marker, then the main items, then a bottom group pushed to the foot of the sidebar by a divider. Client main items: Home, Getting started, Your project, Requests, Messages, Files, Invoices. Client bottom group: Updates, Help and contact, Your account. Staff: Clients items, then Sign out and the signed-in person. Items never move or reorder with progress; later items open a calm "Coming soon" page. The one exception is **Favorite clients**: a section directly under the Clients group that is the signed-in person's own list, at most 5 clients, in the order they chose.

**Client Home.** A main column and a 280px side column (for "Your contact") from 1024px up; one column below.

**Staff pages.** The page title and its actions sit on linen, not inside a card. Each section below is its own white card, 24px apart (on a client record: People, Private notes, Onboarding steps, Recent activity). Never put a whole page in one card; sections then run together. In the All clients list, each row puts the name and status first, then the facts with "Waiting on…" leading, and the row action in a right-hand column (below the facts on phones).

**Signed-out pages** (sign-in, not found): a slim navy header with a 3px sea rule, a centred column up to 56rem, and the sign-in card at 28rem.

**Rhythm.** Spacing sits on a loose 8px base: tight inside a card (8 to 16px), generous between cards (24px). Card padding is 22px by 28px. Two-column forms split at 40rem.

**Tables.** Wrapped in their own scroll box so the page never scrolls sideways. Below 768px, data tables restack into bordered row cards with each cell labelled.

## Elevation & Depth

The system is flat. Depth comes only from tone and line: the navy sidebar against linen, white cards on linen, and 1px borders. There are no gradients, no blur and no translucency anywhere in the shipped code, and one `box-shadow` only: the 3px Sea Wash ring on the current timeline marker (`0 0 0 3px`, no blur or offset), which is an outline drawn as a ring, not a lift.

Emphasis is made with a heavier outline, not a lift. The next-step card is the one element with a 2px navy border. Focus is shown with a 3px outline offset by 2px.

### Named Rules
**The Flat Desk Rule.** Nothing floats, and no new shadow is added. If something needs more attention, give it a stronger border or a soft tinted ground, never a shadow.

## Shapes

Gently rounded, never pill-shaped except for small tags. **Two radii for the whole app (6 December 2026):** controls (buttons, fields, selects, nav items) are 10px; containers (cards, panels, tiles, fieldsets) are 16px. Checkboxes are 6px, radios and status tags, badges and avatars are fully round.

Borders are 1px and quiet (`line` on cards, `pebble` on inputs, `row-line` between rows). The one heavier stroke is the next-step card's 2px navy outline. Nothing has a coloured edge on one side only: notices, callouts and list items are marked by a tinted ground and their words. The drawn chevrons (phone More rows, the next-step arrow) are two borders of a small rotated square; they are icons, not card edges.

Icons are simple outline drawings on a 24px grid, 1.8px stroke with round caps and joins, drawn at 18 to 24px. The brand mark is the "click" icon from the website (a cursor with rays) on a sea tile. Icons are decoration only and hidden from screen readers; the button or link they sit in always keeps its name for screen readers (visible text, or a hidden label on an icon-only button).

## Components

### Buttons
Plain and sure: solid fills, a clear verb, no effects.
- **Shape:** gently rounded (10px), exactly 44px tall for every button and button link, 18px side padding, text and an optional icon with an 8px gap. A button, a link button and a secondary button next to each other always line up on one baseline and one height.
- **Primary:** navy fill, white bold text, 1px navy border. The default button everywhere, client and staff.
- **Hover:** Navy Hover fill, and on mouse devices a 1px lift; pressing sinks it 1px with a tiny shrink. Both are transform only, and off under reduced motion. **Focus:** 3px dark-copper outline, offset 2px. **Disabled:** 60% opacity with a not-allowed cursor.
- **Secondary:** Sand fill (`sand-bg`, #f8ecdc), navy text, a copper edge (`sand-edge`, #a9773f). Hover deepens to `sand-hover` (#f1dcc0). Sand is the palette's one warm family: next to the navy primary it reads as "also possible" without competing. Toggles (filter tabs, stage chips) stay white so their filled navy state reads.
- **Chip (`.chip`):** every on/off choice: the Contacts filters, the stage buttons on a record and in quick edit, the phone Pipeline stages. A white oval (999px radius, 40px tall, 44px on touch screens) with a line edge; navy fill when selected; counts in muted regular weight. The shape carries the meaning: an oval is "pick one", a rounded rectangle is "do something".
- **Link button:** no fill or border, underlined, inherits the text colour; hover turns dark copper.
- **Icons:** every button that names an action carries an icon before its label, chosen by the action (see Icon vocabulary below).
- **Icon-only buttons:** a 44 by 44px square, used for repeated row actions where the meaning is obvious: move up, move down, edit, remove. They sit at the right of the card or row. The name stays in the page for screen readers.
- **Copy:** short, a verb plus at most one object ("Resend invite", "Add step", "Save"); drop "the", "my", "a" and any second clause. Client-facing words stay warm and plain; confirmations that undo something keep the longer "Yes, ..." wording so they are never read as a normal action. Never "Go" or "Submit".

### Icon vocabulary
One icon per kind of action, so a person learns them once: pencil = edit or change; trash = remove or delete; plus = add or create; check = save, confirm, approve, mark done; X = cancel or close; paper plane = send, post, publish, invite; arrow up / arrow down = move up / move down; left arrow = back (every Back link and button); open-in-new = open; eye = view, preview, see; arrow down into a tray = import and download; arrow up out of a tray = upload and export; undo arrow = restore, undo, try again; archive box = archive; ban = mark as lost; link = copy link. A toggle button swaps its icon with its label (Add contact is a plus, Close is an X; Edit is a pencil, Done is a check). All icons live in one component, `PortalIcon`.

### Tags and badges
- **Status tag:** a pill with the status word in bold at caption size (14px), ink on its soft ground (see Colors). Never colour alone.
- **Badge:** a smaller pill beside a client's name in staff lists. Sea Wash by default; the waiting pair for "Draft".

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** white on the ground.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px `line`.
- **Internal Padding:** 22px by 28px; 24px between cards.
- **Contact card:** Sea Wash ground with a 1px Sea Glass border (Sea Wash alone disappears on the ground); the person's name in bold 18px.
- **Fieldsets and contact blocks** inside forms use the 12px panel radius and the same 1px line.

### Next-step card (signature)
The one prominent card on a client screen. White, 2px navy outline, 16px radius, padding 24px by 28px. Inside, in order: a dark-copper eyebrow ("Your next step"), one serif headline, one or two sentences (up to 640px wide), a muted "where it opens" line with an icon, one primary button, and a caption with the progress in words ("2 of 7 onboarding steps done. See all steps"). When nothing needs the client, it says so plainly.

### Phase strip (signature)
"Where we are" as a row of tiles, not a progress bar. Each tile is a 12px-radius linen panel with the phase name in bold and its state in words underneath ("Done", "Now", "Later"). The current tile turns Sea Wash with the word in navy; done tiles show the word in `done-fg`. Tiles wrap at a minimum of 160px each.

### Inputs / Fields
- **Style:** white background, 1px pebble border, 10px radius, at least 44px tall, 8px by 12px padding. Labels sit above the field in bold and never disappear.
- **Focus:** 3px navy outline, offset 2px.
- **Error:** a problem notice with a plain sentence; the typed value is kept.
- **Radios and checkboxes:** still native inputs (keyboard, screen readers and forms work as the browser gives them) but drawn in one look: 22px, a 2px navy edge on white, filled navy when on (a white check for a checkbox, a white-ringed dot for a radio), grey when disabled, a soft sea halo on hover with a mouse. The label sits beside them at 10px gap.

### Grouped fields and destructive actions
- **Fieldsets and nested form blocks** inside a card (step editors, "Add a person") are inset panels: the ground tint, a 1px Card Line edge and a white legend chip. They never read as a second card.
- **Danger zone:** archive, close-project and delete live together in the last card of a record, titled "Danger zone", never between sections and never as a list row's only action. Buttons that can be undone (Close project, Archive) use the light yellow Caution pair; Delete uses the light red Danger pair. Both keep a visible edge (3:1 or more on white). List rows offer "Open".
- **Disabled buttons** use the Later pair (grey ink on a grey ground, Card Line edge), not a faded primary.

### Notices
A tinted panel with the 12px panel radius and 12px by 16px padding, with no border. Info: Sea Wash. Success: the done pair. Problem: the problem pair, in a sentence that says what to do, announced to screen readers. The confirm box before an irreversible staff action is Warm Paper with a Warm Rule border and the 12px panel radius.

### Navigation
- **Sidebar item:** at least 44px tall (40px in the desktop staff menu, so every item fits a laptop screen), 18px outline icon plus label, 15px linen text, 8px radius, no fill. Hover: Navy Hover. Current: linen fill, navy bold text, `aria-current="page"`, and no ring, so it is never confused with the focus outline. The client and staff menus use exactly the same item style.
- **Staff menu groups:** Today and Calendar, then Sales (Pipeline, Funnel, Contacts), Clients (Clients, Project stages), Team (Messages) and Planned (Email, Marketing, Reports, Accounting). Planned items are muted with a "Soon" note and open the "Not built yet" page.
- **Favorite client row (staff sidebar, 8 December 2026):** favorites are a plain bulleted list directly under the **All clients** item (not a section of their own): a muted bullet, the name cut short with the full name in a tooltip, the unread count (messages plus comments for that client) as the usual copper badge, and a "..." button that shows on hover or focus. Right-click or a long press opens the same menu: Open, Open messages, Preview as client, Move up, Move down, Remove from favorites. When one of these clients is open its row is the current item and All clients is not also filled.
- **Tooltip:** `BaseTooltip` (Reka UI Tooltip). A navy chip, caption-size white text, 8px radius, no shadow, no arrow, a few words, after 400ms on hover or keyboard focus. None on touch screens. Used on truncated names, icon-only buttons, the star and the unread badge. It never carries the only copy of something important.
- **Menu:** one look for the right-click and "..." menus (`ui-menu`): white panel, 1px `line` edge, 10px radius, rows 40px tall with an 18px icon and a label, the highlighted row tinted `sea-soft`, 1px dividers between groups.
- **Focus on navy:** 3px linen outline, offset 2px.
- **Phone tab bar:** fixed, 64px, navy, five equal tabs with a 22px icon over a 13px label. Current tab: linen fill, navy bold text. The page scroll padding keeps the focused item clear of the bar.
- **Skip link:** "Skip to main content" sits before the sidebar and appears on focus.

### Links (owner rule, 12 December 2026)
- **Main items are not underlined.** A name in a table or a list (a client, a contact, a template, an inbox row), a heading link and a menu link show that they are links by weight (bold) and position, and get an underline on hover and focus only. Staff screens only. Do it with the shared rule in `src/ui/lists.css` (a link inside `table`, `.row-list`, `.stage-rows`, a heading, or with class `name-link` or `link-main`), never with a per-page style.
- **Underline only in running prose.** A link inside a paragraph, a hint, a note or a row's muted line keeps its underline (`text-underline-offset: 3px`) and normal weight.
- **Client pages keep distinguishable links.** Client-facing pages do not use the no-underline rule: links in text stay underlined, and a link standing alone is bold navy (never red, never colour alone). Any new client link must pass a 3:1 non-colour cue (underline or weight) against the text around it.
- **Buttons that look like links** (`.button-link`) are buttons and follow the button rules above.

### Lists and tables
- **Data table (staff, owner rule 12 December 2026):** every staff list that is a run of similar records (Contacts, Clients, All projects, Invoices, Files, Team, Inbox, Project templates) is one compact table like a spreadsheet: `<div class="data-wrap"><table class="data-table">` from `src/ui/lists.css`. Tight rows (about 36px, 44px on touch screens), 1px `row-line` separators, a sticky header on `ground`, one line per row (long text clips with an ellipsis; mark a cell `wrap` only when it must wrap), first column is the name as a link in bold, no per-row card or box. A phone scrolls it sideways. No page keeps its own table styling; add a helper class to `lists.css` instead. Per-row buttons are allowed on lists that act on rows (invoices, inbox) and never on a settings table whose name already opens the row (Project templates).
- **Grouped client lists** (All clients, Project stages): a group heading in its tone colour with a count pill and **no rule under it**, then one white row per client: the name in bold serif (not underlined, underline on hover) with pill tags beside it, a muted line under it, People, Sign-ins this month and Open steps as three numbers with labels, and the action boxes at the right (an open arrow; Project stages adds the eye). Both pages use the same `stage-row` markup and styles.
- **Row lists** (clients, tasks, steps): rows divided by 1px `row-line`, the main link in bold at about 18px, a muted facts line underneath.
- **Tables:** full width, 0.95rem text, header cells in bold muted 0.85rem, 8px cell padding, `row-line` dividers.
- **Comments:** each comment on a linen panel with an 8px radius: the name in bold, the time muted, then the text. Under the list, the form stays folded behind a secondary "Add a comment" button, so a long step list stays short. Opening it moves focus to the field; it holds the field, a hint, a primary "Post comment" and a "Cancel". Cancel and Escape fold it and keep the draft; posting folds it and returns focus to the button.

### Section bar (owner rule, 7 December 2026; restyled 17 December 2026)
Wherever a page has more than one sub-page, they sit in a **section bar** at the top, under the page title: `src/components/SectionBar.vue`. The owner dropped the outlined boxes on 17 December 2026 for something more fluid: the sub-pages sit in **one soft glass track** (white at 55% with a light blur, fully rounded corners, a faint two-layer shadow, **no border**), and each sub-page is a **borderless pill** at least 44px tall with body-size text. The current pill is a raised white pill with bold text and a small shadow; the others are plain navy text, and hover tints the pill with 7% navy. No outlines, no underlined tab line, no small headings. On desktop the pills wrap onto a second row rather than hide; on a phone they stay on one line, scroll sideways, keep the current pill in view and fade at the edge where more waits. A "needs you" count can sit beside a label (only above zero) as a small navy pill with a white number.

**Header spacing rule (17 December 2026; reference: Contacts).** Every staff page has the same vertical rhythm: page header (title, optional one-line lead), **24px** (1.5rem), then the glass choice bar when the page has one (All, Leads, Opportunities; section bar; view tabs; quick links), then **20px** (1.25rem), then the Filters button or the content. A notice never sits between the header and the bar; it goes below the bar. The record header (`.record-head`) follows the same 24px. Do not set a different margin on a bar or header in a view; the shared rules are in `src/style.css` (`.page-head`, `.glass-track`) and `SectionBar.vue`. Only the `tight` header variant (title with a lead line directly under it, no bar) is exempt.
Used for: Settings (Default onboarding steps, Team and roles, Sign-in security, Follow-up timing, Automations, Coming later), a record's Sales and Client portal parts, the client page's sections, a contact's Overview, Proposal, Comments and timeline and Danger zone, and Finance (Invoices, Books). A new page with two or more sub-pages uses the same component; its own title becomes the heading of the page below the bar, and the breadcrumb above the title takes the place of a "Back to" link.

### Every bar of choices is glass (owner rule, 17 December 2026)
The section bar's look is the look of **every bar of choices on every page**: the Show and filter toggles (Contacts, All clients, Inbox), the view tabs, the filter boxes and the segmented switches. One soft glass track (`.glass-track` in `src/style.css`, white 55% with blur, fully rounded, faint shadow, no border) holding borderless pills (`.glass-pill`, at least 44px tall, current pill raised white and bold, hover 7% navy tint). Never an outlined box row. On a phone a long track scrolls sideways (`.scrolls`).

### Page header spacing (owner rule, 17 December 2026)
Every staff page opens the same way, from one set of rules (`.page-head` in `src/style.css`, `src/portal.css`): breadcrumb (when there is one), the title, an optional lead line 8px under it, then **24px** to the first bar (view tabs or toolbar), and **20px** between stacked bars. Pages never set their own margins on these. A lead line that sits outside the header uses `lead-line-after`; a header that is followed by one uses `page-head tight`. Page content starts 32px from the menu on every page, including the Pipeline board.

### Filters (owner rule, 17 December 2026)
Every staff list has **one filter toolbar**, `src/components/FilterMenu.vue`: a search box and a single **Filters** button (sliders icon, a small navy count when choices are on) on one centre line, 44px tall, with the count of rows and any page action (Add client) on the same line, the action pushed to the right with `fm-end`. The button opens **one grouped glass panel** with every choice: each group is a bold small label over its control (`fm-group`, `fm-label`); pick-one groups are a glass track of pills, long lists are drop-downs, and the panel lays them out on a grid. The panel is hidden, not removed, and Escape closes it. Never a row of drop-downs or a row of pills beside the search box. The Contacts and Inbox view tabs (All, Leads, Comments and so on) stay visible as one glass track above the toolbar, because they are sub-pages. Used by All clients, All projects, Contacts, Inbox, Invoices, Files, Funnel and Reports. A page that arrives with filters already set (Funnel to Contacts) opens the panel.

### Flat actions (owner rule, 17 December 2026)
Actions inside a row, a header or a bar are **not outlined boxes**. Row actions (Open record, Open client, Done, Add to New) and header actions (Mark unread, Mark done) are text with a small icon, 44px tall, no border, a 7% navy tint on hover: put `.flat-actions` on the wrapper (and `.glass-track` when they sit in a bar, as on the Inbox conversation header). Quick links under a page title (Today) are glass pills, not buttons. Outlined secondary buttons are for page-level actions only (Add client, Add contact, Filters). Every row in a list gets the same kind of action; never a button on the first row and a link on the rest.

### Sorting (owner rule, 17 December 2026)
**Sorting lives only in the column headers.** The Contacts table is the reference. Every list table uses `SortTh` (`src/components/SortTh.vue`) with `useColumnSort` (`src/lib/useColumnSort.ts`): the header is a button with a small arrow (up and down when not sorted). One click sorts one way, a second click reverses it, a third returns to the page's default order. Dates and counts start with the biggest first, names start A to Z, empty values always sit last, and the header carries `aria-sort`. There is **no "Sort by" dropdown and no row of sort buttons** in the page header, filter bar or toolbar. Tables that are fixed summaries (Team, Books summaries, Reports months, the funnel stage table, settings tables) are not sortable. On a phone the table turns into cards and the headers are hidden, so sorting is a desktop tool.

### Stage sections (owner rule, 8 December 2026)
Used by **All clients** and **Project stages**: a list is cut into plain sections by stage, so a stage is found by its heading, not by reading a pill on each row. Mockups: `docs/mockups/all-clients.html` and `docs/mockups/project-stages.html`.
- **Top bar (All clients):** one navy bar under the title with the filters (the late-items checkbox, Sort by) on the left and **+ Add client** on the right as a sand button with a plus icon. Project stages has no bar and no Add button: projects are created from a client.
- **Section:** a big serif heading in the stage colour, a count pill (navy, white number) and a 3px rule underneath in the same colour. Waiting stages use the waiting ink, work in progress the working ink, Project the done ink, and "Not invited yet", "Not sent yet" and Archive the later ink. The colour is a reinforcement; the heading is the word.
- **All clients order:** Waiting on you (only when something waits on the owner), Waiting on the client, Project in progress, Not invited yet, **Archive** always last. Archived clients stay on the page in the Archive section on a ground-tinted row with a Restore button; there is no "Show archived" tick box. A section with no rows is not drawn.
- **Project stages order:** Portal not sent yet, then the phases Onboarding, Project, Wrap-up, then No open project.
- **Row:** white, 1px line, 12px panel radius. Left: the client name in serif (a link), a status badge and any late tags beside it, and a muted line with the project and the last sign-in. Middle: labelled numbers, the figure large in serif with its label beneath it (People, Sign-ins this month, Open steps), so each count can be read on its own. Right: the action.
- **Actions are icons.** The open action is an icon-only 44px square with an arrow; "What the client sees" is an icon-only eye; Steps stays a labelled primary button. Every icon-only button has the native `title` tooltip, and its name stays in the page for screen readers. Never an underlined link in a row.
- **Phone:** rows stack to one column, the numbers spread across the width, and the action buttons share the row width.
- **Default onboarding steps** lives in Settings (first section of the Settings section bar), never on the clients list.

### Funnel (staff, 7 December 2026)
The pipeline is drawn as one **tapering funnel**, `src/components/LivingFunnel.vue`: each stage is a slice as wide as its count, narrowing toward the next stage, filled in its category colour with the count centred in it and the stage name, value and a Contacts box either side. Clicking a slice hides or shows that stage. The one authored moment is the first opening: slices open from the centre top-down (90ms apart) while the counts climb (`CountUp.vue`, 650ms, ease-out). After that, changing a filter morphs the slices to their new widths in 600ms with no stagger. Both are off under reduced motion. Stage counts are by current stage, so the funnel shows no "percent of the stage above" figure: it would be wrong for contacts who moved on.

### Breadcrumb (owner rule, 8 December 2026)
Every staff sub-page starts with one breadcrumb, `src/ui/BaseBreadcrumb.vue`, in place of a "Back to" link: the parent pages as links, then the current page as bold plain text (`aria-current="page"`), with a small chevron between. Examples: All clients / Harbor Health; All clients / Harbor Health / Start project; Contacts / Import; Settings / Team and roles; Finance / Invoices. Links are navy with a thin sea-coloured underline that darkens on hover; each crumb is a 32px target. On a phone only the nearest parent shows, with a left arrow, as a 44px target. Top-level pages (Today, Pipeline, Funnel, Messages and so on) have no breadcrumb. The client frame has none.

### Progress tracker (owner rule, 8 December 2026)
On a client's page "What the client sees now" is one white card (16px radius, 1px `line` edge) opened by a slim bar: "3 of 8 steps done" with the progress bar, a phase tag, a "who has the ball" tag and Details. The bar is a single button (Reka UI Collapsible). Open, it shows the phase path (Reka UI Stepper, read only: a **green check** on finished phases, a filled navy dot on the current one, a grey ring on later ones, joined by a line that is green up to the current phase), the next step and who has the ball, then every step with a **green check** when done and an empty ring when not, each with its status word. The words stay; the check is the picture. On a phone the path stacks and the bar wraps. The Getting started list uses the same marks: a green check on each finished step, with the line up to it in green.

### Favorite star (owner rule, 8 December 2026)
A little star next to the client's name marks a favorite: no button box, a 44px tap area around a 22px star, muted outline when off, filled dark copper when on. It sits after the name in the client's page title and in each row of All clients, never among the action buttons. A favorite belongs to the company, never to one person; at most 5 per signed-in person, and a sixth shows "You have 5 favorites. Remove one first." and stays off. Archived and past clients leave the sidebar; the favorite returns if they are restored. On a phone favorites show as a scrolling row of chips at the top of All clients and as the first group on More.

**In the code:** the star is `src/components/FavoriteStar.vue`; the sidebar row is `src/components/FavoriteNavRow.vue`, shown by `src/components/StaffLayout.vue`; the list, the 5-favorite limit and the "You have 5 favorites" message live in `src/stores/favorites.ts` (tested in `src/test/favorites.test.ts`). Favorites are kept in this browser for now; the plan for moving them to the database is `docs/phases/client-tabs-favorites-plan-2026-12-08.md`.

### Header actions (owner rule, 8 December 2026)
Actions in a client's header (Preview as client, Rename client) are icon-only 44px squares in one row on one centre line, each with a tooltip; the words stay for screen readers. The staff menu calls the two lists **All clients** and **All projects**.

### Settings and option pages (owner rule, 7 December 2026)
- **Options are a list of big links on top.** A settings page (and any page that offers several areas, such as Settings, Sign-in security or a record's sections) opens with the choices as boxes (the section bar) at normal body size or bigger. The choice itself is the main thing on the row; its one-line explanation sits under it in muted text and is never the larger of the two.
- **Never a small heading link.** No small bold heading that is also an underlined link, with a line of subtext beneath it. The owner rejected the Settings page built that way (Default onboarding steps, Team and roles and so on, each a small underlined link over a grey sentence).
- **The inputs live on the detail page.** Picking an option opens its own page (or a tab row such as My details, Profile, Password, Team). That page holds the fields: inputs, dropdowns and checkboxes, each with its label on the left and a short help line, one Save (and Cancel) at the top and bottom of the form. Do not put inputs inside the list of options.
- **Same rule everywhere.** When a screen offers a choice between areas, build it this way, whatever the topic: tabs or a link list on top, details below.

## Do's and Don'ts

### Do:
- **Do** take every colour, radius and font from `src/tokens.css`. Add a token before using a new value.
- **Do** give each client screen one next step in the next-step card, or say plainly that nothing needs them.
- **Do** write every status as a word, then add its colour pair.
- **Do** keep the sidebar and tab bar items in the same place and order for every role and every stage.
- **Do** keep text at WCAG 2.2 AA: body text in navy, secondary text in `muted`, never lighter.
- **Do** keep tap targets at least 44 by 44px and show a 3px focus outline on every interactive element (dark copper on light, linen on navy, navy on inputs).
- **Do** meet the WCAG 2.2 additions: the tab bar never covers the focused item, every drag has a button, targets are 44px, "Help and contact" stays in the same place, forms keep typed values after an error, and the sign-in code field allows paste and one-time-code autofill.
- **Do** mark sample data "(sample)" in mockups and screenshots.

### Don't:
- **Don't** make the main option small with the subtext underneath it, and don't use a small header that is an underlined link. See "Settings and option pages".
- **Don't** draw a rule or underline under a group heading (All clients, Project stages). The colour and the count carry it.
- **Don't** leave a card that holds only a collapsed title. Show the content open under a heading, or fold it inside its parent card behind a sand button-style summary.
- **Don't** add shadows, gradients, blur, glass or dot-grid backgrounds to any surface. (The one exception is the lift of a card being dragged on the Pipeline.)
- **Don't** mark a notice, card or list item with a coloured edge on one side; use the tinted ground and a word.
- **Don't** use dark copper as a fill, a band or body text.
- **Don't** use red for anything a client sees; `overdue-fg` is for the word "Overdue" on staff screens only.
- **Don't** add a third typeface or bring back Montserrat, Anton or Roboto.
- **Don't** add visual variants, themes or decorative sticker icons; there is one look.
- **Don't** show charts, gauges, countdowns or revenue tiles to clients.
- **Don't** hide navigation behind a hamburger on phones.
- **Don't** show staff items, team messages or private notes in the client frame.

## UI library and interaction decisions (6 December 2026)

Decided with the owner while building the "UI revamp" (web PRs #191 to #196). They apply to every screen.

**One component library, one look.** The hub uses Reka UI (headless Vue components) wrapped in our own shared components in `src/ui/`: `BaseButton`, `BaseProgress`, `BaseInput`, `BaseTextarea` and `BaseSelect`, styled by `src/ui/ui.css` and the tokens. Text fields, areas and selects stay native elements inside our wrappers (best on phones and for accessibility); the library supplies the button and progress bar. Tests fail if a plain `<button>`, `<textarea>`, `<select>` or text `<input>` is added outside `src/ui/`. Checkboxes, radios, file and hidden inputs stay native.

**Uniform controls.** One control height (44px) for every button, button link and field. A row of buttons and links shares one centre line and one gap. A button right after a field gets 1rem above it so it never crowds the input. Primary and secondary buttons are the same size.

**Progress.** Every progress bar (onboarding, file uploads, import, the vertical step timeline) uses the same 8px sand track with a navy fill. The timeline fill only runs through steps done in order.

**Fewer, shorter calls to action.** Labels are short (verb plus one object). Repeated row actions become icon-only squares at the right of the card: move up and down (arrows), edit (pencil), remove (trash). Step rows hold all four in the row header, so there is no second row of buttons.

**Back arrows.** Every back link and back button starts with a left arrow. Sub-pages use the breadcrumb instead of a "Back to" link; on a phone its parent crumb starts with the left arrow.

**Phones.** Stand-alone links in lists, tables and headers get a 44px tap area below 768px, the same as buttons.

**Motion (staff screens only).** Transform and opacity only, 150 to 300ms, off under reduced motion. On the Pipeline a card that moves to another stage arrives from the side it came from: from the left when it moves on, from the right when it goes back, same speed both ways (also in the Won and Lost column). Buttons lift 1px on hover (mouse only) and sink on press.

**Admin accessibility.** The admin (internal) hub is not optimised for screen readers; do not add extra hidden labels or markup there. Hidden labels that already exist stay. The client pages keep full WCAG 2.2 AA and screen-reader support.

**Tooltips (8 December 2026).** The owner allowed tooltips on truncated names and icon-only buttons (see Navigation, Tooltip). They replace the browser's own `title` tip on those elements, so no one sees two.

**Not used on purpose.** Toasts (the 144 status messages sit beside the action that caused them, steadier and harder to miss), underlined tab lines (sub-pages use the section bar boxes) and modal dialogs (the three pop-ups are inline confirmations or non-modal panels so cards can still be dragged).

### No bell (owner rule, 17 December 2026)
The staff top bar has no notification bell. New client activity shows as a number on the **Inbox** menu item (and Messages for team messages). The Inbox icon is an envelope.
