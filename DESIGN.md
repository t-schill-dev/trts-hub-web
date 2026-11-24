---
name: trts-relationship-management
description: One calm app for Saige's sales and client work. Staff screens are dense and quick; client screens are guided, plain and phone-first. One token set, one type system and one set of components for every screen.
colors:
  navy: "#1F3345"
  navy-admin: "#14212D"
  navy-hover: "#2A4359"
  sea: "#85ABAB"
  sea-soft: "#DCE8E7"
  copper: "#C78F57"
  copper-dark: "#8A5A28"
  linen: "#F6F3EE"
  cream: "#F8F4EB"
  white: "#FFFFFF"
  charcoal: "#1F2A36"
  slate: "#4F5B66"
  sand: "#D6D1C6"
  pebble: "#7A838C"
  link: "#2E5E5E"
  done-ink: "#2F6B4F"
  done-soft: "#E2EFE8"
  waiting-ink: "#8A5420"
  waiting-soft: "#F6E7D6"
  working-ink: "#3D5A73"
  working-soft: "#E3EAF0"
  later-ink: "#5E6670"
  later-soft: "#ECEAE6"
  problem-ink: "#8A3B12"
  overdue-ink: "#9B3B32"
  overdue-soft: "#F6DEDA"
typography:
  display:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "1.75rem"
    fontWeight: 700
    lineHeight: 1.2
  title:
    fontFamily: "Montserrat, system-ui, sans-serif"
    fontSize: "1.3rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "Atkinson Hyperlegible, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 700
    lineHeight: 1.4
rounded:
  sm: "6px"
  md: "10px"
  lg: "14px"
  pill: "999px"
spacing:
  xs: "0.5rem"
  sm: "1rem"
  md: "1.5rem"
  lg: "2rem"
  sidebar: "248px"
components:
  sidebar:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.linen}"
    width: "{spacing.sidebar}"
  sidebar-admin:
    backgroundColor: "{colors.navy-admin}"
    textColor: "{colors.linen}"
  sidebar-item-current:
    backgroundColor: "{colors.sea}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.md}"
  button-primary:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.white}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "44px"
  button-client:
    backgroundColor: "{colors.copper}"
    textColor: "{colors.charcoal}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "44px"
  next-step-card:
    backgroundColor: "{colors.white}"
    rounded: "{rounded.lg}"
    padding: "{spacing.md}"
  read-only-band:
    backgroundColor: "{colors.waiting-soft}"
    textColor: "{colors.waiting-ink}"
    rounded: "{rounded.md}"
  preview-band:
    backgroundColor: "{colors.navy}"
    textColor: "{colors.linen}"
  chip-source:
    backgroundColor: "{colors.later-soft}"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
    typography: "{typography.label}"
  chip-lead:
    backgroundColor: "{colors.sea-soft}"
    textColor: "{colors.navy}"
    rounded: "{rounded.pill}"
  chip-won:
    backgroundColor: "{colors.done-soft}"
    textColor: "{colors.done-ink}"
    rounded: "{rounded.pill}"
  chip-overdue:
    backgroundColor: "{colors.overdue-soft}"
    textColor: "{colors.overdue-ink}"
    rounded: "{rounded.pill}"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.charcoal}"
    rounded: "{rounded.sm}"
    padding: "0.65rem 0.75rem"
---

# Design System: trts-relationship-management

This is the single design master for the app. Every screen, client or staff, is built from the tokens and components below. Section numbers are referenced from code comments (for example "DESIGN.md §6"). Where this file and a screen differ, the screen is wrong, unless section 11 lists it as an open decision.

## 1. Overview

**Creative North Star: "The Working Desk."** One desk for Saige's sales and client work. The staff side is dense enough to scan a whole pipeline in one look. The client side is quieter, with one clear next step. Both are built from the same few pieces, so learning one teaches the other.

Navy holds the structure, sea marks where the work is, linen is the ground, and copper is kept for the one thing a person can press. The mood is calm, plain and honest, the same as the business website.

Key characteristics:
- A navy sidebar that never moves. Client and staff sidebars differ only in their items.
- Montserrat Bold for titles, Atkinson Hyperlegible for everything else.
- Flat cards with 1px borders. No shadows, no gradients.
- Every status is a word first, with colour second.
- Three modes of one frame: owner, assistant (read-only, with messages and comments), and client.

## 2. Colour

### 2.1 Tokens

All colour values are defined once, in `src/portal.css` as `--p-*` custom properties. The names in the front matter above are the design names; the code maps them one to one. No component uses a hex value directly, and `src/style.css` uses tokens only.

### 2.2 Roles

- **Navy** (`navy`): sidebar, page titles, owner primary buttons, focus on light grounds.
- **Navy admin** (`navy-admin`): staff sidebar only, so the staff frame is never mistaken for the client view.
- **Sea** (`sea`): the current item, the phase "Done" fill, funnel bars, the Lead chip.
- **Copper** (`copper`): one button fill per screen, with charcoal text. Never text on linen.
- **Copper dark** (`copper-dark`): copper text, the next-step card's top edge, and copper outlines on light grounds.
- **Linen** (`linen`): page ground. **White**: cards, tables, inputs. **Charcoal**: all body text. **Slate**: secondary text. **Sand**: decorative dividers only. **Pebble**: input borders (3:1 on white and linen). **Link**: links, underlined.

### 2.3 Status (always a word, then colour)

| Status | Words on screen | Ink on soft |
| :---- | :---- | :---- |
| done | Done, Won, Invited | done-ink on done-soft |
| waiting | Waiting on you, Due today | waiting-ink on waiting-soft |
| working | Saige is working on it | working-ink on working-soft |
| later | Later, Not started | later-ink on later-soft |
| problem | Errors (plain sentence with what to do) | problem-ink on white |
| overdue | Overdue (staff screens only) | overdue-ink on overdue-soft |

The token names are `waiting` and `working` (not `you` and `owner`). Code renames the two in the build list at section 10.

### 2.4 Named rules

**The Words Before Colour Rule.** Every status, stage, source and due date carries a word. Colour reinforces it.

**The Copper Never Speaks Rule.** Copper is never text on linen (contrast 2.5:1). Copper is a button fill with charcoal text, or a rule in copper-dark. Thin copper lines fail the 3:1 non-text contrast on linen, so the next-step card's top edge uses copper-dark.

**The Red Stays Home Rule.** Brick (overdue-ink) appears only on staff screens, only for "Overdue". Client screens never use red for money, progress, deadlines or errors. Errors use problem-ink with a sentence.

**The Staff Marker Rule.** Staff frames show a small "Staff" marker under the logo. Assistant screens also show the read-only band. Client screens show neither.

## 3. Typography

- **Titles:** Montserrat Bold (700), with system-ui and sans-serif fallbacks. Page and card titles.
- **Body and labels:** Atkinson Hyperlegible (400 and 700). All other text, staff and client.
- **Not used:** Roboto, system fonts as a visible face, and Source Serif 4. Anton is used only by the Playful variant, for page and card titles and the logo wordmark (section 7).

Sizes and sentence case:
- Display: Montserrat 700, 28px client and 30px staff, one per page.
- Title: Montserrat 700, 20 to 22px.
- Body: Atkinson 400, 17px client and 16px staff, line height 1.55 to 1.6, 45 to 75 characters a line.
- Label: Atkinson 700, 14 to 15px.
- Caption: Atkinson 400, 14px, slate. Never below 13px.

Named rules:
- **The Plain Words Rule.** Headings and labels say what the thing is ("Contacts", "Next follow-up"). Client screens never show system terms ("Entities", "Records"). Sentence case everywhere, no all-caps labels.
- **The Font Source Rule.** Fonts are self-hosted or come from the Google Fonts stylesheet the app already loads. No fourth family in the base system.

## 4. Layout

### 4.1 Frames

- **Staff frame** (owner and assistant): navy sidebar, 248px at 1024px and up, 216px from 768 to 1023px. Never collapses to icons only. Below 768px, a bottom tab bar with five labelled tabs: Today, Pipeline, Contacts, Messages, More.
- **Client frame:** the same navy sidebar with client items. Below 768px, a bottom tab bar: Home, Project, Messages, Files, More.
- **Assistant frame:** staff frame plus the read-only band at the top of every screen.
- **Preview frame** (later phase): client frame with the preview band. Renders only client routes.

### 4.2 Widths and grids

- Staff content: up to 1440px.
- Client content: up to 1040px, so Home can use its two columns. Reading text blocks inside it stop at 720px.
- Padding: 32px on desktop, 16px on phones.
- Client Home: main column plus a 280px side column from 900px up; one column below 900px.
- Staff Today and Record: two columns from 900px up; one column below.
- Tables scroll inside their own box on narrow screens, never the whole page.
- Spacing on an 8px base. Tight inside a card (8 to 16px), generous between cards (24 to 32px).

## 5. Shape and depth

- **Flat by default.** Depth comes from the navy sidebar against linen and from 1px sand or pebble borders. No drop shadows, no blur, no gradients, no glass.
- **Radii (base):** cards and next-step card 14px; panels 10px; buttons and the current sidebar item 10px; inputs 6px; chips fully round.
- **Outlines:** 1px on cards and inputs. 2px only for focus-related states and the record's lead highlight.
- **Focus:** a 3px outline. Navy on light grounds, linen on navy.

Variant exception (see section 7): the Playful variant may add its decorative offset shadows and dot grid to the logo, the main button and key cards. These are never on forms, tables, or text blocks.

## 6. Components

### 6.1 Sidebar item
44px tall, icon and label always together. States: default, hover (navy-hover), current (sea background, bold charcoal text, a 4px linen bar on the left edge, `aria-current="page"`), focus (3px linen outline). The sidebar is a `nav` landmark with a "Skip to main content" link before it.

**Client menu:** Home, Getting started, Your project, Requests, Messages, Files, Invoices. Bottom group: Updates, Help and contact, Your account.

**Staff menu:** Today, Pipeline, Contacts, Clients, Messages, Funnel, Settings. Bottom group: Preview client view, Sign out, the signed-in person.

Getting started stays in the client menu after onboarding, marked "Complete". Items never move. New items go in the bottom group.

### 6.2 Buttons
- Primary (staff): navy fill, white text, 44px.
- Client action: copper fill, charcoal text, 44px. One per screen. The verb is specific ("Open the storyboard", not "Go").
- Secondary: white fill, navy text and a 1px pebble border.

### 6.3 Next-step card
White card, 4px copper-dark top edge, one heading, one sentence, one copper button. Used first on client Home ("Your next step") and first on staff Today, where the edge is a sea bar instead. Empty state: "Nothing needs you right now."

### 6.4 Page header
Title, one context line in slate ("Sales · Sample data", "Your project · Round 1 of 2"), up to two actions on the right. Filters go in a white bar underneath.

### 6.5 Inputs
White background, 1px pebble border, 6px radius, persistent labels above the field. Focus: 3px navy outline offset 2px. Errors: 2px problem-ink border and a plain sentence below the field, with the typed value kept.

### 6.6 Tables and boards
- Table: white box, header row in slate on linen (13px bold), sand row hover, organization as the link. A caption above says how many rows are shown. Empty filtered state: "No contacts match. Clear filters."
- Lead card (board): white card with organization in bold, person, source chip and due chip. Won cards have a done-ink border and an "Invite to portal" button. Every card has a "Move to" control; drag is optional.
- Funnel bar: track in muted, filled bar with the count inside, the rate after it in slate.

### 6.7 Tabs and chips
- Tab chips: pill buttons with a count. On: navy fill, white text. Off: white fill, navy text. `aria-pressed`.
- Status and source chips: see section 2.3 and the chip tokens.

### 6.8 Bands
- Read-only band: waiting-soft band with an eye icon and "Read only. You can see everything and leave comments and messages."
- Preview band: navy band with "Previewing as client" and an Exit link.

### 6.9 Records and timeline
- Record panels: white cards with a Montserrat heading and a definition list. Private notes carry the words "Only Saige can see this."
- Timeline item: a small coloured dot with the event type in words, the title, and a meta line that says whether it was automatic or written by a person.

### 6.10 Messages and comments
Initial avatar (32px), name and time in slate, message text, an optional linked-record chip. Own messages get a sea-soft tint. Team messages appear on staff screens only, never in the client Messages screen.

### 6.11 Client empty states
Say what the area is for and give the next action: "Nothing here yet. Files you upload and files Saige shares appear here. [Upload a file]".

## 7. Visual variants

**Decision D18 (24 November 2026, owner): the Playful variant ships.** It is the look the original portal intended. Soft modern stays in this file as a record of the option, but is not built.

The Playful variant changes only the decorative layer. They may override these tokens and nothing else:

| Token | Base | Playful | Soft modern |
| :---- | :---- | :---- | :---- |
| Card radius | 14px | 12px, 2px navy border | 20px, no border |
| Logo section | Click icon, name, "Client portal" | Cream card with the click icon, sea offset shadow | Darker navy band with a sea icon tile |
| Icons | Outline icons, 20px | Two-tone sticker tiles, 36px | Outline icons, 20px |
| Main button | Copper, 10px radius | Copper, 2px navy border, 4px navy offset shadow | Copper pill, no border |
| Page background | Linen | Cream with a faint navy dot grid | Linen with pale sea and copper shapes |
| Titles | Montserrat | Anton for page and card titles; Montserrat for section headings | Montserrat |

Rules for both variants:
- Decoration is `aria-hidden`. Labels carry the meaning.
- Decoration never sits under text without a solid backing.
- Forms, tables and deliverable pages stay plain in both variants.
- No motion is added. Reduced motion is respected.

**Anton:** Playful uses Anton for page and card titles and the logo wordmark. It is loaded from the Google Fonts stylesheet, the same source the app already uses (font source rule), and added to the font list before the Playful theme ships.

**Decided:** D18 in the client portal plan (24 November 2026): Playful ships.

## 8. Accessibility

WCAG 2.2 AA across every screen. The six new 2.2 rules are built in:
- Focus not obscured: the bottom tab bar and sticky bars never cover focus.
- Dragging movements: every move has a button; nothing needs a drag.
- Target size: 44 by 44px on phones and touch controls.
- Consistent help: "Help and contact" stays in the same place on every page.
- Redundant entry: forms keep what was typed after an error.
- Accessible authentication: the code field allows paste and one-time-code autofill.

Other rules: one h1 per page; sidebar as `nav`; content as `main`; status messages announced without moving focus; every status and the current page shown in words or shape, not colour alone; reduced motion respected; checked with axe in each pull request and by hand (VoiceOver and NVDA) before launch.

## 9. Do and don't

Do:
- Show one next step on every client screen.
- Write the status in words, then colour.
- Keep the menu in the same place and order, for every role.
- Mark sample data "(sample)"; use [PLACEHOLDER] for unknowns.
- Keep text pairs at WCAG AA or better.

Don't:
- Show charts, number gauges or revenue tiles to clients.
- Use red for anything a client sees.
- Put copper text on linen.
- Add shadows, gradients or blur to base cards or forms.
- Hide navigation behind a hamburger on phones.
- Show the assistant a write button they cannot use. Hide it; don't disable it.
- Use countdowns, pop-ups on arrival, or "All caught up!" while work is open.
- Show staff items, team messages or private notes in the client view, not even in preview.

## 10. Build list (code changes this file requires)

The design file is now the target. These code changes follow from it, grouped by file. None are made yet.

1. `src/style.css`: replace every hard-coded colour with a `--p-*` token. Remove the second token set (`--copper`, `--ok`, `--problem`) and map each to a token in `src/portal.css`.
2. `src/style.css`: use Montserrat and Atkinson on sign-in and admin screens. Remove Roboto and system fonts from the visible stack.
3. Staff frame: replace the admin top header and sea footer with the navy staff sidebar, the "Staff" marker and the staff menu (section 6.1). Build the read-only band and preview band.
4. Card radius: client cards 14px, not 20px. Buttons 10px, not pill, except Soft modern.
5. Inputs: 1px pebble border and 6px radius. Focus carries the 3px outline.
6. Body text: charcoal, not navy. Navy for headings and sidebar only.
7. Next-step card: copper-dark top edge (not copper).
8. Rename status tokens `you` to `waiting` and `owner` to `working`.
9. Width: client content up to 1040px; reading blocks at 720px.
10. Nine comments in `src/` cite "DESIGN.md section 10 / 11". Change each to the section number above (for example "DESIGN.md §5" for flat cards).
11. Shadows and gradients: remove the base card edge shadow; keep the Playful exception only inside the variant file.
12. Playful ships (D18): make it the default theme, load Anton from the Google Fonts stylesheet, and leave Soft modern out of the shipped build (its tokens stay in this file).

## 11. Decisions

Decided, and binding for any build or review:

| Decision | Date | Effect |
| :---- | :---- | :---- |
| The app is named trts-relationship-management (client plan S6) | 24 November 2026 | Titles, repo and labels; the public address stays portal.traumaresponsive-trainingsolutions.com |
| One design master (this file); one token set in `portal.css` | 24 November 2026 | No second token set; `style.css` uses tokens only (§10) |
| Playful variant ships (D18) | 24 November 2026 | Anton for page and card titles and the logo; decorative shadows and dot grid allowed only in the variant (§5, §7) |
| Montserrat and Atkinson for everything else | 24 November 2026 | No Roboto, no system fonts as the visible face, no Source Serif 4 (§3) |
| Flat base; no shadows on cards, forms or tables | 24 November 2026 | §5 |
| Staff screens use the navy staff frame | 24 November 2026 | §4.1, §6.1 (§10 item 3) |
| Private notes are owner-only | 24 November 2026 | Client plan section 12.7; staff frame shows no notes to the assistant |

## 12. Open decisions

- **Business website fonts:** the website template uses Anton, Montserrat and Roboto. The app uses Montserrat and Atkinson. Whether the website changes is a separate decision.
- **Overdue token:** kept for staff screens; no screen uses it yet.
