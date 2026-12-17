# TASK-046: Enforce prompt version immutability and fixed label member keys in the rules

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DB-002 in `docs/audit/AUDIT_TASKS.md`. Batch 9. Start it with `/handoff Implement docs/audit/specs/TASK-046.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `feat/rules-prompt-immutability`
- Base: `master`

## Context

Audit task DB-002 (P2, Database). Any editor can overwrite the versions array of a prompt with a shorter or edited one, and the owner can add or remove keys of the label members map from the client (which diverges from memberUids, see SEC-001).
Why it matters: Version history can be silently rewritten or lost.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DB-002.

## Files you may touch

- `firestore.rules`

## Steps

1. Add function appendsOnlyVersions() returning !("versions" in resource.data) || (request.resource.data.versions.size() >= resource.data.versions.size() && request.resource.data.versions[0:resource.data.versions.size()] == resource.data.versions).
2. In match /prompts/{promptId} add && appendsOnlyVersions() to the update rule.
3. Add function sameMemberKeys() returning request.resource.data.get("members", {}).keys().hasOnly(resource.data.get("members", {}).keys()) && resource.data.get("members", {}).keys().hasOnly(request.resource.data.get("members", {}).keys()).
4. In match /labels/{labelId} add && sameMemberKeys() to the update rule.
5. Run the acceptance checks.
6. Commit to the task branch with the message "feat(firebase): enforce append-only prompt versions".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/firebase/rules.immutability.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run test:rules`
- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`

## Test cases

Test cases for `teno-web/tests/firebase/rules.immutability.test.js`:
  - editor cannot drop or edit an existing prompt version
  - editor can append a version
  - owner cannot add or remove a key in labels members
  - owner can change a role between editor and viewer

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

Write `.agents/handoff/TASK-046.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
