# TASK-009: Lock down the legacy shared_labels and shared_links rules

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task SEC-004 in `docs/audit/AUDIT_TASKS.md`. Batch 2. Start it with `/handoff Implement docs/audit/specs/TASK-009.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/legacy-shared-rules`
- Base: `master`

## Context

Audit task SEC-004 (P1, Security). The legacy rules let any member (including a viewer) rewrite memberUids, delete the label, and update or delete links.
Why it matters: If any legacy shared_labels or shared_links documents still exist in production, any member can add a stranger to them, wipe the label or its links, or destroy the owner data.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section SEC-004.

## Files you may touch

- `firestore.rules`

## Steps

1. In match /shared_labels/{labelId}: change allow read, delete to allow read: if isMember(resource.data); and add allow delete: if isOwner(resource.data.ownerId);
2. In the shared_labels allow update rule replace isMember(resource.data) with isOwner(resource.data.ownerId) and add the condition request.resource.data.get("memberUids", []) == resource.data.get("memberUids", []). Keep the ownerId and ownerOnlyLabelFields conditions.
3. In match /shared_links/{linkId}: change allow read, delete to allow read: if isMember(resource.data); and add allow delete: if isOwner(resource.data.ownerId);
4. In the shared_links allow update rule replace isMember(resource.data) with isOwner(resource.data.ownerId) and add the condition request.resource.data.get("memberUids", []) == resource.data.get("memberUids", []). Keep the ownerId condition.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(firebase): restrict writes on the legacy shared collections".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/firebase/rules.legacy.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

## Test cases

Test cases for `teno-web/tests/firebase/rules.legacy.test.js`:
  - viewer cannot add a uid to shared_labels memberUids
  - viewer cannot delete a shared_labels doc
  - viewer cannot update or delete a shared_links doc
  - owner can update and delete both
  - members can read both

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

Write `.agents/handoff/TASK-009.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
