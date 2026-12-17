# TASK-017: Stop overwriting createdAt with sort positions; use a separate sortKey (web)

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-005 in `docs/audit/AUDIT_TASKS.md`. Batch 3. Start it with `/handoff Implement docs/audit/specs/TASK-017.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/link-sort-key`
- Base: `master`

## Context

Audit task BUG-005 (P2, Data and Privacy). createdAt doubles as the manual order key.
Why it matters: Creation dates cannot be shown or trusted, and the mixed Timestamp and string values are why every sort function needs a normaliser.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-005.

## Files you may touch

- `teno-web/src/lib/linkOrder.js`
- `teno-web/src/components/LinkStorer.jsx`

## Steps

1. Create teno-web/src/lib/linkOrder.js exporting toMs(value) (Timestamp with toMillis, object with seconds, ISO string or number, else 0) and getSortKey(link) returning link.sortKey when it is a finite number, else toMs(link.createdAt).
2. In LinkStorer.jsx import both and replace the local toMs and the createdAt comparisons in the regular-link sort branches (the lines that read a.createdAt and b.createdAt, and toMs(a.createdAt) - toMs(b.createdAt)) with getSortKey(a) - getSortKey(b).
3. In toggleFavorite replace createdAt: new Date(0).toISOString() with sortKey: 0.
4. In the move up and move down handlers swap sortKey values using getSortKey(current) and getSortKey(prev or next) instead of createdAt values, and drop the createdAt truthiness checks.
5. In the reorder function replace the ISO createdAt values with numeric sortKey values: base - (newIds.length - 1 - i) * 1000, where base is the existing numeric base.
6. Run the acceptance checks.
7. Commit to the task branch with the message "fix(web): keep createdAt intact and sort by sortKey".

## Tests already written

Written first and committed on the branch. Do not edit them.

- `teno-web/tests/lib/linkOrder.test.js`
- `teno-web/tests/components/LinkStorer.order.test.jsx`

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-web && npm run lint`
- `cd teno-web && npm run test`
- `cd teno-web && npm run build`

## Test cases

Test cases for `teno-web/tests/lib/linkOrder.test.js`:
  - getSortKey prefers sortKey, then Timestamp, ISO string and number createdAt, else 0
Test cases for `teno-web/tests/components/LinkStorer.order.test.jsx`:
  - unstar updates isFavorite false, favoritedAt null and sortKey 0 and never createdAt
  - move up swaps sortKey and never writes createdAt
  - reorder writes numeric sortKey values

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

Write `.agents/handoff/TASK-017.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
