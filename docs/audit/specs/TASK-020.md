# TASK-020: Use sortKey in the extension LinkStorer and align the favorite timestamp type

Format rules: every path and every command is 1 bullet with 1 backticked item. Keep the section names. The check script reads only this format.

Generated from the audit task BUG-006 in `docs/audit/AUDIT_TASKS.md`. Batch 4. Start it with `/handoff Implement docs/audit/specs/TASK-020.md`. `/handoff` cuts the branch, commits the failing tests listed here, and writes the real spec in `.agents/handoff/`.

## Target repo

- `/Users/VM/Projects - Curr/TeNo`

## Branch

- Name: `fix/extension-link-sort-key`
- Base: `master`

## Context

Audit task BUG-006 (P2, Correctness and Bugs). The extension has the same createdAt overwrite as the web app, and it stamps favoritedAt with serverTimestamp while the web app writes an ISO string.
Why it matters: The same link can carry a Timestamp or a string in the same field depending on which client touched it last.
Full evidence and acceptance criteria: docs/audit/AUDIT_TASKS.md, section BUG-006.

## Files you may touch

- `teno-extension/src/components/LinkStorer.jsx`

## Steps

1. In teno-extension LinkStorer.jsx import { getSortKey } from "../lib/linkOrder".
2. Replace the createdAt comparisons in the regular-link sort branches with getSortKey(a) - getSortKey(b).
3. In the move up and move down handlers and in the reorder function write sortKey numbers instead of createdAt exactly as BUG-005 did in the web LinkStorer.
4. Do not change the favoritedAt line (it already uses serverTimestamp) and do not edit any teno-web file. The web favoritedAt format is aligned by INC-003.
5. Run the acceptance checks.
6. Commit to the task branch with the message "fix(extension): keep createdAt intact and sort by sortKey".

## Tests already written

None. The acceptance checks are the gate.

## Acceptance checks

Each command runs in the target repo. Exit 0 means pass.

- `cd teno-extension && npm run lint`
- `cd teno-extension && npm run build`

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

Write `.agents/handoff/TASK-020.report.md` with these fields:

- Files changed: every path, 1 per line.
- Check results: each acceptance command and its exit code.
- Anything unclear: doubts, guesses, steps that did not match the code. Write "none" if there are none.
