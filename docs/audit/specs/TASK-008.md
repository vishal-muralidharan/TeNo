# TASK-008: Hide the share button on links, cart and reminders until their items can be shared

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-002 in `docs/audit/AUDIT_TASKS.md`. Batch 1. Start it with `/handoff Implement docs/audit/specs/TASK-008.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/hide-unsupported-sharing`
- Base: `master`

## Context

Audit task BUG-002 (P1, Correctness and Bugs). Share buttons on links, cart and reminders create a label document and open ShareModal, but items in those sections are always written to the private users/{uid}/...
Why it matters: An owner shares a reminders or cart label, a collaborator accepts the invite and sees nothing.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-002.

## Files you may touch

- `teno-web/src/lib/sharing.js`
- `teno-web/src/components/Reminders.jsx`
- `teno-web/src/components/LinkStorer.jsx`

## Steps

1. Create teno-web/src/lib/sharing.js exporting SHARING_SECTIONS = ["prompts"] and canShareSection(type) that returns SHARING_SECTIONS.includes(type).
2. In Reminders.jsx import canShareSection and render the per-section share button (the button that calls createOrGetLabel for reminders) only when canShareSection("reminders") is true.
3. In LinkStorer.jsx import canShareSection and render the per-section share button only when canShareSection(sectionType) is true, where sectionType is the label type already computed from collectionName in the label subscription effect (links or cart).
4. Do not change PromptsTab.jsx, ShareModal.jsx or db.js.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): show sharing only where items are shared".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/sharing.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/sharing.test.js`:
  - canShareSection("prompts") is true
  - canShareSection for links, cart and reminders is false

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

Write `.agents/handoff/TASK-008.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
