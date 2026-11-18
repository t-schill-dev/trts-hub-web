# Documenso (self-hosted) vs PandaDoc for the client portal

> **Source of truth:** this file in the trts-client-portal-web repo. It was moved from the Google Doc of the same name on 18 November 2026; the Google Doc is no longer updated. Change this file in the same pull request as the change it describes.

*Research and recommendation · November 13, 2026 · No code changed. Prices checked on the vendors' pages on this date (USD, before tax).*

## Contents

1. The short answer

2. Assumptions

3. Where Documenso would run

4. How the portal would use it, end to end

5. Same flow with PandaDoc

6. Feature gaps for a one-person eLearning business

7. Legal validity and the Adobe "green check"

8. Monthly cost at 5, 20 and 50 agreements

9. Setup and upkeep effort

10. Recommendation

11. What I could not verify

12. Sources

## 1. The short answer

Yes, self-hosted Documenso can technically replace PandaDoc for signing the Services Agreement, and it can do it inside the portal. But for a one-person business sending a few agreements a month, self-hosting is the most work for the smallest saving. It adds a server that holds signed contracts, which you would have to patch, back up and watch. And with the free certificate, Adobe Acrobat shows clients a "signature cannot be verified" warning.

| **Option** | **Monthly cost** | **Signing inside portal** | **Auto "Signed" status** | **Your upkeep** |
|---|---|---|---|---|
| A. PandaDoc Free, upload signed PDF (current plan) | $0 up to 5 a month | No (opens PandaDoc) | No (1 minute upload) | None |
| B. PandaDoc Business + webhooks | $49 (annual) or $65 | Not without the API plan | Yes | Low |
| C. Documenso Cloud Teams | $40 ($480 a year) | Yes (Vue component) | Yes | Low |
| D. Documenso self-hosted (small VPS) | About $15 + your time | Yes (Vue component) | Yes | 1 to 2 hours a month |

> **Recommendation**
>
> **Decision:** Keep the current plan (PandaDoc Free plus a 1-minute upload) while you send 5 or fewer agreements a month. When you want signing inside the portal, use Documenso Cloud (Teams, $40 a month), not self-hosting.
>
> **Why:** Cloud Teams gives the same in-portal signing and webhooks as self-hosting, with no server to run and a provider-managed certificate. Self-hosting saves about $25 a month, which one hour of upkeep cancels out.
>
> **How:** No change now. Add "in-portal signing" as a later phase, after your lawyer has OK'd the agreement wording for e-signing (already a condition in the portal plan).

## 2. Assumptions

I found no notes on how you use PandaDoc day to day, so this rests on the portal plan:

- You use PandaDoc Free only to sign the Services Agreement. Proposals are sent outside the portal and uploaded as PDFs; invoices are separate links. So PandaDoc's proposal, pricing-table and payment features are not in use today.
- Volume is low: about 1 to 5 agreements a month. The 20 and 50 rows in the cost table are there to show where the lines cross.
- Each agreement has 2 signers: the client's approver and you.
- All clients are in the US, so ESIGN and UETA are the laws that matter (not EU eIDAS).
If any of these is wrong (for example you send proposals with pricing tables from PandaDoc), the answer leans further toward keeping PandaDoc.

## 3. Where Documenso would run

Documenso cannot run on Cloudflare Workers, where the portal lives. It needs a long-running Node.js 24 server, a PostgreSQL 14+ database, an email (SMTP) account, file storage and a signing certificate. Documenso's own minimum is 1 CPU, 1 GB memory and 10 GB disk for testing, and 2+ CPUs, 2+ GB memory and 20+ GB disk for production.

What each piece would be:

| **Piece** | **Choice** | **Cost** |
|---|---|---|
| App + database | Docker Compose on one small server, at sign.traumaresponsive-trainingsolutions.com | See hosting table below |
| File storage | A new private Cloudflare R2 bucket (Documenso supports S3-compatible storage, R2 is named in its docs) | $0 within the 10 GB free tier |
| Email | Resend over SMTP, from noreply@mail.traumaresponsive-trainingsolutions.com | $0, but shares the free 3,000 a month / 100 a day with portal sign-in codes |
| Signing certificate | Self-signed .p12 file (free) or a trusted certificate (see section 7) | $0, or Enterprise license |
| Database | Its own Postgres on the same server. Not the portal's Supabase project, to keep the portal database separate and free-plan slots free | Included |

Hosting options for the server (monthly, US dollars):

| **Host** | **What you get** | **Monthly** | **Notes** |
|---|---|---|---|
| DigitalOcean droplet | 2 GB memory, 1 CPU; weekly backups +20% | $12 + $2.40 = about $15 | Simplest real server. US regions. You run everything. |
| Hetzner Cloud CX23 | 2 CPU, 4 GB memory, 40 GB | About €6 (about $7) | Cheapest, but this tier is EU-only and has often been sold out after recent price rises. |
| Railway | Pay per use; Hobby plan includes $5 usage | About $10 to $20 (estimate) | Documenso lists Railway as a one-click option. 1 GB memory running all month is about $10 at Railway's rate, plus Postgres. |
| Render | Standard web service (2 GB) + smallest Postgres | $25 + $6 = $31 | The $7 Starter (512 MB) is below Documenso's minimum. |
| Fly.io | 2 GB machine + Managed Postgres Basic | $12.70 + $38 = about $51 | Cheaper if you run Postgres yourself on a volume, but that is more upkeep. |
| Documenso Cloud (no server) | Hosted by Documenso | $0 / $25 / $40 | Free: 5 documents a month. Individual: $25, unlimited, API for personal use. Teams: $40, unlimited, embedded signing, API for automation. |

## 4. How the portal would use it, end to end

This is a realistic flow for the Services Agreement with the two test clients (Test Client Co and Second Test Co). It works the same with Documenso Cloud or self-hosted; only the address changes.

Once only, in Documenso:

1. Upload the Services Agreement PDF and make it a template with fields: client name, project fee, start date, client signature and date, your countersignature.
1. Create an API key and a webhook pointing to portal.traumaresponsive-trainingsolutions.com/api/webhooks/documenso, with a secret.
For each client:

1. In the admin console you click "Prepare agreement" on the client page (for example Test Client Co).
1. The API Worker calls Documenso's API to create an envelope from the template, fills in the fields from Supabase, and sets the client approver and you as signers. It saves the envelope ID and status "Waiting" in a new table, for example signature_requests (client, project, envelope ID, status, dates).
1. The portal sends its own "Your agreement is ready" email through Resend, so clients get one look and one sender. (Turning off Documenso's own invite email depends on an API option I could not confirm; if it stays on, the client gets one extra email.)
1. The client signs in with the email code. Getting started, step 3 shows "Ready to sign". The API checks the person belongs to that client and hands the page the signing token. Second Test Co never sees Test Client Co's token, which is part of the planned two-client separation test.
1. The Vue page shows Documenso's signing screen inside the portal with the official Vue embed component (it accepts a host address, so it works with a self-hosted server). After the client signs, you countersign.
1. Documenso posts a DOCUMENT_COMPLETED webhook to the API. The API checks the X-Documenso-Secret header with a constant-time comparison.
1. The API downloads the signed PDF and saves it in R2 under Signed documents (read-only for clients, downloads logged, 5-minute links, as already planned).
1. Step 3 shows "Signed", the event is logged, and the deposit invoice becomes the "Your next step" card.
Safety net: Documenso's docs do not say how often a failed webhook is retried, so a nightly job should ask Documenso for the status of anything still "Waiting".

## 5. Same flow with PandaDoc

- Today (Free): the step opens PandaDoc in a new tab. You download the signed PDF and upload it (about 1 minute). No setup.
- PandaDoc Business ($49 a month billed yearly, $65 monthly): includes webhooks, so the API can mark step 3 "Signed" and fetch the PDF automatically. You still create and send the document in PandaDoc yourself, which keeps it unlimited.
- If the portal itself creates the document (one click in the admin console) or shows signing inside the portal, PandaDoc needs API usage. On Starter and Business that uses Usage Credits, whose price is not published (PandaDoc says up to $5 a document if your order form has no price). The separate API Developer plan is $40 a month for 40 documents, then $4 each.
- PandaDoc Free now lists "limited API access" (5 documents a month, shared) but no webhooks, so it cannot update the portal by itself.

## 6. Feature gaps for a one-person eLearning business

| **Need** | **PandaDoc** | **Documenso** | **Matters to you?** |
|---|---|---|---|
| Proposals and quotes with a designed editor, pricing tables | Yes (pricing tables on Business) | No. You upload a finished PDF and place fields | Low today (proposals are uploaded PDFs) |
| Collect a payment when signing | Yes on Business | No (its "Stripe billing" module is for running a paid signing service, not collecting from clients) | Low (deposit invoice is a separate step) |
| Automatic reminders | Business only | Yes, reminders and expiry exist (webhook events for both) | Medium |
| Audit trail / certificate of completion | Yes, all plans | Yes, audit log in the signed PDF | High, both fine |
| Templates | 5 on Free and Starter, unlimited on Business | Yes | Low (one agreement template) |
| Signing inside the portal | Needs the API plan | Yes: Cloud Teams or self-hosted (free edition) | Nice to have |
| Your branding, no vendor logo | Business | White label is Platform plan ($250) or Enterprise | Low |
| Webhooks to the portal | Business | Cloud Teams and self-hosted | Needed for auto status |
| CRM integrations | Business | No | None today |
| Support | Vendor support | Cloud: vendor. Self-hosted: community only | Medium |

## 7. Legal validity and the Adobe "green check"

- **Both are legal in the US**
PandaDoc says it complies with ESIGN, UETA and SOC 2 and adds a tamper-evident certificate and audit trail to every signed document. Documenso lists ESIGN and UETA as "Compliant" in its docs. In both cases what makes an e-signature hold up is the process: the signer agrees to sign electronically, shows intent, the record is kept unchanged, and there is a log of who signed when. With self-hosting you become responsible for keeping that record safe and available for years (backups, access, no data loss).

- **The Adobe green check**
Documenso says a self-signed certificate is free to create, but Adobe Acrobat will not show a green check and recipients see a warning that the signature cannot be verified. Its self-hosted page lists an "AATL compliant certificate" (Adobe-trusted) as an Enterprise Edition feature, with tailored pricing. A warning does not make the agreement invalid, but for a trauma-responsive brand a scary warning on the first legal document is a poor first impression. PandaDoc and Documenso Cloud sign with the provider's certificate (whether each is on Adobe's trust list I could not confirm, see section 11).

- **License**
The free self-hosted edition is AGPL-3.0. Using it unchanged and calling its API from the portal does not require publishing the portal's code; only changes to Documenso itself must be shared. (Documenso's FAQ on this did not load, so this is my reading of the license page.)

## 8. Monthly cost at 5, 20 and 50 agreements

Monthly, in US dollars. "Yearly" means the per-month price when billed once a year.

| **Option** | **5 a month** | **20 a month** | **50 a month** | **What you get** |
|---|---|---|---|---|
| PandaDoc Free + manual upload | $0 | Not possible (5 a month cap) | Not possible | Signing link, manual upload |
| PandaDoc Starter + manual upload | $19 yearly / $35 monthly | $19 / $35 | $19 / $35 | Unlimited sending from PandaDoc, no webhooks |
| PandaDoc Business (webhooks, auto status) | $49 / $65 | $49 / $65 | $49 / $65 | Auto status; payments, reminders, pricing tables |
| PandaDoc API Developer (portal creates or embeds) | $40 | $40 | $40 + 10 x $4 = $80 | API documents; editor seat not confirmed |
| Documenso Cloud Free | $0 | Not possible | Not possible | 5 documents a month |
| Documenso Cloud Individual | $25 ($300 a year) | $25 | $25 | Unlimited, API for personal use, no embedding |
| Documenso Cloud Teams | $40 ($480 a year) | $40 | $40 | Unlimited, embedded signing, API, webhooks |
| Documenso self-hosted (DigitalOcean) | about $15 | about $15 | about $15 | Everything above, plus upkeep; self-signed certificate |
| Documenso self-hosted + Adobe-trusted certificate | $15 + Enterprise license | same | same | License price on request only |

Your time is the hidden cost. Self-hosting saves about $25 a month against Documenso Cloud Teams; 1 to 2 hours of upkeep a month at any reasonable rate costs more than that.

## 9. Setup and upkeep effort

| **Option** | **One-time setup** | **Ongoing** |
|---|---|---|
| PandaDoc Free / Starter (today) | None | About 1 minute per agreement to upload the PDF |
| PandaDoc Business + webhooks | About 6 to 10 build hours (webhook endpoint, PDF fetch, status table, nightly check) | Low |
| Documenso Cloud Teams, embedded | About 10 to 16 build hours (above plus the embedded signing page and token handling) | Low |
| Documenso self-hosted | The 10 to 16 build hours, plus about 6 to 10 hours of server setup: server, firewall (Documenso warns that blocking outbound access to internal addresses is your job), HTTPS, Docker, Postgres, R2, SMTP, certificate, backups and a restore test, uptime alert | 1 to 2 hours a month: updates, security patches, checking backups; more when something breaks. Signing is down whenever the server is. |

These hour ranges are my estimates, based on the portal's existing build pace and Documenso's setup docs.

## 10. Recommendation

> **Now (5 or fewer agreements a month)**
>
> **Decision:** Keep PandaDoc Free and the 1-minute upload, exactly as the portal plan says.
>
> **Why:** $0, no new system, Adobe-friendly certificate, nothing to maintain while the portal is still being built.

> **When you want signing inside the portal**
>
> **Decision:** Move to Documenso Cloud Teams ($40 a month or $480 a year) and build the flow in section 4.
>
> **Why:** Same in-portal signing and webhooks as self-hosting, no server, provider certificate, cheaper than PandaDoc Business plus API. Get your lawyer's OK on e-signing the agreement first.
>
> **How:** Plan it as a later phase after launch; the portal's "Signed documents" folder and step design already fit it.

> **Self-hosting Documenso**
>
> **Decision:** Not recommended now. Revisit only if you send well over 20 agreements a month and want full ownership of the data, or someone else maintains the server.
>
> **Why:** It is a second production system holding signed contracts, the free certificate triggers an Adobe warning, and the saving is about $25 a month.

Documenso does not replace PandaDoc as a proposal tool. If you ever want designed proposals with pricing tables and a "pay deposit" button, PandaDoc Business is the right tool and Documenso is not.

## 11. What I could not verify

- Whether PandaDoc's and Documenso Cloud's signing certificates are on Adobe's trust list (AATL), and the price of Documenso's Enterprise license.
- The price of PandaDoc Usage Credits, and whether the API Developer plan includes webhooks, embedded signing and an editor seat.
- Whether Documenso Cloud Individual ($25) includes webhooks.
- How often Documenso retries a failed webhook, and the exact API option for not sending Documenso's own emails.
- Documenso's FAQ answer on whether API use needs a commercial license (the answer did not load; section 7 gives my reading).
- PandaDoc's monthly-billing prices ($35 and $65) come from PandaDoc's own pricing guide as quoted by third-party reviews; the pricing page itself only shows $19 and $49 per seat.
- Railway cost is an estimate from its per-second rates; Hetzner availability changes often.

## 12. Sources

- [Documenso pricing](https://documenso.com/pricing)
- [Documenso self-hosted editions](https://documenso.com/self-hosted)
- [Documenso self-hosting docs](https://docs.documenso.com/docs/self-hosting)
- [Documenso requirements](https://docs.documenso.com/docs/self-hosting/getting-started/requirements)
- [Documenso signing certificate](https://docs.documenso.com/docs/self-hosting/configuration/signing-certificate)
- [Documenso licenses](https://docs.documenso.com/docs/policies/licenses)
- [Documenso Enterprise Edition](https://docs.documenso.com/docs/policies/enterprise-edition)
- [Documenso embedding](https://docs.documenso.com/docs/developers/embedding)
- [Documenso webhooks](https://docs.documenso.com/docs/developers/webhooks)
- [Documenso webhook verification](https://docs.documenso.com/docs/developers/webhooks/verification)
- [Documenso signature levels (ESIGN/UETA)](https://docs.documenso.com/docs/compliance/signature-levels)
- [PandaDoc pricing](https://www.pandadoc.com/pricing/)
- [PandaDoc API pricing](https://www.pandadoc.com/developer-api/pricing/)
- [PandaDoc API document pricing ($4 overage)](https://www.pandadoc.com/blog/api-document-pricing/)
- [PandaDoc e-signature legality](https://www.pandadoc.com/electronic-signature-software/)
- [DigitalOcean droplet pricing](https://www.digitalocean.com/pricing/droplets)
- [Railway pricing](https://railway.com/pricing)
- [Render pricing](https://render.com/pricing)
- [Fly.io pricing](https://fly.io/docs/about/pricing/)
- [Hetzner CX23 pricing (third party)](https://betterstack.com/community/guides/web-servers/hetzner-cloud-review/)
