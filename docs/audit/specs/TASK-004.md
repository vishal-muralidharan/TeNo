# TASK-004: Make kick and leave actually revoke label access by calling /api/removeMember

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-001 in `docs/audit/AUDIT_TASKS.md`. Batch 1. Start it with `/handoff Implement docs/audit/specs/TASK-004.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/share-modal-remove-member-api`
- Base: `master`

## Context

Audit task SEC-001 (P0, Security). ShareModal removes a member only by deleting members.{uid} from the label document.
Why it matters: A member the owner removes keeps read access to the label and to every item in it, including new items (new items copy label.memberUids).
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-001.

## Files you may touch

- `teno-web/src/api/labels.js`
- `teno-web/src/components/ShareModal.jsx`

## Steps

1. Create teno-web/src/api/labels.js. Export async function removeLabelMember(labelId, targetUid). It reads auth.currentUser from ../firebase, throws Error("No user is currently signed in.") when there is none, gets idToken with getIdToken(), and POSTs JSON {labelId, targetUid, idToken} to /api/removeMember with header Content-Type application/json.
2. In removeLabelMember, parse the response with response.json().catch(() => ({})). When response.ok is false, throw new Error(body.error || "Failed to remove member"). Otherwise return the parsed body.
3. In ShareModal.jsx import removeLabelMember from ../api/labels. In confirmRemove replace the dynamic import of deleteField and the dbApi.updateLabel call with await removeLabelMember(label.id, uid). Keep the isSelf onClose call.
4. In ShareModal.jsx add state removeError (string, default empty). Set it to err.message in the catch of confirmRemove and to empty when pendingRemove changes. Render it as a p element with role alert inside renderConfirmRemove, above the buttons.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(web): remove members through the removeMember API".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/components/ShareModal.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/components/ShareModal.test.jsx`:
  - owner kick posts labelId, targetUid and idToken to /api/removeMember
  - kick never calls dbApi.updateLabel with a members.* key
  - member leave closes the modal after a successful response
  - a 403 response shows its error text with role alert and keeps the modal open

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

Write `.agents/handoff/TASK-004.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
