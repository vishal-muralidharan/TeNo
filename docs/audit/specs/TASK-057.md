# TASK-057: Remove the db.js methods nobody calls

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ARCH-002 in `docs/audit/AUDIT_TASKS.md`. Batch 11. Start it with `/handoff Implement docs/audit/specs/TASK-057.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/db-remove-unused-methods`
- Base: `master`

## Context

Audit task ARCH-002 (P3, Architecture and Maintainability). About 20 methods in the 546-line data layer have no remaining caller after ARCH-001.
Why it matters: The data layer looks like it supports sharing for cart, reminders and links when it does not (see BUG-002).
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ARCH-002.

## Files you may touch

- `teno-web/src/lib/db.js`
- `teno-web/tests/lib/db.test.js`

## Steps

1. For each method name in the list below run git grep -n NAME -- teno-web/src teno-extension/src and delete the method from db.js when the only hit is its definition: subscribeSharedCartItems, addSharedCartItem, updateSharedCartItem, deleteSharedCartItem, subscribeSharedReminders, addSharedReminder, updateSharedReminder, deleteSharedReminder, subscribeSharedLabels, addSharedLabel, updateSharedLabel, batchDeleteSharedLabelAndLinks, batchDeleteSharedLabelAndPrompts, subscribeSharedLinks, addSharedLink, updateSharedLink, deleteSharedLink.
2. Remove the tests for the deleted methods from db.test.js, and any import that becomes unused in db.js.
3. Run the acceptance checks.
4. Commit to the task branch with the message "chore(web): remove unused data layer methods".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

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

Write `.agents/handoff/TASK-057.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
