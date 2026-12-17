# TASK-005: Stop the users/{userId} wildcard from overriding the protected-field and delete guards

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-003 in `docs/audit/AUDIT_TASKS.md`. Batch 1. Start it with `/handoff Implement docs/audit/specs/TASK-005.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/users-rules-wildcard`
- Base: `master`

## Context

Audit task SEC-003 (P1, Security). Inside match /users/{userId}, the nested match /{document=**} also matches the user document itself (rules version 2 recursive wildcards match zero or more segments).
Why it matters: Any signed-in user can write subscription, isAdmin, words_left, words_used or max_words on their own profile and can delete their own profile document.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-003.

## Files you may touch

- `firestore.rules`

## Steps

1. In firestore.rules add a function protectedUserFields() above the USER PROFILE section that returns ["subscription", "isAdmin", "words_left", "words_used", "max_words"].
2. In match /users/{userId} change allow read, create to two rules: allow read: if isOwner(userId); and allow create: if isOwner(userId) && !request.resource.data.keys().hasAny(protectedUserFields());
3. In the allow update rule replace the inline list with hasAny(protectedUserFields()).
4. Replace match /{document=**} inside users/{userId} with match /{subcollection}/{document=**}. Keep its allow read, write: if isOwner(userId) body and update the comment to say it covers subcollections only.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(firebase): scope the users wildcard rule to subcollections".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/firebase/rules.users.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

## Test cases

Test cases for `teno-web/tests/firebase/rules.users.test.js`:
  - create users/{uid} with isAdmin true is denied, and with subscription, words_left, words_used, max_words each
  - update of each protected field is denied
  - delete of users/{uid} is denied
  - update of preferences and name is allowed
  - read and write of users/{uid}/settings/ui, cart_items/x, reminders/x and saved_links/x is allowed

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

Write `.agents/handoff/TASK-005.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
