---
name: TRTS Client Portal (with sales)
description: One calm app for Saige's sales and client work. Owner and assistant views are dense and quick; client views are guided, plain and phone-first. Same palette, type and rules as the business website and the portal.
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

# Design System: TRTS Client Portal (with sales)

## Overview

**Creative North Star: "The Working Desk."** One desk for Saige's sales and client work. The owner's side is dense enough to scan a whole pipeline in one look. The client's side is quieter, with one clear next step. Both are built from the same few pieces, so learning one teaches the other.

This file is the single design master for the portal and the CRM. It replaces the portal's `DESIGN.md` v2 and the earlier CRM design. Where the portal repository's design master and this file differ, this file wins once it is merged, and the portal's screen decisions (sections 1 to 10 of its v2 file, including the two visual variants) carry over unchanged except where listed under "Merged from the portal" below.

Palette, type and structure follow the business website and the portal. The mood is calm, plain and honest. Navy holds the structure, sea marks where the work is, linen is the ground, and copper is kept for the one thing a person can press.

**Key characteristics:**
- A navy sidebar that never moves, in one of two menus: client (portal items) or staff (Today, Pipeline, Contacts, Clients, Messages, Funnel, Settings).
- Montserrat Bold for titles and Atkinson Hyperlegible for everything else.
- Flat cards with 1 px borders. No drop shadows.
- Every status is a word first, with colour second.
- Three modes of one frame: owner, assistant (read-only, plus messages and comments) and client.

## Colors

### Primary
- **Navy** `#1F3345`: sidebar, page titles, owner primary buttons, focus on light grounds.
- **Navy admin** `#14212D`: admin sidebar only, so the admin view is never mistaken for a client's view.

### Secondary
- **Sea** `#85ABAB`: the current item, the phase "Done" fill, funnel bars, the Lead chip.

### Tertiary
- **Copper** `#C78F57`: one button fill per screen, the next-step card edge. Dark text on it. Never text on linen.
- **Copper dark** `#8A5A28`: copper text, lines and outlines on light grounds.

### Neutral
- **Linen** `#F6F3EE` page ground. **White** `#FFFFFF` cards, tables, inputs. **Charcoal** `#1F2A36` body text. **Slate** `#4F5B66` secondary text. **Sand** `#D6D1C6` decorative dividers. **Pebble** `#7A838C` input borders (3:1 on white and linen). **Link** `#2E5E5E` links, underlined.

### Status (always with a word)
- **Done / Won / Invited:** done-ink on done-soft.
- **Waiting on you / Due today:** waiting-ink on waiting-soft.
- **Saige is working on it:** working-ink on working-soft.
- **Later / Not started:** later-ink on later-soft.
- **Overdue (owner screens only):** overdue-ink on overdue-soft.

### Named Rules
**The Words Before Color Rule.** Every status, stage, source and due date carries a word. Colour only reinforces it.

**The Copper Never Speaks Rule.** Copper is never text on linen (contrast 2.5:1). Copper appears as a button fill with dark text, a rule, or a focus accent. Copper text uses copper-dark.

**The Red Stays Home Rule.** Brick red appears only on owner screens, only for "Overdue". Client screens never show red for money, progress or deadlines.

**The Staff Marker Rule.** Owner and assistant frames show a small "Staff" marker under the logo. Assistant screens also show the read-only band. Client screens never show either.

## Typography

**Titles:** Montserrat Bold (with system-ui, sans-serif). Page titles and card titles. Montserrat is already on the website.
**Body and labels:** Atkinson Hyperlegible (with system-ui, sans-serif). All other text, including every client screen.
**Sign-in screen only:** Anton with the logo, as in the portal.

Two families in the app, plus Anton on the sign-in screen. The business website's template uses Anton, Montserrat and Roboto; the app keeps Montserrat and Atkinson so it matches the portal. Replacing Roboto on the website is a separate decision for later.

### Hierarchy
- **Display** (Montserrat 700, 28 px client / 30 px owner): one per page.
- **Title** (Montserrat 700, 20 to 22 px): card and section headings.
- **Body** (Atkinson 400, 17 px client / 16 px owner, line height 1.55 to 1.6): reading text, 45 to 75 characters a line.
- **Label** (Atkinson 700, 14 to 15 px): chips, table headers, buttons.
- **Caption** (Atkinson 400, 14 px, slate): helper and meta text, never below 13 px.

### Named Rules
**The Plain Words Rule.** Headings and labels say what the thing is ("Contacts", "Next follow-up"), never a system term ("Entities", "Records") on any screen a client sees. Sentence case everywhere; no all-caps labels.

**The Font Source Rule.** Fonts are self-hosted or come from the Google Fonts stylesheet the portal already uses. No fourth family in the app.

## Layout

- **Sidebar:** 248 px at 1024 px and up; 216 px from 768 to 1023 px; never collapses to icons only. Bottom tab bar below 768 px.
- **Client phone tabs (5):** Home, Project, Messages, Files, More.
- **Owner phone tabs (5):** Today, Pipeline, Contacts, Messages, More.
- **Content:** max 1440 px for owner screens and 720 px for client reading columns. 32 px page padding on desktop, 16 px on phones. Left-aligned, never centred.
- **Client Home:** one column on phones; two columns on wide screens (main column plus a 280 px side column). Owner Today and Record use the same two-column pattern and collapse to one column below 900 px.
- **Tables** scroll inside their own box on narrow screens, never the whole page.
- **Rhythm:** 8 px base. Tight inside a card (0.5 to 1 rem), generous between cards (1.5 to 2 rem).

## Elevation & Depth

Flat. Depth comes from the navy sidebar against linen and from 1 px sand borders. No drop shadows, no blur, no glass, no gradients.

## Shapes

Cards 14 px, panels 10 px, buttons and inputs 10 px and 6 px, chips fully round, the current sidebar item 10 px. Outlines are 1 px on cards and 2 px only on focus-related states and the lead highlight on a record.

## Components

### Sidebar item
44 px tall, icon and label always together. States: default, hover (navy-hover), current (sea background, bold charcoal text, 4 px linen bar on the left edge, `aria-current="page"`), focus (3 px linen outline). The sidebar is a `nav` landmark with a "Skip to main content" link before it.

**Client menu** (portal, in this order): Home, Getting started, Your project, Requests, Messages, Files, Invoices. Bottom group: Updates, Help and contact, Your account.

**Staff menu** (owner and assistant, in this order): Today, Pipeline, Contacts, Clients, Messages, Funnel, Settings. Bottom group: Preview client view, Sign out, the signed-in person.

Getting started stays in the client menu after onboarding, marked "Complete". Items never move.

### Next-step card
White card, 4 px copper top edge, one heading, one sentence, one copper button with a specific verb. Used on client Home ("Your next step") and on owner Today as the first card, with a sea left bar instead of copper. Empty state: "Nothing needs you right now."

### Page header
Title, one context line in slate ("Sales · Sample data" or "Your project · Round 1 of 2"), actions on the right, at most two. Filters go in a white bar underneath.

### Follow-up row
Checkbox (44 px target), task in bold, organization and stage in slate, due chip on the right. Done rows keep their text, struck through, still readable.

### Lead card (board)
White card: organization in bold, person, source chip, due chip. Won cards get a done-ink border and an "Invite to portal" button. Every card has a "Move to" control; drag is optional.

### Funnel bar
Full-width track on muted, a filled bar with the count inside it, the rate after it in slate. Subscribed bars in sea-soft, the rest step darker to navy.

### Data table
White box, header row in slate on linen (13 px bold), rows with a sand hover, organization as the link. Caption above the table says how many rows are shown. Empty filtered state: "No contacts match. Clear filters."

### Tab chips
Pill buttons with a count. On: navy fill, white text. Off: white fill, navy text. Uses `aria-pressed`.

### Filter bar
White panel, labelled selects and a search field, a Clear button. Active filters are counted in the table caption.

### Record panels
White cards with a serif-free Montserrat heading and a definition list. Private notes carry the words "Only Saige can see this." Private notes never appear in any client view.

### Timeline item
A small coloured dot with the event type written next to it, the title, and a meta line that says whether it was automatic or written by a person.

### Chat message (team messages and comments)
Initial avatar (32 px), name and time in slate, message text, an optional linked-record chip. Own messages get a sea-soft tint. Team messages live on staff screens only, never in the client Messages screen.

### Read-only band
Waiting-soft band with an eye icon and the words "Read only. You can see everything and leave comments and messages." Shown at the top of assistant screens.

### Preview band
Navy band with "Previewing as client" and an Exit link. Shown only in client preview, and the client preview renders only client routes.

### Inputs
White background, 1 px pebble border, 6 px radius, persistent labels, focus as a 3 px navy outline offset 2 px. Errors: a 2 px brick border and a sentence below the field.

### Client banner and states
Empty states say what the area is for and give the next action ("Nothing here yet. Files you upload and files Saige shares appear here. [Upload a file]"). Client status words: Done, Waiting on you, Saige is working on it, Later.

## Merged from the portal

These portal decisions are kept as they are (from the portal's `DESIGN.md` v2):

- Left navy sidebar on desktop; bottom tab bar with five labelled tabs on phones, with "More". No hamburger menu.
- Next step first on client Home. No number tiles, charts or gauges for clients.
- Logo: the click icon in its own section at the top of the sidebar, with the company name and "Client portal". The app keeps the Playful and Soft modern visual variants (portal section 11). Choice still open (portal D18); both stay available to show.
- Playful variant uses Anton for card titles on the client side, and Soft modern uses Montserrat throughout. Both variants apply only to client screens; staff screens use the plain Montserrat and Atkinson system above.
- Phase timeline (client): Done, Now, Later, with words under each circle.
- 16 WCAG 2.2 AA rules, including focus not obscured, target size 44 px, consistent help, redundant entry, accessible authentication (paste and one-time-code autofill).

## Do's and Don'ts

### Do
- **Do** show one next step on every client screen.
- **Do** write the status in words, then colour.
- **Do** keep the menu in the same place and order on every page, for every role.
- **Do** mark sample data "(sample)" and use [PLACEHOLDER] for anything unknown.
- **Do** keep every text pair at WCAG AA or better.
- **Do** keep tap targets at least 44 px on phones.

### Don't
- **Don't** show charts, number gauges or revenue tiles to clients.
- **Don't** use red for anything a client sees.
- **Don't** put copper text on linen.
- **Don't** add drop shadows, gradients or blur to cards.
- **Don't** hide navigation behind a hamburger on phones.
- **Don't** show the assistant a write button they cannot use. Hide write controls for them; don't disable them.
- **Don't** use countdowns, pop-ups on arrival or "All caught up!" while work is open.
- **Don't** show staff items, team messages or private notes in the client view, not even in preview.

## Build Handoff Checklist

- [ ] Tokens are defined once, in the portal web repo, and used by client and staff screens alike.
- [ ] One frame component with three modes: owner, assistant, client. Client mode renders only portal routes.
- [ ] Staff-only components are not in the client bundle (checked in CI).
- [ ] Each table, board and chat uses the components above; no one-off styles.
- [ ] Write controls are absent for the assistant, and this is tested per role (read, insert, update, delete; allowed and refused).
- [ ] Screens checked at 390 px, 768 px and 1024 px and 1440 px; axe clean in each pull request.

## Mockup

Clickable Design canvas: https://claude.ai/artifact/Mthh9d3VCqPnfCPXYbWQoZ. It predates this merge (it used Source Serif 4 for titles); where it and this file differ, this file wins. Titles change to Montserrat when the mockup is next updated.

## Open decisions for the owner

1. Portal D18: keep both visual variants, or pick one (portal section 11).
2. Titles in Montserrat for the whole app, as written here, or Source Serif 4 as in the earlier CRM mockup.
3. Business website font (Anton, Montserrat, Roboto): align it with the app later, or keep it as it is.
