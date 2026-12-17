# TASK-014: Store invite tokens in an owner-only document and let joinLabel read it (backend half)

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-006 in `docs/audit/AUDIT_TASKS.md`. Batch 3. Start it with `/handoff Implement docs/audit/specs/TASK-014.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/invite-token-private-doc`
- Base: `master`

## Context

Audit task SEC-006 (P1, Security). The label document, including inviteToken, is readable by every member, so any viewer or editor can copy the token and invite others.
Why it matters: A viewer can add anyone as an editor, so the owner cannot limit who edits.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-006.

## Files you may touch

- `firestore.rules`
- `firestore.indexes.json`
- `teno-web/api/joinLabel.js`
- `teno-web/src/lib/db.js`

## Steps

1. In firestore.rules inside match /labels/{labelId} add match /private/{docId} with allow read, write: if isOwner(get(/databases/$(database)/documents/labels/$(labelId)).data.ownerId);
2. In firestore.indexes.json add a fieldOverrides entry for collectionGroup private, fieldPath token, with indexes ASCENDING at queryScope COLLECTION_GROUP.
3. In teno-web/src/lib/db.js add getInviteToken(labelId) and setInviteToken(labelId, token) that read and write the document labels/{labelId}/private/invite with the field token (setDoc, merge false). A null token deletes the document. Do not write undefined.
4. In teno-web/api/joinLabel.js first query db.collectionGroup("private").where("token", "==", inviteToken).limit(1); when found, the label is the parent of that document. When not found, fall back to the existing labels query on inviteToken. Keep the rest unchanged.
5. Run the acceptance checks.
6. Commit to the task branch with the message "feat(firebase): add an owner-only invite token document".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/firebase/rules.invite.test.js`
- `teno-web/tests/api/joinLabel.invite.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

## Test cases

Test cases for `teno-web/tests/firebase/rules.invite.test.js`:
  - owner can write and read labels/{id}/private/invite
  - editor and viewer members cannot read it
  - outsider cannot read it
Test cases for `teno-web/tests/api/joinLabel.invite.test.js`:
  - joins through a token stored in the private document
  - joins through a legacy inviteToken field when no private document matches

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

Write `.agents/handoff/TASK-014.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
