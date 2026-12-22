# Product: TRTS Hub

<!-- impeccable:product-schema 1 -->

## Platform

web

Scope: this app is the business hub, see `docs/business-hub-plan.md` (25 November 2026). Books (Ledgerline) stays a separate app; the hub shows it read-only to the owner.

Three views in one app and one database: owner, assistant (read-only, plus messages and comments) and client (portal only).

## Users

- **Primary: Saige, the owner.** Runs sales, delivery and the client relationship alone. Needs every lead's next step in seconds and every client's status without switching tools. Works at a desk, checks the phone between calls.
- **Secondary: the assistant.** Follows up, answers client questions and works alongside Saige in team messages. Sees everything the owner sees, changes nothing except messages and comments.
- **Clients** (the portal's users): staff at nonprofits, public agencies and health organizations who buy custom eLearning, plus the named approver on each project. They sign in with an emailed code, mostly on a phone, and need to know their next step without a lecture or a deadline countdown.
- **Prospects** fill in the website form or sign up for the newsletter. They never get an account. Only an invitation from Saige creates one.

## Product Purpose

The one place where Trauma Responsive Training Solutions keeps its sales work and its client work together. It replaces Macro for contacts, the pipeline and team messages. It does not replace email, calendar, documents or bookkeeping (Ledgerline stays separate).

A lead and a client are the same record. When a deal is won, Saige sends the portal invitation from it, with nothing retyped. The client's project, steps, approvals and invoices then appear in the client view, and the owner and assistant see the same record in the sales view.

Success means Saige always knows each lead's and each client's next step and next date, clients always know what they need to do (if anything), and the owner spends less time on status updates and logistics.

## Positioning

Built by and for a trauma-responsive learning-design practice, so the product shows clients how the practice designs learning: predictable, transparent, one next step at a time, no pressure.

Two things a shared sales tool cannot do well here:

- **Client work and sales in one record.** The organization that is a lead today is the client whose project and approvals appear in the portal tomorrow.
- **Client data is treated as sensitive.** Clients never see leads, the pipeline, team messages or private notes. The assistant can see everything but change nothing. The access rules are in `docs/phases/crm-phases-2026-11-24.md` section 3.4 and are tested for every role.

## Operating Context

- **How a lead arrives:** website contact form, Cal.com booking, a referral, an event, a LinkedIn or Instagram post (through a tracked link), or the newsletter sign-up.
- **How a deal moves (simple lifecycle, docs/client-lifecycle.md):** Lead (New, Contacted, Call booked), Opportunity (Qualified, Proposal sent), Client (Won, then the portal steps), Past client. Closed: Nurture (counts as a lead) and Lost (always with a reason). Partner is a tag. Who reached out first (inbound or outbound) is kept apart from the stage.
- **How a client starts:** Won, then Invite to portal. The client completes onboarding in the portal: proposal, agreement, deposit, documents, kickoff booking.
- **How a project runs:** phases Onboarding, Project, Wrap-up. Modules with two included review rounds, a named approver for sign-off, change requests, and invoice links. Requests and change requests need the approver's approval before work counts as authorized.
- **Hosting and data:** Cloudflare Workers, Supabase (Postgres) in the owner's own project, Resend for email, Cloudflare R2 for files. Backups nightly, with a restore test before launch.
- **Timing:** the CRM starts after the portal's first real client is live (decision C1 in `docs/phases/crm-phases-2026-11-24.md`). Until then the portal's own build continues.

## Capabilities and Constraints

- **Stack:** Vue 3 and TypeScript screens in `trts-hub-web`; a Hono API on a Cloudflare Worker in `trts-hub-service`; the browser never talks to the database directly. The CRM adds its own schema and routes in the same repositories. It is not a separate app.
- **Access:** deny by default. Three roles only: owner, assistant, client (approver is a flag on a client). Row-level security is tested for read, insert, update and delete, for each role, both allowed and refused.
- **Sign-in:** emailed 6-digit code for clients; code plus authenticator app for the owner and assistant. No passwords, no magic links. Idle sign-out after 30 minutes.
- **Live in the portal today:** sign-in, client Home, Getting started, Help and contact, Your account, More (phones); admin console (All clients, Add client wizard, client page, default onboarding steps, archive and restore).
- **Planned in the portal:** Project, Requests, Messages, Files, Invoices, Updates. Shown as calm "Coming soon" pages until built.
- **CRM to build (in order):** contacts and pipeline, Today and follow-ups, website form and Cal.com webhook, staff roles and assistant account, team messages and comments, sources and funnel with tracked links, newsletter (see `docs/phases/crm-phases-2026-11-24.md` section 5).
- **Screens (from the clickable mockup):** staff: Today (follow-ups due and the next step), Pipeline (a board; every card has a "Move to" control; Won cards show "Invite to portal"), Contacts (a row list with tabs All, Leads, Clients and Past, filters for stage, source and follow-up, and CSV export; a row opens the contact record), Contact record (lifecycle path, timeline, private notes), Funnel (counts by source and stage, tracked links, the newsletter), Messages (team chat with the assistant, and comments on records). Assistant: the same screens, read-only, with a read-only band. Client: portal tabs only. The owner can preview the client view.
- **Open product decisions (not settled, do not design as if they were):** portal D1 Supabase Pro at launch; D2 how long files are kept after a project closes; D3 default review days per round; D5 sign-in link in the website footer; D6 change-request threshold. CRM C1 to C6 and C7 (what the assistant may see of client projects, currently read-only with logging).
- **Not built, and not planned:** texting or calls, a website or funnel builder, memberships or courses, review widgets, an app marketplace, a native app, payments inside the app, live chat with clients, signing or payments inside the portal, AI that writes to clients without a person pressing send, cold outreach email (Resend's rules forbid it), Google or Microsoft sign-in, daily summary emails, engagement scores.
- **Newsletter:** opt-in only, sent through Resend, one-click unsubscribe, consent record kept. Built even though no email marketing tool is in use yet (owner decision, 24 November 2026).
- **Build rule:** each feature must retire a tool or a manual step Saige uses today. Exception: the newsletter, by owner choice.
- **Ask Claude (new, 21 December 2026; owner only):** a staff page under Productivity (route `/admin/ask`) for asking Claude a question, or for a summary of one contact. The owner types the question and may pick one contact, then presses "Show what will be sent". The page shows the exact text that would leave the hub, with emails and phone numbers masked, and the owner may edit it. "Send to Claude" is enabled only after the owner ticks the approval; Claude's answer is saved as a draft under "Drafts from Claude", which the owner can discard. Private notes are never included. The page shows this month's question count and an estimated cost, and says the Anthropic Console shows the real bill. Claude cannot send email, change a stage or edit a contact from this page, so it is consistent with "AI that writes to clients without a person pressing send" staying out of scope. Assistant and client accounts cannot open it.

## Terms

One meaning per word, used the same way on every screen. The menu, page headings and buttons follow this list.

- **Contacts:** every record in sales, with tabs All, Leads, Clients and Past. The place to find any organization.
- **Lead:** a record not yet won. **Pipeline:** the board of leads and opportunities by stage.
- **Client:** a won record, with a portal invitation or project. **Clients** (menu): the won records and their portal projects.
- **Past client:** a client whose work has ended. Shown in Contacts, not in Clients.
- **Projects:** every client project and its phase.
- **Client inbox:** messages and requests from clients, in the portal.
- **Team messages:** chat between the owner and the assistant. Clients never see them.

## Brand Commitments

- **Name:** Trauma Responsive Training Solutions. The public short name is never "TRTS" alone. The brand name comes from configuration, not hard-coded text.
- **Voice (clients):** plain language at about an 8th-grade reading level. Warm, calm, practical. No urgency words, no exclamation marks, no "you're behind". Specific verbs on buttons ("Open the storyboard", not "Go"). Status is always a word. Say who is acting ("Waiting on Saige", "Saige is working on it").
- **Voice (owner and assistant):** dense, direct and quick. "Overdue" may appear in plain words on owner screens only.
- **Clients are described by type of organization, never by name,** in anything public. Sample data in mockups is marked "(sample)". Nothing a client can see shows sample names, "Lorem", "Acme" or "TODO".
- **Look:** the clickable mockup's design, shipped 24 November 2026 (decision D18 closed): a navy sidebar, Source Serif 4 titles, Atkinson Hyperlegible body, flat white cards on linen, and a navy outline on the one next-step card. It uses the navy, sea and linen of the business website, with dark copper only as the small accent. There are no visual variants.

## Evidence on Hand

- The portal is partly built: organizations and people, invite-only sign-in, the admin console, the Add client wizard (exit test passed), private notes, the activity log, Resend welcome emails, onboarding steps (merged, UAT exit test pending).
- The clickable mockup of the combined owner, assistant and client views (Design canvas): https://claude.ai/artifact/Mthh9d3VCqPnfCPXYbWQoZ. Funnel numbers in the mockup are sample values.
- Not available, so never fabricate: testimonials, named clients, conversion rates, pipeline values, response-time figures, case studies, logos.

## Product Principles

1. **Client data first.** If a feature could show a client something they should not see, it does not ship until the access test passes for every role.
2. **One record, one next step.** Every lead, client and project shows its next step and next date. Nothing sits without an owner. Clients see one next step at a time, or are told plainly that nothing needs them.
3. **Keep the menu still.** Navigation never moves or changes with progress. Done items stay in place and say "Done".
4. **Show, don't pressure.** No countdowns, red progress bars or "overdue" alarms on client screens. Owner screens may say "Overdue" plainly, in words.
5. **Mobile first for clients, dense and fast for the owner.** Clients act on a phone. Saige and the assistant get tables, filters and keyboard shortcuts on a laptop.
6. **Replace, don't pile on.** A feature earns its place by retiring a tool or a manual step. Otherwise it waits.

## Accessibility & Inclusion

- WCAG 2.2 AA across owner, assistant and client screens, with the 2.2 rules listed in `DESIGN.md`.
- Every table, board and chat works by keyboard and screen reader. Drag is never required; every board card has a "Move to" control.
- Plain language on client screens. Reduced motion respected. Tap targets at least 44 by 44 px on phones.
- Checked with an automated test in each pull request, plus a manual keyboard and screen-reader pass before launch.
