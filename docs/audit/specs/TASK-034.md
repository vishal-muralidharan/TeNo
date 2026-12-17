# TASK-034: Make account deletion remove all of the user's own data in pages and stop before deleting the Auth user if any step fails

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DATA-001 in `docs/audit/AUDIT_TASKS.md`. Batch 7. Start it with `/handoff Implement docs/audit/specs/TASK-034.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/delete-account-complete`
- Base: `master`

## Context

Audit task DATA-001 (P1, Data and Privacy). deleteQueryBatch reads one snapshot and commits one batch, so more than 500 documents make the commit throw.
Why it matters: A user who asks for deletion can end up with no account but with their saved links, settings, prompts and reminders still stored.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DATA-001.

## Files you may touch

- `teno-web/api/delete-account.js`

## Steps

1. In teno-web/api/delete-account.js add a helper deleteOwned(db, collectionName, uid, extraFilter) that loops: query db.collection(name).where("ownerId", "==", uid).limit(450), return when the snapshot is empty, otherwise delete the documents in one batch and repeat.
2. Replace deleteQueryBatch and the three try/catch blocks with a single try block: await db.recursiveDelete(db.collection("users").doc(userId)); then deleteOwned for links, cart_items, reminders and prompts; then delete labels where ownerId == userId and isShared == false with the same loop.
3. Do not catch errors per step. Let the outer catch return 500 { error: "Internal Server Error" } so that deleteUser is skipped on failure.
4. Call admin.auth().deleteUser(userId) only after every delete step finished.
5. Remove the commented design notes inside the old links block.
6. Run the acceptance checks.
7. Commit to the task branch with the message "fix(web): delete all user data before removing the auth user".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/delete-account.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/delete-account.test.js`:
  - 405 for non-POST and 401 without a Bearer token
  - calls recursiveDelete on the user document
  - deletes owned documents in more than one loop when a query returns 450 documents
  - returns 500 and does not call deleteUser when recursiveDelete rejects
  - calls deleteUser once on success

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

Write `.agents/handoff/TASK-034.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
