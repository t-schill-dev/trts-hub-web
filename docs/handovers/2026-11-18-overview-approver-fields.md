# Handover to trts-client-portal-service: approver fields on GET /me/overview

18 November 2026 · from trts-client-portal-web, branch `feature/home-critique-fixes` · status: **open**

## Why

The Home critique (`.impeccable/critique/`, 18 November) found that a client person who is **not** the named
approver could see "Your next step: Sign the Services Agreement" with an active button, and the agreement and
deposit listed under "Waiting on you". That is a step they cannot do, and the kind of pressure the portal promises
to avoid (plan section 6.2, PRODUCT.md principle 3).

The overview has no way to say a step is for the approver. `clientStep` (GET /me/steps) has `forYou`;
`overviewResponse.nextStep` and `stepRef` do not.

## What the web app does today (stopgap, already built)

Home calls GET /me/steps next to GET /me/overview and matches step ids:

- `nextStep` whose step has `forYou: false`: the card says the step is for the named approver, with a link to
  Getting started instead of the button.
- `waitingOnYou` items with `forYou: false` move under "Waiting on your approver" (only when
  `project.isApprover` is false).
- `waitingOnOwner` items use the step's `type` and `linkSlot` to say what the owner is doing
  ("Confirming your deposit payment") instead of the client-facing title.

It works, but it costs a second request on every Home load and duplicates a rule the API owns.

## Asked of the API (contract change in `src/contract`)

1. **`nextStep.forYou: boolean`**, same meaning as `clientStep.forYou`.
   Better still: when the open step is not for this person, return the next step that **is** for them, and add
   `approverStep` (same shape, or null) for the one waiting on the approver. Pick one and say which.
2. **`stepRef` gets `forYou: boolean`, `type` and `linkSlot`**, so `waitingOnYou` / `waitingOnOwner` can be shown
   correctly without GET /me/steps. Alternatively split `waitingOnYou` into `waitingOnYou` (this person) and
   `waitingOnApprover`.
3. **Leave `nextStep` out of `waitingOnYou`** (Home currently filters it out by id).
4. Optional: **`project.approverFirstName: string | null`**, so Home can say "Waiting on Dana (approver)" as
   DESIGN.md section 5.2 shows. Only if showing a teammate's first name to the client team is acceptable.

All four keep the rules from the plan: deny by default, the API decides from the session who the person is,
no organization or project id from the browser.

## Tests to add in the service

- Overview for an approver and for a non-approver on the same project, with the agreement open: `forYou` true
  and false respectively; the non-approver's `waitingOnYou` has no approver-only step.
- `nextStep` never appears in `waitingOnYou`.
- Empty project (no steps) and finished onboarding still return valid shapes.

## Then, in the web repo

1. `npm run sync-contract` and commit the new copy.
2. In `src/views/HomeView.vue`, read `forYou` (and the new fields) from the overview and remove the
   GET /me/steps call and the `stepById` lookup. Tests in `src/test/clientScreens.test.ts`
   ("does not ask a teammate to do the approver's step", "says what the owner is doing…") should pass unchanged
   once the mocks carry the new fields.
3. Mark this handover done and add a line to the plan's build progress checklist.
