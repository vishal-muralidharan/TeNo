# TASK-039: On account deletion, remove the user from other people's labels and handle shared labels they own

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DATA-002 in `docs/audit/AUDIT_TASKS.md`. Batch 8. Start it with `/handoff Implement docs/audit/specs/TASK-039.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/delete-account-memberships`
- Base: `master`

## Context

Audit task DATA-002 (P1, Data and Privacy). Labels the user owns that are shared (isShared true) are not deleted, and the uid, name and email stay in members.{uid} and memberUids of other owners' labels and on their items.
Why it matters: After deletion, collaborators still see the deleted user's name and email, and shared labels owned by the deleted user stay with no owner and no way to manage them.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DATA-002.

## Files you may touch

- `teno-web/api/_lib/labels.js`
- `teno-web/api/delete-account.js`
- `teno-web/api/removeMember.js`

## Steps

1. Create teno-web/api/_lib/labels.js exporting ITEM_COLLECTIONS = ["links", "cart_items", "reminders", "prompts"], CHUNK_SIZE = 450, async removeUidFromLabel(db, labelSnap, targetUid) and async deleteLabelWithItems(db, labelSnap). Move the arrayRemove loop and the chunked batch commit out of removeMember.js into removeUidFromLabel unchanged.
2. In removeMember.js import ITEM_COLLECTIONS, CHUNK_SIZE and removeUidFromLabel from ./_lib/labels.js and delete the local copies. Behaviour and responses must not change.
3. In delete-account.js, after the user data is deleted and before deleteUser, query db.collection("labels").where("memberUids", "array-contains", userId) in pages of 100. For each label owned by the user, call deleteLabelWithItems. For each other label call removeUidFromLabel.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): scrub shared label memberships on account deletion".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/api/delete-account.memberships.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/api/delete-account.memberships.test.js`:
  - a label owned by another user loses the uid from memberUids and members
  - items of that label lose the uid from memberUids
  - a shared label owned by the deleted user and its items are deleted
  - deleteUser runs after the scrub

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

Write `.agents/handoff/TASK-039.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
