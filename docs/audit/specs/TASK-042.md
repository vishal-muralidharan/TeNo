# TASK-042: Validate item field types and sizes in the Firestore rules

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DB-001 in `docs/audit/AUDIT_TASKS.md`. Batch 8. Start it with `/handoff Implement docs/audit/specs/TASK-042.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/rules-field-validation`
- Base: `master`

## Context

Audit task DB-001 (P2, Database). Rules check ownership and membership but never the shape of the data.
Why it matters: A member can store megabytes in one field (a document is limited to 1 MiB) or a javascript: URL (see SEC-007), breaking the list for every other member.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DB-001.

## Files you may touch

- `firestore.rules`

## Steps

1. In firestore.rules add function validString(data, field, max) returning !(field in data) || (data[field] is string && data[field].size() <= max), and function validHttpUrl(data, field) returning !(field in data) || data[field] == "" || (data[field] is string && data[field].size() <= 2048 && data[field].matches("^https?://.+")).
2. Add function validLink(data) combining validHttpUrl for url and altUrl, validString for nickname (200), description (1000) and label (100).
3. Add function validPrompt(data) with validString for title (200), content (100000) and label (100), and (!("versions" in data) || (data.versions is list && data.versions.size() <= 200)).
4. In match /links/{linkId} require validLink(request.resource.data) on create and update. In match /prompts/{promptId} require validPrompt(request.resource.data) on create and update.
5. Leave cart_items and reminders unchanged in this task.
6. Run the acceptance checks.
7. Commit to the task branch with the message "feat(firebase): validate item fields in the rules".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/firebase/rules.validation.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

## Test cases

Test cases for `teno-web/tests/firebase/rules.validation.test.js`:
  - link with url javascript:alert(1) is denied on create and update
  - link with a 201 character nickname is denied
  - link with a normal https url is allowed
  - prompt with 100001 characters of content is denied
  - prompt with 201 versions is denied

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

Write `.agents/handoff/TASK-042.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
