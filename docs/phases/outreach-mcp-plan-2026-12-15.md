# Hub connector for Claude (MCP): plan, 15 December 2026

Goal: in a Claude chat, say "do today's outreach". Claude reads the approved leads from the hub, saves the Gmail drafts with the Gmail connector, and reports back to the hub itself. No copying and pasting. The paste-back report (migration 0096) is the fallback and the same report format is reused.

## How it works
1. The owner adds the hub as a custom connector in claude.ai (Settings, Connectors), as was done for Cal.com.
2. Claude opens a sign-in page on the hub. Only the owner can approve it (email code plus authenticator, as for the hub).
3. Claude gets a few tools. It cannot read or change anything else in the hub.

## Tools (first version, outreach only)
- `list_outreach_leads`: the leads reserved for Claude today (name, contact, email, why it fits), the opt-out line, and the tone rules. Read only.
- `report_outreach_status`: the same report as the paste box (drafted, sent, replied, opted_out, bounced, skipped, with a short note).
- No tool sends email, edits contacts, or reads other records.

## Safety rules
- A report from Claude does not change the hub straight away. It lands in a "Waiting for your OK" list on Today with a preview, like the paste box. The owner presses Apply. Reason: reply text is untrusted, and one bad email must not be able to mark a contact do-not-contact.
- Every tool call is checked as the owner, is logged, and is limited per day.
- The connector can be switched off in the hub (one switch) and revoked in claude.ai.

## Build
- A second small Cloudflare Worker (`trts-hub-mcp`) in the service repo. It uses Cloudflare's OAuth provider library for the sign-in handshake and a KV namespace for tokens, and reaches the hub API through a service binding.
- Migration 0097: one table `outreach_pending_reports` (the waiting list) and functions to add, list and apply them. Applying reuses `admin_outreach_report`.
- Web: "Waiting for your OK" card on Today, and a connector switch.
- Tests: tool calls, a refused sign-in, a report that waits, and one that applies.
- Owner steps: create the KV namespace and deploy the Worker (or allow me to through the Cloudflare connector), then add the connector URL in claude.ai.

## Estimate
About one to two days of build plus the owner steps. No monthly cost beyond Cloudflare's included Worker and KV use.

## Open decisions
1. A separate Worker (recommended) or put the connector inside the hub API Worker. Separate keeps the hub's sign-in code untouched.
2. Reports wait for the owner's OK (recommended) or apply at once.
