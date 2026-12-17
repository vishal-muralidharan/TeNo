# TASK-053: Make the share modal follow the minimalist theme rules

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task INC-002 in `docs/audit/AUDIT_TASKS.md`. Batch 10. Start it with `/handoff Implement docs/audit/specs/TASK-053.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/share-modal-minimal-theme`
- Base: `master`

## Context

Audit task INC-002 (P3, Inconsistencies). ShareModal renders circular avatars, a rounded pill toggle, and lucide icons in every theme, and uses sentence-case text in titles.
Why it matters: The minimalist theme looks broken in the sharing flow and rule-enforcing review comments will recur.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section INC-002.

## Files you may touch

- `teno-web/src/components/ShareModal.jsx`
- `teno-web/src/utils/uiConfig.jsx`

## Steps

1. In ShareModal.jsx set the avatar borderRadius and the toggle borderRadius to 0 when !isModern, and render the avatar and toggle icons only when isModern.
2. Replace every icon-only control (the close X, the copy and check icons) with a bracketed text button in minimal: [close], [copy], [copied], using ui.share.closeBtn, copyLink and copied.
3. Change the tooltips "Disable sharing" and "Enable sharing" to strings from ui.share (add keys toggleOn and toggleOff to uiConfig.jsx for both modes, lowercase in minimal).
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(styles): apply the minimalist rules to the share modal".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/ShareModal.theme.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/ShareModal.theme.test.jsx`:
  - in minimal mode the modal contains no svg elements
  - in minimal mode the avatar and toggle have borderRadius 0
  - in modern mode the icons are rendered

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

Write `.agents/handoff/TASK-053.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
