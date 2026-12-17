# TASK-006: Make the data export include prompts, links in both schemas, settings and shared items

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DATA-003 in `docs/audit/AUDIT_TASKS.md`. Batch 1. Start it with `/handoff Implement docs/audit/specs/TASK-006.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/export-complete-data`
- Base: `master`

## Context

Audit task DATA-003 (P1, Data and Privacy). exportUserData returns profile, private cart items, reminders, owned labels and owned links only.
Why it matters: The DPDP and GDPR access right is not met, and the export of a user who has only old-schema links contains no links at all.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DATA-003.

## Files you may touch

- `teno-web/src/api/user.js`

## Steps

1. In teno-web/src/api/user.js extend the exportData object with saved_links, settings, prompts, shared_cart_items, shared_reminders and errors (array).
2. Read users/{uid}/saved_links and users/{uid}/settings with getDocs and store each document as {id, ...data}.
3. Read prompts, cart_items and reminders with where("memberUids", "array-contains", uid) and keep documents whose ownerId equals uid in prompts, and all documents in shared_cart_items and shared_reminders.
4. Change the labels query so it keeps every label the user belongs to and adds a field exportRole set to owner or member.
5. Wrap each source in its own try/catch that pushes {source, message} into errors and continues. Keep throwing "Failed to export user data." only when the profile read fails.
6. Run the acceptance checks.
7. Commit to the task branch with the message "fix(web): export every collection that holds user data".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/user.export.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/user.export.test.js`:
  - export contains saved_links, settings and prompts
  - one failing source adds an errors entry and the rest is returned
  - a profile read failure throws Failed to export user data.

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

Write `.agents/handoff/TASK-006.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
