# Client tabs, favorites and progress tracker (plan, 8 December 2026)

Status: plan only. No app code, no migration applied, nothing built. Owner picked option A of the mockup (`mockups/client-tabs` in the project files): each favorite client gets its own entry in the sidebar.
Repos: `trts-hub-web` (screens) and `trts-hub-service` (favorites storage, one migration). Branches: `feature/<topic>` into `uat`.

## What the owner asked for

1. Option A: a sidebar entry for each favorite client.
2. Keep the design decisions about the link to the client (see "What stays unchanged").
3. Keep the breadcrumb "All clients / Sample client" for navigation.
4. Staff can mark clients as favorites.
5. Keep the summary progress tracker and the details view with green checkmarks.
6. Use Reka UI components wherever they fit.
7. Unread notification badge on each client's sidebar entry.
8. Each client gets their own inbox, just for messages.
9. Comments keep their own separate section (not merged into Messages).
10. Less text, more icons, hover and right-click menus.
11. The admin hub is not tuned for screen readers (owner, 6 December). Client pages stay fully accessible. Keyboard still works everywhere, because Reka gives that for free.

## What exists today (checked in the repo)

- Reka UI 2.12 is installed but only two pieces are used: `Primitive` (BaseButton) and `ProgressRoot/ProgressIndicator` (BaseProgress). Wrappers live in `src/ui/`.
- Sidebar: `StaffLayout.vue`, items from `staffMenu.ts`. One static "Clients" item opens the list (`ClientList.vue`).
- Client page: `RecordShell.vue` (header, "Back to all clients" link, Preview as client button, Sales / Client portal bar) wraps `ClientView.vue`, which already has tabs by `?tab=`: Overview, Getting started, Project, Requirements, Messages, Files and invoices, People and settings.
- Messages tab = `ConversationPanel.vue`: ONE running conversation per project. Comments on a step, part or requirement live in those tabs (`CommentThread.vue`). So messages and comments are already separate. This plan keeps it that way.
- Tracker today: `ClientStageMirror.vue` (one sentence plus a native `<details>` "Show the client's view in detail" with phases and steps).
- Unread: `stores/teamUnread.ts` already polls `clientItems()`. Each item carries `organizationId`, `area` and `read`, so a per-client unread count needs **no migration**.
- DESIGN.md says custom tooltips, toasts, modals and underlined tabs are "not used on purpose". Tooltips and menus here change that one rule (see "Rules to update").

## Element by element: what changes and which Reka UI component

All names below were checked against the installed `reka-ui` 2.12 exports.

| # | Current piece | Change | Reka UI component |
|---|---|---|---|
| 1 | "Back to all clients" link (`RecordShell.vue`) | Replace with breadcrumb: `All clients / Sample client`. First crumb is a link, last is plain text. Phone: shows only "All clients" with a back arrow. | None. Reka has no breadcrumb. Use `<nav><ol>` with `PortalIcon chevron`, like the SectionBar. |
| 2 | Static "Clients" sidebar item | Stays. A new section "Favorite clients" sits right under it, one row per favorite. | Row: native `router-link` (keeps keyboard and aria-current). `Avatar` (`AvatarRoot`, `AvatarFallback`) for the colored initial tile. |
| 3 | Favorite star (new) | Star icon button in the client header and on each row of All clients. Filled = favorite. | `Toggle` (`ToggleRoot`, `pressed` state). New `star` and `starFilled` icons in `PortalIcon.vue`. |
| 4 | Unread badge (new) | Round copper number on the sidebar entry, same `nav-badge` look as Messages. Counts unread client messages and comments for that client. Clicking the entry opens the client; the badge itself opens the client's Messages tab. | None (existing badge style). |
| 5 | Full client name | Sidebar rows truncate; hover shows the full name. | `Tooltip` (`TooltipProvider`, `TooltipRoot`, `TooltipTrigger`, `TooltipContent`). Replaces native `title` only on these rows. |
| 6 | Row actions on a favorite | Right-click (long-press on phone) and a hover "⋯" button open: Open, Open messages, Preview as client, Move up, Move down, Remove from favorites. | `ContextMenu` for right-click and long-press; `DropdownMenu` for the "⋯" button. Same item list, one shared list component. |
| 7 | Summary tracker (`ClientStageMirror.vue` sentence) | Becomes a slim bar under the header: "5 of 8 steps done", phase name, who has the ball (client / you / approver). Click or Enter opens the details. | `Progress` through the existing `BaseProgress`. `Collapsible` (`CollapsibleRoot`, `Trigger`, `Content`) replaces the native `<details>`. |
| 8 | Details view (phases and steps list) | Phase path with green checkmark on done phases, filled dot on the current one, grey ring on later. Under it, the step list with green checkmarks on done steps. Same data as now (`clientPreview`), read only. | `Stepper` (`StepperRoot`, `StepperItem`, `StepperIndicator`, `StepperTitle`, `StepperDescription`, `StepperSeparator`) for the phase path, set read-only (not clickable). Step list stays a plain list with the `check` icon. Green = existing `--done-*` tokens. |
| 9 | Client tabs (`SectionBar`) | Unchanged (they are page links with their own addresses). Messages tab gets its unread count through the existing `count` prop. | None. Reka `Tabs` would switch panels, not pages; it would break `?tab=` deep links. |
| 10 | Messages tab (`ConversationPanel`) | Becomes "this client's inbox": opens at the newest message, marks them read when seen, shows an unread divider, and its own empty state ("No messages yet"). Same composer and thread. | None needed. `ScrollArea` only if the thread gets a fixed height on desktop (decide in slice 4). |
| 11 | Message row delete / read icons (`ClientItemRow.vue`) | Keep the hover icons. Add right-click: Mark read or unread, Delete from my view. | `ContextMenu` (same shared item list pattern). |
| 12 | Comments | Stay in Step, Part and Requirement panels (`CommentThread`). Optional new "Comments" list (slice 5) that only links to them. | None. |
| 13 | Header buttons (Preview as client, Rename) | Stay, but turn into icon buttons with hover labels in the header; text stays on phone. | `Tooltip` (as row 5). |
| 14 | Phone More page | New group "Favorite clients" at the top, with unread badges. | None (existing `STAFF_MORE_GROUPS` pattern). |

Not replaced on purpose: `SectionBar`, `BaseButton`, `BaseInput`, `BaseSelect`, `BaseTextarea`, tables.

## Favorites

**What it does.** Star a client and a row appears in the sidebar under Clients. Unstar to remove. The order is the order you chose (Move up / Move down in the menu).

**The 4-client cap.** Still makes sense, with a change. The sidebar already holds about 17 rows, and a laptop screen fits roughly 5 more before it scrolls. Recommendation: soft cap of **5**, one constant in code (easy to change). Starring a sixth shows a short note: "Remove one first." Phone has no sidebar, so the cap only protects the desktop.

**Where it is stored: per staff account.** The owner and the assistant each keep their own list; no one sees the other's. Reasons: it is a personal view setting, and the assistant is read-only for client data but should still arrange their own sidebar.
- Browser-only storage (localStorage) is the zero-migration shortcut, but it does not follow the owner between laptop and phone, so I do not recommend it except as a stand-in while slice 2 waits for approval.
- Shared storage (one list for the whole team) is simpler but means the assistant's change moves the owner's menu. Not recommended.

**What the migration would need (NOT applied, owner approves first):**
- New table `portal.staff_favorite_clients`: `staff_id` (staff.id), `organization_id` (organizations.id, delete cascade), `position` (integer), `created_at`. Primary key (`staff_id`, `organization_id`). Same access pattern as `portal.client_item_states` (staff-scoped functions only).
- Functions: list mine, add (rejects a sixth), remove, set order.
- API (`trts-hub-service`): `GET /admin/favorites`, `PUT /admin/favorites/:organizationId`, `DELETE /admin/favorites/:organizationId`, `PUT /admin/favorites/order`. Allowed for the assistant too, because they change only the caller's own list (the read-only guard needs a named exception and a test).
- Contract: one zod schema in `src/contract` plus the service copy (`npm run sync-contract`).
- Archived or past clients drop out of the sidebar list automatically; the row stays, so restoring the client brings the favorite back.
- Rollback: drop the table. Nothing else depends on it.

## Mobile, 390 px

- No sidebar on phone. The bottom bar stays Today, Pipeline, Contacts, Messages, More.
- Favorites appear (a) at the top of the More page as "Favorite clients", with unread badges, and (b) as a scrolling chip row at the top of All clients (same fade-edge behavior as `SectionBar`). The More badge already adds up unread; it keeps doing that.
- Breadcrumb shows "← All clients" only; the client name is already the page title.
- Star toggle and tracker bar are 44 px tall touch targets. Tracker details open as a full-width block, never a floating popup.
- Right-click becomes long-press (Reka `ContextMenu` supports it). Every menu action also exists as a visible "⋯" button, so nothing depends on long-press.
- Test widths: 390 and 360, no sideways scroll, check with screenshots like the earlier phone checks.

## What stays unchanged (the link to the client)

- The route names and addresses: `admin-client`, `admin-contact`, `admin-preview-client`, `?tab=`, `?step=`, `?deliverable=`, `?requirement=`. Every existing link, notification and tracked-link jump still lands in the same place.
- The "Preview as client" button and its read-only view. Nothing is changed by previewing.
- The Sales / Client portal bar for one record (`RecordShell`), the portal panel on a contact, and Invite to portal.
- Funnel to Contacts links, tracked links, source filters and the Cal.com booking path.
- Notifications page and bell (Messages 2026-12-07 work): same list, same read and delete states, same deep links. The sidebar badge reads the same data; nothing is counted twice.
- "Delete" of a client message = hide from my own view only (PR #206 behavior).
- Client frame (what clients see): untouched.
- The client lifecycle (Lead, Opportunity, Client, Past client).
- The admin authenticator and sign-in rules.
- `SectionBar` look for the client's tabs.

## Rules to update in DESIGN.md (when the build starts)

- "Staff items never move or reorder" gets one exception: the Favorite clients section is the owner's own list.
- "Not used on purpose: custom tooltips" becomes "tooltips only on truncated names and icon-only buttons". Modals, toasts and underlined tabs stay off.
- Add the star, favorite row, breadcrumb and tracker to the icon table.

## Effort and build order (stop after any slice)

| Slice | What you get | Needs migration | Hours |
|---|---|---|---|
| 1 | Breadcrumb, summary tracker bar, details with green checkmarks (Stepper + Collapsible). | No | 4 to 6 |
| 2 | Favorites: star, sidebar section, phone More group and chip row, context menu and "⋯", soft cap. Web and service. | Yes (one table) | 6 to 9 |
| 3 | Unread badge on each favorite, on the All clients rows, and the Messages tab count. Web only, reads `clientItems`. | No | 2 to 3 |
| 4 | Per-client Messages inbox polish: opens at newest, mark read on view, unread divider, right-click on rows, empty state. | No | 3 to 4 |
| 5 | Optional: a read-only "Comments" list per client that links to each step, part or requirement. | No | 2 to 3 |
| 6 | Tooltips and hover menus pass, DESIGN.md update, tests, axe check on client-facing pages, 390 px screenshots. | No | 2 to 3 |

Total 19 to 28 hours, about 4 of them in the service repo. Slices 1, 3, 4 and 6 need no migration; only slice 2 does, and it waits for an explicit yes from the owner. Slice 3 before slice 2 is possible but then only the All clients list shows badges.

Quality gates for every slice: unit tests for the new components, existing tests still green (run only the failed ones while fixing), phone and desktop screenshots, no change to the client frame, no secrets, no copy that names the old repo.

## Open questions

1. Soft cap 5 (recommended), keep 4, or no cap?
2. Favorites per staff account (recommended) or shared by everyone?
3. Should the badge count comments too, or messages only? Recommended: both (anything a client wrote), with the Messages tab count showing messages only.
4. One conversation per client (today, recommended) or several threads per client like the mockup? Threads need a new table and more work; the mockup tied threads to steps, which would blur the line with comments.
5. Add the optional Comments list (slice 5), or leave comments only where they are?
6. Where should the Favorite clients section sit: under Clients (recommended) or at the very top above Today?
7. Tooltips: OK to allow them in the hub, given the earlier "not used" rule?
8. Do you want the favorite's color tile (initial on a colored square, as in the mockup) or a plain initial?
