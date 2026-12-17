# TASK-065: Drop Firestore indexes that no query uses

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task DB-004 in `docs/audit/AUDIT_TASKS.md`. Batch 13. Start it with `/handoff Implement docs/audit/specs/TASK-065.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `chore/prune-indexes`
- Base: `master`

## Context

Audit task DB-004 (P3, Database). Four composite indexes involve fields no query orders by (order, isFavorite with createdAt) and one is for the legacy shared_links collection.
Why it matters: Each index adds write cost and storage with no read benefit.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section DB-004.

## Files you may touch

- `firestore.indexes.json`

## Steps

1. In firestore.indexes.json delete the index objects for labels (memberUids, name), links (memberUids, order), links (labelId, order), links (memberUids, isFavorite, createdAt) and shared_links (labelId, memberUids). Keep any fieldOverrides added by other tasks.
2. Run node -e to JSON.parse the file. Do not deploy.
3. Commit to the task branch with the message "chore(firebase): remove unused indexes".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`
- `node -e "JSON.parse(require('fs').readFileSync('firestore.indexes.json','utf8'))"`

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

Write `.agents/handoff/TASK-065.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
