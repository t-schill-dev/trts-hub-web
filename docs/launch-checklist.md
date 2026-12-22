# Launch checklist (trts-hub)

For the owner, before uat is merged into main. Rewritten 22 December 2026. It replaces the 5 December version and the older database steps. Marks: YOU = needs your hands, CLAUDE = done in a thread after your go-ahead. Tick each box yourself.

**Where things stand:** production already runs from main (Workers trts-hub-service-prod and trts-hub-web-prod, hub. and portal. routes, Supabase trts-hub-production). The production database has migrations up to 0112; uat has up to 0118. Email stays on Google Workspace with the Gmail API (saige@tr-trainingsolutions.com). Check the production database by tables, not by its migration history list (older migrations were applied by hand).

## Steps in order


## A. Before merging (blockers)
- [ ] 1. **YOU or CLAUDE. SUPABASE_ANON_KEY on prod.** The uat code removed the prod key from wrangler.jsonc (it expects a Worker secret). Prod has no such secret (secrets present: CALCOM_WEBHOOK_SECRET, LEDGERLINE_API_TOKEN, R2 keys, RESEND_API_KEY, SUPABASE_SERVICE_KEY, TALLY_SIGNING_SECRET, TURNSTILE_SIGNIN_SECRET). If main is deployed as is, prod sign-in breaks. Fix: you set secret SUPABASE_ANON_KEY on trts-hub-service-prod (publishable key from Supabase), OR I put the public key back in the prod block in a PR to uat. The key is public, so the PR is simplest.
- [ ] 2. **YOU. Sign-in code length on prod Supabase.** uat now uses 8-digit codes. Check Authentication > Sign In / Providers > Email on trts-hub-production: code length must be 8 (the old steps said 6). Also confirm the SMTP password is the production Resend key, site URL is the portal address, and redirect URLs include hub. and portal.
- [ ] 3. **CLAUDE. Prod migrations 0113 to 0118** (then confirm tables and grants for service_role). Needs your go-ahead on a decision card. Files are in the service repo on uat and in /mnt/project-files/migrations/. Run them BEFORE the main deploy, because the new code calls these functions.
- [ ] 4. **CLAUDE. Merge draft service PR #185** into uat (pauses the real mailbox on uat; QA uses the personal test Gmail secrets from PR #183). Reason: uat and prod must not both read and send as the same mailbox. YOU must have the three GMAIL_OAUTH_* secrets on trts-hub-service-uat and refresh the test token every 7 days.
- [ ] 5. **YOU. Google trust for the prod Worker** (Google Cloud IAM > Workload Identity pool "workers" > provider "cloudflare"): add the prod Worker ID of trts-hub-service-prod, same as was done for uat. Domain-wide delegation scopes already include readonly, modify and send, no change.
- [ ] 6. **CLAUDE. Add GMAIL federated_credentials to env.prod** in wrangler.jsonc (same provider and service account, subject saige@tr-trainingsolutions.com, scopes gmail.modify and gmail.send), in a PR to uat. Note the binding needs wrangler 4.176 or newer.
- [ ] 7. **YOU. Other prod secrets to decide:** CONNECTOR_SECRET (Claude connector; uat has it, prod does not), ANTHROPIC_API_KEY (email AI wording help is off without it, on uat and prod), DOCUMENSO_WEBHOOK_SECRET (only if e-sign is used). Cal.com webhook on prod: confirm it points at the portal address.
- [ ] 8. **YOU. Books link on prod:** prod binding is LEDGERLINE = ledgerline-ai with LEDGERLINE_API_TOKEN (already set). Confirm the token is valid on the prod Books side and that service_role grants (hub-books-connection note) exist on the production Ledgerline database if different from the shared one.
- [ ] 9. **YOU. Backups:** nightly-backup.yml has no production job. Add a prod copy with secret SUPABASE_DB_URL_PROD (CLAUDE writes the file). Free Supabase has no automatic backups. Run a restore drill once.

## B. Go live
- [ ] 10. **CLAUDE. uat > main PR in the service repo, then the web repo** (one PR each; you approve after testing on uat; no feature PRs to main). Merge service first, web second. Strip any AI footer from the PR body. Main is not protected yet (needs public repo or paid plan), so nothing blocks an early merge; go slowly.
- [ ] 11. Cloudflare builds main to the prod Workers. Check the deploy finished for both and /api/health on hub. says prod.
- [ ] 12. **YOU. Prod test pass** (below), then tick docs/launch-checklist.md (web repo; it is stale, written 5 Dec).

## C. Prod test pass (keep email on, send nothing to real contacts)
- Sign in as owner (8-digit code + authenticator), recovery codes saved offline.
- Email page shows Connected to saige@; list loads; star, delete/restore work; send one test mail to yourself; lead check and templates open.
- Messages (unified), Today, Contacts, Pipeline, Funnel, Automations (all rules Off until reviewed), Books tab loads.
- Invite a test client, client sign-in, one step, one file upload (R2 prod bucket), then delete the client.
- Daily brief and job status: no failures (Settings > Jobs).

## D. After
- Switch uat back to a plain test role; keep QA Gmail 7-day token refresh as a standing to-do.
- Website forms to hub leads and Formspree retirement stay separate, per earlier decision.
- Macro import into prod DB when you choose (not part of this go-live).

## Standing checks
- [ ] Before any production deploy from main, confirm the production database has every migration in supabase/migrations.
- [ ] Restore drill done by hand on production; recovery codes for the owner saved offline.
- [ ] Decide D2 (how long to keep things after a project closes).
- [ ] You approve going live.
