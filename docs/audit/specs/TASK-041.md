# TASK-041: Give the modals dialog semantics, Escape to close and focus handling

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task UX-002 in `docs/audit/AUDIT_TASKS.md`. Batch 8. Start it with `/handoff Implement docs/audit/specs/TASK-041.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/modal-a11y`
- Base: `master`

## Context

Audit task UX-002 (P2, Frontend, UX, and Accessibility). ShareModal, ConfirmModal and TermsAgreementModal have no role dialog, no aria-modal, no accessible name, no Escape handling and do not move or restore focus.
Why it matters: Keyboard and screen reader users cannot use or leave the dialogs reliably.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section UX-002.

## Files you may touch

- `teno-web/src/lib/useDialog.js`
- `teno-web/src/components/ShareModal.jsx`
- `teno-web/src/components/ConfirmModal.jsx`
- `teno-web/src/components/TermsAgreementModal.jsx`

## Steps

1. Create teno-web/src/lib/useDialog.js exporting useDialog(ref, { onClose, closeOnEscape = true }). On mount it saves document.activeElement, focuses ref.current (tabIndex -1), adds a keydown listener for Escape when closeOnEscape and onClose exist, and on cleanup restores focus to the saved element.
2. In each modal add a ref on the dialog container, role="dialog", aria-modal="true", aria-labelledby pointing at the heading id, and call useDialog (closeOnEscape false in TermsAgreementModal).
3. Run the acceptance checks.
4. Commit to the task branch with the message "fix(web): add dialog semantics and keyboard handling to the modals".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/modalA11y.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/modalA11y.test.jsx`:
  - each modal has role dialog and an accessible name
  - Escape calls onClose for ShareModal and ConfirmModal but not for TermsAgreementModal
  - focus returns to the opener on unmount

## Stop conditions

Stop at once, set Status to blocked, and write the report if any of these happens:

- A step needs a file that is not in the allowlist.
- A test already written cannot pass without editing it.
- A check fails after 1 fix attempt.
- A step is unclear or the code does not match the spec.

## Do not

- Do not redesign, refactor, rename or improve anything beyond the steps.
- Do not edit the tests, the spec, or any file outside the allowlist.
- Do not push, open a pull request, or merge.
- Do not read, print or commit a `.env` file, a key or a token.

## Report

Write `.agents/handoff/TASK-041.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
