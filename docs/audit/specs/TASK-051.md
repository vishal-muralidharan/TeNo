# TASK-051: Chunk bulk deletes in db.js and delete every item type of a shared label

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-012 in `docs/audit/AUDIT_TASKS.md`. Batch 10. Start it with `/handoff Implement docs/audit/specs/TASK-051.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/db-chunked-deletes`
- Base: `master`

## Context

Audit task BUG-012 (P3, Correctness and Bugs). deleteAllReminders and the two batchDelete* methods put every document in one writeBatch, which accepts 500 writes.
Why it matters: The terminal command that clears all reminders fails for more than 500.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-012.

## Files you may touch

- `teno-web/src/lib/db.js`

## Steps

1. Add a module function chunk(list, size) returning arrays of at most size items.
2. Rewrite deleteAllReminders to create one writeBatch per chunk(ids, 450), commit them in order with await, and return after the last.
3. Rewrite batchDeleteSharedLabelAndPrompts and batchDeleteSharedLabelAndLinks the same way, deleting the label document in the last batch.
4. Run the acceptance checks.
5. Commit to the task branch with the message "fix(web): chunk bulk deletes".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/db.chunks.test.js`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/db.chunks.test.js`:
  - 600 ids make two commits of 450 and 150 operations
  - the label delete is in the last batch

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

Write `.agents/handoff/TASK-051.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
