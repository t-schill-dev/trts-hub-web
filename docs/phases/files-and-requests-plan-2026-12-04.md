# Getting started, Requests and Files: plan (4 December 2026)

Status: proposal for the owner's approval. Nothing here is built. No migration is applied without the owner's go-ahead.

## Why

On UAT the "Upload your documents" step read "Waiting on Saige" and said Saige would list documents. Quick fix: web PR 105 (the step is the client's, with an Upload button on the step). The owner then described a cleaner model, which this plan sets out.

## The model (owner, 4 December 2026)

1. **Getting started is read only.** It shows each step, who is responsible (the client, Saige, or the named approver) and its status. It does not hold buttons that do the work, except a link to where the work happens.
2. **Requests are real requests the owner sends from the admin portal**, like tasks. Examples: pay the deposit invoice, upload these documents. Each one has an owner-written title and note, an optional due date, a status (Open, Done, Cancelled) and, for documents, "who must act" (client). The owner can send several at once, and both can exist at the same time.
3. **Every file step points to the Files tab.** A request for documents opens Files. Uploads made there can be matched to the request.
4. **Files becomes one list, like Contacts.** Every file in one table with a label saying who uploaded it. The three folders stop being separate sections and become a column or filter.
5. **Delete rule:** everyone can delete their own files. The owner can read and delete all files.

## Screens

- **Client, Getting started:** read only list in the three existing groups. Each row: title, who is responsible (a label), status word, and "Go to Requests" or "Go to Files" where it applies. No upload buttons here (this removes the Upload button added in PR 105 once Requests ships).
- **Client, Requests:** open requests first, done below. A document request shows "Upload in Files" and the count of files received against it. An invoice request shows the invoice link and a Paid status the owner sets.
- **Client, Files:** one table. Columns: Name, Uploaded by (You, Saige, or a teammate's name), Date, Size, Remove (only on files the person uploaded). Upload button above the table. Signed documents are labelled and stay read only for clients.
- **Admin, client record:** a "Send request" form (kind, title, note, due date), a list of the client's requests with status, and the same Files table with Remove on every row.
- **Admin, Today:** open client requests feed the existing "waiting on the client" lines.

## What changes behind the screens

- **New table `requests`** (migration, needs approval): organization, project, kind (documents, invoice, other), title, note, due date, status, who it is for, created by, closed at, optional link to an onboarding step. Plus `request_documents` (or a request id on `documents`) so uploads can count against a request.
- **Step state:** the "Upload your documents" and "Pay the deposit" steps take their state from their request, so they stop reading "Waiting on Saige" at the source (the API then reports the right state, not only the screen workaround in PR 105).
- **Files API:** list already returns the uploader; add the uploader label and a rule check so a client can remove only their own file and the owner any file. Today a client can remove anything in "From you"; the new rule is per uploader, so a teammate cannot remove another teammate's file.
- **Assistant:** read only, as today. Needs the owner's confirmation (see questions).
- **Audit:** every request sent, closed or cancelled, and every removal, is logged like other admin actions.

## Name clash to settle

Plan section 11.4 uses "Requests" for change requests the client submits to the owner. In this model Requests are what the owner asks of the client. Recommendation: Requests tab = asks from Saige to the client. A client who wants something changed uses Messages for now; a separate "Change requests" list stays later in Phase 5.

## Order and estimate

| Step | Hours | Migration |
| :--- | :---- | :-------- |
| 1. Files as one list, uploaded-by label, new delete rule | 5 to 8 | No, unless the uploader label needs a column |
| 2. Requests: table, API, admin "Send request", client Requests screen | 14 to 20 | Yes, owner approves first |
| 3. Getting started read only, step state from requests, remove the step upload button | 3 to 5 | No |
| 4. Tests, accessibility, phone layout, UAT pass | 3 to 4 | No |

Total about 25 to 37 hours. Step 1 can ship alone. Steps 2 and 3 ship together.

## Questions for the owner

1. Is the assistant read only on Files and Requests, or can the assistant also send requests?
2. Do signed documents stay protected from removal by clients (recommended: yes)?
3. Should removing a file that counts against a request set the request back to Open?
4. Is "Requests = asks from Saige" the right name, with client change requests handled in Messages for now?
5. Should a client get an email when a new request is sent (recommended: yes, using the existing sign-in mail setup)?

## Exit test

- The owner sends a documents request and an invoice request to a test client; both show on Requests and Today.
- The client uploads in Files; the request counts it; the owner sees who uploaded it.
- A client can remove their own file and not another person's; the owner can remove any file; signed documents stay.
- Getting started shows no step as "Waiting on Saige" that is the client's job.
- Automated accessibility check passes on Getting started, Requests and Files, on a phone and a desktop width.
