# Hub UI library plan

Status: 6 December 2026. Built on feature/ui-revamp: shared Button (with optional icon), Progress, Input, Textarea and Select on Reka UI; every button, text field, text area and drop-down in the app uses them (guard tests enforce it); one 44px control size, one centre line for button rows, two radii (16 and 10), hover and press state, icons on key actions. Not built yet: dialog (the two pipeline pop-ups are non-modal panels with their own layout, so that swap is a careful separate step), toasts, tabs, tooltips, checkboxes and radios (still native), a spacing scale.
Repo: trts-client-portal-web, branch uat.

## What the audit found
- No UI library. Vue 3, Pinia, Vue Router, Zod only. 85 .vue files, 47 test files, axe-core already in dev tooling.
- Styling is not random. `tokens.css` holds one set of colours, type sizes and radii. `style.css` styles bare `button`, `input`, `select`, `textarea` and `table` globally. So most buttons already match.
- Where it drifts: buttons are picked by class names, with 14 or more variants (secondary 107 uses, secondary compact 26, link 15, danger compact 8, th-sort 7, caution 5, chip, main-button, fold-btn, reaction, send, step-toggle, link-button, small-link). `.main-button` and `.portal button` both set spacing. `portal.css` and `style.css` both define button rules.
- Counts: 125 inputs, 39 selects, 23 textareas, 19 tables, 2 native progress bars (ItemUpload, FilesPanel) plus a custom ImportProgress, only 1 modal (CrmPipelineView), 0 toasts, 0 tab widgets.
- Honest read: the visual base is sound. The unevenness is in a few hand-built widgets, and in behaviour (focus, keyboard, dialogs) that is easy to get wrong by hand.

## Recommendation
Reka UI (headless, accessible, Vue 3) plus our own thin wrapper components styled from `tokens.css`. Keep the navy sidebar, fonts and palette. Alternative: PrimeVue (faster, but needs heavy theming to avoid its own look). Not Vuetify or Element Plus.

## Proposed components (folder src/ui/)
1. BaseButton: variants primary, secondary, danger, caution, link; sizes normal and compact; one spacing rule. Replaces the class names above.
2. BaseProgress: used by uploads, import and the Getting started timeline.
3. BaseDialog: replaces the one hand-made modal and gives confirm dialogs for delete/archive.
4. BaseSelect, BaseTabs, BaseTooltip, BaseSwitch/Checkbox: only where a screen already needs them.
5. BaseToast: confirmations ("Saved", "Sent") that today are inline text.
6. Chip/Badge for the status pairs already in tokens.css.
Tables stay as native `<table>`; only a shared sortable header (th-sort) is added.

## Order of work (each step a feature branch PR into uat)
1. Spike (2-3 h): install Reka UI, build BaseButton + BaseProgress, swap on one screen, run axe and tests, screenshot before/after.
2. Buttons everywhere (4-6 h): mechanical swap of the class names, delete duplicate CSS.
3. Progress and dialog (3-4 h).
4. Form controls pass (5-8 h): shared field wrapper (label, hint, error) over the 125 inputs.
5. Toasts, tabs, tooltips as needed (3-5 h).
Estimate 17-26 h total. No migrations, no API change, no secrets. Needs owner approval of the spike look before steps 2-5.

## Risks
- Look must not change by accident: take screenshots per screen before and after (desktop and phone).
- Bundle size: Reka is tree-shaken; check with `vite build`.
- Existing tests that find buttons by class need updating.

## Owner decisions needed
1. Reka UI plus wrappers, or PrimeVue?
2. Start with the spike only, or approve steps 1-3 together?
3. Add this to the portal plan checklist (docs/client-portal-plan.md) via a docs-only PR to uat?
