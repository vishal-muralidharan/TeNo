# TASK-025: Remove the extension migrateExistingData that queries whole root collections at every login

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-009 in `docs/audit/AUDIT_TASKS.md`. Batch 5. Start it with `/handoff Implement docs/audit/specs/TASK-025.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/extension-remove-legacy-migration`
- Base: `master`

## Context

Audit task BUG-009 (P2, Correctness and Bugs). On every sign-in the extension reads the entire root saved_links, cart_items and reminders collections without a filter.
Why it matters: One failed round trip per collection per login, console noise, and the sync code reads like a data migration that never worked.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-009.

## Files you may touch

- `teno-extension/src/App.jsx`

## Steps

1. In teno-extension/src/App.jsx delete the migrateExistingData function.
2. Delete the if (currentUser) { migrateExistingData(currentUser.uid) } block in the auth effect.
3. Remove from the firebase/firestore import line every name that is no longer used in the file.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(extension): remove the legacy migration at login".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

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

Write `.agents/handoff/TASK-025.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
