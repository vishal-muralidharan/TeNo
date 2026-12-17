# TASK-029: Share the App helper functions that web and extension both copy

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task ARCH-004 in `docs/audit/AUDIT_TASKS.md`. Batch 6. Start it with `/handoff Implement docs/audit/specs/TASK-029.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/share-app-helpers`
- Base: `master`

## Context

Audit task ARCH-004 (P2, Inconsistencies). toTimestamp, sortLinks, sortCartItems, sortReminders, formatTimerMs and normalizeText exist twice, byte for byte.
Why it matters: A fix in one app (such as BUG-005) must be repeated by hand in the other and drifts.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section ARCH-004.

## Files you may touch

- `teno-web/src/lib/appHelpers.js`
- `teno-web/src/App.jsx`
- `teno-extension/src/App.jsx`

## Steps

1. Create teno-web/src/lib/appHelpers.js exporting normalizeText, toTimestamp, sortLinks, sortCartItems, sortReminders and formatTimerMs, copied unchanged from teno-web/src/App.jsx.
2. In teno-web/src/App.jsx delete those definitions and import them from ./lib/appHelpers.
3. In teno-extension/src/App.jsx delete the same definitions and import from ./lib/appHelpers.
4. Run the acceptance checks.
5. Commit to the task branch with the message "chore(web): share the app helper functions with the extension".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/appHelpers.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/appHelpers.test.js`:
  - toTimestamp handles Timestamp, number, ISO string and null
  - sortLinks puts favorites first then oldest first
  - formatTimerMs formats 3723450 as 01:02:03.45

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

Write `.agents/handoff/TASK-029.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
