# CRM inside the client portal: plan (replaces Macro)

> **OLD: kept as the record of the CRM build plan.** Since 25 November 2026 the stages and lead rules are in [client-lifecycle.md](../client-lifecycle.md): Lead (New, Contacted, Call booked), Opportunity (Qualified, Proposal sent), Client (Won), closed Nurture and Lost. The old names below map as To contact = New, Meeting scheduled = Call booked, In conversation = Qualified; Partner / referral is now a tag. The hub's scope is in [business-hub-plan.md](../business-hub-plan.md).

Version 2.1 · 24 November 2026 (adds funnel, tracked links and newsletter) · Status: planning only, no code · Owner: Saige Schill

**Scope update, 25 November 2026:** `docs/business-hub-plan.md` now sets the hub's scope. It brings back the website form, adds the price estimator and email as lead sources, adds an email inbox with templates, Claude summaries and a Books view. Where the two differ, the hub plan wins.

Version 1 (the GoHighLevel feature map and the build-vs-buy comparison) is kept in `crm/archive/crm-plan-v1-2026-11-24.md`.

---

## 1. Short answer

- **What:** add contacts, a lead pipeline, a funnel view by source, an opt-in newsletter and team messaging to the client portal you're already building. Leads and clients become **one system**. A lead becomes a client when you send the portal invite.
- **What it replaces:** **Macro**. Today you use Macro for contacts, the pipeline and messaging with your assistant. You don't need its email or docs. After the import, Macro can be closed.
- **Who uses it:** you (full access) and your assistant (can see everything, changes nothing, can only send messages). Clients never see the CRM part.
- **Build effort:** about **90 to 140 build hours** (mostly written by Claude), plus **18 to 31 hours of your time** for decisions, reviews and testing. About **7 to 10 weeks** at one or two UAT tests a week.
- **Running cost:** **about $0 to $5 a month** on top of the portal's planned Supabase Pro ($25 a month at portal launch). Macro Free costs $0 today, so this doesn't save money. It saves retyping and missed follow-ups, and it puts all client data in one place you control.
- **When:** recommended after the portal's first real client is live (Phase 8 of the portal plan). Starting earlier would slow down the portal. **Your call** (decision C1).

---

## 2. Your rules and decisions (24 Nov 2026)

| Rule or decision | What it means for the build |
| :---- | :---- |
| Only build something if it replaces an existing app | This build must cover everything you use Macro for: contacts, pipeline and messaging with your assistant. |
| Contacts and pipeline in the same system | One set of organizations and people for leads and clients. No second contact list anywhere. |
| No HubSpot | Not used. |
| Newsletter and funnel (24 Nov) | Build them in, even though no email marketing tool is in use yet (your explicit choice). |
| CRM and portal belong together in one system | Same app, same sign-in, same database as the portal. No separate CRM app, no hub. |
| Assistant sees all activity, read-only | New "assistant" role: can read everything you can, cannot change records. **Assumption:** they can still send messages and comments, since messaging is the reason they're in the app. Tell me if not. |

---

## 3. What you get

### 3.1 Contacts and pipeline (replaces Macro's contacts and pipeline)

- **One list of organizations and people.** It's the portal's existing `organizations` and `people` tables. A record has a **lifecycle**: Lead, then Client (invited to the portal), then Past client. Leads never get portal access. Access only starts when you press "Invite", which the portal already controls (`invited_at`).
- **Pipeline board** with your Macro stages: To contact, Contacted, Meeting scheduled, In conversation, Proposal sent, Won, Nurture, Partner/referral. Each deal has a value estimate, a source (website form, referral, LinkedIn, event...), a next step and a follow-up date.
- **Won → client in one click.** Marking a deal Won opens the portal's existing Add client wizard with the details filled in.
- **Timeline per contact:** notes, calls, bookings, form messages, stage changes, and later portal activity. Built on the portal's existing activity log.
- **Contacts list (summary) and record (detail).** Clicking Contacts (or Clients) opens a row-level list of leads and clients with tabs (All, Leads, Clients, Past clients), search and filters (stage, source, follow-up, tag), plus CSV export. Clicking a row, a pipeline card or a Today item opens the record's detail page. (Added 24 Nov, already counted in Phase 1.)

### 3.2 Things Macro doesn't do today

- **Website contact form → lead.** A new message on your site creates or updates the contact and adds a deal in "To contact".
- **Cal.com bookings → timeline.** A booked call appears on the contact and moves the deal to "Meeting scheduled". Reschedules and cancellations show too.
- **Follow-ups and a "Today" list.** Deals with a follow-up due, overdue next steps, and today's calls. An optional morning email.

### 3.2a Sources, funnel and newsletter (added 24 Nov)

- **Every contact has a source**: Website form, Cal.com booking, LinkedIn or Instagram post (tracked link), Newsletter, Referral, Event, Added by hand.
- **Tracked links for social posts.** You create a link per post (for example `linkedin-post-accessibility`). Anyone who fills in the form or books a call through it is labeled with that post. LinkedIn and Instagram don't let small apps read your messages, so leads from direct messages are still added by hand with their source.
- **Funnel view.** Sources as rows, stages as columns (Subscribed, Lead, Meeting, Proposal, Won), counts you can click to see the people, and the lead-to-won rate per source. Plus one combined funnel for all sources.
- **Newsletter.** Opt-in sign-up on your website (with Turnstile spam check), subscribers become contacts with source Newsletter, send through Resend broadcasts, one-click unsubscribe and a consent record (date, form, wording). Opens and clicks feed the funnel. Resend's rules forbid cold outreach, so this is only for people who signed up.

### 3.3 Messaging between you and your assistant (replaces Macro messaging)

- **A team chat** (one shared conversation, with room for more topics later).
- **Comments on a contact or deal**, so talk about a lead stays with the lead.
- **@mentions** and unread counts.
- **Alerts:** an email (through Resend) when a message has been unread for about 10 minutes. Phone alerts work when the portal is added to the home screen (add-on, see 5.2).
- **How it updates:** the open chat checks for new messages every 10 to 20 seconds. That's simple and free. A live connection (Cloudflare Durable Objects) is possible later if it feels slow.
- **Honest note:** this will be simpler than Macro's messaging. No voice notes, no reactions at first, no desktop app. Test it for a week before you close Macro.

### 3.4 The assistant account

The matrix has three roles. The approver on a client project is a client with an approver flag, not a fourth role.

| Area | Owner | Assistant | Client |
| :---- | :---- | :---- | :---- |
| Sales and client work (contacts, deals, pipeline, projects, files, invoices) | Read and write | Read only (file downloads logged) | Own organization, portal screens only |
| Private notes (only the owner sees these) | Read and write | No access | No access |
| Team messages and comments | Read and write | Read and write | No access |
| Invites, access, settings, deletes | Full | No | No |
| Sign-in | Email code + authenticator | Email code + authenticator | Email code |

Three rules cover it. Anything not in the table is refused. The assistant can open everything but changes nothing except messages and comments. Clients never reach a team table.

- The assistant signs in with an email code **and** an authenticator app, like you, because they can see client data.
- Every file the assistant opens is logged, same as for clients.
- **Before they get access:** a confidentiality agreement with your assistant, if you don't have one yet. That's a Legal task, not a build task.
- If they ever need to do more than read (for example update a deal stage), it's a small change later: one permission per area.

### 3.5 What's left out (and why)

| Left out | Why |
| :---- | :---- |
| Texting, phone calls | Your buyers use email and Cal.com. US texting needs carrier registration. |
| Website/funnel builder, memberships, review widgets, app marketplace, native app | Not needed for your business (see version 1, section 2). |
| Email inbox inside the app | You said you don't need email in Macro. Keep using your normal mailbox. Optional add-on: an email log (5.2). |
| Docs | Not needed. Files for clients stay in the portal (R2) and Drive. |
| Testimonials, AI helpers, payments | Possible add-ons later, each with its own go-ahead. |
| Posting to social media from the app | Use the platforms directly; only tracked links come back here. |

---

## 4. How it fits into the portal (technical)

Same stack and rules as the portal: Vue 3 screens in `trts-client-portal-web`, Hono API on the Cloudflare Worker in `trts-client-portal-service`, Supabase (same project), Resend for email. The browser never talks to the database. Every new table gets row-level security and read/write/refuse tests for owner, assistant and client.

**New and changed tables** (names are proposals):

| Table | Change | Purpose |
| :---- | :---- | :---- |
| `organizations` | add `lifecycle` (lead, client, past_client), `source`, `tags` | One record for leads and clients |
| `people` | add `phone`, `title`, `linkedin`, `tags` (optional fields) | Contact details for leads |
| `staff` (replaces or extends `admins`) | role: owner or assistant | Two internal accounts with different rights |
| `deals` | new | organization, title, stage, value estimate, source, next step, follow-up date, won/lost date, lost reason |
| `deal_stage_history` | new, append-only | For "time in stage" and win rate |
| `tasks` | new | Follow-ups: title, due date, deal or contact, done |
| `timeline_entries` | new (or extend `activity_log`) | Notes, calls, bookings, form messages |
| `channels`, `messages`, `message_mentions`, `message_reads` | new | Team chat and comments on records |
| `sources`, `tracked_links` | new | Source list and per-post links with visit and lead counts |
| `subscribers`, `newsletter_sends`, `email_events` | new | Opt-in list with consent record, sends, opens and clicks (Resend webhooks) |
| `inbound_events` | new | Raw website-form and Cal.com webhook records, kept 30 days for troubleshooting |

**New endpoints:** `/api/crm/*` (contacts, deals, tasks, timeline), `/api/team/*` (messages), `/api/hooks/website-form` and `/api/hooks/calcom` (signed webhooks, rate-limited, with spam checks).

**Changes to the portal plan this needs** (to add to `docs/client-portal-plan.md` when the build starts):
- Section 12.7 (who can do what) is simplified to three columns: Owner, Assistant, Client (approver is a flag on the client). Replaces the current client team member / named approver / admin columns.
- Section 11.1: `admins` becomes `staff` with a role.
- Section 14 says "Live chat: not in plan". That means chat **with clients** and stays true. Team chat is internal only.

---

## 5. Build plan

Each phase: feature branch → PR into `uat` → you test on UAT → merge only after your OK → `uat` → `main` only after you approve (your git rules).

### 5.1 Phases

| Phase | What you get | Exit test (you approve) | Build hours | Your time |
| :---- | :---- | :---- | :---- | :---- |
| 0. Decisions | C1 to C5 answered, stages and fields confirmed, Macro export done | Plan approved | 1 to 2 | 2 to 4 h |
| 1. Contacts and pipeline | Lifecycle on organizations, deals, board and list, stage history, notes, tags, search, Won → Add client wizard | Lead added, moved through stages, won, invited as a client | 20 to 30 | 3 to 5 h |
| 2. Follow-ups and Today | Tasks, follow-up dates, Today page, optional morning email | Overdue follow-ups show up; morning email arrives | 8 to 12 | 1 to 2 h |
| 3. Inbound | Website form → lead, Cal.com webhook → timeline and stage | Test form and test booking land on the right contact | 8 to 12 | 2 to 3 h |
| 3a. Sources and funnel | Tracked links (link builder, tags carried through the website form and Cal.com), source on every contact, Funnel page | A test post link creates a lead with the right source; funnel counts match the pipeline | 12 to 18 | 1 to 2 h |
| 3b. Newsletter (optional, later: skipped for now by owner choice, 25 Nov) | Sign-up form on the website, consent record, subscriber list, write and send through Resend, unsubscribe, opens and clicks | You send a test newsletter to yourself and unsubscribe in one click | 10 to 15 | 2 to 3 h (incl. sign-up wording) |
| 4. Assistant role | Staff roles, assistant sign-in with authenticator, read-only rules, refused-change tests, download logging | Assistant can see everything and change nothing | 6 to 10 | 2 to 3 h |
| 5. Messaging | Team chat, comments on contacts and deals, @mentions, unread counts, email alert | You and your assistant use it for a week instead of Macro | 15 to 25 | 2 to 4 h (incl. the test week) |
| 6. Import and switch-over (one-time task at the end, 25 Nov) | Macro CSV import (contacts, companies, pipeline), duplicate check, spot-check list | Imported data matches Macro | 4 to 6 | 2 to 3 h |
| 7. Hardening | Backup and restore test, security tests, accessibility check, phone layout | All checks pass; you approve closing Macro | 6 to 10 | 1 to 2 h |
| **Total** | | | **90 to 140** | **18 to 31 h** |

### 5.2 Add-ons (each needs its own go-ahead)

| Add-on | Build hours |
| :---- | :---- |
| Phone alerts (portal as a home-screen app with push notifications) | 4 to 6 |
| Simple reports beyond the funnel (time to close, pipeline value over time) | 3 to 5 |
| Email log (BCC or forward emails to a log address, filed on the contact) | 10 to 15 |
| Testimonial requests with a permission record | 6 to 10 |
| AI helpers (draft a follow-up, summarize a contact before a call) | 8 to 12 |

### 5.3 Who does what

| Claude threads | You |
| :---- | :---- |
| Schema, access rules and tests, API, screens | Confirm stages, fields, tags and lead sources |
| PRs into `uat`, fixing review comments and checks | Run each migration in Supabase SQL Editor (as with the portal so far) |
| Webhook code for the website form and Cal.com | Add webhook secrets in Cloudflare; turn on the Cal.com webhook (or approve Claude doing it through the connector) |
| Macro import script and duplicate check | Export contacts, companies and pipeline from Macro as CSV |
| Assistant role and its tests | Invite your assistant; get the confidentiality agreement signed |
| Plan and checklist updates | Test each phase on UAT; decide when to close Macro |

---

## 6. Running cost

Checked 24 Nov 2026; recheck before launch.

| Item | Per month | Notes |
| :---- | :---- | :---- |
| Supabase | $0 extra | Same project as the portal. Pro ($25/mo) is already planned for portal launch: 8 GB database, 100 GB files, daily backups. CRM data is tiny next to that. |
| Cloudflare Workers, R2 | $0 | Free tiers. Polling for chat stays far below the free 100,000 requests a day. Workers Paid ($5/mo) only if you later want live chat connections or outgrow the free tier. |
| Resend | $0 to ~$40 (estimate) | Free: 3,000 emails a month covers alerts. Newsletter: Resend's marketing pricing wasn't on its pricing page when checked; a small list is usually free or cheap. Verify before Phase 3b. |
| Cal.com, domain, GitHub | $0 | Already have. |
| **Total** | **$0 to $5 a month**, up to ~$45 with a paid newsletter plan | Plus about 2 to 4 hours a month of upkeep after launch (estimate). |

**Compared with what you'd otherwise use:**

| Option | Cost | Replaces Macro? | Contacts + pipeline together? | Connected to the portal? |
| :---- | :---- | :---- | :---- | :---- |
| **Build (this plan)** | $0 to $5/mo + 65 to 105 build hours | Yes | Yes, and with clients too | Built in |
| Keep Macro Free | $0 ("Sent with Macro" footer on sent emails, small AI limit) | Is Macro | Yes | No, retype when a lead becomes a client |
| Macro Pro | $40 per person a month ($960/yr for two) | Is Macro | Yes | No |
| Twenty Pro | $9 per person a month ($216/yr for two) | No: no team chat | Yes | Needs a connector |
| GoHighLevel Starter | $97/mo ($970/yr) + usage | Mostly, but adds a lot you don't need | Yes | Needs a connector |

---

## 7. Risks

| Risk | How we handle it |
| :---- | :---- |
| Slows down the portal launch | Start after the first real client is live (C1). |
| Homemade chat feels worse than Macro's | One-week test (Phase 5) before closing Macro. Keep Macro until Phase 7 passes. |
| Assistant can see sensitive client data | Read-only role, authenticator sign-in, download log, confidentiality agreement. |
| Spam through the website form | Turnstile check (Cloudflare, free) and rate limits on the webhook. |
| More upkeep on one system | Same code base as the portal, so one set of updates and backups. |

---

## 8. Decisions for you

| # | Question | Recommended |
| :---- | :---- | :---- |
| C1 | Start after the portal's first real client is live, or sooner? | After |
| C2 | Can the assistant send messages and comments (everything else read-only)? | Yes |
| C3 | Pipeline stages: keep the Macro stages from 3.1? | Yes, adjust if you like |
| C4 | Morning "Today" email: on or off? | On, weekdays only |
| C5 | Which add-ons, if any, after the core? | Phone alerts first |
| C6 | Newsletter (optional, later): who writes the privacy and consent wording? | Draft by Claude (Marketing), check by Legal |

---

## 9. Sources (checked 24 Nov 2026)

- Supabase pricing: https://supabase.com/pricing
- Resend pricing: https://resend.com/pricing
- Macro pricing: https://macro.com/pricing
- Twenty pricing: https://twenty.com/pricing
- GoHighLevel pricing: https://www.gohighlevel.com/pricing
- Portal plan: `trts-client-portal-web/docs/client-portal-plan.md` (uat), sections 11, 12.7, 13, 14
