# UI critique and revamp, 3 December 2026

Scope: every route in `trts-client-portal-web` on `uat` (commit f97d851). That covers 17 staff routes, 11 client routes, sign-in, 404 and the 7 `/preview` mockups. Each was captured at desktop (1440 px) and phone (390 px) widths, signed in through local test mode as the owner and as a client. Nothing was written to the database.

Method: two independent reviews.

- A design review of every screenshot and the source.
- The Impeccable detector, an in-page overlay, and measured contrast for every text node, border and section ground on 25 routes.

The brief: keep the D18 identity (navy sidebar, linen, Source Serif titles, Atkinson body, copper accent, flat with no shadows), fix it hard, and make sections clearly distinguishable.

## Verdict

The identity is right, but the execution was too faint to separate sections and too even to show priority.

The client side is clearly authored for this practice: one next step, the phase tiles, "Waiting on Saige". The staff side read as a generic admin panel, a stack of same-weight white cards beside a 15-item sidebar of filled pills.

Text contrast passes everywhere except one control. The real problem is surfaces and edges. Every light surface sat between 1.03 and 1.25:1 against its neighbour, so sections were held apart only by 1.23:1 borders.

## Heuristic scores (before)

| # | Heuristic | Score | Main issue |
|---|---|---|---|
| 1 | Visibility of system status | 2 | Home asked the client to "Review the course material" while Getting started said "Waiting on Saige… you do not need to do anything" |
| 2 | Match with the real world | 3 | Plain client copy; some staff jargon ("Seen as", "codes") |
| 3 | User control and freedom | 2 | Archive and Delete floated outside any card at the top of the client record; Archive was the only action on each client row |
| 4 | Consistency and standards | 2 | "Lost" in overdue red, "No open project" in done green, Opportunity as a navy button-look pill; two different current-item styles |
| 5 | Error prevention | 2 | Destructive actions sat next to routine ones |
| 6 | Recognition rather than recall | 3 | Today and Calendar shared an icon; Settings used the client's "Your project" icon |
| 7 | Flexibility and efficiency | 1 | No shortcuts or bulk actions; three Save buttons in one card |
| 8 | Aesthetic and minimalist design | 2 | 7 group labels for 12 menu items; reply promise twice on Home |
| 9 | Recover from errors | 2 | 404 said "Go to the overview" (no such screen) |
| 10 | Help and documentation | 3 | Good inline hints |
| | **Total** | **22/40** | Acceptable: significant improvements needed |

## Measured evidence (before → after)

| Surface or edge | Before | After |
|---|---|---|
| White card on page ground | 1.11:1 | 1.20:1 (ground `#efeae1`) |
| Card / fieldset edge on ground | 1.23:1 (`#d9dedc`) | 1.60:1 (`#b4bdbf`) |
| Card edge on white (nested groups) | 1.36:1 | 1.91:1 |
| Row dividers on white | 1.16:1 (`#ecefee`) | 1.43:1 (`#d3d9d8`) |
| Contact card on ground | 1.13:1, no visible edge | Sea Glass edge, 2.08:1 |
| Reaction "add" control on Messages | 1.98:1 text, 1.36:1 edge, faded to 45% | Muted text 6:1, Pebble edge 3.85:1, always visible |
| Copper, muted text, input edge on the new ground | — | 4.90, 5.07, 3.21:1 (all pass) |

## What changed, and why

1. **Section separation (tokens).**
   - The page ground is one step deeper (`--ground: #efeae1`, `--bg`). Card edges are darker (`--line: #b4bdbf`) and row dividers firmer (`--row-line: #d3d9d8`).
   - Linen stays the brand tone for text on navy and the current menu item.
   - Why: sections now separate by both tone and edge, with no shadows, so the flat-desk rule holds.
2. **Nested groups read as insets, not cards.** Fieldsets and "Add a person" now have the ground tint, a card-line edge and a white legend chip.
   - Why: the detector flagged "card inside card", and seven step editors on Start project and Default steps had blurred together.
3. **One menu style for both sides.**
   - Staff items lost their filled boxes. The current item is a solid linen fill in both menus, with no copper ring, so it can't be confused with the focus outline.
   - Desktop staff rows are 40 px, so every item fits a laptop screen. Phones keep the tab bar.
4. **Staff menu regrouped, order unchanged.**
   - The seven labels became four: Sales, Clients, Team and Planned.
   - Email, Marketing, Reports and Accounting sit under Planned, muted, with a "Soon" note. They are still listed and still open their "Not built yet" pages, so the menu never moves.
   - Today has its own sun icon and Settings a gear.
5. **Destructive actions moved.**
   - The client record has a final "Close or remove" card holding Close project, Archive and Delete.
   - All clients rows offer "Open" instead of "Archive". Restore stays on archived rows.
   - "Remove this contact" now sits below the Timeline.
6. **Home no longer contradicts Getting started (P0).**
   - The course review is the owner's step: Getting started already shows it as "Waiting on Saige" (commits df3fdf7 and 9a5cfc1).
   - Home now does the same. The card says nothing needs the client, and "Saige is working on it" lists "Reviewing your course material".
   - The "See the status" button is gone. A regression test was added.
7. **Status colours made consistent.**
   - Lost and closed use the neutral Later pair, because red is only for the word "Overdue".
   - Opportunity uses the Working pair, not a navy fill.
   - "No open project" uses the Later pair, not done green.
   - All clients rows show "Waiting on you" and "Waiting on the client" as tags.
   - The "None set" follow-up chip is gone from pipeline cards and contact rows.
8. **Pipeline.**
   - Narrower sidebar, less page padding, and card controls that fill the card width, so "Move to" no longer truncates to "Get to k" and "Invite to portal" no longer wraps to three lines.
   - The contact name is hidden when it repeats the organization name.
   - The no-sideways-scroll decision was kept, so every column stays a drop target.
9. **Disabled buttons** use the Later pair instead of a 60% faded primary, so empty forms read as "not ready" rather than broken.
10. **Smaller fixes.**
    - Drawn chevrons on Getting started groups (the native marker was lost on the flex summary).
    - Phone "More" pages are menu rows with chevrons instead of underlined links.
    - The reply promise is no longer repeated at the foot of Home and Help.
    - Funnel bars use Sea with navy numbers instead of heavy navy blocks.
    - Default onboarding steps has its title on the ground, outside the card.
    - Messages Send is 44 px tall.
    - The 404 page says "Go to your start page".
    - The test-mode banner uses tokens only, and its card edge is now visible.
    - "Add a step" and "Save" no longer touch.
    - Card padding is consistent at 22 by 28 px, and 18 by 20 px on phones.

DESIGN.md is updated for the new tokens, the menu rules, the inset groups, "Close or remove" and the disabled style.

## Found, but not changed in this pass

These need a product decision or larger work, so they are listed rather than guessed at:

- **Validate on submit instead of disabling buttons.** This is a behaviour change on every form.
- **Very long staff records.** The client record runs to about 6,000 px. Options are an in-page index, folding per-step comments behind "Comments (n)", collapsing done steps, and showing empty file folders as one line.
- **Contact versus client are two pages for one organization.** This works against "one record".
- **Today has no ranking.** The `/preview/today` mockup (greeting, ranked follow-ups, new from website) is stronger than the live screen.
- **Pipeline on phones.** A stage list or accordion would work better than a board.
- **Add client wizard.** The title is still inside the card, and the current step is shown only by bold and underline.
- **Four of seven client menu items are "Coming soon".** That's fine for now. Until Project ships, consider putting Getting started in the phone tab slot that Project uses.
- **`/admin/orders` is a 404 inside the staff frame.** Check for a stale link.
- **"Good evening, Name 1".** The greeting shows the stored display name as-is; there is no guard for placeholder names.
- **Two detector warnings are false positives.** The `side-tab` warnings are the timeline rail (`preview.css`) and the drawn chevron (`portal.css`).
