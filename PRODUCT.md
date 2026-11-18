# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Client people** (primary): staff at client organizations and individual clients of Trauma Responsive Training Solutions who have commissioned custom training content. Mostly non-technical; they sign in occasionally to see where their project stands, do the one thing asked of them next (review, sign, pay a deposit, book a kickoff, send documents) and get back to their day. Each client has a named approver who signs off on key steps.
- **The owner / admin** (Saige): runs every client engagement from the admin console — adds clients and people, sets up onboarding steps and links, marks steps done, manages access.

## Product Purpose

A private client portal that carries each engagement from onboarding to wrap-up in one calm place: what phase the project is in, the single next step that needs the client, what is waiting on the owner, and how to get help. Success means clients always know where things stand and what (if anything) they need to do, without chasing email, and the owner spends less time on status updates and logistics.

## Positioning

Built by and for a trauma-responsive learning-design practice, so the portal itself shows clients how the practice designs learning. It follows trauma-informed principles — predictability, transparency, choice and no pressure. It shows one next step at a time, says plainly who is waiting on whom, never uses urgency, and keeps the menu and layout identical on every visit.

## Operating Context

- Phases: Onboarding → Project → Wrap-up.
- Onboarding steps in three groups: "Get to know your portal", "Make it official" (agreement, deposit invoice), "Get ready to start" (kickoff booking, documents asked for). Some steps can only start after the deposit.
- External tools: agreements signed in PandaDoc or Documenso; invoices and the kickoff booking calendar open outside the portal in a new tab.
- Project phase (later): custom training / eLearning modules delivered in order. Deliverables are shared as links (for example Review 360 or a demo) or files, in numbered review rounds ("Round 1 of 2 included"); one comment thread per round; only the named approver sees Approve and Request changes. Each module ends in a sign-off gate and has its own invoice link. Requests and change requests (CR-1, CR-2) need the approver's approval before work counts as authorized.
- Before the portal: inquiry, discovery call, Tally intake form and proposal. Clients are invited only after the proposal is approved; the approved proposal shows as a read-only document.
- Portal address: portal.traumaresponsive-trainingsolutions.com. A client usually signs in a few times a month.
- Sign-in by email + 6-digit code; admins also use an authenticator code. Idle sign-out after 30 minutes.
- Environments local / dev / uat / prod; the portal is hidden from search engines.

## Capabilities and Constraints

- Live today: sign-in, client Home (phase strip, Your next step, where things stand, contact), Getting started, Help and contact, Your account, More (phones); admin console (all clients, Add client wizard, client page, default onboarding steps, archive/restore).
- Planned, shown as calm "Coming soon" pages: Project, Requests, Messages, Files, Invoices, Updates. Uploading documents is not available yet (clients email them).
- Vue 3 + TypeScript + Vite SPA served by a Cloudflare Worker; talks only to the portal API under `/api`. No secrets in the client, no `v-html` for client-written text.
- Business values (brand name, owner name, reply days, time zone, visual variant) come from `.env`, never hard-coded.
- All client-facing words live in `src/copy/client.ts`.
- Open product decisions (undecided, see plan section 2.3): D1 Supabase Pro at launch, D2 how long files are kept after a project closes, D3 default review days per round, D5 sign-in link in the website footer, D6 change-request threshold. Do not design as if they were settled.
- Not planned (plan section 14): signing or payments inside the portal, live chat, Google/Microsoft sign-in, native apps, daily summary emails, engagement scores.
- Source documents (the source of truth, in this repo): `docs/client-portal-plan.md` (master plan: scope, decisions, phases, requirements), `DESIGN.md` (screen design master and the two visual variants), `docs/architecture.md` (how it is built), `docs/esign-comparison.md`. When this file and the plan disagree, the plan wins.

## Brand Commitments

- Name: Trauma Responsive Training Solutions (from `.env`).
- Voice: plain language, calm, warm, never urgent. Specific verbs on buttons ("Open the invoice", "Book your kickoff"), never "Go". Status is always a word, never colour alone. Say who is acting ("Waiting on Saige", "Saige is working on it"). Reply promise: "Saige replies within 3 business days."

## Evidence on Hand

- No testimonials, case studies or client logos in the repo. Never show sample names, "Lorem", "Acme" or "TODO" anywhere a client can see.

## Product Principles

1. **One clear next step.** The client should never have to work out what to do; show the single thing that needs them, or say plainly that nothing does.
2. **Predictable and transparent.** Same menu, same places, every visit; always show who is waiting on whom and what comes later.
3. **No pressure.** No urgency, countdowns or alarm language; errors are calm and keep what the person entered.
4. **The owner's time matters too.** Admin flows favour fast, confident control with re-confirmation only on consequential actions.

## Accessibility & Inclusion

WCAG 2.2 AA is the floor (axe checks run in tests), plus trauma-informed calm: predictable layout, consistent help, 44px targets, visible focus, reduced-motion respected, hyperlegible body type, status never by colour alone.
