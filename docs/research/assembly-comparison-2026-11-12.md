> Research record, moved from Drive on 18 November 2026. Its outcomes are requirements R38 and R39 in [`docs/client-portal-plan.md`](../client-portal-plan.md).

# Assembly client portal vs. TRTS portal plan (research, 12 Nov 2026)

"Assembly" = assembly.com, a hosted client portal + CRM + AI app builder for service firms. Research from Assembly's own pages and one third-party review list. I did not sign up or test the product.

## Pricing (assembly.com/pricing)
| Plan | Price | Clients (active contacts) | Notable |
|---|---|---|---|
| Free | $0 | 5 | 1 team user, 3 apps |
| Starter | $29/mo yearly, $49 monthly (confirmed in pricing FAQ) | 50 | |
| Professional | about $99/mo yearly (G2 listing; pricing page shows animated digits, not exact) | 500 | Custom domain, remove Assembly badge, API, automations |
| Advanced | about $399/mo yearly (third-party list; not exact) | Unlimited | Audit log, enforced MFA, HIPAA BAA, client access permissions |
| Enterprise | from about $2,000/mo | Unlimited | |
Payment processing fees extra if you charge clients through Assembly.

## Feature comparison
| Feature | Assembly | Our plan |
|---|---|---|
| Client sign-in | Magic links or Google | 6-digit email code (chosen because corporate email scanners use up magic links) |
| Onboarding | Templates, onboarding wizards, tasks | Typed steps, one next step at a time (planned, Phase 3) |
| E-signature | Built-in Contracts app, PDF templates, audit trail (who, when, where), on every plan | PandaDoc Free, you upload signed PDF; in-portal signing parked until a lawyer OKs it |
| Approvals | Approval workflows via apps/templates | Named approver, Approve / Request changes per round, frozen rounds, change requests (planned) |
| Files and uploads | File sharing, file requests | R2 files, three folders, upload-request steps (planned, Phase 4) |
| Comments | Messaging, team inbox | One thread per deliverable round + one project thread (planned) |
| Admin console | CRM, custom fields, internal notes | All-clients list, client page, private notes (Phase 2 built) |
| Audit log | Advanced plan only (~$399/mo) | Append-only activity and sign-in log (built in Phase 2) |
| Admin MFA | Enforced MFA on Advanced only | Admin authenticator code (built) |
| Custom domain / no badge | Professional (~$99/mo) | portal.traumaresponsive-trainingsolutions.com (live) |
| Payments | Built in | Invoice link + status only |
| CRM, AI assistant, app builder | Yes | No |
| Contacts | Many per company; one contact can belong to several companies | Many per client; one email = one client |
| Cost | ~$99/mo for our must-haves, ~$399/mo for audit log + MFA | $0 now, ~$25/mo with Supabase Pro |

Earlier finding already in our plan (LaunchBay's 7-portal test): Assembly showed stages out of order and internal tasks with "Mark as done" to the client.

## Gaps
Worth adding:
1. Export a signed-off record: download one client's approvals and activity log (PDF or CSV) as proof of who approved what and when. Assembly sells this as a contract audit trail.
2. A client-facing "What you've approved" list (read-only history of approvals and change requests), so clients can find past decisions without searching rounds.

Skip (already in "Not in this plan" or wrong fit): payments in portal, CRM, Google sign-in, AI app builder, in-portal forms (intake stays in Tally), live chat.

## Sources
- https://assembly.com/pricing
- https://assembly.com/
- https://assembly.com/esignature
- https://assembly.com/solutions/startups-client-portal (plan limits, "all core features on every plan", HIPAA/MFA on Advanced)
- https://www.g2.com/products/assemblysoftware/reviews (Starter $29, Professional $99)
- https://assembly.com/blog/best-client-portal-software (Assembly's own list; its prices differ from the pricing page)
- https://www.zite.com/blog/client-management-portal (user review quote about magic-link confusion)

## Not verified
- Exact Professional and Advanced prices (pricing page renders animated digits).
- How Assembly's audit log and approvals behave in practice (no hands-on test).

## Update 12 Nov: payments and signing, how Assembly does it and our effort

Owner approved the two gaps; added to the plan as R38 (approval record export) and R39 ("What you've approved"), Phase 5, +6 to 9 hours.

### How Assembly does it
- Payments: Billing app with invoices, subscriptions and a store, paid in the portal. Fees 2.9% + $0.30 per card, 1% per ACH capped at $10, plus a 0.3% to 0.5% platform fee by plan (Assembly's own blog: https://assembly.com/blog/invoicing-software-for-freelancers). Processor not named there; I believe it is Stripe but did not verify.
- Signing: Contracts app. Upload a PDF, add your fields, client fields and autofill fields; client signs in the portal or from email; audit trail of who, when and where; signed copy stays in the portal (https://assembly.com/esignature).

### Payments options for us
| Option | What it is | Build hours | Cost |
|---|---|---|---|
| A. Stripe-hosted invoice link (closest to today) | You create invoices in Stripe; portal shows the link; a Stripe webhook marks it Paid automatically | 4 to 6 | Stripe fees only (Stripe Invoicing may add a small per-invoice fee; check before choosing) |
| B. "Pay now" in the portal (recommended if you want payments) | Pay button on each invoice opens Stripe Checkout (Stripe's own page, card or bank/ACH); webhook marks Paid, logs it, emails you; receipt link stays in the portal | 10 to 14 | Card 2.9% + $0.30; ACH 0.8% capped at $5 (https://stripe.com/pricing). No monthly fee |
Card data never touches our servers in either option (Stripe hosts the payment page). Example: a $5,000 deposit costs about $145 by card or $5 by ACH; Assembly would charge about $50 by ACH plus its platform fee.

### Signing options for us
| Option | What it is | Build hours | Cost |
|---|---|---|---|
| A. Keep PandaDoc Free (current plan) | Link out to PandaDoc, you upload the signed PDF | 0 | $0, 5 documents a month |
| B. Embedded signing with a signing service (recommended if you want it) | Client signs inside the portal through BoldSign's API; a webhook saves the signed PDF and its audit certificate into Signed documents and marks the step done | 14 to 20 | BoldSign Enterprise API $30/mo incl. 40 envelopes, then $0.75 each (https://boldsign.com/electronic-signature-pricing/). Documenso Teams ~$40/mo is an open-source alternative |
| C. Build our own signing like Assembly | Our own signature capture, consent, document hash and audit certificate | 30 to 45 plus lawyer review | $0 in fees, but we carry the legal risk |
Option B lets the signing service handle the e-signature law mechanics (consent, audit trail), which mostly resolves the "lawyer's OK" concern in section 14; a lawyer should still review the agreement itself.

### Not verified
- Whether Assembly's payments run on Stripe.
- Stripe Invoicing's current per-invoice fee.
- BoldSign/Documenso prices are from their pages and third-party lists as of today; recheck before buying.

### Update 12 Nov (owner): how payments work today
Owner sends an invoice with ACH details, either as a document or through Mercury. So Stripe is not needed. Revised options:
- A. Invoice PDF with ACH details uploaded to the portal (already planned, R21): you mark it Paid. 0 extra hours.
- B. Mercury invoice: paste Mercury's invoice/pay link into the portal invoice row (the planned "link" field), you mark Paid. 0 to 1 hour.
- C. Automatic "Paid" from Mercury (API or webhook matching the incoming payment): possible only if Mercury's API exposes invoices or incoming transactions for this; not verified. Roughly 6 to 10 hours if it does. Not recommended at current volume.
Plus: bank details shown only inside the signed-in portal, with a fixed line "Our bank details never change by email" (protects clients against fake-invoice email scams). Under 1 hour, fits Phase 6.
Not verified: Mercury's current invoicing fees for card payments and whether its API covers invoices.
